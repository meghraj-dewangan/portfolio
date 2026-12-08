import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { config, loadRuntime } from '../config/runtime.js';
import { Admin, Session } from '../modules/auth/admin.model.js';
import { hashPassword } from '../modules/auth/auth.service.js';
import { getProfileDoc } from '../modules/profile/profile.model.js';
import { getSettingsDoc } from '../modules/settings/settings.model.js';
import { logger } from '../utils/logger.js';
import { normalizePhone } from '../utils/phone.js';
import { email as emailSchema, password as passwordSchema } from '../utils/validators.js';

function ownerFromEnv() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    logger.warn('No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart.');
    return null;
  }
  for (const [schema, value, key] of [
    [emailSchema, env.ADMIN_EMAIL, 'ADMIN_EMAIL'],
    [passwordSchema, env.ADMIN_PASSWORD, 'ADMIN_PASSWORD'],
  ]) {
    const result = schema.safeParse(value);
    if (!result.success) {
      logger.warn(`Admin not created. ${key}: ${result.error.issues[0].message}`);
      return null;
    }
  }
  const phone = env.ADMIN_PHONE ? normalizePhone(env.ADMIN_PHONE, config('DEFAULT_COUNTRY_CODE')) : null;
  if (env.ADMIN_PHONE && !phone) logger.warn('ADMIN_PHONE is not a valid number and was skipped.');

  return { name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, phone: phone ?? undefined };
}

/** Creates the owner from .env. With `reset`, also overwrites an existing owner (lost password). */
export async function ensureOwner({ reset = false } = {}) {
  const existing = await Admin.findOne({ role: 'owner' });
  if (existing && !reset) return existing;

  const data = ownerFromEnv();
  if (!data) return null;
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);

  if (existing) {
    existing.set({ ...data, passwordHash, isActive: true, failedAttempts: 0, lockUntil: undefined });
    // anything that could still open the account is withdrawn
    existing.set({ recoveryCodes: undefined, recoveryCodesAt: undefined, resetTokenHash: undefined });
    existing.tokenVersion += 1;
    await existing.save();
    await Session.deleteMany({ admin: existing._id });
    logger.info(`Owner account reset: ${existing.email}`);
    return existing;
  }

  const owner = await Admin.create({ ...data, passwordHash, role: 'owner' });
  logger.info(`Owner account created: ${owner.email}`);
  return owner;
}

export async function bootstrap() {
  // builds the unique indexes before anything is written
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  await loadRuntime();
  await ensureOwner();
  await Promise.all([getProfileDoc(), getSettingsDoc()]);
}
