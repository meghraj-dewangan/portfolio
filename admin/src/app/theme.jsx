import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { prefersReducedMotion } from '../lib/utils.js';
import { playSpiderWebTransition } from './spiderWebTransition.js';

// the same behaviour as the public site's theme.jsx, with its own storage key
const KEY = 'pf-admin-theme';
const ThemeContext = createContext(null);
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');
const resolveDark = (theme) => theme === 'dark' || (theme === 'system' && darkQuery().matches);

export function ThemeProvider({ children }) {
  // 'system' until the first click, then the chosen mode
  const [theme, setChoice] = useState(() => localStorage.getItem(KEY) || 'system');
  const [, setSystemTick] = useState(0);
  const activeTransitionRef = useRef(null);

  useEffect(() => {
    const query = darkQuery();
    const onChange = () => setSystemTick((tick) => tick + 1);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const isDark = resolveDark(theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const setTheme = useCallback((next, origin) => {
    const apply = () => {
      localStorage.setItem(KEY, next);
      setChoice(next);
      document.documentElement.classList.toggle('dark', resolveDark(next));
    };
    if (!document.startViewTransition || prefersReducedMotion() || !origin) return apply();

    activeTransitionRef.current?.skipTransition?.();

    const toDark = resolveDark(next);
    const root = document.documentElement;
    const modeClass = toDark ? 'theme-to-dark' : 'theme-to-light';
    root.style.setProperty('--theme-x', `${origin.x}px`);
    root.style.setProperty('--theme-y', `${origin.y}px`);
    root.classList.remove('theme-to-dark', 'theme-to-light');
    root.classList.add('theme-switching', modeClass);

    const transition = document.startViewTransition(() => flushSync(apply));
    activeTransitionRef.current = transition;
    const cleanupWeb = playSpiderWebTransition(origin, toDark);

    transition.finished.finally(() => {
      if (activeTransitionRef.current === transition) {
        activeTransitionRef.current = null;
        root.classList.remove('theme-switching', 'theme-to-dark', 'theme-to-light');
      }
      cleanupWeb();
    });
    return undefined;
  }, []);

  return <ThemeContext.Provider value={{ theme, isDark, setTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
