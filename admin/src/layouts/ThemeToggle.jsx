import { useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../app/theme.jsx';
import { prefersReducedMotion } from '../lib/utils.js';

// matches the round button on the public site
const BUTTON =
  'grid shrink-0 place-items-center rounded-full border bg-surface/70 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-accent hover:text-accent size-8';

export function ThemeToggle() {
  const { isDark, setTheme } = useTheme();
  const iconRef = useRef(null);
  const next = isDark ? 'light' : 'dark';
  const Icon = isDark ? Moon : Sun;

  return (
    <button
      type="button"
      className={BUTTON}
      aria-label={`Theme: ${isDark ? 'dark' : 'light'}. Switch to ${next}`}
      title={`Switch to ${next} mode`}
      onClick={(event) => {
        const btn = event.currentTarget;
        const box = btn.getBoundingClientRect();

        if (!prefersReducedMotion()) {
          btn.animate(
            [
              { transform: 'scale(1)' },
              { transform: 'scale(0.82)', offset: 0.25 },
              { transform: 'scale(1.1)', offset: 0.65 },
              { transform: 'scale(1)' },
            ],
            { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
          iconRef.current?.animate(
            [
              { transform: 'rotate(-90deg) scale(0.6)' },
              { transform: 'rotate(0deg) scale(1)' },
            ],
            { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }

        setTheme(next, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
      }}
    >
      <span ref={iconRef} className="inline-flex">
        <Icon className="size-4.5" />
      </span>
    </button>
  );
}
