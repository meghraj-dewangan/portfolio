/**
 * Input shapes shown to the AI app. They are deliberately plain; the real rules
 * are the same schemas the admin panel uses, applied inside every tool.
 */
import { z } from 'zod';

export const id = z.string().regex(/^[a-f\d]{24}$/i, 'Use an id returned by a list tool').describe('Record id');
export const text = (description) => z.string().describe(description);
export const flag = (description) => z.boolean().describe(description);
export const list = (description) => z.array(z.string()).describe(`${description}. Replaces the whole list`);
export const day = (description) => z.string().describe(`${description}, as YYYY-MM-DD. "" clears it`);
export const requiredDay = (description) => z.string().describe(`${description}, as YYYY-MM-DD`);
export const link = (description) => z.string().describe(`${description} (https://...). "" clears it`);
export const number = (description) => z.number().nullable().describe(`${description}. null clears it`);
export const fileRef = (description) =>
  z
    .string()
    .describe(`${description}: a fileId from upload_file. Each file belongs to one record. "" removes it`);

/** Unknown fields are refused rather than silently ignored. */
export const object = (shape) => z.strictObject(shape);

/** For an update: everything optional. */
export const optional = (shape) =>
  Object.fromEntries(Object.entries(shape).map(([key, value]) => [key, value.optional()]));
