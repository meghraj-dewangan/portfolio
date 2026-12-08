import { Router } from 'express';
import { ensureId, validate } from '../../middlewares/validate.js';
import { reorderSchema } from '../../utils/validators.js';
import { reorder } from '../content/crud.router.js';
import { Resume } from './resume.model.js';
import { resumeCreateSchema as createSchema, resumeUpdateSchema as updateSchema } from './resume.schema.js';
import {
  createResume,
  deleteResume,
  getResumeDownload,
  listResumes,
  serializeResume,
  updateResume,
} from './resume.service.js';

const router = Router();
router.param('id', ensureId);

router.get('/', async (_req, res) => {
  const resumes = await listResumes();
  res.json({ success: true, data: resumes.map(serializeResume) });
});

router.post('/', validate(createSchema), async (req, res) => {
  const doc = await createResume(req.body);
  res.status(201).json({ success: true, data: serializeResume(doc) });
});

router.patch('/reorder', validate(reorderSchema), async (req, res) => {
  await reorder(Resume, req.body.ids);
  res.json({ success: true });
});

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const doc = await updateResume(req.params.id, req.body);
  res.json({ success: true, data: serializeResume(doc) });
});

router.delete('/:id', async (req, res) => {
  await deleteResume(req.params.id);
  res.json({ success: true });
});

router.get('/:id/download', async (req, res) => {
  const { buffer, filename } = await getResumeDownload(req.params.id);
  res.set({ 'Cache-Control': 'no-store' });
  res.attachment(filename);
  res.type('application/pdf').send(buffer);
});

export default router;
