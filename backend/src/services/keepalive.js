import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Periodically pings the public `/health` URL configured via `.env`
 * (`KEEPALIVE_URL` or `API_PUBLIC_URL/health`) to help keep free-tier
 * instances warm.
 */
export function startKeepalive() {
  const minutes = env.KEEPALIVE_INTERVAL_MIN;
  if (!minutes) return () => {};

  const base = (env.KEEPALIVE_URL || `${env.API_PUBLIC_URL.replace(/\/$/, '')}/health`).trim();
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base);

  // Skip automatic pings in local development unless KEEPALIVE_URL is explicitly provided
  if (env.NODE_ENV !== 'production' && !env.KEEPALIVE_URL) return () => {};
  if (isLocal && !env.KEEPALIVE_URL) return () => {};

  const ping = async () => {
    try {
      const res = await fetch(base, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) logger.warn(`Keepalive ping returned ${res.status} from ${base}`);
    } catch (error) {
      logger.warn('Keepalive ping failed:', error.message);
    }
  };

  logger.info(`Keepalive enabled: pinging ${base} every ${minutes}m`);
  const timer = setInterval(ping, minutes * 60 * 1000);
  timer.unref?.();
  return () => clearInterval(timer);
}
