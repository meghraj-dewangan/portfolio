import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { IconButton } from '../../components/ui/Button.jsx';
import { Popover } from '../../components/ui/Popover.jsx';
import { NotificationItem } from './NotificationItem.jsx';
import { useNotificationActions, useNotifications } from './notifications.js';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data } = useNotifications();
  const actions = useNotificationActions();
  const unread = data?.meta.unread ?? 0;
  const items = data?.data ?? [];

  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className="w-[min(22rem,calc(100vw-1.5rem))] max-sm:fixed max-sm:top-13 max-sm:right-3"
      trigger={
        <span className="relative inline-flex">
          <IconButton
            label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <Bell className="size-4" />
          </IconButton>
          {unread > 0 && (
            <span className="pointer-events-none absolute -top-0.5 -right-0.5 grid h-4 min-w-4 animate-pop place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white dark:text-black">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
      }
    >
      <header className="flex items-center justify-between border-b px-3 py-2">
        <p className="text-sm font-semibold">Notifications</p>
        {unread > 0 && (
          <button type="button" onClick={() => actions.markAllRead.mutate()} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
            <CheckCheck className="size-3.5" /> Mark all read
          </button>
        )}
      </header>
      {items.length ? (
        <ul className="max-h-96 divide-y overflow-y-auto">
          {items.map((item) => (
            <NotificationItem
              key={item.id}
              item={item}
              onOpen={(target) => {
                setOpen(false);
                actions.open(target);
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="px-3 py-10 text-center text-sm text-muted">You are all caught up.</p>
      )}
      <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t py-2.5 text-center text-sm font-medium text-accent hover:bg-surface-2">
        View all
      </Link>
    </Popover>
  );
}
