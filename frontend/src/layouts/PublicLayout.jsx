import { MotionConfig, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useScrollTo } from '../app/smoothScroll.jsx';
import { useTheme } from '../app/theme.jsx';
import { BackToTop, Background, ScrollProgress } from '../components/layout/Effects.jsx';
import { Footer } from '../components/layout/Footer.jsx';
import { Navbar } from '../components/layout/Navbar.jsx';
import { ConnectionError, Preloader } from '../components/layout/Screens.jsx';
import { usePortfolioQuery } from '../features/portfolio/usePortfolio.js';

/** Black or white, whichever reads better on the chosen accent colour. */
function inkFor(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.18 ? '#06080c' : '#ffffff';
}

/** Applies the look chosen in the admin panel: accent colour, favicon and default theme. */
function useBranding(settings) {
  const { setDefaultTheme } = useTheme();
  const accent = settings?.accentColor;
  const favicon = settings?.favicon?.thumb;
  const defaultTheme = settings?.defaultTheme;

  useEffect(() => {
    if (!/^#[0-9a-f]{6}$/i.test(accent ?? '')) return;
    const root = document.documentElement;
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-ink', inkFor(accent));
    localStorage.setItem('pf-accent', accent);
  }, [accent]);

  useEffect(() => {
    if (!favicon) return;
    const link = document.querySelector('link[rel="icon"]');
    if (link) link.href = favicon;
  }, [favicon]);

  useEffect(() => setDefaultTheme(defaultTheme), [defaultTheme, setDefaultTheme]);
}

/** Opening a link like /#contact scrolls there once the content exists. */
function useHashScroll(ready) {
  const { pathname, hash } = useLocation();
  const scrollTo = useScrollTo();
  const scroll = useRef(scrollTo);
  scroll.current = scrollTo;

  useEffect(() => {
    if (!ready || pathname !== '/' || !hash) return undefined;
    const timer = setTimeout(() => scroll.current(decodeURIComponent(hash.slice(1))), 250);
    return () => clearTimeout(timer);
    // only on arrival: the navbar scrolls by itself while you stay on the page
  }, [ready, pathname]);
}

export default function PublicLayout() {
  const { data, error, isPending, isFetching, refetch } = usePortfolioQuery();
  const { pathname } = useLocation();
  useBranding(data?.settings);
  useHashScroll(Boolean(data));

  if (!data) {
    return isPending ? <Preloader /> : <ConnectionError error={error} onRetry={refetch} retrying={isFetching} />;
  }

  // browsers with View Transitions animate page changes themselves
  const fade = !document.startViewTransition;

  return (
    <MotionConfig reducedMotion="user">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">
        Skip to content
      </a>
      <Background />
      <ScrollProgress />
      <Navbar data={data} />
      {/* blocks waiting to slide in sit off to one side, which must not widen the page */}
      <motion.main id="content" className="overflow-x-clip" key={fade ? pathname : 'content'} initial={fade ? { opacity: 0 } : false} animate={{ opacity: 1 }}>
        <Outlet context={data} />
      </motion.main>
      <Footer data={data} />
      <BackToTop />
      <ScrollRestoration />
    </MotionConfig>
  );
}
