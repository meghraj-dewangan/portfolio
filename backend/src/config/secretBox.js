import crypto from 'node:crypto';
import { env } from './env.js';

/** AES-256-GCM for the secrets saved from the admin panel. */
const derive = (material) =>
  Buffer.from(crypto.hkdfSync('sha256', material, 'portfolio', 'admin-settings', 32));

// The JWT secret is the fallback, and stays as a second key so that adding
// SETTINGS_ENCRYPTION_KEY later does not orphan values saved before.
const keys = [env.SETTINGS_ENCRYPTION_KEY, env.JWT_REFRESH_SECRET].filter(Boolean).map(derive);

/** `context` (the setting name) is authenticated, so a value cannot be moved to another field. */
export function seal(value, context) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keys[0], iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'))].join('.');
}

/** Returns null when the value cannot be read (key changed or data altered). */
export function open(sealed, context) {
  const [version, ...parts] = String(sealed).split('.');
  if (version !== 'v1' || parts.length !== 3) return null;
  const [iv, tag, data] = parts.map((part) => Buffer.from(part, 'base64url'));

  for (const key of keys) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
      decipher.setAAD(Buffer.from(context));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      // try the next key
    }
  }
  return null;
}
