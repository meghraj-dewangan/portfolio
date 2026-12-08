import { readFileCached } from '../../storage/index.js';
import { notFound } from '../../utils/ApiError.js';
import { pdfFileName } from '../../utils/text.js';
import { nextOrder, sortOrder } from '../content/crud.router.js';
import { serializeAsset } from '../uploads/asset.serializer.js';
import { assertAssets, attachAssets, deleteAssets } from '../uploads/asset.service.js';
import { getProfileDoc, Profile } from './profile.model.js';
import { Resume } from './resume.model.js';

export function serializeResume(doc) {
  return {
    id: String(doc._id),
    title: doc.title,
    downloadName: pdfFileName(doc.title),
    active: Boolean(doc.active),
    order: doc.order,
    file: serializeAsset(doc.file),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Keeps Profile.resume pointing at the single active resume (or null if all are off). */
export async function syncProfileResume() {
  const active = await Resume.findOne({ active: true }).select('file');
  await Profile.findOneAndUpdate(
    { key: 'main' },
    { $set: { resume: active?.file ?? null } },
    { upsert: true },
  );
}

/** Ensures an existing legacy Profile.resume is represented in the Resume collection. */
async function migrateLegacyProfileResume() {
  const count = await Resume.countDocuments();
  if (count > 0) return;

  const profile = await getProfileDoc();
  if (!profile.resume) return;

  await profile.populate('resume');
  if (!profile.resume) return;

  const baseName = profile.resume.originalName?.replace(/\.pdf$/i, '') || 'Resume';
  await Resume.create({
    title: baseName.slice(0, 120),
    file: profile.resume._id,
    active: true,
    order: 0,
  });
}

export async function listResumes() {
  await migrateLegacyProfileResume();
  return Resume.find().sort(sortOrder).populate('file');
}

export async function createResume({ title, file, active }) {
  await migrateLegacyProfileResume();
  await assertAssets([file], 'document');

  const hasActive = Boolean(await Resume.exists({ active: true }));
  const shouldActivate = active !== undefined ? active : !hasActive;

  if (shouldActivate) {
    await Resume.updateMany({ active: true }, { $set: { active: false } });
  }

  const doc = await Resume.create({
    title,
    file,
    active: shouldActivate,
    order: await nextOrder(Resume),
  });

  await attachAssets([file], 'resume', title);
  await syncProfileResume();
  return Resume.findById(doc._id).populate('file');
}

export async function updateResume(id, { title, active }) {
  const doc = await Resume.findById(id);
  if (!doc) throw notFound('Resume');

  if (active === true) {
    await Resume.updateMany({ _id: { $ne: doc._id }, active: true }, { $set: { active: false } });
    doc.active = true;
  } else if (active === false) {
    doc.active = false;
  }

  if (title !== undefined) doc.title = title;
  await doc.save();

  if (title !== undefined) {
    await attachAssets([doc.file], 'resume', doc.title);
  }
  await syncProfileResume();
  return Resume.findById(doc._id).populate('file');
}

export async function deleteResume(id) {
  const doc = await Resume.findByIdAndDelete(id);
  if (!doc) throw notFound('Resume');
  await deleteAssets([doc.file]);
  await syncProfileResume();
}

export async function getResumeDownload(id) {
  const doc = await Resume.findById(id).populate('file');
  if (!doc?.file?.files?.length) throw notFound('Resume');
  const buffer = await readFileCached(doc.file.driver, doc.file.files[0].key);
  return { buffer, filename: pdfFileName(doc.title) };
}

/** Syncs the Resume collection when Profile.resume is updated directly via /admin/profile. */
export async function syncFromProfileAsset(assetId) {
  if (!assetId) {
    await Resume.updateMany({ active: true }, { $set: { active: false } });
    return;
  }

  await Resume.updateMany({ active: true }, { $set: { active: false } });
  const existing = await Resume.findOne({ file: assetId });
  if (existing) {
    existing.active = true;
    await existing.save();
    return;
  }

  const profile = await Profile.findOne({ key: 'main' }).populate('resume');
  const title = profile?.resume?.originalName?.replace(/\.pdf$/i, '') || 'Resume';
  await Resume.create({
    title: title.slice(0, 120),
    file: assetId,
    active: true,
    order: await nextOrder(Resume),
  });
}
