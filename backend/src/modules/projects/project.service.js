import { notFound } from '../../utils/ApiError.js';
import { escapeRegex, slugify } from '../../utils/text.js';
import { nextOrder, sortOrder } from '../content/crud.router.js';
import { serializeAsset } from '../uploads/asset.serializer.js';
import { assertAssets, deleteAssets, syncAssets } from '../uploads/asset.service.js';
import { Project } from './project.model.js';

const assetIds = (project) => [project.cover, ...(project.gallery ?? [])];

export function serializeProject(doc, { full = true, admin = false } = {}) {
  const base = {
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    summary: doc.summary,
    category: doc.category,
    techStack: doc.techStack,
    cover: serializeAsset(doc.cover),
    liveUrl: doc.liveUrl ?? '',
    githubUrl: doc.githubUrl ?? '',
    featured: doc.featured,
  };
  if (admin) {
    Object.assign(base, {
      status: doc.status,
      order: doc.order,
      views: doc.views,
      updatedAt: doc.updatedAt,
    });
  }
  if (full) {
    Object.assign(base, {
      description: doc.description,
      features: doc.features,
      gallery: (doc.gallery ?? []).map(serializeAsset).filter(Boolean),
      client: doc.client ?? '',
      role: doc.role ?? '',
      completedAt: doc.completedAt,
    });
  }
  return base;
}

async function uniqueSlug(value, excludeId) {
  const base = slugify(value, 'project');
  const taken = new Set(
    (
      await Project.find({
        slug: new RegExp(`^${escapeRegex(base)}(-\\d+)?$`),
        ...(excludeId ? { _id: { $ne: excludeId } } : {}),
      }).select('slug')
    ).map((item) => item.slug),
  );
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

const withAssets = (query) => query.populate('cover').populate('gallery');

export async function getProject(id) {
  const project = await withAssets(Project.findById(id));
  if (!project) throw notFound('Project');
  return project;
}

export const listProjects = (filter = {}) =>
  Project.find(filter).sort(sortOrder).populate('cover');

export async function createProject(data) {
  await assertAssets([data.cover, ...(data.gallery ?? [])]);
  const project = await Project.create({
    ...data,
    slug: await uniqueSlug(data.slug || data.title),
    order: await nextOrder(Project),
  });
  await syncAssets({ after: assetIds(project), category: 'projects', itemName: project.title });
  return getProject(project._id);
}

export async function updateProject(id, data) {
  const project = await Project.findById(id);
  if (!project) throw notFound('Project');
  await assertAssets([data.cover, ...(data.gallery ?? [])]);

  const before = assetIds(project).map((item) => item && String(item));
  const { slug, ...fields } = data;
  project.set(fields);
  // the public link only changes when the slug itself is edited
  if (slug && slug !== project.slug) project.slug = await uniqueSlug(slug, project._id);
  project.isSample = false;
  await project.save();

  await syncAssets({ before, after: assetIds(project), category: 'projects', itemName: project.title });
  return getProject(project._id);
}

export async function deleteProject(id) {
  const project = await Project.findByIdAndDelete(id);
  if (!project) throw notFound('Project');
  await deleteAssets(assetIds(project));
}
