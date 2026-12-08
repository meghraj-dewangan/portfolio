import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { env } from '../../config/env.js';
import { api } from '../../lib/api.js';
import { getAlertPreferences, playChime, showBrowserNotification } from './preferences.js';

/** Keeps one live connection open and refreshes whatever a new event affects. */
export function useNotificationStream() {
  const client = useQueryClient();

  useEffect(() => {
    let source;
    let timer;
    let stopped = false;

    function connect() {
      source = new EventSource(`${env.apiUrl}/admin/notifications/stream`, { withCredentials: true });

      source.addEventListener('notification', (event) => {
        const notification = JSON.parse(event.data);
        client.invalidateQueries({ queryKey: ['notifications'] });
        client.invalidateQueries({ queryKey: ['dashboard'] });
        if (notification.type === 'message') client.invalidateQueries({ queryKey: ['messages'] });

        toast(notification.title, { description: notification.body });
        const preferences = getAlertPreferences();
        if (preferences.sound) playChime();
        if (preferences.browser && document.hidden) showBrowserNotification(notification);
      });

      source.onerror = () => {
        // CLOSED means the server refused (usually an expired token): renew it, then retry
        if (source.readyState !== EventSource.CLOSED || stopped) return;
        timer = setTimeout(async () => {
          await api.get('/auth/me').catch(() => {});
          if (!stopped) connect();
        }, 5000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      source.close();
    };
  }, [client]);
}
