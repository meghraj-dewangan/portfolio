import { Router } from 'express';
import sharp from 'sharp';
import { readFileCached } from '../../storage/index.js';
import { notFound } from '../../utils/ApiError.js';
import { FileAsset } from './fileAsset.model.js';

/** Public image delivery. A new upload gets a new id, so responses can be cached forever. */
const router = Router();

router.get('/:id/:variant', async (req, res) => {
  const { id, variant } = req.params;
  if (!/^[a-f\d]{24}$/i.test(id)) throw notFound('File');

  const asset = await FileAsset.findById(id).lean();
  if (!asset || asset.kind !== 'image') throw notFound('File');

  // og.jpg is a 1200x630 JPEG for social previews, which do not all accept WebP
  const social = variant === 'og.jpg';
  const file = social ? asset.files.at(-1) : asset.files.find((item) => item.variant === variant);
  if (!file) throw notFound('File');

  res.set({
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    ETag: `"${id}-${variant}"`,
  });
  if (req.fresh) return res.status(304).end();

  try {
    let buffer = await readFileCached(asset.driver, file.key);
    if (social) {
      buffer = await sharp(buffer).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 84 }).toBuffer();
    }
    res.type(social ? 'image/jpeg' : 'image/webp').send(buffer);
  } catch (error) {
    res.set('Cache-Control', 'no-store');
    res.removeHeader('ETag');
    if (error.code === 'ENOENT') throw notFound('File');
    throw error;
  }
});

export default router;
