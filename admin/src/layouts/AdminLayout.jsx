import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { buttonClass, IconButton } from '../components/ui/Button.jsx';
import { Popover } from '../components/ui/Popover.jsx';
import { env } from '../config/env.js';
import { useLogout, useMe } from '../features/auth/auth.js';
import { useModuleAlerts } from '../features/notifications/notifications.js';
import { NotificationBell } from '../features/notifications/NotificationBell.jsx';
import { useNotificationStream } from '../features/notifications/useNotificationStream.js';
import { api } from '../lib/api.js';
import { useInstallApp } from '../lib/pwa.js';
import { cn } from '../lib/utils.js';
import { CommandSearch } from './CommandSearch.jsx';
import { NAVIGATION } from './navigation.js';
import { ThemeToggle } from './ThemeToggle.jsx';

const COLLAPSE_KEY = 'pf-admin-sidebar';

function Sidebar({ collapsed, isOwner, unreadMessages, alerts, onNavigate }) {
  return (
    <nav className="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2 py-3" aria-label="Main">
      {NAVIGATION.map((group) => (
        <div key={group.title} className="mb-3 first:[&>hr]:hidden">
          {/* folded away, a hairline separates the groups instead of an empty gap */}
          {collapsed ? (
            <hr className="mx-2 mb-3" />
          ) : (
            <p className="mb-1 px-2.5 text-2xs font-medium text-muted/80">{group.title}</p>
          )}
          <ul className="space-y-px">
            {group.items
              .filter((item) => !item.ownerOnly || isOwner)
              .map(({ to, label, icon: Icon, end, badge }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-surface-2 font-medium text-ink [&>svg]:text-accent'
                          : 'text-muted hover:bg-surface-2/70 hover:text-ink',
                      )
                    }
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className={cn('flex-1 truncate', collapsed && 'sr-only')}>{label}</span>
                    {badge !== 'messages' && alerts[to] > 0 && (
                      <span
                        role="img"
                        aria-label={`New in ${label}`}
                        className={cn(
                          'size-2 shrink-0 rounded-full bg-accent ring-2 ring-surface',
                          collapsed && 'absolute top-1 right-2',
                        )}
                      />
                    )}
                    {badge === 'messages' && unreadMessages > 0 && (
                      <span
                        className={cn(
                          'min-w-4 rounded bg-accent px-1 text-center text-2xs font-semibold text-accent-ink tabular-nums',
                          collapsed && 'absolute top-0.5 right-0.5',
                        )}
                      >
                        {unreadMessages}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const Brand = ({ collapsed }) => (
  <Link to="/" className="flex min-w-0 items-center gap-2">
    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-accent text-sm font-semibold text-accent-ink">
      {env.appName.charAt(0).toUpperCase()}
    </span>
    <span className={cn('truncate text-sm font-semibold', collapsed && 'sr-only')}>{env.appName}</span>
  </Link>
);

function UserMenu({ me }) {
  const logout = useLogout();
  const install = useInstallApp();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className="w-56"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label="Account menu"
          aria-expanded={open}
          className="grid size-7 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent ring-accent/50 hover:ring-2"
        >
          {me.name.charAt(0).toUpperCase()}
        </button>
      }
    >
      <div className="border-b px-3 py-2.5">
        <p className="truncate text-sm font-semibold">{me.name}</p>
        <p className="truncate text-xs text-muted">{me.email}</p>
      </div>
      <Link to="/account" onClick={() => setOpen(false)} className="mx-1 mt-1 flex items-center gap-2 rounded px-2 py-1.5 hover:bg-surface-2">
        <UserRound className="size-3.5" /> My account
      </Link>
      {install && (
        <button type="button" onClick={install} className="mx-1 flex w-[calc(100%-0.5rem)] items-center gap-2 rounded px-2 py-1.5 hover:bg-surface-2">
          <Download className="size-3.5" /> Install app
        </button>
      )}
      <div className="p-1 pt-0">
        <button type="button" onClick={logout} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-danger hover:bg-danger/10">
          <LogOut className="size-3.5" /> Log out
        </button>
      </div>
    </Popover>
  );
}

export default function AdminLayout() {
  const { data: me } = useMe();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [drawer, setDrawer] = useState(false);
  useNotificationStream();
  const alerts = useModuleAlerts();

  const unread = useQuery({
    queryKey: ['messages', 'unread-count'],
    queryFn: async () => (await api.get('/admin/messages', { params: { limit: 1 } })).data.meta.unread,
    refetchInterval: 60_000,
  });

  useEffect(() => setDrawer(false), [pathname]);

  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };

  const sidebarProps = { isOwner: me.role === 'owner', unreadMessages: unread.data ?? 0, alerts: alerts.modules };

  return (
    <div className="min-h-dvh">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-14' : 'w-56',
        )}
      >
        <div className={cn('flex h-13 shrink-0 items-center border-b px-3.5', collapsed && 'justify-center px-0')}>
          <Brand collapsed={collapsed} />
        </div>
        <Sidebar collapsed={collapsed} {...sidebarProps} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade bg-black/50" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[calc(16rem+env(safe-area-inset-left))] max-w-[85%] animate-slide-in flex-col border-r bg-surface pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
            <div className="flex h-13 shrink-0 items-center justify-between border-b px-3.5">
              <Brand />
              <IconButton label="Close menu" onClick={() => setDrawer(false)}>
                <X className="size-4" />
              </IconButton>
            </div>
            <Sidebar {...sidebarProps} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-14' : 'lg:pl-56')}>
        <header className="sticky top-0 z-20 flex h-13 items-center gap-2 border-b bg-surface/85 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] backdrop-blur sm:pr-[max(1.25rem,env(safe-area-inset-right))] sm:pl-[max(1.25rem,env(safe-area-inset-left))]">
          <IconButton label="Open menu" className="relative lg:hidden" onClick={() => setDrawer(true)}>
            <Menu className="size-4.5" />
            {alerts.total > 0 && <span className="absolute top-1 right-1 size-2 rounded-full bg-accent ring-2 ring-surface" />}
          </IconButton>
          <IconButton label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="max-lg:hidden" onClick={toggle}>
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </IconButton>
          <CommandSearch isOwner={me.role === 'owner'} />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <a href={env.siteUrl} target="_blank" rel="noreferrer" className={buttonClass('ghost', 'sm', 'max-sm:hidden')}>
              <ExternalLink className="size-3.5" /> View site
            </a>
            <ThemeToggle />
            <NotificationBell />
            <UserMenu me={me} />
          </div>
        </header>

        <main key={pathname} className="mx-auto w-full max-w-5xl animate-rise px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-5 lg:py-6 2xl:max-w-6xl min-[120rem]:max-w-7xl">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
