import { Router } from 'express';
import { ensureId, validate } from '../../middlewares/validate.js';
import { reorderSchema } from '../../utils/validators.js';
import { reorder } from '../content/crud.router.js';
import { Project } from './project.model.js';
import { projectSchema as schema } from './project.schema.js';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  serializeProject,
  updateProject,
} from './project.service.js';

const router = Router();
router.param('id', ensureId);

const send = (res, project, status = 200) =>
  res.status(status).json({ success: true, data: serializeProject(project, { admin: true }) });

router.get('/', async (_req, res) => {
  const projects = await listProjects();
  res.json({
    success: true,
    data: projects.map((item) => serializeProject(item, { admin: true, full: false })),
  });
});

router.post('/', validate(schema), async (req, res) => send(res, await createProject(req.body), 201));

router.patch('/reorder', validate(reorderSchema), async (req, res) => {
  await reorder(Project, req.body.ids);
  res.json({ success: true });
});

router.get('/:id', async (req, res) => send(res, await getProject(req.params.id)));

router.patch('/:id', validate(schema.partial()), async (req, res) =>
  send(res, await updateProject(req.params.id, req.body)),
);

router.delete('/:id', async (req, res) => {
  await deleteProject(req.params.id);
  res.json({ success: true });
});

export default router;
