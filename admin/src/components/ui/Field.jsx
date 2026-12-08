import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from '../../lib/utils.js';

/** Label + control + hint/error. `children` receives the props that tie them together. */
export function Field({ label, labelEnd, error, hint, required, className, children }) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        // labelEnd sits outside the label so it does not become part of the field's name
        <div className={cn(labelEnd && 'flex min-h-5 items-center justify-between gap-2')}>
          <label htmlFor={id} className="block text-xs font-medium">
            {label}
            {required && <span className="text-danger"> *</span>}
          </label>
          {labelEnd}
        </div>
      )}
      {children({
        id,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': error || hint ? messageId : undefined,
      })}
      {(error || hint) && (
        <p id={messageId} className={cn('text-2xs', error ? 'text-danger' : 'text-muted')}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export const Input = ({ className, ...props }) => <input className={cn('control', className)} {...props} />;

export const Textarea = ({ className, rows = 4, ...props }) => (
  <textarea rows={rows} className={cn('control resize-y', className)} {...props} />
);

export { Combobox, Select } from './Select.jsx';
export { DatePicker } from './DatePicker.jsx';

export function PasswordInput({ className, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? 'text' : 'password'} className={cn('control pr-9', className)} {...props} />
      <button
        type="button"
        onClick={() => setShow((value) => !value)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 grid w-9 place-items-center text-muted hover:text-ink"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function Switch({ checked, onChange, label, description, disabled, ...props }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      {(label || description) && (
        <span>
          <span className="block text-sm font-medium">{label}</span>
          {description && <span className="block text-xs text-muted">{description}</span>}
        </span>
      )}
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        {...props}
      />
      <span
        aria-hidden
        className="relative h-4.5 w-8 shrink-0 rounded-full bg-line-strong transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-3.5 peer-focus-visible:ring-3 peer-focus-visible:ring-accent/40"
      />
    </label>
  );
}
