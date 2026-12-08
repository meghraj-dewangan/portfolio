import { Router } from 'express';
import { z } from 'zod';
import { UPLOAD_CATEGORIES } from '../../config/constants.js';
import { singleFile } from '../../middlewares/upload.js';
import { ensureId, parse } from '../../middlewares/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { serializeAsset } from './asset.serializer.js';
import { createAsset, deleteAssets } from './asset.service.js';
import { FileAsset } from './fileAsset.model.js';

const router = Router();
router.param('id', ensureId);

const bodySchema = z.object({
  category: z.enum(UPLOAD_CATEGORIES, { error: 'Unknown upload category' }),
  itemName: z.string().trim().max(200).optional(),
  role: z.string().trim().max(40).optional(),
});

router.post('/', singleFile, async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose a file to upload');
  const body = parse(bodySchema, req.body);
  const asset = await createAsset({ file: req.file, adminId: req.admin._id, ...body });
  res.status(201).json({ success: true, data: serializeAsset(asset) });
});

/** Discards an upload that was never saved into a record. */
router.delete('/:id', async (req, res) => {
  const asset = await FileAsset.findById(req.params.id);
  if (asset?.attached) throw new ApiError(409, 'This file is in use. Remove it from its record and save.');
  if (asset) await deleteAssets([asset._id]);
  res.json({ success: true });
});

export default router;
