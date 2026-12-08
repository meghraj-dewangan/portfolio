import { RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { env } from '../../config/env.js';
import { errorMessage } from '../../lib/api.js';
import { cn, initials } from '../../lib/utils.js';
import { buttonClass } from '../ui/Button.jsx';

export function Preloader() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="grid min-h-svh place-items-center px-6" role="status">
      <div className="flex flex-col items-center gap-5 text-center">
        <div className="relative grid size-20 place-items-center">
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent border-r-accent/40" />
          <span className="font-display text-xl font-bold">{initials(env.appName)}</span>
        </div>
        <p className="text-sm text-muted">{slow ? 'The server is waking up. This can take a few seconds…' : 'Loading…'}</p>
      </div>
    </div>
  );
}

export function ConnectionError({ error, onRetry, retrying }) {
  return (
    <div className="grid min-h-svh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <WifiOff className="mx-auto mb-4 size-10 text-muted" />
        <h1 className="text-2xl font-bold">Could not load the portfolio</h1>
        <p className="mt-2 mb-6 text-sm text-muted">{errorMessage(error)}</p>
        <button type="button" className={buttonClass()} onClick={() => onRetry()} disabled={retrying}>
          <RefreshCw className={cn('size-4', retrying && 'animate-spin')} /> Try again
        </button>
      </div>
    </div>
  );
}

/** Shown if a page crashes or its code cannot be downloaded after a new release. */
export function RouteError() {
  return (
    <div className="grid min-h-svh place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 mb-6 text-sm text-muted">Reloading the page usually fixes it.</p>
        <button type="button" className={buttonClass()} onClick={() => window.location.reload()}>
          <RefreshCw className="size-4" /> Reload
        </button>
      </div>
    </div>
  );
}
