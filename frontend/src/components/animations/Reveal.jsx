import { motion } from 'motion/react';

const OFFSETS = { up: { y: 36 }, down: { y: -36 }, left: { x: 40 }, right: { x: -40 }, zoom: { scale: 0.92 } };

/** Fades and slides its content in the first time it scrolls into view. */
export function Reveal({ children, from = 'up', delay = 0, className, as = 'div', ...props }) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      initial={{ opacity: 0, ...OFFSETS[from] }}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      // "some" and not a percentage: a very tall block (long description on a phone)
      // might never have that share of itself on screen and would stay invisible
      viewport={{ once: true, amount: 'some', margin: '0px 0px -60px 0px' }}
      transition={{ duration: 0.65, delay, ease: [0.2, 0.7, 0.2, 1] }}
      {...props}
    >
      {children}
    </Component>
  );
}
