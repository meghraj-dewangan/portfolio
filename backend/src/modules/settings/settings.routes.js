import { Router } from 'express';
import { config } from '../../config/runtime.js';
import { validate } from '../../middlewares/validate.js';
import { getSettingsDoc } from './settings.model.js';
import { serializeSettings, settingsSchema, updateSettings } from './settings.service.js';

const router = Router();

const respond = async (res, doc) =>
  res.json({
    success: true,
    data: await serializeSettings(doc),
    meta: { maxFileSizeMb: config('MAX_FILE_SIZE_MB'), storageDriver: config('STORAGE_DRIVER') },
  });

router.get('/', async (_req, res) => respond(res, await getSettingsDoc()));

router.patch('/', validate(settingsSchema), async (req, res) => {
  await respond(res, await updateSettings(req.body));
});

export default router;
