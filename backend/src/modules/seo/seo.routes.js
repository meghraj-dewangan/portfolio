import { Router } from 'express';
import { env } from '../../config/env.js';
import { notFound } from '../../utils/ApiError.js';
import { escapeHtml } from '../../utils/text.js';
import { Project } from '../projects/project.model.js';
import { getSettingsDoc, siteNameOf } from '../settings/settings.model.js';
import { assetUrl } from '../uploads/asset.serializer.js';

const router = Router();

router.get('/sitemap.xml', async (_req, res) => {
  const projects = await Project.find({ status: 'published' }).select('slug updatedAt').lean();
  const entry = (path, date) =>
    `<url><loc>${escapeHtml(env.CLIENT_URL + path)}</loc>${date ? `<lastmod>${date.toISOString()}</lastmod>` : ''}</url>`;

  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[
      entry('/'),
      entry('/projects'),
      ...projects.map((item) => entry(`/projects/${item.slug}`, item.updatedAt)),
    ].join('')}</urlset>`,
  );
});

router.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send('User-agent: *\nDisallow: /api/\n');
});

/** Social apps do not run JavaScript, so they get this page with the preview tags. */
router.get('/share/projects/:slug', async (req, res) => {
  const project = await Project.findOne({ status: 'published', slug: req.params.slug }).lean();
  if (!project) throw notFound('Project');
  const settings = await getSettingsDoc();

  const pageUrl = `${env.CLIENT_URL}/projects/${project.slug}`;
  const image = project.cover ?? settings.seo?.ogImage;
  const tags = {
    'og:type': 'article',
    'og:site_name': siteNameOf(settings),
    'og:title': project.title,
    'og:description': project.summary,
    'og:url': pageUrl,
    ...(image ? { 'og:image': assetUrl(image, 'og.jpg'), 'twitter:card': 'summary_large_image' } : {}),
  };

  res.set('Cache-Control', 'public, max-age=300').type('html').send(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(project.title)}</title>
<meta name="description" content="${escapeHtml(project.summary)}">
${Object.entries(tags)
  .map(([key, value]) => `<meta property="${key}" content="${escapeHtml(value)}">`)
  .join('\n')}
</head><body><h1>${escapeHtml(project.title)}</h1><p>${escapeHtml(project.summary)}</p>
<a href="${escapeHtml(pageUrl)}">View project</a></body></html>`,
  );
});

export default router;
