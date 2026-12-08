import { Router } from 'express';
import { z } from 'zod';
import { ensureId, validate } from '../../middlewares/validate.js';
import { deleteMessage, getMessage, listMessages, readAllMessages, setMessageRead } from './message.service.js';

const router = Router();
router.param('id', ensureId);

router.get('/', async (req, res) => {
  const { items, meta } = await listMessages(req.query);
  res.json({ success: true, data: items, meta });
});

router.patch('/read-all', async (_req, res) => {
  await readAllMessages();
  res.json({ success: true });
});

router.get('/:id', async (req, res) => {
  res.json({ success: true, data: await getMessage(req.params.id) });
});

router.patch('/:id', validate(z.object({ isRead: z.boolean() })), async (req, res) => {
  res.json({ success: true, data: await setMessageRead(req.params.id, req.body.isRead) });
});

router.delete('/:id', async (req, res) => {
  await deleteMessage(req.params.id);
  res.json({ success: true });
});

export default router;
