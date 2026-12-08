import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { useScrollLock } from '../../app/smoothScroll.jsx';
import { navSections } from '../../features/portfolio/usePortfolio.js';
import { useActiveSection } from '../../hooks/useActiveSection.js';
import { useSectionNav } from '../../hooks/useSectionNav.js';
import { cn } from '../../lib/utils.js';
import { buttonClass, iconButtonClass } from '../ui/Button.jsx';
import { SocialLinks } from '../ui/SocialLinks.jsx';
import { Brand } from './Brand.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

export function Navbar({ data }) {
  const { pathname } = useLocation();
  const goTo = useSectionNav();
  const sections = navSections(data);
  const links = sections.filter((item) => item.key !== 'contact');
  const hasContact = sections.some((item) => item.key === 'contact');

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const scrolledSection = useActiveSection(sections.map((item) => item.key), pathname === '/');
  const active = pathname.startsWith('/projects') ? 'projects' : scrolledSection;
  useScrollLock(open);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const follow = (key) => goTo(key, () => setOpen(false));

  return (
    <header className="site-header fixed inset-x-0 top-0 z-50 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:pr-[max(1.25rem,env(safe-area-inset-right))] sm:pl-[max(1.25rem,env(safe-area-inset-left))]">
      <div
        className={cn(
          'relative z-10 mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 rounded-full border px-3 pl-4 transition-all duration-300',
          scrolled || open ? 'border-line bg-surface/80 shadow-lg shadow-black/5 backdrop-blur-xl' : 'border-transparent',
        )}
      >
        <a href="/" onClick={follow('')} aria-label="Home" className="shrink-0">
          <Brand settings={data.settings} />
        </a>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {links.map(({ key, label }) => (
              <li key={key}>
                <a
                  href={`/#${key}`}
                  onClick={follow(key)}
                  aria-current={active === key ? 'true' : undefined}
                  className={cn(
                    'relative block rounded-full px-2.5 py-2 text-sm font-medium transition-colors xl:px-3.5',
                    active === key ? 'text-accent-text' : 'text-muted hover:text-ink',
                  )}
                >
                  {active === key && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-full bg-accent/12"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {hasContact && (
            <a href="/#contact" onClick={follow('contact')} className={buttonClass('primary', 'max-sm:hidden sm:px-5 sm:py-2.5')}>
              Contact
            </a>
          )}
          <button
            type="button"
            className={iconButtonClass('lg:hidden')}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 flex flex-col overflow-y-auto overscroll-contain bg-bg pt-28 pr-[max(2rem,env(safe-area-inset-right))] pb-[max(2.5rem,env(safe-area-inset-bottom))] pl-[max(2rem,env(safe-area-inset-left))] lg:hidden"
            data-lenis-prevent
            initial={{ opacity: 0, clipPath: 'circle(0% at 92% 6%)' }}
            animate={{ opacity: 1, clipPath: 'circle(160% at 92% 6%)' }}
            exit={{ opacity: 0, clipPath: 'circle(0% at 92% 6%)' }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
          >
            <nav aria-label="Mobile">
              <ul className="space-y-2">
                {sections.map(({ key, label }, index) => (
                  <motion.li
                    key={key}
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + index * 0.05 }}
                  >
                    <a
                      href={`/#${key}`}
                      onClick={follow(key)}
                      className={cn('block py-2 font-display text-[clamp(1.5rem,5svh,1.875rem)] font-semibold', active === key && 'text-accent-text')}
                    >
                      {label}
                    </a>
                  </motion.li>
                ))}
              </ul>
            </nav>
            <SocialLinks links={data.social} className="mt-auto pt-10" />
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
