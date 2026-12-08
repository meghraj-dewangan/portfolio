import { Router } from 'express';
import { ensureId } from '../../middlewares/validate.js';
import { notFound } from '../../utils/ApiError.js';
import { Notification } from './notification.model.js';
import { openStream, serializeNotification } from './notification.service.js';

const router = Router();
router.param('id', ensureId);

router.get('/', async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const filter = req.query.unread === 'true' ? { isRead: false } : {};

  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ isRead: false }),
  ]);

  res.json({
    success: true,
    data: items.map(serializeNotification),
    meta: { page, limit, total, unread, pages: Math.ceil(total / limit) || 1 },
  });
});

router.get('/stream', openStream);

// timestamps: false keeps the list order stable when something is only marked as read
router.patch('/read-all', async (_req, res) => {
  await Notification.updateMany({ isRead: false }, { isRead: true }, { timestamps: false });
  res.json({ success: true });
});

router.patch('/:id/read', async (req, res) => {
  const doc = await Notification.findByIdAndUpdate(
    req.params.id,
    { isRead: true },
    { returnDocument: 'after', timestamps: false },
  );
  if (!doc) throw notFound('Notification');
  res.json({ success: true, data: serializeNotification(doc) });
});

router.delete('/read', async (_req, res) => {
  await Notification.deleteMany({ isRead: true });
  res.json({ success: true });
});

router.delete('/:id', async (req, res) => {
  await Notification.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

export default router;
