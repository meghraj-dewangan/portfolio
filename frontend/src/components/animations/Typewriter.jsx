import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../../lib/utils.js';

export function Typewriter({ words }) {
  const [{ index, length, deleting }, setState] = useState({ index: 0, length: 0, deleting: false });
  const still = prefersReducedMotion();
  const word = words[index % words.length] ?? '';

  useEffect(() => {
    if (still || !word) return undefined;
    const complete = !deleting && length >= word.length;
    const empty = deleting && length === 0;
    const wait = complete ? 1700 : empty ? 250 : deleting ? 35 : 70;

    const timer = setTimeout(() => {
      if (complete) {
        if (words.length > 1) setState((s) => ({ ...s, deleting: true }));
      } else if (empty) setState((s) => ({ index: s.index + 1, length: 0, deleting: false }));
      else setState((s) => ({ ...s, length: s.length + (deleting ? -1 : 1) }));
    }, wait);
    return () => clearTimeout(timer);
  }, [word, length, deleting, still, words.length]);

  return (
    <>
      <span className="sr-only">{words.join(', ')}</span>
      <span aria-hidden>
        {still ? word : word.slice(0, length)}
        {!still && <span className="ml-0.5 inline-block h-[1em] w-[3px] translate-y-[0.15em] animate-blink bg-accent" />}
      </span>
    </>
  );
}
