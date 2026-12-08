import { env } from '../../config/env.js';

export const assetUrl = (id, variant) => `${env.API_PUBLIC_URL}/api/v1/files/${id}/${variant}`;

/** Turns a populated FileAsset into what the frontends need. */
export function serializeAsset(asset) {
  if (!asset?.files?.length) return null;

  const id = String(asset._id);
  if (asset.kind === 'document') {
    return {
      id,
      kind: 'document',
      name: asset.originalName,
      size: asset.size,
      driver: asset.driver,
      uploadedAt: asset.createdAt,
    };
  }

  const widths = new Map();
  for (const file of asset.files) widths.set(file.width, file.variant);
  const largest = asset.files.at(-1);

  return {
    id,
    kind: 'image',
    driver: asset.driver,
    url: assetUrl(id, 'lg'),
    thumb: assetUrl(id, 'sm'),
    srcSet: [...widths].map(([width, variant]) => `${assetUrl(id, variant)} ${width}w`).join(', '),
    width: largest.width,
    height: largest.height,
    blur: asset.blur,
  };
}
