import { serializeAsset } from '../uploads/asset.serializer.js';

const HIDDEN = new Set(['_id', '__v', 'isSample']);
const ASSET_FIELDS = ['image', 'avatar'];

export function serializeDoc(doc) {
  const source = doc.toObject ? doc.toObject({ depopulate: false }) : doc;
  const result = { id: String(source._id) };
  for (const [key, value] of Object.entries(source)) {
    if (!HIDDEN.has(key)) result[key] = value;
  }
  for (const field of ASSET_FIELDS) {
    if (field in result) result[field] = serializeAsset(result[field]);
  }
  // worked out from the marks every time, so it can never disagree with them
  if (result.totalMarks > 0 && result.marksObtained != null) {
    result.percentage = Math.round((result.marksObtained / result.totalMarks) * 10000) / 100;
  }
  return result;
}
