import { Undo2 } from 'lucide-react';
import { Badge } from '../../components/ui/Feedback.jsx';
import { Combobox, Field, Input, PasswordInput, Select } from '../../components/ui/Field.jsx';

const SOURCES = {
  admin: { label: 'Saved here', tone: 'accent' },
  env: { label: 'From .env', tone: 'neutral' },
  default: { label: 'Default', tone: 'neutral' },
  none: { label: 'Not set', tone: 'warning' },
};

const link = 'inline-flex items-center gap-1 font-medium text-accent hover:underline';

/**
 * One setting. `draft` is undefined (untouched), a string (new value) or
 * null (remove the saved value and fall back to .env).
 */
export function SettingField({ name, label, hint, form, options, suggestions, secret, className, ...input }) {
  const info = form.fields[name];
  const draft = form.draft[name];
  const resetting = draft === null;
  const source = SOURCES[info.source];

  const current = secret ? '' : String(info.value ?? '');
  const value = resetting ? '' : (draft ?? current);
  const onChange = (event) => form.change(name, event.target.value, current);

  const fallbackName = { env: 'the .env value', default: 'the default' }[info.fallbackSource];

  const status = !resetting && (
    <span className="flex shrink-0 items-center gap-2 text-2xs">
      {(info.source === 'admin' || info.unreadable) && draft === undefined && (
        <button type="button" className={link} onClick={() => form.reset(name)}>
          {fallbackName ? `Use ${fallbackName}` : 'Remove'}
        </button>
      )}
      <Badge tone={source.tone}>{source.label}</Badge>
    </span>
  );

  // a line under the field only when there is something to say
  let note = null;
  if (resetting) {
    note = (
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="text-warning">Will be removed when you save.</span>
        <button type="button" className={link} onClick={() => form.undo(name)}>
          <Undo2 className="size-3" /> Undo
        </button>
      </span>
    );
  } else if (info.unreadable) {
    note = <span className="text-danger">The saved value can no longer be read. Enter it again.</span>;
  } else if (hint) {
    note = hint;
  }

  const error = form.errors[name];

  return (
    <Field label={label} labelEnd={status} hint={note} error={error} className={className}>
      {(props) => {
        if (options) {
          return (
            <Select {...props} value={value || String(info.fallback ?? '')} onChange={onChange} disabled={resetting}>
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          );
        }
        if (suggestions) {
          return <Combobox {...props} {...input} options={suggestions} value={value} onChange={onChange} disabled={resetting} spellCheck={false} />;
        }
        const Control = secret ? PasswordInput : Input;
        return (
          <Control
            {...props}
            {...input}
            value={value}
            onChange={onChange}
            disabled={resetting}
            spellCheck={false}
            // browsers would otherwise offer the login password for these
            autoComplete={secret ? 'new-password' : 'off'}
            {...(secret && {
              placeholder: info.configured ? `Saved ${info.hint} · type to replace` : 'Not set',
            })}
          />
        );
      }}
    </Field>
  );
}
