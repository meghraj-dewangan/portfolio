import mongoose from 'mongoose';
import { DEFAULT_SECTIONS } from '../../config/constants.js';
import { env } from '../../config/env.js';

const { Schema } = mongoose;
const asset = { type: Schema.Types.ObjectId, ref: 'FileAsset', default: null };

const schema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    siteName: { type: String, default: '' }, // empty means "use APP_NAME"
    logo: asset,
    favicon: asset,
    accentColor: { type: String, default: '#14b8a6' },
    defaultTheme: { type: String, enum: ['system', 'light', 'dark'], default: 'system' },
    footerText: { type: String, default: '' },
    contactNote: { type: String, default: '' },
    seo: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
      keywords: { type: String, default: '' },
      ogImage: asset,
    },
    sections: [{ _id: false, key: String, title: String, subtitle: String, visible: Boolean }],
  },
  { timestamps: true },
);

export const Settings = mongoose.model('Settings', schema);

export const siteNameOf = (settings) => settings.siteName || env.APP_NAME;

/** Saved order first, then any section the app has gained since. */
export function mergeSections(saved = []) {
  const defaults = new Map(DEFAULT_SECTIONS.map((item) => [item.key, item]));
  const result = [];
  for (const { key, title, subtitle, visible } of saved) {
    if (!defaults.has(key)) continue;
    result.push({ key, title, subtitle, visible: visible !== false });
    defaults.delete(key);
  }
  for (const item of defaults.values()) result.push({ ...item, visible: true });
  return result;
}

export const getSettingsDoc = () =>
  Settings.findOneAndUpdate({ key: 'main' }, {}, { upsert: true, returnDocument: 'after' });
