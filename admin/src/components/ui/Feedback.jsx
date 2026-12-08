import { Inbox, LoaderCircle, TriangleAlert } from 'lucide-react';
import { errorMessage } from '../../lib/api.js';
import { cn } from '../../lib/utils.js';
import { Button } from './Button.jsx';

export const Spinner = ({ className }) => (
  <LoaderCircle className={cn('size-5 animate-spin text-accent', className)} aria-label="Loading" />
);

export const Skeleton = ({ className }) => <div className={cn('animate-pulse rounded-lg bg-surface-2', className)} />;

export const ListSkeleton = ({ rows = 4 }) => (
  <div className="space-y-2" aria-busy="true">
    {Array.from({ length: rows }, (_, index) => (
      <Skeleton key={index} className="h-14" />
    ))}
  </div>
);

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="card flex animate-rise flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 grid size-9 place-items-center rounded-md border bg-surface-2 text-muted">
        <Icon className="size-4.5" />
      </div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Could not load this page"
      message={errorMessage(error)}
      action={
        onRetry && (
          <Button variant="secondary" onClick={() => onRetry()}>
            Try again
          </Button>
        )
      }
    />
  );
}

const TONES = {
  neutral: 'bg-surface-2 text-muted',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  danger: 'bg-danger/12 text-danger',
};

export const Badge = ({ tone = 'neutral', className, children }) => (
  <span className={cn('inline-flex items-center gap-1 rounded px-1.5 text-2xs font-medium', TONES[tone], className)}>
    {children}
  </span>
);
