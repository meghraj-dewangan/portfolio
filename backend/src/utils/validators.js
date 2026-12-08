import { z } from 'zod';

export const requiredText = (label, max = 200) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const optionalText = (max = 200) =>
  z.string().trim().max(max, `Must be at most ${max} characters`).optional();

/** Empty string clears the field. Only http(s) links are accepted. */
export const url = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === '' || /^https?:\/\/[^\s]+$/i.test(value), {
    message: 'Enter a full link starting with http:// or https://',
  })
  .optional();

export const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

/** An uploaded file reference: an id, or null/'' to remove it. */
export const assetRef = z
  .union([objectId, z.literal(''), z.null()])
  .transform((value) => value || null)
  .optional();

/** An optional date: empty string or null clears it. */
export const date = z
  // empty values must be matched first, because coercing null to a date gives 1 Jan 1970
  .union([z.literal(''), z.null(), z.coerce.date()])
  .transform((value) => value || null)
  .optional();

export const requiredDate = (label) =>
  z.preprocess((value) => value || undefined, z.coerce.date({ error: `${label} is required` }));

/** An optional number typed into a text box: empty string or null clears it. */
export const optionalNumber = (label, min, max) =>
  z
    .preprocess(
      // a box holding only spaces is empty, not zero
      (value) => (typeof value === 'string' ? (value.trim() ? Number(value) : null) : value),
      z
        .number({ error: `${label} must be a number` })
        .min(min, `${label} cannot be less than ${min}`)
        .max(max, `${label} cannot be more than ${max}`)
        .nullable(),
    )
    .optional();

export const stringList = (max = 50, itemMax = 200) =>
  z
    .array(z.string().trim().max(itemMax))
    .max(max)
    .transform((list) => list.filter(Boolean))
    .optional();

export const password = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long')
  .refine((value) => /[a-z]/.test(value), 'Password needs a lowercase letter')
  .refine((value) => /[A-Z]/.test(value), 'Password needs a capital letter')
  .refine((value) => /\d/.test(value), 'Password needs a number')
  .refine((value) => /[^A-Za-z0-9]/.test(value), 'Password needs a symbol');

export const reorderSchema = z.object({ ids: z.array(objectId).min(1).max(500) });
