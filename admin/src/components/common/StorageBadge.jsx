import { Cloud, HardDrive } from 'lucide-react';
import { Badge } from '../ui/Feedback.jsx';

export const storageName = (driver) => (driver === 'drive' ? 'Google Drive' : 'Local storage');

/** Says where an uploaded file is kept. */
export function StorageBadge({ driver, className }) {
  if (!driver) return null;
  const Icon = driver === 'drive' ? Cloud : HardDrive;
  return (
    <Badge tone={driver === 'drive' ? 'accent' : 'neutral'} className={className}>
      <Icon className="size-3" aria-hidden /> {storageName(driver)}
    </Badge>
  );
}
