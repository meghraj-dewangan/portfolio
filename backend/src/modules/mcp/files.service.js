/** Finding, reading and adding uploaded files on behalf of connected AI apps. */
import sharp from 'sharp';
import { UPLOAD_CATEGORIES } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { maxFileBytes } from '../../config/runtime.js';
import { readFileCached } from '../../storage/index.js';
import { ApiError, notFound } from '../../utils/ApiError.js';
import { pdfFileName, slugify } from '../../utils/text.js';
import { Certificate, Service, Testimonial } from '../content/content.models.js';
import { sha256 } from '../auth/auth.service.js';
import { Profile } from '../profile/profile.model.js';
import { Resume } from '../profile/resume.model.js';
import { Project } from '../projects/project.model.js';
import { Settings } from '../settings/settings.model.js';
import { assetUrl } from '../uploads/asset.serializer.js';
import { createAsset, deleteAssets } from '../uploads/asset.service.js';
import { FileAsset } from '../uploads/fileAsset.model.js';
import { McpLink } from './mcp.model.js';
import { secret } from './oauth.service.js';
import { remote } from './remoteFetch.js';

export { UPLOAD_CATEGORIES };

const LINK_MS = 10 * 60 * 1000;
const PDF_TEXT_LIMIT = 40_000;

/** file id -> the places that use it */
async function usage() {
  const places = new Map();
  const add = (id, where) => {
    if (!id) return;
    const key = String(id);
    places.set(key, [...(places.get(key) ?? []), where]);
  };
  const [profile, settings, projects, services, certificates, testimonials, resumes] = await Promise.all([
    Profile.findOne({ key: 'main' }).lean(),
    Settings.findOne({ key: 'main' }).lean(),
    Project.find().select('title cover gallery').lean(),
    Service.find().select('title image').lean(),
    Certificate.find().select('title image').lean(),
    Testimonial.find().select('name avatar').lean(),
    Resume.find().select('title file active').lean(),
  ]);
  add(profile?.avatar, 'profile photo');
  add(profile?.aboutImage, 'about section image');
  add(settings?.logo, 'site logo');
  add(settings?.favicon, 'favicon');
  add(settings?.seo?.ogImage, 'social share image');
  for (const item of projects) {
    add(item.cover, `cover of project "${item.title}"`);
    for (const id of item.gallery ?? []) add(id, `gallery of project "${item.title}"`);
  }
  for (const item of services) add(item.image, `service "${item.title}"`);
  for (const item of certificates) add(item.image, `certificate "${item.title}"`);
  for (const item of testimonials) add(item.avatar, `testimonial from "${item.name}"`);
  for (const item of resumes) add(item.file, `resume "${item.title}"${item.active ? ' (live on the site)' : ''}`);
  return { places, resumes };
}

function describe(asset, { places, resumes }) {
  const id = String(asset._id);
  const resume = resumes.find((item) => String(item.file) === id);
  const largest = asset.files.at(-1);
  return {
    fileId: id,
    kind: asset.kind === 'document' ? 'pdf' : 'image',
    category: asset.category,
    name: resume ? pdfFileName(resume.title) : asset.originalName || `${asset.category}-file`,
    sizeBytes: asset.kind === 'document' ? asset.size : largest?.size,
    ...(asset.kind === 'image'
      ? { width: largest?.width, height: largest?.height, publicUrl: assetUrl(id, 'lg') }
      : {}),
    storedIn: asset.driver === 'drive' ? 'Google Drive' : 'local folder',
    uploadedAt: asset.createdAt,
    usedBy: places.get(id) ?? [],
  };
}

export async function listFiles({ kind, category, page = 1, limit = 50 } = {}) {
  const filter = {};
  if (kind) filter.kind = kind === 'pdf' ? 'document' : 'image';
  if (category) filter.category = category;
  const [assets, total, used] = await Promise.all([
    FileAsset.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    FileAsset.countDocuments(filter),
    usage(),
  ]);
  return { total, page, pages: Math.ceil(total / limit) || 1, files: assets.map((item) => describe(item, used)) };
}

async function findAsset(id) {
  const asset = await FileAsset.findById(id).lean();
  if (!asset?.files?.length) throw notFound('File');
  return asset;
}

export async function getFile(id) {
  return describe(await findAsset(id), await usage());
}

export async function readImage(id, size = 'md') {
  const asset = await findAsset(id);
  if (asset.kind !== 'image') throw new ApiError(422, 'That file is not an image. Use read_pdf for a PDF.');
  const file = asset.files.find((item) => item.variant === size) ?? asset.files.at(-1);
  return readFileCached(asset.driver, file.key);
}

export async function readPdfText(id) {
  const asset = await findAsset(id);
  if (asset.kind !== 'document') throw new ApiError(422, 'That file is not a PDF. Use view_image for an image.');
  const buffer = await readFileCached(asset.driver, asset.files[0].key);
  const { extractText, getDocumentProxy } = await import('unpdf');
  let result;
  try {
    // a copy: the PDF reader takes ownership of the bytes it is given
    result = await extractText(await getDocumentProxy(new Uint8Array(buffer)), { mergePages: true });
  } catch {
    throw new ApiError(422, 'This PDF could not be read. It may be damaged or password protected.');
  }
  const text = String(result.text ?? '').trim();
  return {
    pages: result.totalPages,
    truncated: text.length > PDF_TEXT_LIMIT,
    text: text.slice(0, PDF_TEXT_LIMIT),
    note: text ? undefined : 'No text found: this is probably a scanned PDF (pictures of pages).',
  };
}

async function newLink(kind, grantId, data) {
  const token = secret();
  const expiresAt = new Date(Date.now() + LINK_MS);
  await McpLink.create({ hash: sha256(token), kind, grant: grantId, data, expiresAt });
  return { url: `${env.API_PUBLIC_URL}/mcp/files/${token}`, expiresAt };
}

export async function downloadLink(id, format, grantId) {
  const asset = await findAsset(id);
  if (asset.kind === 'document' && format !== 'original') {
    throw new ApiError(422, 'A PDF can only be downloaded as it is');
  }
  const { filename } = await downloadable(asset, format);
  return { ...(await newLink('download', grantId, { fileId: String(asset._id), format })), filename };
}

/** What a download link serves: name, type and a function returning the bytes. */
export async function downloadable(assetOrId, format = 'original') {
  const asset = assetOrId.files ? assetOrId : await findAsset(assetOrId);
  const source = asset.kind === 'document' ? asset.files[0] : asset.files.at(-1);
  const bytes = () => readFileCached(asset.driver, source.key);

  if (asset.kind === 'document') {
    const resume = await Resume.findOne({ file: asset._id }).select('title').lean();
    const filename = pdfFileName(resume?.title ?? asset.originalName);
    return { filename, type: 'application/pdf', bytes };
  }

  const stem = slugify(String(asset.originalName ?? '').replace(/\.[a-z0-9]+$/i, ''), asset.category);
  // uploads are stored as WebP; other formats are made on the way out
  if (format === 'jpg') {
    return {
      filename: `${stem}.jpg`,
      type: 'image/jpeg',
      bytes: async () => sharp(await bytes()).flatten({ background: '#ffffff' }).jpeg({ quality: 92 }).toBuffer(),
    };
  }
  if (format === 'png') {
    return { filename: `${stem}.png`, type: 'image/png', bytes: async () => sharp(await bytes()).png().toBuffer() };
  }
  return { filename: `${stem}.webp`, type: 'image/webp', bytes };
}

export const uploadLink = (options, grantId) => newLink('upload', grantId, options);

export async function saveUpload({ buffer, filename, category, itemName, role, adminId }) {
  if (!buffer?.length) throw new ApiError(400, 'The file is empty');
  if (buffer.length > maxFileBytes()) throw new ApiError(413, 'That file is larger than the upload limit');
  const asset = await createAsset({
    file: { buffer, originalname: filename, size: buffer.length },
    category,
    itemName,
    role,
    adminId,
  });
  return {
    ...describe(asset.toObject(), { places: new Map(), resumes: [] }),
    next: 'Attach this fileId to a record within 24 hours, otherwise it is removed automatically.',
  };
}

/** Takes the file from exactly one of: a chat attachment, a web address or base64 text. */
export async function readSource({ file, url, base64, filename }) {
  const given = [file, url, base64].filter(Boolean);
  if (given.length !== 1) throw new ApiError(422, 'Give exactly one of: file, url or base64');

  if (base64) {
    const clean = base64.replace(/^data:[^,]*,/, '').replace(/\s/g, '');
    if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(clean)) throw new ApiError(422, 'base64 is not valid');
    return { buffer: Buffer.from(clean, 'base64'), filename };
  }
  const address = file ? file.download_url : url;
  const buffer = await remote.fetch(address, maxFileBytes());
  const fromAddress = () => {
    try {
      return decodeURIComponent(new URL(address).pathname.split('/').pop() || '');
    } catch {
      return '';
    }
  };
  return { buffer, filename: filename || file?.file_name || fromAddress() || undefined };
}

/**
 * A file belongs to one record, and is deleted with it. `own` is what this
 * record already holds; anything else must not be in use yet.
 */
export async function assertFilesFree(ids, own = []) {
  const mine = new Set(own.filter(Boolean).map(String));
  const others = ids.filter((id) => /^[a-f\d]{24}$/i.test(id ?? '') && !mine.has(String(id)));
  if (others.length && (await FileAsset.exists({ _id: { $in: others }, attached: true }))) {
    throw new ApiError(409, 'That file already belongs to another record. Upload a new copy for this one.');
  }
}

export async function removeUnusedFile(id) {
  const asset = await findAsset(id);
  const { places } = await usage();
  const used = places.get(String(asset._id));
  if (used || asset.attached) {
    throw new ApiError(409, `This file is in use${used ? ` (${used.join(', ')})` : ''}. Remove it from that record first.`);
  }
  await deleteAssets([asset._id]);
  return { deleted: String(asset._id) };
}
