import { z } from 'zod';
import { assetRef, optionalText, stringList } from '../../utils/validators.js';
import { serializeAsset } from '../uploads/asset.serializer.js';
import { assertAssets, attachAssets, syncAssets } from '../uploads/asset.service.js';
import { getProfileDoc } from './profile.model.js';
import { syncFromProfileAsset } from './resume.service.js';

export const profileSchema = z.object({
  name: optionalText(100),
  headline: optionalText(160),
  roles: stringList(10, 60),
  intro: optionalText(500),
  about: z.string().max(10000).optional(),
  location: optionalText(120),
  email: z.union([z.literal(''), z.email('Enter a valid email address')]).optional(),
  phone: optionalText(30),
  available: z.boolean().optional(),
  availabilityLabel: optionalText(60),
  stats: z
    .array(z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(20) }))
    .max(6)
    .optional(),
  avatar: assetRef,
  aboutImage: assetRef,
  resume: assetRef,
});

const FIELDS = [
  'name', 'headline', 'roles', 'intro', 'about', 'location', 'email', 'phone',
  'available', 'availabilityLabel', 'stats',
];

export async function serializeProfile(doc) {
  await doc.populate(['avatar', 'aboutImage', 'resume']);
  return {
    ...Object.fromEntries(FIELDS.map((field) => [field, doc[field]])),
    stats: doc.stats.map(({ label, value }) => ({ label, value })),
    avatar: serializeAsset(doc.avatar),
    aboutImage: serializeAsset(doc.aboutImage),
    resume: serializeAsset(doc.resume),
  };
}

export const readProfile = async () => serializeProfile(await getProfileDoc());

/** `data` must already have passed `profileSchema`. */
export async function updateProfile(data) {
  const profile = await getProfileDoc();
  const { avatar, aboutImage, resume } = data;
  await assertAssets([avatar, aboutImage]);
  await assertAssets([resume], 'document');

  const before = { avatar: profile.avatar, aboutImage: profile.aboutImage };
  profile.set(data);
  await profile.save();

  await syncAssets({
    before: [before.avatar, before.aboutImage],
    after: [profile.avatar, profile.aboutImage],
    category: 'profile',
  });
  if (resume !== undefined) {
    if (profile.resume) await attachAssets([profile.resume], 'resume');
    await syncFromProfileAsset(profile.resume);
  }

  return serializeProfile(profile);
}
