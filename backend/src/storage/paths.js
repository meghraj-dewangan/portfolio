import { slugify } from '../utils/text.js';

// these types get one sub-folder per item (project name, certificate title, ...)
const PER_ITEM = new Set(['projects', 'certificates', 'testimonials', 'services']);

export function folderFor(dateSegments, category, itemName) {
  const segments = [...dateSegments, category];
  if (PER_ITEM.has(category)) segments.push(slugify(itemName, 'untitled'));
  return segments;
}

export const isItemFolder = (segments) => segments.length === 5;
