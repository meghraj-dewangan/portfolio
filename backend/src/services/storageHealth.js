import { config } from '../config/runtime.js';
import { notifyGrouped } from '../modules/notifications/notification.service.js';
import { getStorage } from '../storage/index.js';
import { zonedDate } from '../utils/dates.js';
import { logger } from '../utils/logger.js';

let cached = { at: 0, value: null };

export function resetStorageStatus() {
  cached = { at: 0, value: null };
}

export async function storageStatus({ fresh = false } = {}) {
  if (!fresh && cached.value && Date.now() - cached.at < 5 * 60000) return cached.value;

  const driver = config('STORAGE_DRIVER');
  let value;
  try {
    const storage = await getStorage(driver);
    value = { driver, ...(await storage.health()) };
  } catch (error) {
    logger.warn('Storage check failed:', error.message);
    value = { driver, ok: false, usage: 0, limit: 0 };
  }
  cached = { at: Date.now(), value };
  return value;
}

/** Raises a bell notification when Drive is disconnected or almost full. */
export async function checkStorage() {
  const status = await storageStatus({ fresh: true });
  const today = zonedDate().iso;

  if (!status.ok) {
    await notifyGrouped({
      groupKey: `storage-down:${today}`,
      type: 'storage',
      title: 'Google Drive is not connected',
      body: 'Uploads will fail until it is fixed. Open Integrations and connect Google Drive again.',
      link: '/integrations',
    });
  } else if (status.limit > 0 && status.usage / status.limit > 0.9) {
    await notifyGrouped({
      groupKey: `storage-full:${today}`,
      type: 'storage',
      title: 'Google Drive is almost full',
      body: `${Math.round((status.usage / status.limit) * 100)}% of the storage is used.`,
      link: '/',
    });
  }
  return status;
}
