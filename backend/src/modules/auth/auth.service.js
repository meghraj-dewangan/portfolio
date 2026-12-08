import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { config } from '../../config/runtime.js';
import { brandName, sendPasswordResetMail } from '../../services/mail.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizePhone } from '../../utils/phone.js';
import { notify } from '../notifications/notification.service.js';
import { Admin, Session } from './admin.model.js';

const ROUNDS = env.isTest ? 4 : 12;
// compared against when no account matches, so both cases take the same time
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);

export const hashPassword = (value) => bcrypt.hash(value, ROUNDS);
export const verifyPassword = (value, hash) => bcrypt.compare(value, hash);
export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/** Asked again before a sensitive change, so an unattended session is not enough. */
export async function assertCurrentPassword(adminId, value) {
  const { passwordHash } = await Admin.findById(adminId).select('+passwordHash');
  if (!value || !(await verifyPassword(value, passwordHash))) {
    const message = 'Current password is incorrect';
    throw new ApiError(422, message, { code: 'VALIDATION', errors: { currentPassword: message } });
  }
}

export const ACCESS_COOKIE = 'pf_at';
export const REFRESH_COOKIE = 'pf_rt';
const REFRESH_PATH = '/api/v1/auth';

const cookieBase = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.COOKIE_SAMESITE,
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
});

function setCookie(res, name, token, path) {
  const { exp } = jwt.decode(token);
  res.cookie(name, token, { ...cookieBase(), path, maxAge: exp * 1000 - Date.now() });
}

export function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { ...cookieBase(), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...cookieBase(), path: REFRESH_PATH });
}

export function issueAccessCookie(res, admin) {
  const token = jwt.sign({ sub: admin.id, tv: admin.tokenVersion }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES,
  });
  setCookie(res, ACCESS_COOKIE, token, '/');
}

export async function startSession(res, admin, userAgent = '') {
  const session = new Session({ admin: admin._id, userAgent: userAgent.slice(0, 300), expiresAt: new Date() });
  const token = jwt.sign(
    { sub: admin.id, tv: admin.tokenVersion, sid: session.id },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES },
  );
  session.expiresAt = new Date(jwt.decode(token).exp * 1000);
  await session.save();

  issueAccessCookie(res, admin);
  setCookie(res, REFRESH_COOKIE, token, REFRESH_PATH);
}

/** Looks an account up by email or mobile number. */
export function findByIdentifier(identifier, projection) {
  const value = identifier.trim();
  let filter;
  if (value.includes('@')) {
    filter = { email: value.toLowerCase() };
  } else {
    const phone = normalizePhone(value, config('DEFAULT_COUNTRY_CODE'));
    if (!phone) return Promise.resolve(null);
    filter = { phone };
  }
  return Admin.findOne(filter).select(projection ?? '');
}

const invalidLogin = () =>
  new ApiError(401, 'Incorrect email/mobile or password', { code: 'INVALID_LOGIN' });

const locked = (until) => {
  const minutes = Math.max(Math.ceil((until - Date.now()) / 60000), 1);
  return new ApiError(423, `Too many failed attempts. Try again in ${minutes} minute(s).`, {
    code: 'ACCOUNT_LOCKED',
  });
};

export async function login(identifier, password) {
  const admin = await findByIdentifier(identifier, '+passwordHash');
  if (!admin || !admin.isActive) {
    await verifyPassword(password, DUMMY_HASH);
    throw invalidLogin();
  }
  if (admin.lockUntil && admin.lockUntil > new Date()) throw locked(admin.lockUntil);

  if (!(await verifyPassword(password, admin.passwordHash))) {
    const updated = await Admin.findByIdAndUpdate(
      admin._id,
      { $inc: { failedAttempts: 1 } },
      { returnDocument: 'after' },
    );
    const attempts = config('LOGIN_MAX_ATTEMPTS');
    if (updated.failedAttempts >= attempts) {
      const minutes = config('LOGIN_LOCK_MINUTES');
      const lockUntil = new Date(Date.now() + minutes * 60000);
      await Admin.updateOne({ _id: admin._id }, { failedAttempts: 0, lockUntil });
      await notify({
        type: 'security',
        title: 'Account locked after failed logins',
        body: `${admin.email} was locked for ${minutes} minutes after ${attempts} wrong passwords.`,
        link: '/account',
      });
      throw locked(lockUntil);
    }
    throw invalidLogin();
  }

  admin.failedAttempts = 0;
  admin.lockUntil = undefined;
  admin.lastLoginAt = new Date();
  await admin.save();
  return admin;
}

export async function refresh(res, token) {
  const expired = () => new ApiError(401, 'Session expired. Please log in again.', { code: 'SESSION_EXPIRED' });
  if (!token) throw expired();

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw expired();
  }
  const [admin, session] = await Promise.all([
    Admin.findById(payload.sub),
    Session.findById(payload.sid),
  ]);
  if (!admin || !admin.isActive || !session || admin.tokenVersion !== payload.tv) throw expired();

  issueAccessCookie(res, admin);
  return admin;
}

export async function endSession(token) {
  if (!token) return;
  try {
    const { sid } = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
    await Session.findByIdAndDelete(sid);
  } catch {
    // already invalid, nothing to remove
  }
}

export async function requestPasswordReset(identifier) {
  // looked up for every request, so known and unknown accounts take similar time
  const brand = await brandName();
  const admin = await findByIdentifier(identifier);
  if (!admin || !admin.isActive) return;

  const token = crypto.randomBytes(32).toString('hex');
  await Admin.updateOne(
    { _id: admin._id },
    {
      resetTokenHash: sha256(token),
      resetTokenExpires: new Date(Date.now() + config('RESET_TOKEN_MINUTES') * 60000),
    },
  );
  const link = `${env.ADMIN_URL}/reset-password?token=${token}`;
  // not awaited: response time must not reveal whether the account exists
  sendPasswordResetMail(admin, link, brand);
}

export async function resetPassword(token, password) {
  const passwordHash = await hashPassword(password);
  // one atomic step, so a link can only ever be used once
  const admin = await Admin.findOneAndUpdate(
    { resetTokenHash: sha256(token), resetTokenExpires: { $gt: new Date() }, isActive: true },
    {
      $set: { passwordHash, failedAttempts: 0 },
      $unset: { resetTokenHash: 1, resetTokenExpires: 1, lockUntil: 1 },
      $inc: { tokenVersion: 1 },
    },
  );
  if (!admin) {
    throw new ApiError(400, 'This reset link is invalid or has expired', { code: 'BAD_RESET_TOKEN' });
  }
  await Session.deleteMany({ admin: admin._id });
}
