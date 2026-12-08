import { Check, ChevronDown } from 'lucide-react';
import { Children, useEffect, useId, useRef, useState } from 'react';
import { cn } from '../../lib/utils.js';
import { Floating } from './Floating.jsx';

const optionClass = (active) =>
  cn('flex min-h-7.5 cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm select-none', active && 'bg-surface-2');

function OptionList({ id, anchor, options, active, selected, onActive, onPick, onClose }) {
  useEffect(() => {
    document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [id, active]);

  return (
    <Floating anchor={anchor} onClose={onClose} matchWidth className="p-1">
      {/* keeps the focus on the control while the list is used */}
      <ul id={id} role="listbox" className="max-h-60 overflow-y-auto" onPointerDown={(event) => event.preventDefault()}>
        {options.map((option, index) => (
          <li
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            aria-selected={option.value === selected}
            onPointerMove={() => onActive(index)}
            // a click on a portal still bubbles to a wrapping <label> in React
            onClick={(event) => {
              event.preventDefault();
              onPick(option.value);
            }}
            className={optionClass(index === active)}
          >
            <span className="flex-1 truncate">{option.label}</span>
            {option.value === selected && <Check className="size-3.5 shrink-0 text-accent" />}
          </li>
        ))}
      </ul>
    </Floating>
  );
}

/**
 * Dropdown used instead of the browser's <select>. It takes <option> children and
 * reports changes as `event.target.value`, like the element it replaces.
 */
export function Select({ value, onChange, children, className, disabled, ...props }) {
  const options = Children.toArray(children).map((child) => ({
    value: String(child.props.value),
    label: child.props.children,
  }));
  const current = options.findIndex((option) => option.value === String(value));
  const anchor = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const show = () => {
    if (disabled) return;
    // Safari does not focus a button when it is clicked
    anchor.current.focus();
    setActive(Math.max(current, 0));
    setOpen(true);
  };
  const pick = (next) => {
    setOpen(false);
    anchor.current.focus();
    if (next !== String(value)) onChange({ target: { value: next } });
  };

  function onKeyDown(event) {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    // a space belongs to the word being typed, if one is in progress
    const typing = Date.now() - typed.current.at < 600;
    const moves = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 };
    if (key in moves) {
      event.preventDefault();
      setActive(Math.min(Math.max(moves[key], 0), options.length - 1));
    } else if (key === 'Enter' || (key === ' ' && !typing)) {
      event.preventDefault();
      pick(options[active].value);
    } else if (key === 'Escape') {
      // only the list closes, not the dialog around it
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (key === 'Tab') {
      setOpen(false);
    } else if (key.length === 1) {
      event.preventDefault();
      typed.current = { text: (typing ? typed.current.text : '') + key.toLowerCase(), at: Date.now() };
      const found = options.findIndex((option) => String(option.label).toLowerCase().startsWith(typed.current.text));
      if (found >= 0) setActive(found);
    }
  }

  return (
    <>
      <button
        {...props}
        ref={anchor}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={cn('control flex items-center justify-between gap-2 text-left', className)}
      >
        <span className="truncate">{options[current]?.label ?? 'Select…'}</span>
        <ChevronDown className={cn('size-3.5 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <OptionList
          id={listId}
          anchor={anchor}
          options={options}
          active={active}
          selected={String(value)}
          onActive={setActive}
          onPick={pick}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** A text box with suggestions: pick one or type something of your own. */
export function Combobox({ value, onChange, options, className, ...props }) {
  const anchor = useRef(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const term = value.trim().toLowerCase();
  // an exact match means "show me the others", not "filter down to this one"
  const exact = options.some((option) => option.toLowerCase() === term);
  const matches = options
    .filter((option) => exact || option.toLowerCase().includes(term))
    .map((option) => ({ value: option, label: option }));
  const visible = open && matches.length > 0;

  const show = () => {
    setActive(-1);
    setOpen(true);
  };
  const pick = (next) => {
    setOpen(false);
    onChange({ target: { value: next } });
  };

  function onKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!visible) return show();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => Math.min(Math.max(index + step, 0), matches.length - 1));
    } else if (event.key === 'Enter' && visible && matches[active]) {
      event.preventDefault();
      pick(matches[active].value);
    } else if (event.key === 'Escape' && visible) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
    return undefined;
  }

  return (
    <div ref={anchor} className="relative">
      <input
        {...props}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => {
          onChange(event);
          show();
        }}
        onClick={show}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={cn('control pr-8', className)}
      />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted" />
      {visible && (
        <OptionList
          id={listId}
          anchor={anchor}
          options={matches}
          active={active}
          selected={value}
          onActive={setActive}
          onPick={pick}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
