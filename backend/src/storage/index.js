import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { config } from '../config/runtime.js';
import { createLocalStorage } from './local.storage.js';

const folderSchema = new mongoose.Schema({
  path: { type: String, required: true, unique: true },
  folderId: { type: String, required: true },
});
export const DriveFolder = mongoose.model('DriveFolder', folderSchema);

const folderCache = {
  get: async (pathKey) => (await DriveFolder.findOne({ path: pathKey }))?.folderId,
  set: (pathKey, folderId) => DriveFolder.updateOne({ path: pathKey }, { folderId }, { upsert: true }),
  delete: (pathKey) => DriveFolder.deleteOne({ path: pathKey }),
};

const drivers = new Map();

/** `read` lets a new configuration be tried before it is saved. */
export async function buildDriveDriver(read = config) {
  const clientId = read('GOOGLE_CLIENT_ID');
  const clientSecret = read('GOOGLE_CLIENT_SECRET');
  const refreshToken = read('GOOGLE_REFRESH_TOKEN');
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Google Drive is not configured: client ID, client secret and refresh token are all needed');
  }
  const [{ auth, drive }, { createDriveStorage }] = await Promise.all([
    import('@googleapis/drive'),
    import('./drive.storage.js'),
  ]);
  const client = new auth.OAuth2(clientId, clientSecret);
  client.setCredentials({ refresh_token: refreshToken });

  return createDriveStorage({
    drive: drive({ version: 'v3', auth: client }),
    rootName: read('GOOGLE_DRIVE_ROOT_FOLDER'),
    cache: folderCache,
  });
}

/** Each stored file remembers its driver, so switching storage keeps old files working. */
export function getStorage(name = config('STORAGE_DRIVER')) {
  if (!drivers.has(name)) {
    const driver = name === 'drive' ? buildDriveDriver() : Promise.resolve(createLocalStorage(env.uploadDir));
    drivers.set(name, driver);
    driver.catch(() => {
      if (drivers.get(name) === driver) drivers.delete(name);
    });
  }
  return drivers.get(name);
}

/** Call after the Google settings change, so the next request signs in with the new ones. */
export function resetStorage() {
  drivers.delete('drive');
}

const cacheFile = (key) => path.join(env.cacheDir, 'files', crypto.createHash('sha1').update(key).digest('hex'));
const downloads = new Map();

/** Reads a file, keeping a disk copy of anything that had to come from Drive. */
export async function readFileCached(driverName, key) {
  const storage = await getStorage(driverName);
  if (driverName === 'local') return storage.read(key);

  const target = cacheFile(key);
  try {
    return await fs.readFile(target);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (!downloads.has(key)) {
    const task = (async () => {
      const buffer = await storage.read(key);
      await fs.mkdir(path.dirname(target), { recursive: true });
      const temp = `${target}.${process.pid}.tmp`;
      await fs.writeFile(temp, buffer);
      await fs.rename(temp, target).catch(() => {});
      return buffer;
    })().finally(() => downloads.delete(key));
    downloads.set(key, task);
  }
  return downloads.get(key);
}

export async function dropCached(key) {
  await fs.rm(cacheFile(key), { force: true });
}
