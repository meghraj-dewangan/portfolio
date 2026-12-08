import { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils.js';

/** A panel under its trigger that closes on outside click or Escape. */
export function Popover({ open, onClose, trigger, children, className }) {
  const root = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!root.current.contains(event.target)) close.current();
    };
    const onKey = (event) => event.key === 'Escape' && close.current();
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      {trigger}
      {open && (
        <div className={cn('panel absolute right-0 z-40 mt-1.5 animate-pop overflow-hidden', className)}>
          {children}
        </div>
      )}
    </div>
  );
}
