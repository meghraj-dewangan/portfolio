import crypto from 'node:crypto';
import sharp from 'sharp';
import { IMAGE_VARIANTS } from '../../config/constants.js';
import { dropCached, getStorage } from '../../storage/index.js';
import { folderFor, isItemFolder } from '../../storage/paths.js';
import { ApiError } from '../../utils/ApiError.js';
import { zonedDate } from '../../utils/dates.js';
import { logger } from '../../utils/logger.js';
import { slugify } from '../../utils/text.js';
import { notifyGrouped } from '../notifications/notification.service.js';
import { FileAsset } from './fileAsset.model.js';

const IMAGE_FORMATS = new Set(['jpeg', 'png', 'webp']);
const SHARP_OPTIONS = { limitInputPixels: 50_000_000 };

async function renderImage(buffer) {
  const badImage = () => new ApiError(415, 'Only JPG, PNG or WebP images are allowed', { code: 'BAD_TYPE' });
  let metadata;
  try {
    // reads the real file contents, so a renamed file cannot sneak through
    metadata = await sharp(buffer, SHARP_OPTIONS).metadata();
  } catch {
    throw badImage();
  }
  if (!IMAGE_FORMATS.has(metadata.format)) throw badImage();

  const variants = [];
  try {
    for (const [variant, width] of Object.entries(IMAGE_VARIANTS)) {
      const { data, info } = await sharp(buffer, SHARP_OPTIONS)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      variants.push({ variant, data, width: info.width, height: info.height, size: info.size });
    }
    const blur = await sharp(buffer, SHARP_OPTIONS)
      .rotate()
      .resize({ width: 20 })
      .webp({ quality: 40 })
      .toBuffer();
    return { variants, blur: `data:image/webp;base64,${blur.toString('base64')}` };
  } catch {
    throw new ApiError(415, 'This image could not be processed. It may be corrupted or too large.');
  }
}

async function reportStorageFailure(error) {
  logger.error('Storage error:', error.message);
  await notifyGrouped({
    groupKey: `storage-error:${zonedDate().iso}`,
    type: 'storage',
    title: 'File upload failed',
    body: `Storage error: ${String(error.message).slice(0, 200)}`,
    link: '/',
  });
  return new ApiError(502, 'The file could not be saved to storage. Please try again.', { code: 'STORAGE' });
}

export async function createAsset({ file, category, itemName, role, adminId }) {
  const isResume = category === 'resume';
  let rendered;

  if (isResume) {
    if (file.buffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new ApiError(415, 'Resume must be a PDF file', { code: 'BAD_TYPE' });
    }
  } else {
    rendered = await renderImage(file.buffer);
  }

  const today = zonedDate();
  const folder = folderFor([today.year, today.monthFolder, today.day], category, itemName);
  const stem = `${slugify(role, isResume ? 'resume' : 'image')}-${crypto.randomBytes(4).toString('hex')}`;

  const files = [];
  const saved = new Map(); // width -> key, so small images are not stored three times
  let storage;
  try {
    storage = await getStorage();
    if (isResume) {
      const filename = `${stem}.pdf`;
      const key = await storage.save(folder, filename, file.buffer, 'application/pdf');
      files.push({ variant: 'original', key, filename, size: file.buffer.length });
    } else {
      for (const item of rendered.variants) {
        let entry = saved.get(item.width);
        if (!entry) {
          const filename = `${stem}-${item.variant}.webp`;
          entry = { key: await storage.save(folder, filename, item.data, 'image/webp'), filename };
          saved.set(item.width, entry);
        }
        files.push({ ...entry, variant: item.variant, width: item.width, height: item.height, size: item.size });
      }
    }
  } catch (error) {
    // do not leave half an upload behind
    await Promise.allSettled(files.map((entry) => storage?.trash(entry.key)));
    throw await reportStorageFailure(error);
  }

  return FileAsset.create({
    kind: isResume ? 'document' : 'image',
    category,
    originalName: file.originalname?.slice(0, 200),
    mimeType: isResume ? 'application/pdf' : 'image/webp',
    size: file.size,
    driver: storage.name,
    folder,
    files,
    blur: rendered?.blur,
    uploadedBy: adminId,
  });
}

/** Checks that referenced ids exist and are the expected kind before a record is saved. */
export async function assertAssets(ids, kind = 'image') {
  const wanted = [...new Set(ids.filter(Boolean).map(String))];
  if (!wanted.length) return;
  const found = await FileAsset.countDocuments({ _id: { $in: wanted }, kind });
  if (found !== wanted.length) {
    throw new ApiError(422, 'An uploaded file is missing. Please upload it again.', { code: 'MISSING_FILE' });
  }
}

/**
 * Marks files as used and keeps them in the folder named after their item,
 * e.g. after a project is renamed. Ids, and therefore links, never change.
 */
export async function attachAssets(ids, category, itemName) {
  const assets = await FileAsset.find({ _id: { $in: ids.filter(Boolean) } });

  for (const asset of assets) {
    asset.attached = true;
    const target = folderFor(asset.folder.slice(0, 3), category, itemName);

    if (target.join('/') !== asset.folder.join('/')) {
      try {
        const storage = await getStorage(asset.driver);
        const moved = new Map();
        for (const file of asset.files) {
          if (!moved.has(file.key)) moved.set(file.key, await storage.move(file.key, target));
          file.key = moved.get(file.key);
        }
        const previous = [...asset.folder];
        asset.folder = target;
        asset.category = category;
        await asset.save();
        if (isItemFolder(previous)) await storage.removeFolderIfEmpty(previous);
        continue;
      } catch (error) {
        // the record still saves; only the folder name stays old
        logger.warn('Could not move files to their new folder:', error.message);
      }
    }
    await asset.save();
  }
}

export async function deleteAssets(ids) {
  const assets = await FileAsset.find({ _id: { $in: ids.filter(Boolean) } });

  for (const asset of assets) {
    try {
      const storage = await getStorage(asset.driver);
      for (const key of new Set(asset.files.map((file) => file.key))) {
        await storage.trash(key);
        await dropCached(key);
      }
      if (isItemFolder(asset.folder)) await storage.removeFolderIfEmpty([...asset.folder]);
    } catch (error) {
      logger.warn(`Could not remove stored file ${asset.id}:`, error.message);
    }
    await asset.deleteOne();
  }
}

/** Call after saving a record: attaches what it uses now and removes what it dropped. */
export async function syncAssets({ before = [], after = [], category, itemName }) {
  const current = after.filter(Boolean).map(String);
  const removed = before.filter(Boolean).map(String).filter((id) => !current.includes(id));
  if (removed.length) await deleteAssets(removed);
  if (current.length) await attachAssets(current, category, itemName);
}

export async function cleanupUnusedAssets(olderThanHours = 24) {
  const stale = await FileAsset.find({
    attached: false,
    createdAt: { $lt: new Date(Date.now() - olderThanHours * 3600000) },
  }).select('_id');
  if (stale.length) await deleteAssets(stale.map((asset) => asset._id));
  return stale.length;
}
