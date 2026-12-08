import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useScrollLock } from '../../app/smoothScroll.jsx';
import { cn } from '../../lib/utils.js';

const control = 'grid size-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25';

/** Full screen image viewer. `index` null means closed. */
export function Lightbox({ images, index, onChange, label = 'Image' }) {
  const open = index !== null && Boolean(images[index]);
  const [zoomed, setZoomed] = useState(false);
  const closeRef = useRef(null);
  useScrollLock(open);

  const many = images.length > 1;
  const go = (step) => {
    setZoomed(false);
    onChange((index + step + images.length) % images.length);
  };
  const handlers = useRef({});
  handlers.current = { go, close: () => onChange(null) };

  useEffect(() => {
    if (!open) return undefined;
    setZoomed(false);
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') handlers.current.close();
      if (event.key === 'ArrowRight' && many) handlers.current.go(1);
      if (event.key === 'ArrowLeft' && many) handlers.current.go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open, many]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${label} viewer`}
          className="fixed inset-0 z-[70] flex flex-col bg-black/92 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="flex items-center justify-between p-4">
            <p className="text-sm text-white/70">
              {many ? `${index + 1} / ${images.length}` : label}
            </p>
            <div className="flex gap-2">
              <button type="button" className={control} onClick={() => setZoomed((value) => !value)} aria-label={zoomed ? 'Zoom out' : 'Zoom in'}>
                {zoomed ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
              </button>
              <button ref={closeRef} type="button" className={control} onClick={() => onChange(null)} aria-label="Close">
                <X className="size-5" />
              </button>
            </div>
          </div>

          <div
            data-lenis-prevent
            className={cn('relative min-h-0 flex-1', zoomed ? 'overflow-auto' : 'overflow-hidden')}
            onClick={(event) => event.target === event.currentTarget && onChange(null)}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.img
                key={images[index].id}
                src={images[index].url}
                alt={`${label} ${index + 1}`}
                className={cn(
                  'select-none',
                  zoomed ? 'w-[200%] max-w-none cursor-zoom-out' : 'absolute inset-0 m-auto max-h-full max-w-full cursor-zoom-in px-2 sm:px-16',
                )}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setZoomed((value) => !value)}
                drag={many && !zoomed ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_event, info) => {
                  if (Math.abs(info.offset.x) > 70) go(info.offset.x < 0 ? 1 : -1);
                }}
                draggable={false}
              />
            </AnimatePresence>
          </div>

          {many && (
            <div className="flex justify-center gap-3 p-4">
              <button type="button" className={control} onClick={() => go(-1)} aria-label="Previous image">
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" className={control} onClick={() => go(1)} aria-label="Next image">
                <ChevronRight className="size-5" />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
