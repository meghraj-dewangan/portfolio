import { config } from '../../config/runtime.js';
import {
  Certificate,
  Education,
  Experience,
  Service,
  SocialLink,
  Skill,
  Testimonial,
} from '../content/content.models.js';
import { serializeDoc } from '../content/content.serializer.js';
import { sortOrder } from '../content/crud.router.js';
import { getProfileDoc } from '../profile/profile.model.js';
import { serializeProfile } from '../profile/profile.service.js';
import { listProjects, serializeProject } from '../projects/project.service.js';
import { getSettingsDoc } from '../settings/settings.model.js';
import { serializeSettings } from '../settings/settings.service.js';

const visible = (model, populate) => {
  const query = model.find({ visible: true }).sort(sortOrder);
  return populate ? query.populate(populate) : query;
};

// database bookkeeping the public site has no use for
const publicDoc = (doc) => {
  const { visible: _visible, order: _order, createdAt: _created, updatedAt: _updated, ...rest } = serializeDoc(doc);
  return rest;
};

/** Everything the home page needs, in one request. Hidden sections send no data. */
export async function getPortfolio() {
  const settingsDoc = await getSettingsDoc();
  const { effectiveSiteName, ...settings } = await serializeSettings(settingsDoc);
  const shown = new Set(settings.sections.filter((item) => item.visible).map((item) => item.key));
  const when = (key, load) => (shown.has(key) ? load() : Promise.resolve([]));

  const [profileDoc, social, skills, experiences, education, services, certificates, testimonials, projects] =
    await Promise.all([
      getProfileDoc(),
      visible(SocialLink),
      when('skills', () => visible(Skill)),
      when('experience', () => visible(Experience)),
      when('education', () => visible(Education)),
      when('services', () => visible(Service, 'image')),
      when('certificates', () => visible(Certificate, 'image')),
      when('testimonials', () => visible(Testimonial, 'avatar')),
      when('projects', () => listProjects({ status: 'published' })),
    ]);

  const { resume, ...profile } = await serializeProfile(profileDoc);

  return {
    settings: { ...settings, siteName: effectiveSiteName },
    profile: { ...profile, hasResume: Boolean(resume) },
    social: social.map(publicDoc),
    skills: skills.map(publicDoc),
    experiences: experiences.map(publicDoc),
    education: education.map(publicDoc),
    services: services.map(publicDoc),
    certificates: certificates.map(publicDoc),
    testimonials: testimonials.map(publicDoc),
    projects: projects.map((item) => serializeProject(item, { full: false })),
    limits: { maxFileSizeMb: config('MAX_FILE_SIZE_MB') },
  };
}
