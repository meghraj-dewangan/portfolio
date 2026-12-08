import { z } from 'zod';
import { DEFAULT_SECTIONS } from '../../config/constants.js';
import { assetRef, optionalText } from '../../utils/validators.js';
import { serializeAsset } from '../uploads/asset.serializer.js';
import { assertAssets, syncAssets } from '../uploads/asset.service.js';
import { getSettingsDoc, mergeSections, siteNameOf } from './settings.model.js';

export const settingsSchema = z.object({
  siteName: optionalText(60),
  logo: assetRef,
  favicon: assetRef,
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #14b8a6').optional(),
  defaultTheme: z.enum(['system', 'light', 'dark']).optional(),
  footerText: optionalText(300),
  contactNote: optionalText(400),
  seo: z
    .object({
      title: optionalText(70),
      description: optionalText(200),
      keywords: optionalText(300),
      ogImage: assetRef,
    })
    .optional(),
  sections: z
    .array(
      z.object({
        key: z.enum(DEFAULT_SECTIONS.map((item) => item.key)),
        title: z.string().trim().max(60),
        subtitle: z.string().trim().max(120),
        visible: z.boolean(),
      }),
    )
    .max(DEFAULT_SECTIONS.length)
    .optional(),
});

export async function serializeSettings(doc) {
  await doc.populate(['logo', 'favicon', 'seo.ogImage']);
  return {
    siteName: doc.siteName,
    effectiveSiteName: siteNameOf(doc),
    logo: serializeAsset(doc.logo),
    favicon: serializeAsset(doc.favicon),
    accentColor: doc.accentColor,
    defaultTheme: doc.defaultTheme,
    footerText: doc.footerText,
    contactNote: doc.contactNote,
    seo: {
      title: doc.seo?.title ?? '',
      description: doc.seo?.description ?? '',
      keywords: doc.seo?.keywords ?? '',
      ogImage: serializeAsset(doc.seo?.ogImage),
    },
    sections: mergeSections(doc.sections),
  };
}

const images = (doc) => [doc.logo, doc.favicon, doc.seo?.ogImage];

/** `data` must already have passed `settingsSchema`. Returns the saved document. */
export async function updateSettings(data) {
  const settings = await getSettingsDoc();
  const { seo, ...fields } = data;
  await assertAssets([fields.logo, fields.favicon, seo?.ogImage]);

  const before = images(settings);
  settings.set(fields);
  // set nested keys one by one so a partial update keeps the others
  for (const [key, value] of Object.entries(seo ?? {})) settings.set(`seo.${key}`, value);
  await settings.save();
  await syncAssets({ before, after: images(settings), category: 'settings' });
  return settings;
}
