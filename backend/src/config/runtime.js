/**
 * Settings the owner can change from the admin panel.
 * Order of preference: saved in admin -> backend .env -> built-in default.
 * Values are cached in memory so they can be read synchronously.
 */
import { z } from 'zod';
import { AppConfig } from '../modules/integrations/appConfig.model.js';
import { logger } from '../utils/logger.js';
import { env, envKeys } from './env.js';
import { open, seal } from './secretBox.js';

const oneLine = (label, max) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(max, `${label} is too long`)
    .regex(/^[^\r\n]*$/, `${label} must be a single line`);

const token = (label, max) => oneLine(label, max).regex(/^\S+$/, `${label} must not contain spaces`);

const whole = (label, min, max) =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} cannot be more than ${max}`);

const isEmail = (value) => z.email().safeParse(value).success;

const isTimeZone = (value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const field = (group, label, schema, extra = {}) => ({ group, label, schema, ...extra });

export const FIELDS = {
  STORAGE_DRIVER: field('storage', 'Storage', z.enum(['local', 'drive'], { error: 'Choose local or Google Drive' })),
  GOOGLE_CLIENT_ID: field('storage', 'Google client ID', token('Google client ID', 300)),
  GOOGLE_CLIENT_SECRET: field('storage', 'Google client secret', token('Google client secret', 300), { secret: true }),
  GOOGLE_REFRESH_TOKEN: field('storage', 'Google refresh token', token('Google refresh token', 2048), { secret: true }),
  GOOGLE_DRIVE_ROOT_FOLDER: field(
    'storage',
    'Drive folder name',
    oneLine('Drive folder name', 80).regex(/^[^\\/]+$/, 'Drive folder name cannot contain / or \\'),
  ),

  MAIL_PROVIDER: field(
    'email',
    'Send email with',
    z.enum(['auto', 'resend', 'smtp'], { error: 'Choose automatic, SMTP or Resend' }),
  ),
  SMTP_HOST: field('email', 'SMTP server', token('SMTP server', 255)),
  SMTP_PORT: field('email', 'SMTP port', whole('SMTP port', 1, 65535), { number: true }),
  SMTP_USER: field('email', 'SMTP username', oneLine('SMTP username', 200)),
  SMTP_PASSWORD: field('email', 'SMTP password', oneLine('SMTP password', 300), { secret: true }),
  RESEND_API_KEY: field('email', 'Resend API key', token('Resend API key', 300), { secret: true }),
  MAIL_FROM: field(
    'email',
    'Sender',
    oneLine('Sender', 200).refine(
      (value) => isEmail(value.match(/^[^<>]*<([^<>]+)>$/)?.[1] ?? value),
      'Use "name@domain.com" or "Your Name <name@domain.com>"',
    ),
  ),
  CONTACT_RECEIVER_EMAIL: field(
    'email',
    'Contact messages go to',
    oneLine('Email', 200).refine(isEmail, 'Enter a valid email address'),
  ),

  MAX_FILE_SIZE_MB: field('limits', 'Upload size limit', whole('Upload size limit', 1, 25), { number: true }),
  LOGIN_MAX_ATTEMPTS: field('limits', 'Wrong password attempts', whole('Attempts', 3, 20), { number: true }),
  LOGIN_LOCK_MINUTES: field('limits', 'Account lock time', whole('Lock time', 1, 1440), { number: true }),
  RESET_TOKEN_MINUTES: field('limits', 'Reset link lifetime', whole('Reset link lifetime', 5, 120), { number: true }),
  DEFAULT_COUNTRY_CODE: field(
    'limits',
    'Default country code',
    oneLine('Country code', 5)
      .transform((value) => value.replace(/^\+/, ''))
      .refine((value) => /^[1-9]\d{0,3}$/.test(value), 'Enter a country code like 91'),
  ),
  APP_TIMEZONE: field(
    'limits',
    'Timezone',
    oneLine('Timezone', 60).refine(isTimeZone, 'Enter a timezone like Asia/Kolkata'),
  ),
};

let saved = new Map();
let unreadable = new Set();

export async function loadRuntime() {
  const doc = await AppConfig.findOne({ key: 'main' }).lean();
  const next = new Map();
  const broken = new Set();

  for (const [key, { secret }] of Object.entries(FIELDS)) {
    let value = doc?.values?.[key];
    if (value === undefined || value === null || value === '') continue;
    if (secret) {
      value = open(value, key);
      if (value === null) {
        broken.add(key);
        continue;
      }
    }
    next.set(key, value);
  }
  saved = next;
  unreadable = broken;

  if (broken.size) {
    logger.warn(
      `Saved secrets could not be decrypted (${[...broken].join(', ')}). ` +
        'The encryption key has changed: enter them again in the admin panel.',
    );
  }
}

/** True when the admin panel holds a value, readable or not. */
export const isSaved = (key) => saved.has(key) || unreadable.has(key);

/** The value in force right now. */
export const config = (key) => (saved.has(key) ? saved.get(key) : env[key]);

export const maxFileBytes = () => Math.floor(config('MAX_FILE_SIZE_MB') * 1024 * 1024);

/** How config() would read after `changes` (value, or null to clear) are saved. */
export const preview = (changes) => (key) => {
  if (!Object.hasOwn(changes, key)) return config(key);
  return changes[key] ?? env[key];
};

export async function saveRuntime(changes) {
  const set = {};
  const unset = {};
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) unset[`values.${key}`] = 1;
    else set[`values.${key}`] = FIELDS[key].secret ? seal(value, key) : value;
  }
  const update = {};
  if (Object.keys(set).length) update.$set = set;
  if (Object.keys(unset).length) update.$unset = unset;
  if (Object.keys(update).length) await AppConfig.updateOne({ key: 'main' }, update, { upsert: true });
  await loadRuntime();
}

const hint = (value) => (value.length >= 12 ? `••••${value.slice(-4)}` : '••••');

/** What the admin panel may see. A secret is never included, only its last characters. */
export function describeFields() {
  return Object.fromEntries(
    Object.entries(FIELDS).map(([key, { secret }]) => {
      const fromAdmin = saved.has(key);
      const fallbackSource = envKeys.has(key) ? 'env' : env[key] === undefined ? 'none' : 'default';
      const value = config(key);
      return [
        key,
        {
          source: fromAdmin ? 'admin' : fallbackSource,
          fallbackSource,
          ...(secret
            ? { configured: Boolean(value), hint: value ? hint(String(value)) : '', unreadable: unreadable.has(key) }
            : { value: value ?? '', fallback: env[key] ?? '' }),
        },
      ];
    }),
  );
}
