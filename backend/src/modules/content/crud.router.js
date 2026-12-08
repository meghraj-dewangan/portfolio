import { Router } from 'express';
import { ensureId, validate } from '../../middlewares/validate.js';
import { reorderSchema } from '../../utils/validators.js';
import { createEntry, deleteEntry, listEntries, reorder, updateEntry } from './content.service.js';

export { nextOrder, reorder, sortOrder } from './content.service.js';

/** List / create / update / delete / reorder for one content type. */
export function createCrudRouter(type) {
  const { model, create, update } = type;
  const router = Router();
  router.param('id', ensureId);

  router.get('/', async (_req, res) => {
    res.json({ success: true, data: await listEntries(type) });
  });

  router.post('/', validate(create), async (req, res) => {
    res.status(201).json({ success: true, data: await createEntry(type, req.body) });
  });

  router.patch('/reorder', validate(reorderSchema), async (req, res) => {
    await reorder(model, req.body.ids);
    res.json({ success: true });
  });

  router.patch('/:id', validate(update), async (req, res) => {
    res.json({ success: true, data: await updateEntry(type, req.params.id, req.body) });
  });

  router.delete('/:id', async (req, res) => {
    await deleteEntry(type, req.params.id);
    res.json({ success: true });
  });

  return router;
}
