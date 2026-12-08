import { z } from 'zod';
import { objectId, requiredText } from '../../utils/validators.js';

export const resumeCreateSchema = z.object({
  title: requiredText('Title', 120),
  file: objectId,
  active: z.boolean().optional(),
});

export const resumeUpdateSchema = z.object({
  title: requiredText('Title', 120).optional(),
  active: z.boolean().optional(),
});
