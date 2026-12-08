import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

export const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(BACKEND_ROOT, '.env'), quiet: true });
}

const text = (fallback) => z.string().trim().default(fallback);
const number = (fallback) => z.coerce.number().int().nonnegative().default(fallback);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: number(5000),
    APP_NAME: text('My Portfolio'),
    APP_TIMEZONE: text('Asia/Kolkata'),
    CLIENT_URL: text('http://localhost:5173'),
    ADMIN_URL: text('http://localhost:5174'),
    API_PUBLIC_URL: text('http://localhost:5000'),
    TRUST_PROXY: number(1),

    MONGODB_URI: z
      .string({ error: 'is required' })
      .trim()
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),

    JWT_ACCESS_SECRET: z.string({ error: 'is required' }).min(32, 'must be at least 32 characters'),
    JWT_REFRESH_SECRET: z.string({ error: 'is required' }).min(32, 'must be at least 32 characters'),
    JWT_ACCESS_EXPIRES: text('15m'),
    JWT_REFRESH_EXPIRES: text('7d'),
    COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: z.string().trim().optional(),
    // encrypts the secrets saved from the admin panel
    SETTINGS_ENCRYPTION_KEY: z.string().min(32, 'must be at least 32 characters').optional(),

    LOGIN_MAX_ATTEMPTS: number(5),
    LOGIN_LOCK_MINUTES: number(15),
    RESET_TOKEN_MINUTES: number(15),
    DEFAULT_COUNTRY_CODE: text('91'),

    ADMIN_NAME: text('Admin'),
    ADMIN_EMAIL: z.string().trim().toLowerCase().optional(),
    ADMIN_PHONE: z.string().trim().optional(),
    ADMIN_PASSWORD: z.string().optional(),

    STORAGE_DRIVER: z.enum(['local', 'drive']).default('local'),
    UPLOAD_DIR: text('uploads'),
    CACHE_DIR: text('.cache'),
    MAX_FILE_SIZE_MB: z.coerce.number().positive().default(5),

    GOOGLE_CLIENT_ID: z.string().trim().optional(),
    GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
    GOOGLE_REFRESH_TOKEN: z.string().trim().optional(),
    GOOGLE_DRIVE_ROOT_FOLDER: text('Portfolio-Uploads'),

    MAIL_PROVIDER: z.enum(['auto', 'resend', 'smtp']).default('auto'),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: number(587),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASSWORD: z.string().trim().optional(),
    RESEND_API_KEY: z.string().trim().optional(),
    MAIL_FROM: text('Portfolio <onboarding@resend.dev>'),
    CONTACT_RECEIVER_EMAIL: z.string().trim().optional(),

    RATE_LIMIT_WINDOW_MIN: number(15),
    RATE_LIMIT_MAX: number(600),

    KEEPALIVE_URL: z.string().trim().optional(),
    KEEPALIVE_INTERVAL_MIN: number(10),
  })
  .superRefine((values, ctx) => {
    const fail = (key, message) => ctx.addIssue({ code: 'custom', path: [key], message });

    if (values.COOKIE_SAMESITE === 'none' && values.NODE_ENV !== 'production') {
      fail('COOKIE_SAMESITE', '"none" needs HTTPS, so use it only in production');
    }
  });

// A line like `KEY=` in .env means "not set".
const raw = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ''),
);

const parsed = schema.safeParse(raw);

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
  console.error(`\nInvalid environment configuration (backend/.env):\n${lines.join('\n')}\n`);
  console.error('Tip: run "npm run setup" in the project root to create .env files.\n');
  process.exit(1);
}

const toOrigins = (value) =>
  value
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const data = parsed.data;
const clientOrigins = toOrigins(data.CLIENT_URL);
const adminOrigins = toOrigins(data.ADMIN_URL);

/** Names that were actually set, as opposed to taking a default. */
export const envKeys = new Set(Object.keys(raw));

export const env = Object.freeze({
  ...data,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  CLIENT_URL: clientOrigins[0],
  ADMIN_URL: adminOrigins[0],
  API_PUBLIC_URL: data.API_PUBLIC_URL.replace(/\/+$/, ''),
  allowedOrigins: [...new Set([...clientOrigins, ...adminOrigins])],
  uploadDir: path.resolve(BACKEND_ROOT, data.UPLOAD_DIR),
  cacheDir: path.resolve(BACKEND_ROOT, data.CACHE_DIR),
});
