import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Admin } from '../modules/auth/admin.model.js';
import { ACCESS_COOKIE, assertCurrentPassword } from '../modules/auth/auth.service.js';
import { ApiError } from '../utils/ApiError.js';

const unauthenticated = () => new ApiError(401, 'Please log in to continue', { code: 'UNAUTHENTICATED' });

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) throw unauthenticated();

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw unauthenticated();
  }
  const admin = await Admin.findById(payload.sub);
  if (!admin || !admin.isActive || admin.tokenVersion !== payload.tv) throw unauthenticated();

  req.admin = admin;
  res.set('Cache-Control', 'no-store');
  next();
}

/** Checks `currentPassword` again. The flag lets the limiter count only wrong passwords. */
export async function confirmPassword(req, res) {
  try {
    await assertCurrentPassword(req.admin._id, req.body?.currentPassword);
  } catch (error) {
    res.locals.wrongPassword = true;
    throw error;
  }
}

export async function requirePassword(req, res, next) {
  await confirmPassword(req, res);
  next();
}

export function requireOwner(req, _res, next) {
  if (req.admin.role !== 'owner') throw new ApiError(403, 'Only the owner can do this');
  next();
}
