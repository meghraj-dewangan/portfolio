/**
 * What can be done with a content entry. The admin panel's API and the AI tools
 * both go through here, so the rules and file handling can never differ.
 */
import { notFound } from '../../utils/ApiError.js';
import { assertAssets, deleteAssets, syncAssets } from '../uploads/asset.service.js';
import { serializeDoc } from './content.serializer.js';

export const sortOrder = { order: 1, createdAt: -1 };

export async function nextOrder(model) {
  const last = await model.findOne().sort({ order: -1 }).select('order');
  return last ? last.order + 1 : 0;
}

export async function reorder(model, ids) {
  await model.bulkWrite(
    ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { order } } })),
  );
}

const populate = ({ assetField }, query) => (assetField ? query.populate(assetField) : query);

const sync = ({ assetField, nameField, category }, doc, before) =>
  assetField &&
  syncAssets({ before: [before], after: [doc[assetField]], category, itemName: doc[nameField] });

export async function listEntries(type) {
  const docs = await populate(type, type.model.find().sort(sortOrder));
  return docs.map(serializeDoc);
}

export async function getEntry(type, id) {
  const doc = await populate(type, type.model.findById(id));
  if (!doc) throw notFound('Entry');
  return serializeDoc(doc);
}

/** `data` must already have passed `type.create`. */
export async function createEntry(type, data) {
  const { model, assetField } = type;
  if (assetField) await assertAssets([data[assetField]]);
  const doc = await model.create({ ...data, order: await nextOrder(model) });
  await sync(type, doc);
  return getEntry(type, doc._id);
}

/** `data` must already have passed `type.update`. */
export async function updateEntry(type, id, data) {
  const { model, assetField } = type;
  const doc = await model.findById(id);
  if (!doc) throw notFound('Entry');
  if (assetField) await assertAssets([data[assetField]]);

  const before = assetField ? doc[assetField] : null;
  doc.set(data);
  doc.isSample = false;
  await doc.save();
  await sync(type, doc, before);
  return getEntry(type, doc._id);
}

export async function deleteEntry({ model, assetField }, id) {
  const doc = await model.findByIdAndDelete(id);
  if (!doc) throw notFound('Entry');
  if (assetField) await deleteAssets([doc[assetField]]);
  return serializeDoc(doc);
}
