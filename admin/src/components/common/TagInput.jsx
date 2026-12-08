import { X } from 'lucide-react';
import { useState } from 'react';

/** Type a value and press Enter or comma. Pasting a comma separated list works too. */
export function TagInput({ value = [], onChange, placeholder = 'Type and press Enter', max = 30, ...props }) {
  const [draft, setDraft] = useState('');

  function add(text) {
    const next = text
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter((item) => item && !value.some((existing) => existing.toLowerCase() === item.toLowerCase()));
    if (next.length) onChange([...value, ...new Set(next)].slice(0, max));
    setDraft('');
  }

  return (
    <div className="control flex flex-wrap items-center gap-1.5 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((item) => item !== tag))}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        {...props}
        value={draft}
        placeholder={value.length ? '' : placeholder}
        className="min-w-28 flex-1 bg-transparent py-0.5 text-sm outline-none"
        onChange={(event) =>
          /[,\n]/.test(event.target.value) ? add(event.target.value) : setDraft(event.target.value)
        }
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            add(draft);
          } else if (event.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => draft && add(draft)}
      />
    </div>
  );
}
