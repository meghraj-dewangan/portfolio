import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils.js';
import { Floating } from './Floating.jsx';

// values are plain "YYYY-MM-DD" strings, so everything is worked out in UTC
const utc = (year, month, day) => new Date(Date.UTC(year, month, day));
const iso = (date) => date.toISOString().slice(0, 10);
const parse = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null);
const format = (date, options) => date.toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });
const today = () => {
  const now = new Date();
  return utc(now.getFullYear(), now.getMonth(), now.getDate());
};

/** Moves by whole months without skipping one (31 Jan + 1 month is the end of February). */
function addMonths(date, count) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + count;
  const last = utc(year, month + 1, 0).getUTCDate();
  return utc(year, month, Math.min(date.getUTCDate(), last));
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const cell = 'grid place-items-center rounded text-xs transition-colors';
const idle = 'hover:bg-surface-2';
const chosen = 'bg-accent font-semibold text-accent-ink';
const arrow = 'grid size-7 place-items-center rounded text-muted hover:bg-surface-2 hover:text-ink';

function Calendar({ value, onPick }) {
  const selected = parse(value);
  const [focus, setFocus] = useState(selected ?? today());
  const [view, setView] = useState('days');
  const root = useRef(null);
  const follow = useRef(true); // move keyboard focus to the highlighted day

  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    root.current.querySelector('[data-focus]')?.focus({ preventScroll: true });
  }, [focus, view]);

  const year = focus.getUTCFullYear();
  const month = focus.getUTCMonth();
  const firstYear = year - (year % 12);
  const step = { days: 1, months: 12, years: 144 }[view];

  const go = (next, nextView = view) => {
    follow.current = true;
    setFocus(next);
    setView(nextView);
  };

  function onGridKey(event) {
    const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    const months = { PageUp: -1, PageDown: 1 }[event.key];
    if (!days && !months) return;
    event.preventDefault();
    go(days ? utc(year, month, focus.getUTCDate() + days) : addMonths(focus, months));
  }

  // weeks start on Monday
  const offset = (utc(year, month, 1).getUTCDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, index) => utc(year, month, index - offset + 1));

  return (
    <div ref={root} className="w-60">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous" className={arrow} onClick={() => setFocus(addMonths(focus, -step))}>
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          className="h-7 rounded px-2 text-xs font-semibold hover:bg-surface-2"
          // nothing is above the years view
          onClick={() => view !== 'years' && go(focus, view === 'days' ? 'months' : 'years')}
          aria-live="polite"
        >
          {view === 'days' && format(focus, { month: 'long', year: 'numeric' })}
          {view === 'months' && year}
          {view === 'years' && `${firstYear} – ${firstYear + 11}`}
        </button>
        <button type="button" aria-label="Next" className={arrow} onClick={() => setFocus(addMonths(focus, step))}>
          <ChevronRight className="size-4" />
        </button>
      </div>

      {view === 'days' && (
        <div className="mt-1.5">
          <div className="grid grid-cols-7">
            {WEEKDAYS.map((name) => (
              <span key={name} className="py-1 text-center text-2xs text-muted">
                {name}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px" onKeyDown={onGridKey}>
            {days.map((day) => {
              const key = iso(day);
              const isFocus = key === iso(focus);
              return (
                <button
                  key={key}
                  type="button"
                  tabIndex={isFocus ? 0 : -1}
                  data-focus={isFocus || undefined}
                  aria-label={format(day, { day: 'numeric', month: 'long', year: 'numeric' })}
                  aria-pressed={key === value}
                  onClick={() => onPick(key)}
                  className={cn(
                    cell,
                    'h-8 tabular-nums',
                    key === value ? chosen : idle,
                    day.getUTCMonth() !== month && key !== value && 'text-muted/45',
                    key === iso(today()) && key !== value && 'font-semibold text-accent',
                  )}
                >
                  {day.getUTCDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view !== 'days' && (
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, index) => {
            const isMonth = view === 'months';
            const isFocus = isMonth ? index === month : firstYear + index === year;
            return (
              <button
                key={index}
                type="button"
                data-focus={isFocus || undefined}
                onClick={() =>
                  go(addMonths(focus, isMonth ? index - month : (firstYear + index - year) * 12), isMonth ? 'days' : 'months')
                }
                className={cn(cell, 'h-10', isFocus ? chosen : idle)}
              >
                {isMonth ? format(utc(year, index, 1), { month: 'short' }) : firstYear + index}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-2 flex justify-between border-t pt-2">
        <button type="button" className="rounded px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-ink" onClick={() => onPick('')}>
          Clear
        </button>
        <button type="button" className="rounded px-2 py-1 text-xs font-medium text-accent hover:bg-surface-2" onClick={() => onPick(iso(today()))}>
          Today
        </button>
      </div>
    </div>
  );
}

/** Date field used instead of the browser's date input. */
export function DatePicker({ value, onChange, className, ...props }) {
  const anchor = useRef(null);
  const [open, setOpen] = useState(false);
  const date = parse(value);

  const close = () => {
    setOpen(false);
    anchor.current.focus();
  };

  function onPanelKey(event) {
    // keys stay in the calendar, so a dialog around it does not react to them
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      const items = [...event.currentTarget.querySelectorAll('button:not([tabindex="-1"])')];
      const next = items.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
      event.preventDefault();
      items[(next + items.length) % items.length].focus();
    }
  }

  return (
    <>
      <button
        {...props}
        ref={anchor}
        type="button"
        // a combobox, so screen readers announce the chosen date with the label
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        // Escape from the field itself must not close a dialog around it
        onKeyDown={(event) => {
          if (open && event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
        }}
        className={cn('control flex items-center justify-between gap-2 text-left', className)}
      >
        <span className={cn('truncate', !date && 'text-muted/65')}>
          {date ? format(date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Select date'}
        </span>
        <CalendarDays className="size-3.5 shrink-0 text-muted" />
      </button>
      {open && (
        // focusable, so a click on a blank spot keeps the keyboard (and Escape) in here
        <Floating anchor={anchor} onClose={() => setOpen(false)} className="p-2" tabIndex={-1} role="dialog" aria-label="Choose a date" onKeyDown={onPanelKey}>
          <Calendar
            value={value}
            onPick={(next) => {
              close();
              if (next !== (value ?? '')) onChange({ target: { value: next } });
            }}
          />
        </Floating>
      )}
    </>
  );
}
