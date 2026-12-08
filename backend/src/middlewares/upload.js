import multer from 'multer';
import { maxFileBytes } from '../config/runtime.js';

/** Files are held in memory, checked and processed, then handed to the storage driver. */
export function singleFile(req, res, next) {
  // built per request: the size limit can be changed from the admin panel
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxFileBytes(), files: 1, fields: 10 },
  }).single('file')(req, res, next);
}
