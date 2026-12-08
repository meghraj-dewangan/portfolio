import { animate, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

/** Counts up to the number inside values like "15+" or "99%"; other text is shown as is. */
export function CountUp({ value }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const match = String(value).match(/^(\D*)(\d+)(.*)$/);
  const [prefix, digits, suffix] = match ? match.slice(1) : [];

  useEffect(() => {
    if (!inView || !match || reduced) return undefined;
    const controls = animate(0, Number(digits), {
      duration: 1.4,
      ease: 'easeOut',
      onUpdate: (latest) => {
        if (ref.current) ref.current.textContent = `${prefix}${Math.round(latest)}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [inView, reduced, prefix, digits, suffix]);

  return <span ref={ref}>{value}</span>;
}
