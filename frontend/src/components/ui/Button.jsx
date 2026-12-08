import { cn } from '../../lib/utils.js';

const VARIANTS = {
  primary:
    'bg-accent text-accent-ink shadow-[0_2px_8px_-3px_color-mix(in_oklab,var(--accent)_55%,transparent)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--accent)_65%,transparent)]',
  outline: 'border bg-surface/70 backdrop-blur hover:-translate-y-0.5 hover:border-accent hover:text-accent-text',
};

export const buttonClass = (variant = 'primary', className) =>
  cn(
    'group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-all duration-300 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60',
    VARIANTS[variant],
    className,
  );

// `size` is separate because two size classes on one element do not override predictably
export const iconButtonClass = (className, size = 'size-10') =>
  cn(
    'grid shrink-0 place-items-center rounded-full border bg-surface/70 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-accent hover:text-accent-text',
    size,
    className,
  );
