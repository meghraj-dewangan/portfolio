import multer from 'multer';
import { config } from '../config/runtime.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export const notFoundHandler = (req, _res, next) =>
  next(new ApiError(404, `No route for ${req.method} ${req.path}`));

const DUPLICATE_LABELS = {
  email: 'This email is already registered',
  phone: 'This mobile number is already registered',
  slug: 'A project with this slug already exists',
  name: 'An entry with this name already exists',
  platform: 'This platform has already been added',
};

export function toApiError(error) {
  if (error instanceof ApiError) return error;

  if (error instanceof multer.MulterError) {
    return error.code === 'LIMIT_FILE_SIZE'
      ? new ApiError(413, `File must be ${config('MAX_FILE_SIZE_MB')}MB or smaller`, { code: 'FILE_TOO_LARGE' })
      : new ApiError(400, 'Invalid file upload');
  }
  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern ?? error.keyValue ?? {})[0] ?? 'value';
    const message = DUPLICATE_LABELS[field] ?? `This ${field} already exists`;
    return new ApiError(409, message, { code: 'DUPLICATE', errors: { [field]: message } });
  }
  if (error?.name === 'ValidationError') {
    const errors = Object.fromEntries(
      Object.values(error.errors).map((item) => [item.path, item.message]),
    );
    return new ApiError(422, Object.values(errors)[0], { code: 'VALIDATION', errors });
  }
  if (error?.name === 'CastError') return new ApiError(400, `Invalid ${error.path}`);
  if (error?.type === 'entity.parse.failed') return new ApiError(400, 'Invalid JSON body');
  if (error?.type === 'entity.too.large') return new ApiError(413, 'Request body is too large');
  // other request problems reported by Express or its body parser
  if (error?.status >= 400 && error.status < 500) return new ApiError(error.status, 'Invalid request');

  return null;
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, _next) {
  const known = toApiError(error);
  if (!known) logger.error(req.method, req.originalUrl, error);
  if (res.headersSent) return res.end();

  const status = known?.status ?? 500;
  res.status(status).json({
    success: false,
    message: known?.message ?? 'Something went wrong. Please try again.',
    code: known?.code,
    errors: known?.errors,
  });
}
