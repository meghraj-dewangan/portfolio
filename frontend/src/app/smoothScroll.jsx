import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { prefersReducedMotion } from '../lib/utils.js';

const ScrollContext = createContext(null);
const HEADER_OFFSET = 88;

export function SmoothScroll({ children }) {
  const [lenis, setLenis] = useState(null);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const instance = new Lenis({ autoRaf: true, lerp: 0.12 });
    setLenis(instance);
    return () => {
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return <ScrollContext.Provider value={lenis}>{children}</ScrollContext.Provider>;
}

/** Scroll to a section id (or 0 for the top), clear of the fixed header. */
export function useScrollTo() {
  const lenis = useContext(ScrollContext);

  return useCallback(
    (target) => {
      const element = typeof target === 'string' ? document.getElementById(target) : null;
      if (typeof target === 'string' && !element) return;
      const top = element ? element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET : target;
      if (lenis) {
        // a page that just rendered may be taller than Lenis last measured
        lenis.resize();
        lenis.scrollTo(top, { duration: 1.1 });
      } else window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
    [lenis],
  );
}

/** Freezes page scrolling while an overlay is open. */
export function useScrollLock(locked) {
  const lenis = useContext(ScrollContext);

  useEffect(() => {
    if (!locked) return undefined;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = '';
    };
  }, [locked, lenis]);
}
