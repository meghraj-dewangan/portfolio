import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils.js';

const GAP = 4;
const EDGE = 8;

/**
 * A panel anchored to a control. It is drawn on the body, so a modal or a card
 * can never clip it, and it opens upwards when there is no room below.
 */
export function Floating({ anchor, onClose, children, matchWidth = false, className, ...props }) {
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // transparent, not hidden, until placed: hidden elements cannot take focus
  const [style, setStyle] = useState({ top: 0, left: 0, opacity: 0 });

  useLayoutEffect(() => {
    const place = () => {
      const from = anchor.current?.getBoundingClientRect();
      if (!from || !panel.current) return;
      const width = matchWidth ? from.width : panel.current.offsetWidth;
      // the full height of the content, even while the panel is being limited
      const height = panel.current.scrollHeight + 2;
      const below = window.innerHeight - from.bottom - GAP - EDGE;
      const above = from.top - GAP - EDGE;
      const up = height > below && above > below;
      // on a short screen the panel takes the roomier side and scrolls inside it
      const room = Math.max(up ? above : below, 0);
      setStyle({
        top: up ? from.top - GAP - Math.min(height, room) : from.bottom + GAP,
        maxHeight: room,
        left: Math.max(EDGE, Math.min(from.left, window.innerWidth - width - EDGE)),
        width: matchWidth ? from.width : undefined,
      });
    };
    // a panel must not hang about once its field has been scrolled away
    const onScroll = (event) => {
      if (panel.current.contains(event.target)) return;
      const from = anchor.current.getBoundingClientRect();
      const scroller = anchor.current.closest('.overflow-y-auto');
      const box = scroller?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
      if (from.bottom < Math.max(box.top, 0) || from.top > Math.min(box.bottom, window.innerHeight)) close.current();
      else place();
    };
    place();
    // content can change size (calendar views, filtered options)
    const observer = new ResizeObserver(place);
    observer.observe(panel.current);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
    };
  }, [anchor, matchWidth]);

  useEffect(() => {
    const onPointer = (event) => {
      if (!panel.current.contains(event.target) && !anchor.current.contains(event.target)) close.current();
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [anchor]);

  return createPortal(
    <div ref={panel} data-floating style={style} className={cn('panel fixed z-60 animate-fade overflow-y-auto outline-none', className)} {...props}>
      {children}
    </div>,
    document.body,
  );
}
