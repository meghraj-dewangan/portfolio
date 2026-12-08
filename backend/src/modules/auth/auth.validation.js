import { z } from 'zod';
import { config } from '../../config/runtime.js';
import { normalizePhone } from '../../utils/phone.js';
import { email, password, requiredText } from '../../utils/validators.js';

/** '' or missing means "no number". */
export const phone = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx) => {
    if (value === undefined || value === '') return value;
    const normalized = normalizePhone(value, config('DEFAULT_COUNTRY_CODE'));
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid mobile number' });
      return z.NEVER;
    }
    return normalized;
  });

const identifier = requiredText('Email or mobile number', 200);
const currentPassword = z.string({ error: 'Current password is required' }).min(1, 'Current password is required').max(200);

export const loginSchema = z.object({
  identifier,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200),
});

export const forgotSchema = z.object({ identifier });

export const resetSchema = z.object({
  token: requiredText('Reset token', 200),
  password,
});

export const recoverySchema = z.object({
  identifier,
  code: requiredText('Recovery code', 60),
  password,
});

export const accountSchema = z.object({
  name: requiredText('Name', 80),
  email,
  phone,
  currentPassword: z.string().max(200).optional(),
});

export const changePasswordSchema = z.object({ currentPassword, newPassword: password });

export const newAdminSchema = z.object({
  name: requiredText('Name', 80),
  email,
  phone,
  password,
});
