/** One-time recovery codes: the way back in that does not need email. */
import crypto from 'node:crypto';
import { sendPasswordChangedMail } from '../../services/mail.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { notify } from '../notifications/notification.service.js';
import { Admin, Session } from './admin.model.js';
import { findByIdentifier, hashPassword, sha256 } from './auth.service.js';

export const RECOVERY_CODE_COUNT = 10;
// 32 characters without the look-alikes 0/O and 1/I, so a random byte maps evenly
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 16 characters = 80 random bits, far beyond guessing. */
const makeCode = () =>
  Array.from(crypto.randomBytes(16), (byte) => ALPHABET[byte % ALPHABET.length])
    .join('')
    .match(/.{4}/g)
    .join('-');

/** Accepts the code however it was typed: any case, with or without dashes or spaces. */
const hashCode = (code) => sha256(String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''));

/** Replaces every earlier code. The plain codes are returned once and never stored. */
export async function createRecoveryCodes(adminId) {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, makeCode);
  await Admin.updateOne({ _id: adminId }, { recoveryCodes: codes.map(hashCode), recoveryCodesAt: new Date() });
  return codes;
}

export async function recoveryStatus(adminId) {
  const admin = await Admin.findById(adminId).select('+recoveryCodes recoveryCodesAt');
  return { remaining: admin.recoveryCodes?.length ?? 0, createdAt: admin.recoveryCodesAt ?? null };
}

export async function resetWithRecoveryCode(identifier, code, password) {
  // hashed first, so an unknown account takes as long as a wrong code
  const passwordHash = await hashPassword(password);
  const account = await findByIdentifier(identifier);
  const used = hashCode(code);

  // one atomic step, so a code can only ever be used once
  const admin =
    account &&
    (await Admin.findOneAndUpdate(
      { _id: account._id, isActive: true, recoveryCodes: used },
      {
        $set: { passwordHash, failedAttempts: 0 },
        $unset: { lockUntil: 1, resetTokenHash: 1, resetTokenExpires: 1 },
        $pull: { recoveryCodes: used },
        $inc: { tokenVersion: 1 },
      },
      { returnDocument: 'after', projection: '+recoveryCodes' },
    ));
  if (!admin) {
    throw new ApiError(400, 'The email/mobile or recovery code is incorrect', { code: 'BAD_RECOVERY' });
  }

  await Session.deleteMany({ admin: admin._id });
  const remaining = admin.recoveryCodes.length;
  await notify({
    type: 'security',
    title: 'Password reset with a recovery code',
    body: `${admin.email} has ${remaining} recovery code(s) left.`,
    link: '/account',
  });
  sendPasswordChangedMail(admin);
  return remaining;
}
