import { ApiError } from '../utils/ApiError.js';

export function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;

  const errors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || 'form';
    errors[key] ??= issue.message;
  }
  throw new ApiError(422, Object.values(errors)[0], { code: 'VALIDATION', errors });
}

/** Replaces req.body with the validated (and stripped) data. */
export const validate = (schema) => (req, _res, next) => {
  req.body = parse(schema, req.body);
  next();
};

export function ensureId(req, _res, next, id) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new ApiError(404, 'Resource not found');
  next();
}
