import { X } from 'lucide-react';
import { cn, timeAgo } from '../../lib/utils.js';
import { NOTIFICATION_META } from './notifications.js';

export function NotificationItem({ item, onOpen, onRemove }) {
  const { icon: Icon, tone } = NOTIFICATION_META[item.type] ?? NOTIFICATION_META.default;
  return (
    <li className={cn('group flex items-start gap-1 transition-colors hover:bg-surface-2', !item.isRead && 'bg-accent-soft/40')}>
      <button type="button" onClick={() => onOpen(item)} className="flex min-w-0 flex-1 items-start gap-3 p-3 text-left">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tone)}>
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={cn('text-sm', item.isRead ? 'font-medium' : 'font-semibold')}>{item.title}</span>
            {!item.isRead && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
          </span>
          {item.body && <span className="line-clamp-2 text-xs text-muted">{item.body}</span>}
          <span className="mt-0.5 block text-2xs text-muted">{timeAgo(item.updatedAt)}</span>
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label="Delete notification"
          className="m-2 rounded p-1 text-muted opacity-0 group-hover:opacity-100 hover:text-danger focus-visible:opacity-100 pointer-coarse:opacity-100"
        >
          <X className="size-4" />
        </button>
      )}
    </li>
  );
}
