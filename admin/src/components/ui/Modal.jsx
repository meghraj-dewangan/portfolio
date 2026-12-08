import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils.js';
import { IconButton } from './Button.jsx';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]';

// the topmost dialog is the only one that reacts to the keyboard
const stack = [];

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  const dismissingPopup = useRef(false);

  useEffect(() => {
    if (!open) return undefined;
    const token = {};
    stack.push(token);
    const previous = document.activeElement;
    const first = panel.current?.querySelector('input:not([type=file]):not([type=checkbox]), textarea, select');
    (first ?? panel.current)?.focus();
    document.body.style.overflow = 'hidden';

    const onKey = (event) => {
      if (stack.at(-1) !== token) return;
      if (event.key === 'Escape') close.current();
      if (event.key !== 'Tab') return;
      const items = [...panel.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === edge || !panel.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0]).focus();
      }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      stack.splice(stack.indexOf(token), 1);
      document.removeEventListener('keydown', onKey);
      if (!stack.length) document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      {/* a click outside an open dropdown only closes the dropdown, not the dialog too */}
      <div
        className="absolute inset-0 animate-fade bg-black/45 backdrop-blur-[2px]"
        onPointerDown={() => (dismissingPopup.current = Boolean(document.querySelector('[data-floating]')))}
        onClick={() => !dismissingPopup.current && close.current()}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92dvh] w-full animate-pop flex-col rounded-t-xl border bg-surface pb-[env(safe-area-inset-bottom)] shadow-float outline-none sm:rounded-xl sm:pb-0',
          { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' }[size],
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b py-2.5 pr-2.5 pl-4">
          <div className="min-w-0 py-1">
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          <IconButton label="Close" onClick={() => close.current()}>
            <X className="size-4" />
          </IconButton>
        </header>
        {children && <div className="overflow-y-auto overscroll-contain p-4">{children}</div>}
        {footer && <footer className="flex justify-end gap-2 border-t px-4 py-3">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
