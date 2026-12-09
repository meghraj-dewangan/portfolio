import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Download, HardDrive, Mail, ShieldAlert, TrendingUp } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api, errorMessage } from '../../lib/api.js';

export const NOTIFICATION_META = {
  message: { icon: Mail, tone: 'bg-accent-soft text-accent' },
  resume: { icon: Download, tone: 'bg-success/12 text-success' },
  views: { icon: TrendingUp, tone: 'bg-warning/12 text-warning' },
  security: { icon: ShieldAlert, tone: 'bg-danger/12 text-danger' },
  storage: { icon: HardDrive, tone: 'bg-warning/12 text-warning' },
  default: { icon: Bell, tone: 'bg-surface-2 text-muted' },
};

export function useNotifications({ page = 1, limit = 8, unread = false } = {}) {
  return useQuery({
    queryKey: ['notifications', { page, limit, unread }],
    queryFn: async () =>
      (await api.get('/admin/notifications', { params: { page, limit, unread } })).data,
    // fallback in case the live connection is blocked by a proxy
    refetchInterval: 60_000,
    placeholderData: (previous) => previous,
  });
}

/** Unread notifications per admin module, e.g. { '/messages': 2, '/ai-access': 1 }. */
export function useModuleAlerts() {
  const client = useQueryClient();
  const { pathname } = useLocation();
  const module = '/' + (pathname.split('/')[1] || '');

  const summary = useQuery({
    queryKey: ['notifications', 'summary'],
    queryFn: async () => (await api.get('/admin/notifications/summary')).data.data,
    refetchInterval: 60_000,
  });
  const modules = summary.data?.modules ?? {};
  const waiting = modules[module] ?? 0;

  // being on a module means its news has been seen, also when it arrives while open
  useEffect(() => {
    if (!waiting) return;
    api
      .patch('/admin/notifications/read-module', { path: module })
      .then(() => client.invalidateQueries({ queryKey: ['notifications'] }))
      .catch(() => {});
  }, [waiting, module, client]);

  return { modules, total: summary.data?.total ?? 0 };
}

export function useNotificationActions() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const refresh = () => client.invalidateQueries({ queryKey: ['notifications'] });
  const options = { onSuccess: refresh, onError: (error) => toast.error(errorMessage(error)) };

  const markRead = useMutation({ mutationFn: (id) => api.patch(`/admin/notifications/${id}/read`), ...options });
  const markAllRead = useMutation({ mutationFn: () => api.patch('/admin/notifications/read-all'), ...options });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/admin/notifications/${id}`), ...options });
  const clearRead = useMutation({ mutationFn: () => api.delete('/admin/notifications/read'), ...options });

  function open(item) {
    if (!item.isRead) markRead.mutate(item.id);
    if (item.link) navigate(item.link);
  }

  return { open, markRead, markAllRead, remove, clearRead };
}
