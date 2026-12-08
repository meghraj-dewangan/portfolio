import { Router } from 'express';
import { VIEW_MILESTONES } from '../../config/constants.js';
import { contactLimiter, viewLimiter } from '../../middlewares/security.js';
import { validate } from '../../middlewares/validate.js';
import { readFileCached } from '../../storage/index.js';
import { notFound } from '../../utils/ApiError.js';
import { zonedDate, zonedTime } from '../../utils/dates.js';
import { pdfFileName } from '../../utils/text.js';
import { sortOrder } from '../content/crud.router.js';
import { contactSchema, receiveContact } from '../messages/contact.service.js';
import { notifyGrouped } from '../notifications/notification.service.js';
import { getProfileDoc, Profile } from '../profile/profile.model.js';
import { Resume } from '../profile/resume.model.js';
import { Project } from '../projects/project.model.js';
import { listProjects, serializeProject } from '../projects/project.service.js';
import { bumpStat } from '../stats/stats.js';
import { getPortfolio } from './portfolio.service.js';

const router = Router();

// always revalidate (cheap 304 via ETag) so admin changes show up immediately
const revalidate = (res) => res.set('Cache-Control', 'no-cache');
const published = { status: 'published' };

function describeUserAgent(ua = '') {
  if (!ua) return 'Unknown device';
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

  let os = '';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return os ? `${browser} on ${os}` : browser;
}

router.get('/portfolio', async (_req, res) => {
  revalidate(res);
  res.json({ success: true, data: await getPortfolio() });
});

router.get('/projects', async (_req, res) => {
  revalidate(res);
  const projects = await listProjects(published);
  res.json({ success: true, data: projects.map((item) => serializeProject(item, { full: false })) });
});

router.get('/projects/:slug', async (req, res) => {
  const project = await Project.findOne({ ...published, slug: req.params.slug })
    .populate('cover')
    .populate('gallery');
  if (!project) throw notFound('Project');

  const order = await Project.find(published).sort(sortOrder).select('title slug');
  const index = order.findIndex((item) => item.id === project.id);
  const neighbour = (offset) => {
    if (order.length < 2) return null;
    const item = order[(index + offset + order.length) % order.length];
    return { title: item.title, slug: item.slug };
  };

  revalidate(res);
  res.json({
    success: true,
    data: { ...serializeProject(project), previous: neighbour(-1), next: neighbour(1) },
  });
});

router.post('/projects/:slug/view', viewLimiter, async (req, res) => {
  const project = await Project.findOneAndUpdate(
    { ...published, slug: req.params.slug },
    { $inc: { views: 1 } },
    { returnDocument: 'after', timestamps: false },
  );
  if (!project) throw notFound('Project');
  await bumpStat('projectViews');

  if (VIEW_MILESTONES.includes(project.views)) {
    await notifyGrouped({
      groupKey: `views:${project.id}:${project.views}`,
      type: 'views',
      title: `${project.title} reached ${project.views} views`,
      body: 'Your project is getting attention.',
      link: `/projects/${project.id}`,
    });
  }
  res.json({ success: true });
});

router.post('/contact', contactLimiter, validate(contactSchema), async (req, res) => {
  await receiveContact(req.body);
  res.status(201).json({ success: true, message: 'Thanks! Your message has been sent.' });
});

router.get('/resume/download', async (req, res) => {
  const profile = await (await getProfileDoc()).populate('resume');
  const asset = profile.resume;
  if (!asset) throw notFound('Resume');

  const [buffer, saved] = await Promise.all([
    readFileCached(asset.driver, asset.files[0].key),
    Resume.findOne({ file: asset._id }).select('title').lean(),
  ]);
  // the name given in the admin panel is the name the visitor's file gets
  const title = saved?.title || asset.originalName?.replace(/\.pdf$/i, '') || 'Resume';

  // count first so the numbers are right by the time the download finishes.
  // ?preview=1 is the admin panel checking the file, which is not a real download
  if (req.method === 'GET' && !req.query.preview) {
    await Promise.all([
      Profile.updateOne({ _id: profile._id }, { $inc: { resumeDownloads: 1 } }),
      bumpStat('resumeDownloads'),
    ]);
    const today = zonedDate();
    const deviceLabel = describeUserAgent(req.get('user-agent'));
    await notifyGrouped({
      groupKey: `resume:${today.iso}`,
      type: 'resume',
      title: (count) =>
        count === 1 ? 'Your resume was downloaded' : `Your resume was downloaded ${count} times today`,
      body: `Resume: ${title} · ${deviceLabel} · ${today.iso} at ${zonedTime()}`,
      link: '/resume',
    });
  }

  res.set({ 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  res.attachment(pdfFileName(title));
  res.type('application/pdf').send(buffer);
});

export default router;
