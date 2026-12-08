import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect } from 'react';
import { env } from '../../config/env.js';
import { cn } from '../../lib/utils.js';
import { Button } from './Button.jsx';

export function PageHeader({ title, description, actions }) {
  useEffect(() => {
    document.title = `${title} · ${env.appName} Admin`;
  }, [title]);

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** `dense` is for forms with many short fields; `actions` sit beside the title. */
export function Section({ title, description, actions, dense, children, className }) {
  return (
    <section className={cn('card', dense ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5', className)}>
      {title && (
        <header className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2', dense ? 'mb-3' : 'mb-4')}>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={dense ? 'space-y-3' : 'space-y-4'}>{children}</div>
    </section>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className }) {
  return (
    <div className={cn('relative w-full sm:w-60', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="control pl-8"
      />
    </div>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-md border bg-surface-2 p-0.5" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-7 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
            value === option.value ? 'bg-surface text-ink shadow-sm dark:bg-line-strong' : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-center gap-3" aria-label="Pagination">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" /> Previous
      </Button>
      <span className="text-sm text-muted">
        Page {page} of {pages}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight className="size-4" />
      </Button>
    </nav>
  );
}
