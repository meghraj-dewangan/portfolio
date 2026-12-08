import { Router } from 'express';
import { confirmPassword, requireAuth, requirePassword } from '../../middlewares/auth.js';
import {
  forgotLimiter,
  loginLimiter,
  recoveryLimiter,
  resetLimiter,
  secretLimiter,
} from '../../middlewares/security.js';
import { validate } from '../../middlewares/validate.js';
import { mailProvider } from '../../services/mail.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { Session } from './admin.model.js';
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  endSession,
  hashPassword,
  login,
  refresh,
  requestPasswordReset,
  resetPassword,
  startSession,
} from './auth.service.js';
import {
  accountSchema,
  changePasswordSchema,
  forgotSchema,
  loginSchema,
  recoverySchema,
  resetSchema,
} from './auth.validation.js';
import { createRecoveryCodes, recoveryStatus, resetWithRecoveryCode } from './recovery.service.js';

const router = Router();

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
  const admin = await login(req.body.identifier, req.body.password);
  await startSession(res, admin, req.get('user-agent'));
  res.json({ success: true, data: admin.toSafeJSON() });
});

router.post('/refresh', async (req, res) => {
  const admin = await refresh(res, req.cookies?.[REFRESH_COOKIE]);
  res.json({ success: true, data: admin.toSafeJSON() });
});

router.post('/logout', async (req, res) => {
  await endSession(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  res.json({ success: true });
});

// which ways of resetting a password the login screen may offer
router.get('/reset-options', (_req, res) => {
  res.json({ success: true, data: { email: Boolean(mailProvider()), recoveryCode: true } });
});

router.post('/forgot-password', forgotLimiter, validate(forgotSchema), async (req, res) => {
  if (!mailProvider()) {
    throw new ApiError(409, 'Email reset is not set up. Use a recovery code instead.', { code: 'MAIL_OFF' });
  }
  await requestPasswordReset(req.body.identifier);
  res.json({
    success: true,
    message: 'If an account matches, a reset link has been sent to its email address.',
  });
});

router.post('/reset-password', resetLimiter, validate(resetSchema), async (req, res) => {
  await resetPassword(req.body.token, req.body.password);
  clearAuthCookies(res);
  res.json({ success: true, message: 'Password updated. You can log in now.' });
});

router.post('/reset-with-code', recoveryLimiter, validate(recoverySchema), async (req, res) => {
  const { identifier, code, password } = req.body;
  const remaining = await resetWithRecoveryCode(identifier, code, password);
  clearAuthCookies(res);
  res.json({ success: true, data: { remaining }, message: 'Password updated. You can log in now.' });
});

router.get('/recovery-codes', requireAuth, async (req, res) => {
  res.json({ success: true, data: await recoveryStatus(req.admin._id) });
});

router.post('/recovery-codes', requireAuth, secretLimiter, requirePassword, async (req, res) => {
  res.status(201).json({ success: true, data: { codes: await createRecoveryCodes(req.admin._id) } });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, data: req.admin.toSafeJSON() });
});

router.patch('/account', requireAuth, secretLimiter, validate(accountSchema), async (req, res) => {
  const { admin } = req;
  const { name, email, phone } = req.body;
  const nextPhone = phone === undefined ? admin.phone : phone || undefined;

  // changing how you sign in needs the password again
  if (email !== admin.email || nextPhone !== admin.phone) {
    await confirmPassword(req, res);
    // a reset link sent to the old details must stop working
    admin.set({ resetTokenHash: undefined, resetTokenExpires: undefined });
  }
  admin.set({ name, email, phone: nextPhone });
  await admin.save();
  res.json({ success: true, data: admin.toSafeJSON() });
});

router.patch('/password', requireAuth, secretLimiter, validate(changePasswordSchema), requirePassword, async (req, res) => {
  const { admin } = req;

  admin.passwordHash = await hashPassword(req.body.newPassword);
  admin.set({ resetTokenHash: undefined, resetTokenExpires: undefined });
  admin.tokenVersion += 1;
  await admin.save();
  // sign out everywhere else, keep this browser signed in
  await Session.deleteMany({ admin: admin._id });
  await startSession(res, admin, req.get('user-agent'));

  res.json({ success: true, message: 'Password changed' });
});

export default router;
