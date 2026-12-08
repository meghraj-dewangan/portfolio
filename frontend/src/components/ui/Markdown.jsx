import { lazy, Suspense } from 'react';
import { cn } from '../../lib/utils.js';

// the Markdown parser is large, so it downloads separately from the first screen
const Renderer = lazy(() => import('./MarkdownRenderer.jsx'));

const placeholder = (
  <div className="animate-pulse space-y-3" aria-hidden>
    {['w-full', 'w-11/12', 'w-full', 'w-3/4'].map((width, index) => (
      <div key={index} className={cn('h-4 rounded bg-surface-2', width)} />
    ))}
  </div>
);

export function Markdown({ children, className }) {
  return (
    <div className={cn('markdown', className)}>
      <Suspense fallback={placeholder}>
        <Renderer>{children}</Renderer>
      </Suspense>
    </div>
  );
}
