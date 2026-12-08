/**
 * Adds demo content so the site is not empty on first run.
 *   npm run seed              add sample content (only into empty sections)
 *   npm run seed -- --clear   remove sample content you have not edited
 */
import { connectDB, disconnectDB } from '../config/db.js';
import {
  Certificate,
  Education,
  Experience,
  Service,
  SocialLink,
  Skill,
  Testimonial,
} from '../modules/content/content.models.js';
import { getProfileDoc } from '../modules/profile/profile.model.js';
import { Project } from '../modules/projects/project.model.js';
import { attachAssets, createAsset, deleteAssets } from '../modules/uploads/asset.service.js';
import { bootstrap } from './bootstrap.js';
import { appScreen, certificateArt } from './sampleImages.js';
import { sample } from './sampleData.js';

async function image(buffer, category, itemName, role) {
  const asset = await createAsset({
    file: { buffer, originalname: `${role}.png`, size: buffer.length },
    category,
    itemName,
    role,
  });
  await attachAssets([asset._id], category, itemName);
  return asset._id;
}

// looks for a real document; collection counters can be wrong after a crash
const isEmpty = async (model) => !(await model.exists({}));

async function addList(model, items, label) {
  if (!(await isEmpty(model))) return console.log(`- ${label}: already has data, skipped`);
  await model.insertMany(items.map((item, order) => ({ ...item, order, isSample: true })));
  console.log(`+ ${label}: ${items.length}`);
}

async function seed() {
  const profile = await getProfileDoc();
  if (!profile.name) {
    profile.set(sample.profile);
    await profile.save();
    console.log('+ profile placeholder');
  }

  await addList(Skill, sample.skills, 'skills');
  await addList(Experience, sample.experiences, 'experience');
  await addList(Education, sample.education, 'education');
  await addList(Service, sample.services, 'services');
  await addList(Testimonial, sample.testimonials, 'testimonials');
  await addList(SocialLink, sample.social, 'social links');

  if (await isEmpty(Certificate)) {
    const items = [];
    for (const { colors, ...item } of sample.certificates) {
      items.push({
        ...item,
        image: await image(await certificateArt(colors), 'certificates', item.title, 'certificate'),
      });
    }
    await addList(Certificate, items, 'certificates');
  }

  if (await isEmpty(Project)) {
    const items = [];
    for (const [index, { colors, slug, ...item }] of sample.projects.entries()) {
      const cover = await image(await appScreen(colors, index), 'projects', item.title, 'cover');
      const gallery = [];
      if (index === 0) {
        for (const layout of [1, 2]) {
          gallery.push(await image(await appScreen(colors, layout), 'projects', item.title, 'gallery'));
        }
      }
      items.push({ ...item, slug, cover, gallery, status: 'published' });
    }
    await addList(Project, items, 'projects');
  }
}

async function clear() {
  const projects = await Project.find({ isSample: true });
  await deleteAssets(projects.flatMap((item) => [item.cover, ...item.gallery]));
  const certificates = await Certificate.find({ isSample: true });
  await deleteAssets(certificates.map((item) => item.image));

  for (const model of [Project, Skill, Experience, Education, Service, Certificate, Testimonial, SocialLink]) {
    const { deletedCount } = await model.deleteMany({ isSample: true });
    console.log(`- ${model.modelName}: removed ${deletedCount}`);
  }
  console.log('Profile and settings were left as they are; edit them in the admin panel.');
}

async function main() {
  await connectDB();
  await bootstrap();
  await (process.argv.includes('--clear') ? clear() : seed());
  await disconnectDB();
  console.log('Done.');
  process.exit(0);
}

main().catch(async (error) => {
  console.error('Seeding failed:', error.message);
  console.error('Check that MongoDB is running and MONGODB_URI in backend/.env is correct.');
  await disconnectDB().catch(() => {});
  process.exit(1);
});
