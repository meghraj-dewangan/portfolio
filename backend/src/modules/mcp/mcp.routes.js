/**
 * The public face of AI access: discovery documents, OAuth, the MCP endpoint
 * and temporary file links. Nothing here uses the admin panel's cookies.
 */
import { requireBearerAuth } from '@modelcontextprotocol/express';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import express, { Router } from 'express';
import { maxFileBytes } from '../../config/runtime.js';
import { singleFile } from '../../middlewares/upload.js';
import { mcpLimiter, oauthLimiter, registerLimiter } from '../../middlewares/security.js';
import { ApiError, notFound } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { sha256 } from '../auth/auth.service.js';
import { downloadable, saveUpload } from './files.service.js';
import { getMcpSettings, McpActivity, McpGrant, McpLink } from './mcp.model.js';
import { createPortfolioServer } from './mcp.server.js';
import {
  ISSUER,
  issueTokens,
  liveAccess,
  METADATA_URL,
  OAuthFailure,
  registerClient,
  RESOURCE,
  revokeToken,
  SCOPES,
  startAuthorization,
  tokenVerifier,
} from './oauth.service.js';

const router = Router();

const noStore = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

// browser-based MCP tools may read these; no cookies are involved
const openToBrowsers = (req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    // no cookies are accepted, so whatever headers the client wants to send are harmless
    'Access-Control-Allow-Headers':
      req.get('access-control-request-headers') ?? 'Authorization, Content-Type, MCP-Protocol-Version',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  if (req.method === 'OPTIONS') return res.status(204).end();
  return next();
};

router.use(['/.well-known/oauth-protected-resource', '/.well-known/oauth-authorization-server'], openToBrowsers);

router.get(
  ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'],
  (_req, res) =>
    res.json({
      resource: RESOURCE,
      authorization_servers: [ISSUER],
      scopes_supported: SCOPES,
      bearer_methods_supported: ['header'],
      resource_name: 'Portfolio admin',
    }),
);

router.get('/.well-known/oauth-authorization-server', (_req, res) =>
  res.json({
    issuer: ISSUER,
    authorization_endpoint: `${ISSUER}/oauth/authorize`,
    token_endpoint: `${ISSUER}/oauth/token`,
    registration_endpoint: `${ISSUER}/oauth/register`,
    revocation_endpoint: `${ISSUER}/oauth/revoke`,
    scopes_supported: SCOPES,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    authorization_response_iss_parameter_supported: true,
  }),
);

const switchedOn = async (_req, _res, next) => {
  if (!(await getMcpSettings()).enabled) {
    throw new ApiError(403, 'AI access is turned off. Turn it on in the admin panel under AI access.', {
      code: 'AI_OFF',
    });
  }
  next();
};

const form = express.urlencoded({ extended: false, limit: '20kb' });
const smallJson = express.json({ limit: '20kb' });

router.use('/oauth', openToBrowsers, noStore);

router.post('/oauth/register', registerLimiter, switchedOn, smallJson, async (req, res) => {
  res.status(201).json(await registerClient(req.body));
});

router.get('/oauth/authorize', oauthLimiter, switchedOn, async (req, res) => {
  res.redirect(302, await startAuthorization(req.query));
});

router.post('/oauth/token', oauthLimiter, switchedOn, form, smallJson, async (req, res) => {
  res.json(await issueTokens(req.body));
});

router.post('/oauth/revoke', oauthLimiter, form, smallJson, async (req, res) => {
  await revokeToken(req.body?.token);
  res.status(200).end();
});

// OAuth clients expect errors in this shape
router.use('/oauth', (error, _req, res, next) => {
  if (!(error instanceof OAuthFailure)) return next(error);
  return res.status(error.status).json({ error: error.error, error_description: error.message });
});

const handler = toNodeHandler(
  createMcpHandler(createPortfolioServer, { onerror: (error) => logger.warn('MCP:', error.message) }),
  { onerror: (error) => logger.warn('MCP:', error.message) },
);

// base64 uploads travel inside the request, so the limit follows the upload limit
const mcpBody = (req, res, next) =>
  express.json({ limit: Math.ceil(maxFileBytes() * 1.4) + 200_000 })(req, res, next);

router.all(
  '/mcp',
  mcpLimiter,
  openToBrowsers,
  noStore,
  switchedOn,
  // the token is checked before the body is read
  requireBearerAuth({ verifier: tokenVerifier, resourceMetadataUrl: METADATA_URL }),
  mcpBody,
  (req, res) => handler(req, res, req.body),
);

async function findLink(token, kind, consume) {
  const filter = { hash: sha256(token), kind, expiresAt: { $gt: new Date() } };
  const link = consume ? await McpLink.findOneAndDelete(filter) : await McpLink.findOne(filter);
  // a revoked connection, or switching AI access off, ends its links too
  const live = link && (await liveAccess(await McpGrant.findById(link.grant)));
  if (!live || (kind === 'upload' && !live.canWrite)) throw notFound('Link');
  return { link, grant: live.grant };
}

router.get('/mcp/files/:token', mcpLimiter, noStore, async (req, res) => {
  const { link } = await findLink(req.params.token, 'download');
  const file = await downloadable(link.data.fileId, link.data.format);
  const buffer = await file.bytes();
  res.attachment(file.filename);
  res.type(file.type).send(buffer);
});

router.post(
  '/mcp/files/:token',
  mcpLimiter,
  noStore,
  // refused before the upload is accepted
  async (req, _res, next) => {
    req.uploadLink = await findLink(req.params.token, 'upload');
    next();
  },
  singleFile,
  async (req, res) => {
    if (!req.file) throw new ApiError(400, 'Send the file in a field called "file"');
    const { link, grant } = await findLink(req.params.token, 'upload', true);
    const { category, itemName, role } = link.data;
    let ok = false;
    try {
      const saved = await saveUpload({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        category,
        itemName,
        role,
        adminId: grant.admin,
      });
      ok = true;
      res.status(201).json({ success: true, data: saved });
    } finally {
      await McpActivity.create({ clientName: grant.clientName, tool: 'upload_link', detail: req.file.originalname, ok });
    }
  },
);

export default router;
