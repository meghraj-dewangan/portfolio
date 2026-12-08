import { mailProvider } from '../../services/mail.service.js';
import { storageStatus } from '../../services/storageHealth.js';
import { pdfFileName } from '../../utils/text.js';
import {
  Certificate,
  Education,
  Experience,
  Service,
  Skill,
  SocialLink,
  Testimonial,
} from '../content/content.models.js';
import { Message, serializeMessage } from '../messages/message.model.js';
import { getProfileDoc } from '../profile/profile.model.js';
import { Resume } from '../profile/resume.model.js';
import { Project } from '../projects/project.model.js';
import { dailySeries } from '../stats/stats.js';
import { serializeAsset } from '../uploads/asset.serializer.js';

// two periods of the longest range on screen, so each can be compared with the one before
const SERIES_DAYS = 60;

const CONTENT = {
  skills: Skill,
  experiences: Experience,
  education: Education,
  services: Service,
  certificates: Certificate,
  testimonials: Testimonial,
  socialLinks: SocialLink,
  resumes: Resume,
};

async function contentCounts() {
  const entries = Object.entries(CONTENT).map(async ([key, Model]) => [key, await Model.countDocuments()]);
  return Object.fromEntries(await Promise.all(entries));
}

/** The file name visitors get right now, or null when no resume is shown. */
async function liveResumeName(profile) {
  if (!profile.resume) return null;
  const saved = await Resume.findOne({ file: profile.resume }).select('title').lean();
  return pdfFileName(saved?.title);
}

export async function dashboardData() {
  const [projects, published, views, messages, unread, content, recent, top, profile, series, storage] =
    await Promise.all([
      Project.countDocuments(),
      Project.countDocuments({ status: 'published' }),
      Project.aggregate([{ $group: { _id: null, total: { $sum: '$views' } } }]),
      Message.countDocuments(),
      Message.countDocuments({ isRead: false }),
      contentCounts(),
      Message.find().sort({ createdAt: -1 }).limit(5),
      Project.find().sort({ views: -1, order: 1 }).limit(5).populate('cover'),
      getProfileDoc(),
      dailySeries(SERIES_DAYS),
      storageStatus(),
    ]);

  return {
    totals: {
      projects,
      published,
      drafts: projects - published,
      projectViews: views[0]?.total ?? 0,
      resumeDownloads: profile.resumeDownloads,
      messages,
      unread,
      skills: content.skills,
    },
    content,
    liveResume: await liveResumeName(profile),
    emailOn: Boolean(mailProvider()),
    series,
    recentMessages: recent.map(serializeMessage),
    topProjects: top.map((item) => ({
      id: item.id,
      title: item.title,
      views: item.views,
      status: item.status,
      cover: serializeAsset(item.cover),
    })),
    setup: {
      name: Boolean(profile.name),
      avatar: Boolean(profile.avatar),
      resume: Boolean(profile.resume),
      project: published > 0,
    },
    storage,
  };
}
