import { Router } from 'express';
import { dashboardData } from './dashboard.service.js';

const router = Router();

router.get('/', async (_req, res) => {
  res.json({ success: true, data: await dashboardData() });
});

export default router;
