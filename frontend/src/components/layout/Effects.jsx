import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import { useState } from 'react';
import { useScrollTo } from '../../app/smoothScroll.jsx';

/** Soft glows and a faint grid behind every page. Gradients only, so it stays cheap. */
export function Background() {
  const glow = (color, strength) => ({
    background: `radial-gradient(closest-side, color-mix(in oklab, ${color} ${strength}%, transparent), transparent)`,
  });
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="grid-pattern absolute inset-0" />
      <div className="absolute -top-[20vh] -left-[10vw] size-[60vw] animate-drift rounded-full" style={glow('var(--accent)', 17)} />
      <div className="absolute top-[30vh] -right-[15vw] size-[50vw] animate-drift rounded-full [animation-delay:-11s]" style={glow('var(--accent-2)', 12)} />
    </div>
  );
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 });
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-0.75 origin-left bg-accent" style={{ scaleX }} />;
}

export function BackToTop() {
  const { scrollY, scrollYProgress } = useScroll();
  const [visible, setVisible] = useState(false);
  const scrollTo = useScrollTo();
  useMotionValueEvent(scrollY, 'change', (value) => setVisible(value > 700));

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={() => scrollTo(0)}
          aria-label="Back to top"
          className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid size-12 place-items-center rounded-full border bg-surface/90 shadow-lg backdrop-blur hover:text-accent-text sm:right-[max(1.5rem,env(safe-area-inset-right))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))]"
          initial={{ opacity: 0, scale: 0.6, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 12 }}
          whileHover={{ y: -3 }}
        >
          <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden>
            <motion.circle cx="24" cy="24" r="22" fill="none" stroke="var(--accent)" strokeWidth="2.5" style={{ pathLength: scrollYProgress }} />
          </svg>
          <ArrowUp className="size-5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
