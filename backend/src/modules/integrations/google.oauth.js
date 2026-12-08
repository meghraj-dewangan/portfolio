/** "Connect Google Drive" from the admin panel. */
import crypto from 'node:crypto';
import { Router } from 'express';
import { API_PREFIX } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { config, preview } from '../../config/runtime.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { Admin } from '../auth/admin.model.js';
import { sha256 } from '../auth/auth.service.js';
import { OAuthState } from './appConfig.model.js';
import { applyChanges, verifyDrive } from './integrations.service.js';

// only files this app creates, never the rest of your Drive
const SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const CALLBACK_PATH = `${API_PREFIX}/integrations/google/callback`;
export const callbackUrl = () => `${env.API_PUBLIC_URL}${CALLBACK_PATH}`;

async function oauthClient() {
  const { auth } = await import('@googleapis/drive');
  return new auth.OAuth2(config('GOOGLE_CLIENT_ID'), config('GOOGLE_CLIENT_SECRET'), callbackUrl());
}

export async function startGoogleConnect(admin) {
  if (!config('GOOGLE_CLIENT_ID') || !config('GOOGLE_CLIENT_SECRET')) {
    throw new ApiError(422, 'Save the Google client ID and client secret first', { code: 'DRIVE' });
  }
  const state = crypto.randomBytes(32).toString('hex');
  await OAuthState.create({
    stateHash: sha256(state),
    admin: admin._id,
    tokenVersion: admin.tokenVersion,
    expiresAt: new Date(Date.now() + 10 * 60000),
  });
  const client = await oauthClient();
  return client.generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: [SCOPE], state });
}

/**
 * Google sends the browser back here. Login cookies belong to the admin domain,
 * so the one-time `state` issued to the signed-in owner is the proof of identity.
 */
export const googleCallbackRouter = Router();

googleCallbackRouter.get('/callback', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const back = (result) => res.redirect(`${env.ADMIN_URL}/integrations?google=${result}`);
  const { state, code, error } = req.query;

  const ticket =
    typeof state === 'string' &&
    (await OAuthState.findOneAndDelete({ stateHash: sha256(state), expiresAt: { $gt: new Date() } }));
  if (!ticket) return back('expired');

  const admin = await Admin.findById(ticket.admin);
  if (!admin?.isActive || admin.role !== 'owner' || admin.tokenVersion !== ticket.tokenVersion) {
    return back('expired');
  }
  if (error || typeof code !== 'string') return back('denied');

  try {
    const client = await oauthClient();
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token) return back('no_token');

    const changes = { GOOGLE_REFRESH_TOKEN: tokens.refresh_token, STORAGE_DRIVER: 'drive' };
    await verifyDrive(preview(changes));
    await applyChanges(changes, admin);
    return back('connected');
  } catch (failure) {
    logger.error('Google sign in failed:', failure.message);
    return back('failed');
  }
});
