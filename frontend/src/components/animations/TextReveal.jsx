import { motion } from 'motion/react';
import { cn } from '../../lib/utils.js';

const WORD = {
  below: { y: '110%' },
  shown: ({ delay }) => ({ y: 0, transition: { duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] } }),
};

/** Words rise into place one after another. Screen readers get the plain sentence. */
export function TextReveal({ text, delay = 0, className, wordClassName }) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {/* this wrapper is watched, because the words themselves start hidden behind a mask */}
      <motion.span aria-hidden initial="below" whileInView="shown" viewport={{ once: true }}>
        {text.split(' ').map((word, index) => (
          // padding keeps descenders (g, y, p) from being clipped by the mask
          <span key={`${word}-${index}`} className="-mb-[0.15em] inline-block overflow-hidden pb-[0.15em] align-bottom">
            <motion.span className={cn('inline-block', wordClassName)} variants={WORD} custom={{ delay: delay + index * 0.07 }}>
              {word}
            </motion.span>
            &nbsp;
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/** A marker stroke that draws itself under a heading word. */
export function Underline({ delay = 0.35 }) {
  return (
    <svg viewBox="0 0 200 12" preserveAspectRatio="none" className="mt-1 h-3 w-28 text-accent" aria-hidden>
      <motion.path
        d="M3 8 C 50 2, 105 2, 197 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay, ease: 'easeOut' }}
      />
    </svg>
  );
}
