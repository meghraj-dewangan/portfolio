import { config, FIELDS, isSaved, preview, saveRuntime } from '../../config/runtime.js';
import { resetStorageStatus, storageStatus } from '../../services/storageHealth.js';
import { buildDriveDriver, DriveFolder, resetStorage } from '../../storage/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { notify } from '../notifications/notification.service.js';

/** Changing any of these means a different Drive sign-in. */
const ACCOUNT_KEYS = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'];

/** Turns request values into `{ KEY: value | null }`, where null means "go back to .env". */
export function parseChanges(values) {
  const changes = {};
  const errors = {};

  for (const [key, raw] of Object.entries(values)) {
    if (!Object.hasOwn(FIELDS, key)) {
      errors[key] = 'This setting cannot be changed here';
      continue;
    }
    if (raw === null || (typeof raw === 'string' && !raw.trim())) {
      if (isSaved(key)) changes[key] = null;
      continue;
    }
    const result = FIELDS[key].schema.safeParse(raw);
    if (result.success) changes[key] = result.data;
    else errors[key] = result.error.issues[0].message;
  }

  if (Object.keys(errors).length) {
    throw new ApiError(422, Object.values(errors)[0], { code: 'VALIDATION', errors });
  }
  return changes;
}

export function explainDriveError(error) {
  const text = `${error?.message ?? ''} ${error?.response?.data?.error ?? ''}`;
  if (text.includes('not configured')) return error.message;
  if (text.includes('invalid_grant')) {
    return 'Google rejected the refresh token (expired or revoked). Connect Google Drive again.';
  }
  if (/invalid_client|unauthorized_client/.test(text)) {
    return 'The Google client ID or client secret is wrong, or the token belongs to another client.';
  }
  if (/has not been used|is disabled|accessNotConfigured/i.test(text)) {
    return 'Enable the "Google Drive API" for this project in Google Cloud Console.';
  }
  return `Google Drive did not respond as expected: ${String(error?.message ?? 'unknown error').slice(0, 200)}`;
}

/** Signs in and asks Drive for its quota, without saving anything. */
export async function verifyDrive(read = config) {
  try {
    const storage = await buildDriveDriver(read);
    return await storage.health();
  } catch (error) {
    logger.warn('Google Drive check failed:', error.message);
    const message = explainDriveError(error);
    throw new ApiError(422, message, { code: 'DRIVE', errors: { STORAGE_DRIVER: message } });
  }
}

/**
 * Never switch uploads to a Drive that does not work, nor break one that does.
 * A Drive that is already broken stays editable, otherwise it could not be repaired.
 */
async function protectUploads(next) {
  if (config('STORAGE_DRIVER') !== 'drive') return verifyDrive(next);
  if (!(await storageStatus({ fresh: true })).ok) return null;

  try {
    return await verifyDrive(next);
  } catch (error) {
    error.message += ' To change the Google account, switch uploads to the local folder first.';
    error.errors = { STORAGE_DRIVER: error.message };
    throw error;
  }
}

export async function applyChanges(changes, admin) {
  const keys = Object.keys(changes);
  if (!keys.length) return;

  const touchesStorage = keys.some((key) => FIELDS[key].group === 'storage');
  const next = preview(changes);
  if (touchesStorage && next('STORAGE_DRIVER') === 'drive') await protectUploads(next);

  const accountBefore = ACCOUNT_KEYS.map((key) => config(key));
  await saveRuntime(changes);

  if (touchesStorage) {
    // folder ids belong to one Google account
    if (ACCOUNT_KEYS.some((key, index) => config(key) !== accountBefore[index])) {
      await DriveFolder.deleteMany({});
    }
    resetStorage();
    resetStorageStatus();
  }

  await notify({
    type: 'security',
    title: 'Integration settings changed',
    body: `${admin.email} changed: ${keys.map((key) => FIELDS[key].label).join(', ')}.`,
    link: '/integrations',
  });
}
