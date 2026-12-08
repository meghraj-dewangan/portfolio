import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cookie auth needs CSRF protection: state-changing requests must carry a custom
 * header (which forces a CORS preflight) and, if the browser sends an Origin,
 * it must be one of ours.
 */
export function csrfGuard(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  if (origin && !env.allowedOrigins.includes(origin)) {
    throw new ApiError(403, 'Origin not allowed', { code: 'BAD_ORIGIN' });
  }
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    throw new ApiError(403, 'Missing request header', { code: 'CSRF' });
  }
  next();
}

const limiter = (windowMinutes, max, message, extra = {}) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (_req, _res, next) => next(new ApiError(429, message, { code: 'RATE_LIMITED' })),
    ...extra,
  });

export const apiLimiter = limiter(
  env.RATE_LIMIT_WINDOW_MIN,
  env.RATE_LIMIT_MAX,
  'Too many requests. Please slow down.',
);
export const loginLimiter = limiter(15, 20, 'Too many login attempts. Try again later.', {
  skipSuccessfulRequests: true,
});
// separate counters: asking for links must not block using one
export const forgotLimiter = limiter(15, 5, 'Too many reset requests. Try again in a few minutes.');
export const resetLimiter = limiter(15, 10, 'Too many attempts. Try again in a few minutes.', {
  skipSuccessfulRequests: true,
});
// limits password guessing from a signed-in browser; only wrong passwords are counted
export const secretLimiter = limiter(15, 10, 'Too many wrong passwords. Try again later.', {
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => !res.locals.wrongPassword,
});
export const recoveryLimiter = limiter(15, 10, 'Too many attempts. Try again later.', {
  skipSuccessfulRequests: true,
});
export const contactLimiter = limiter(15, 5, 'You have sent several messages. Please try again later.');
export const viewLimiter = limiter(15, 60, 'Too many requests.');
// AI access: one question often means many tool calls
export const mcpLimiter = limiter(15, 900, 'Too many requests. Please slow down.');
export const oauthLimiter = limiter(15, 60, 'Too many connection attempts. Try again later.');
export const registerLimiter = limiter(60, 20, 'Too many app registrations. Try again later.');
