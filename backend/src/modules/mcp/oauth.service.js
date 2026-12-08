/**
 * OAuth 2.1 for connected AI apps: authorisation code with PKCE, public clients,
 * rotating refresh tokens. Only the owner can approve a connection.
 */
import crypto from 'node:crypto';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import { env } from '../../config/env.js';
import { Admin } from '../auth/admin.model.js';
import { sha256 } from '../auth/auth.service.js';
import { notify } from '../notifications/notification.service.js';
import { getMcpSettings, McpGrant, McpLink, OAuthClient, OAuthTicket } from './mcp.model.js';

export const ISSUER = env.API_PUBLIC_URL;
export const RESOURCE = `${ISSUER}/mcp`;
export const METADATA_URL = `${ISSUER}/.well-known/oauth-protected-resource/mcp`;
export const SCOPES = ['portfolio.read', 'portfolio.write'];

const ACCESS_SECONDS = 60 * 60;
const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;
const REQUEST_MS = 10 * 60 * 1000;
const CODE_MS = 2 * 60 * 1000;
const UNUSED_CLIENT_MS = 24 * 60 * 60 * 1000;

export const secret = () => crypto.randomBytes(32).toString('base64url');
const later = (ms) => new Date(Date.now() + ms);
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

export class OAuthFailure extends Error {
  constructor(error, description, status = 400) {
    super(description);
    this.error = error;
    this.status = status;
  }
}

/** HTTPS anywhere, or plain HTTP back to the same computer. */
function redirectTarget(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.hash || url.username || url.password) return null;
  if (url.protocol === 'https:') return url;
  return url.protocol === 'http:' && LOOPBACK.has(url.hostname) ? url : null;
}

// desktop apps listen on a different port every time (RFC 8252)
function sameRedirect(registered, given) {
  if (registered === given) return true;
  const a = redirectTarget(registered);
  const b = redirectTarget(given);
  if (!a || !b || !LOOPBACK.has(a.hostname)) return false;
  a.port = '';
  b.port = '';
  return a.href === b.href;
}

export async function registerClient(body = {}) {
  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10) {
    throw new OAuthFailure('invalid_redirect_uri', 'Send between 1 and 10 redirect_uris');
  }
  if (!uris.every((uri) => typeof uri === 'string' && uri.length <= 500 && redirectTarget(uri))) {
    throw new OAuthFailure('invalid_redirect_uri', 'Redirect addresses must use https, or http on localhost');
  }
  const name = String(body.client_name ?? '').replace(/\p{Cc}/gu, ' ').trim().slice(0, 80) || 'Unnamed app';
  const client = await OAuthClient.create({
    clientId: secret(),
    name,
    redirectUris: uris,
    expiresAt: later(UNUSED_CLIENT_MS),
  });
  return {
    client_id: client.clientId,
    client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
    client_name: client.name,
    redirect_uris: client.redirectUris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  };
}

const withParams = (target, params) => {
  const url = new URL(target);
  for (const [key, value] of Object.entries(params)) if (value !== undefined) url.searchParams.set(key, value);
  return url.href;
};

const sameResource = (value) => value === undefined || String(value).replace(/\/+$/, '') === RESOURCE;

/**
 * Checks an authorisation request. Returns where to send the browser next:
 * the approval screen of the admin panel, or back to the app with an error.
 */
export async function startAuthorization(query) {
  const clientId = String(query.client_id ?? '');
  const redirectUri = String(query.redirect_uri ?? '');
  const client = clientId ? await OAuthClient.findOne({ clientId }) : null;
  // nothing is sent to an address that was not registered
  if (!client || !client.redirectUris.some((uri) => sameRedirect(uri, redirectUri))) {
    throw new OAuthFailure('invalid_request', 'This connection request is not valid. Start again from your AI app.');
  }

  const state = typeof query.state === 'string' ? query.state.slice(0, 2000) : undefined;
  const refuse = (error, description) => withParams(redirectUri, { error, error_description: description, state, iss: ISSUER });

  if (query.response_type !== 'code') return refuse('unsupported_response_type', 'Only code is supported');
  if (query.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(query.code_challenge ?? '')) {
    return refuse('invalid_request', 'PKCE with S256 is required');
  }
  if (!sameResource(query.resource)) return refuse('invalid_target', 'Unknown resource');

  const scopes = String(query.scope ?? '').split(' ').filter(Boolean);
  const token = secret();
  await OAuthTicket.create({
    hash: sha256(token),
    kind: 'request',
    expiresAt: later(REQUEST_MS),
    data: {
      clientId,
      redirectUri,
      state,
      challenge: query.code_challenge,
      canWrite: !scopes.length || scopes.includes('portfolio.write'),
    },
  });
  return `${env.ADMIN_URL}/connect-ai?request=${token}`;
}

const expired = () => new OAuthFailure('invalid_request', 'This request has expired. Start again from your AI app.');

const ticket = (kind, token) => ({ hash: sha256(String(token ?? '')), kind, expiresAt: { $gt: new Date() } });

/** What the approval screen shows. */
export async function describeRequest(token) {
  const found = await OAuthTicket.findOne(ticket('request', token)).lean();
  const client = found && (await OAuthClient.findOne({ clientId: found.data.clientId }));
  if (!client) throw expired();
  const { host } = new URL(found.data.redirectUri);
  return { clientName: client.name, redirectHost: host, canWrite: found.data.canWrite };
}

export async function decide(token, admin, { allow, access }) {
  const found = await OAuthTicket.findOneAndDelete(ticket('request', token));
  if (!found) throw expired();
  const { redirectUri, state, challenge, clientId, canWrite } = found.data;

  if (!allow) return withParams(redirectUri, { error: 'access_denied', state, iss: ISSUER });

  const code = secret();
  await OAuthTicket.create({
    hash: sha256(code),
    kind: 'code',
    expiresAt: later(CODE_MS),
    data: {
      clientId,
      redirectUri,
      challenge,
      access: access === 'write' && canWrite ? 'write' : 'read',
      admin: admin.id,
      tokenVersion: admin.tokenVersion,
    },
  });
  return withParams(redirectUri, { code, state, iss: ISSUER });
}

const stillOwner = async (id, tokenVersion) => {
  const admin = await Admin.findById(id);
  return admin?.isActive && admin.role === 'owner' && admin.tokenVersion === tokenVersion ? admin : null;
};

const tokenReply = (access, refresh, level) => ({
  access_token: access,
  token_type: 'Bearer',
  expires_in: ACCESS_SECONDS,
  refresh_token: refresh,
  scope: level === 'write' ? SCOPES.join(' ') : SCOPES[0],
});

const invalidGrant = (description = 'The code or token is not valid') => new OAuthFailure('invalid_grant', description);

async function exchangeCode({ code, client_id: clientId, redirect_uri: redirectUri, code_verifier: verifier, resource }) {
  // removed as it is read: a code works once
  const found = await OAuthTicket.findOneAndDelete(ticket('code', code));
  if (!found) throw invalidGrant();
  const data = found.data;
  const challenge = crypto.createHash('sha256').update(String(verifier ?? '')).digest('base64url');
  if (data.clientId !== clientId || data.redirectUri !== redirectUri || data.challenge !== challenge) {
    throw invalidGrant();
  }
  if (!sameResource(resource)) throw new OAuthFailure('invalid_target', 'Unknown resource');

  const admin = await stillOwner(data.admin, data.tokenVersion);
  const client = await OAuthClient.findOne({ clientId });
  if (!admin || !client) throw invalidGrant();

  const access = secret();
  const refresh = secret();
  const grant = await McpGrant.create({
    admin: admin._id,
    clientId,
    clientName: client.name,
    redirectHost: new URL(redirectUri).host,
    access: data.access,
    tokenVersion: admin.tokenVersion,
    accessHash: sha256(access),
    accessExpiresAt: later(ACCESS_SECONDS * 1000),
    refreshHash: sha256(refresh),
    expiresAt: later(REFRESH_MS),
  });
  await OAuthClient.updateOne({ clientId }, { $unset: { expiresAt: 1 } });
  await notify({
    type: 'security',
    title: 'AI app connected',
    body: `${client.name} (${grant.redirectHost}) can now ${data.access === 'write' ? 'read and change' : 'read'} your portfolio.`,
    link: '/ai-access',
  });
  return tokenReply(access, refresh, grant.access);
}

async function rotate({ refresh_token: token, client_id: clientId, resource }) {
  if (!sameResource(resource)) throw new OAuthFailure('invalid_target', 'Unknown resource');
  const hash = sha256(String(token ?? ''));
  const access = secret();
  const refresh = secret();
  // one atomic step: the same refresh token can never be exchanged twice
  const grant = await McpGrant.findOneAndUpdate(
    // String(): a JSON body must not be able to send a query operator instead
    { refreshHash: hash, clientId: String(clientId ?? ''), expiresAt: { $gt: new Date() } },
    {
      accessHash: sha256(access),
      accessExpiresAt: later(ACCESS_SECONDS * 1000),
      refreshHash: sha256(refresh),
      $push: { usedRefreshHashes: { $each: [hash], $slice: -1000 } },
      expiresAt: later(REFRESH_MS),
    },
    { returnDocument: 'after' },
  );
  if (!grant) {
    // an old token showing up again means it was copied: end the whole connection
    const reused = await McpGrant.findOne({ usedRefreshHashes: hash });
    if (reused) await revokeGrant(reused._id);
    throw invalidGrant();
  }
  if (!(await stillOwner(grant.admin, grant.tokenVersion))) {
    await revokeGrant(grant._id);
    throw invalidGrant('This connection is no longer allowed');
  }
  return tokenReply(access, refresh, grant.access);
}

export function issueTokens(body = {}) {
  if (body.grant_type === 'authorization_code') return exchangeCode(body);
  if (body.grant_type === 'refresh_token') return rotate(body);
  throw new OAuthFailure('unsupported_grant_type', 'Use authorization_code or refresh_token');
}

export async function revokeToken(token) {
  const hash = sha256(String(token ?? ''));
  const grant = await McpGrant.findOne({ $or: [{ accessHash: hash }, { refreshHash: hash }] });
  if (grant) await revokeGrant(grant._id);
}

export async function revokeGrant(id) {
  await Promise.all([McpGrant.deleteOne({ _id: id }), McpLink.deleteMany({ grant: id })]);
}

export const revokeAll = () => Promise.all([McpGrant.deleteMany({}), McpLink.deleteMany({}), OAuthTicket.deleteMany({})]);

/** A connection that is still allowed right now, with the level it has right now. */
export async function liveAccess(grant) {
  const settings = await getMcpSettings();
  if (!settings.enabled || !grant || !(await stillOwner(grant.admin, grant.tokenVersion))) return null;
  return { grant, canWrite: grant.access === 'write' && !settings.readOnly };
}

const rejected = () => new OAuthError(OAuthErrorCode.InvalidToken, 'The access token is invalid or has expired');

export const tokenVerifier = {
  async verifyAccessToken(token) {
    const grant = await McpGrant.findOne({ accessHash: sha256(token), accessExpiresAt: { $gt: new Date() } });
    const live = grant && (await liveAccess(grant));
    if (!live) throw rejected();

    // written at most once a minute
    if (!grant.lastUsedAt || Date.now() - grant.lastUsedAt > 60_000) {
      await McpGrant.updateOne({ _id: grant._id }, { lastUsedAt: new Date() });
    }
    return {
      token,
      clientId: grant.clientId,
      scopes: live.canWrite ? SCOPES : [SCOPES[0]],
      expiresAt: Math.floor(grant.accessExpiresAt.getTime() / 1000),
      extra: {
        grantId: String(grant._id),
        adminId: String(grant.admin),
        clientName: grant.clientName,
        canWrite: live.canWrite,
      },
    };
  },
};
