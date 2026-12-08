/** Owner-only: storage, email, limits and security settings. */
import { Router } from 'express';
import { z } from 'zod';
import { config, describeFields } from '../../config/runtime.js';
import { requirePassword } from '../../middlewares/auth.js';
import { secretLimiter } from '../../middlewares/security.js';
import { validate } from '../../middlewares/validate.js';
import { brandName, contactReceiver, mailProvider, sendTestMail } from '../../services/mail.service.js';
import { resetStorageStatus, storageStatus } from '../../services/storageHealth.js';
import { getStorage } from '../../storage/index.js';
import { ApiError } from '../../utils/ApiError.js';
import { FileAsset } from '../uploads/fileAsset.model.js';
import { callbackUrl, startGoogleConnect } from './google.oauth.js';
import { applyChanges, explainDriveError, parseChanges } from './integrations.service.js';

const currentPassword = z.string({ error: 'Enter your password' }).min(1, 'Enter your password').max(200);

const updateSchema = z.object({
  currentPassword,
  values: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
});

const router = Router();

async function respond(res) {
  const [storage, filesInDrive, receiver] = await Promise.all([
    storageStatus(),
    FileAsset.countDocuments({ driver: 'drive' }),
    contactReceiver(),
  ]);
  res.json({
    success: true,
    data: {
      fields: describeFields(),
      storage,
      filesInDrive,
      receiver,
      mailProvider: mailProvider(),
      googleRedirectUri: callbackUrl(),
    },
  });
}

router.get('/', (_req, res) => respond(res));

router.patch('/', secretLimiter, validate(updateSchema), requirePassword, async (req, res) => {
  await applyChanges(parseChanges(req.body.values), req.admin);
  await respond(res);
});

const connectSchema = z.object({ currentPassword });

router.post('/google/connect', secretLimiter, validate(connectSchema), requirePassword, async (req, res) => {
  res.json({ success: true, data: { url: await startGoogleConnect(req.admin) } });
});

router.post('/test-email', async (_req, res) => {
  if (!mailProvider()) throw new ApiError(422, 'Set up SMTP or a Resend API key first', { code: 'MAIL' });

  const to = await contactReceiver();
  const { sent, reason } = await sendTestMail(to, await brandName());
  if (!sent) throw new ApiError(502, `Email was not sent: ${reason}`, { code: 'MAIL' });
  res.json({ success: true, message: `Test email sent to ${to}` });
});

router.post('/test-storage', async (_req, res) => {
  resetStorageStatus();
  const driver = config('STORAGE_DRIVER');
  try {
    const storage = await getStorage(driver);
    await storage.health();
  } catch (error) {
    throw new ApiError(422, explainDriveError(error), { code: 'DRIVE' });
  }
  res.json({
    success: true,
    message: driver === 'drive' ? 'Google Drive is working' : 'Local folder storage is working',
  });
});

export default router;
