import { z } from 'zod';
import { assetRef, date, objectId, optionalText, requiredText, stringList, url } from '../../utils/validators.js';

export const projectSchema = z.object({
  title: requiredText('Title', 120),
  slug: optionalText(90),
  summary: requiredText('Short summary', 300),
  description: z.string().max(20000).optional(),
  category: optionalText(60),
  techStack: stringList(30, 40),
  features: stringList(30, 200),
  cover: assetRef,
  gallery: z.array(objectId).max(20, 'A gallery can hold up to 20 images').optional(),
  liveUrl: url,
  githubUrl: url,
  client: optionalText(100),
  role: optionalText(100),
  completedAt: date,
  featured: z.boolean().optional(),
  status: z.enum(['draft', 'published']).optional(),
});
