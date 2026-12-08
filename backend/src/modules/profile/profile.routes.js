import { Router } from 'express';
import { validate } from '../../middlewares/validate.js';
import { profileSchema, readProfile, updateProfile } from './profile.service.js';

const router = Router();

router.get('/', async (_req, res) => {
  res.json({ success: true, data: await readProfile() });
});

router.patch('/', validate(profileSchema), async (req, res) => {
  res.json({ success: true, data: await updateProfile(req.body) });
});

export default router;
