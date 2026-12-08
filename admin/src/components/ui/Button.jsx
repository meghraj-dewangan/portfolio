import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils.js';

const VARIANTS = {
  primary: 'bg-accent text-accent-ink shadow-card hover:bg-accent/90',
  secondary: 'border bg-surface text-ink shadow-card hover:border-line-strong hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-ink',
  danger: 'bg-danger text-white hover:opacity-90 dark:text-black',
  dangerGhost: 'text-muted hover:bg-danger/10 hover:text-danger',
};

const SIZES = {
  sm: 'h-7 gap-1.5 px-2.5 text-xs',
  md: 'h-8.5 gap-1.5 px-3 text-sm',
  icon: 'size-8 justify-center',
};

export const buttonClass = (variant = 'primary', size = 'md', className) =>
  cn(
    'inline-flex shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap transition-colors active:translate-y-px [&_svg]:shrink-0 disabled:pointer-events-none disabled:opacity-55',
    VARIANTS[variant],
    SIZES[size],
    className,
  );

export function Button({ variant, size, loading, disabled, className, children, type = 'button', ...props }) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...props}>
      {loading && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
      {/* an icon button has no room for both the spinner and the icon */}
      {!(loading && size === 'icon') && children}
    </button>
  );
}

export function IconButton({ label, variant = 'ghost', children, ...props }) {
  return (
    <Button variant={variant} size="icon" aria-label={label} title={label} {...props}>
      {children}
    </Button>
  );
}
