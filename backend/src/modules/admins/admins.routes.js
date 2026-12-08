import { Router } from 'express';
import { z } from 'zod';
import { ensureId, validate } from '../../middlewares/validate.js';
import { ApiError, notFound } from '../../utils/ApiError.js';
import { Admin, Session } from '../auth/admin.model.js';
import { hashPassword } from '../auth/auth.service.js';
import { newAdminSchema } from '../auth/auth.validation.js';

/** Owner-only management of additional admin accounts. */
const router = Router();
router.param('id', ensureId);

async function findManageable(id, currentId) {
  const admin = await Admin.findById(id);
  if (!admin) throw notFound('Admin');
  if (admin.role === 'owner' || admin.id === currentId) {
    throw new ApiError(400, 'The owner account cannot be changed here');
  }
  return admin;
}

router.get('/', async (_req, res) => {
  const admins = await Admin.find().sort({ createdAt: 1 });
  res.json({ success: true, data: admins.map((admin) => admin.toSafeJSON()) });
});

router.post('/', validate(newAdminSchema), async (req, res) => {
  const { name, email, phone, password } = req.body;
  const admin = await Admin.create({
    name,
    email,
    phone: phone || undefined,
    passwordHash: await hashPassword(password),
    role: 'admin',
  });
  res.status(201).json({ success: true, data: admin.toSafeJSON() });
});

router.patch('/:id', validate(z.object({ isActive: z.boolean() })), async (req, res) => {
  const admin = await findManageable(req.params.id, req.admin.id);
  admin.isActive = req.body.isActive;
  if (!admin.isActive) {
    admin.tokenVersion += 1;
    await Session.deleteMany({ admin: admin._id });
  }
  await admin.save();
  res.json({ success: true, data: admin.toSafeJSON() });
});

router.delete('/:id', async (req, res) => {
  const admin = await findManageable(req.params.id, req.admin.id);
  await Session.deleteMany({ admin: admin._id });
  await admin.deleteOne();
  res.json({ success: true });
});

export default router;
