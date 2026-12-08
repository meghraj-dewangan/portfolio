import { useMutation } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { ImageUpload } from '../../components/common/ImageUpload.jsx';
import { TagInput } from '../../components/common/TagInput.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Combobox, DatePicker, Field, Input, Select, Switch, Textarea } from '../../components/ui/Field.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useFormState } from '../../hooks/useFormState.js';
import { api, errorMessage, fieldErrors } from '../../lib/api.js';
import { cn } from '../../lib/utils.js';
import { brandStyle } from './brand.js';

const EMPTY = { tags: [], switch: false, image: null };

// "computed" fields are only shown, never stored or sent
const stored = (fields) => fields.filter((field) => field.type !== 'computed');

function initialValues(fields, item) {
  return Object.fromEntries(
    stored(fields).map(({ name, type, default: fallback }) => {
      let value = item ? item[name] : fallback;
      if (type === 'date' && value) value = value.slice(0, 10);
      return [name, value ?? EMPTY[type] ?? ''];
    }),
  );
}

function toPayload(fields, values) {
  return Object.fromEntries(
    stored(fields).map(({ name, type, hidden }) => {
      if (hidden?.(values)) return [name, type === 'date' ? null : ''];
      if (type === 'image') return [name, values[name]?.id ?? null];
      return [name, values[name]];
    }),
  );
}

function Rating({ value, onChange }) {
  return (
    <div className="flex h-8.5 items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" role="radio" aria-checked={value === star} aria-label={`${star} star`} onClick={() => onChange(star)}>
          <Star className={cn('size-5 transition-transform hover:scale-110', star <= value ? 'fill-amber-400 text-amber-400' : 'text-line')} />
        </button>
      ))}
    </div>
  );
}

function PlatformPicker({ platforms, value, onChange, ...props }) {
  return (
    <div {...props} role="group" aria-label="Platform" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {Object.entries(platforms).map(([key, platform]) => {
        const Icon = platform.icon;
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(key)}
            style={brandStyle(platform)}
            className={cn(
              'flex flex-col items-center gap-1 rounded-md border px-1 py-2 text-2xs font-medium transition-colors',
              selected ? 'border-(--brand) bg-surface-2 text-ink ring-1 ring-(--brand)' : 'text-muted hover:border-line-strong hover:text-ink',
            )}
          >
            <span className="grid size-7 place-items-center rounded-full text-(--brand-on)" style={{ background: 'var(--brand-fill)' }}>
              <Icon className="size-3.5" />
            </span>
            <span className="max-w-full truncate">{platform.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Control({ field, values, set, clearError, props, setBusy, config }) {
  const { name, type = 'text', options } = field;
  const value = values[name];
  const placeholder = typeof field.placeholder === 'function' ? field.placeholder(values) : field.placeholder;

  switch (type) {
    case 'textarea':
      return <Textarea {...props} value={value} placeholder={placeholder} onChange={(e) => set(name, e.target.value)} />;
    case 'select':
      return (
        <Select {...props} value={value} onChange={(e) => set(name, e.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      );
    case 'platform':
      return <PlatformPicker {...props} platforms={options} value={value} onChange={(next) => set(name, next)} />;
    case 'suggest':
      return <Combobox {...props} options={options} value={value} onChange={(e) => set(name, e.target.value)} />;
    case 'date':
      return <DatePicker {...props} value={value} onChange={(e) => set(name, e.target.value)} />;
    case 'computed':
      return <Input {...props} readOnly tabIndex={-1} value={field.compute(values)} placeholder={field.empty} className="bg-surface-2 font-medium" />;
    case 'tags':
      return <TagInput {...props} value={value} onChange={(next) => set(name, next)} />;
    case 'rating':
      return <Rating value={value} onChange={(next) => set(name, next)} />;
    case 'image':
      return (
        <ImageUpload
          value={value}
          onChange={(next) => set(name, next)}
          category={config.category}
          itemName={values[config.nameField]}
          needsName
          role={field.role}
          round={field.round}
          fit={field.round ? 'cover' : 'contain'}
          className="aspect-video max-w-sm"
          onBusyChange={setBusy}
        />
      );
    default:
      return (
        <Input
          {...props}
          type={type}
          inputMode={field.inputMode}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            set(name, e.target.value);
            // an error about two fields together may be fixed from either one
            field.clears?.forEach(clearError);
          }}
        />
      );
  }
}

export function ResourceForm({ config, item, onClose, onSaved }) {
  const { values, errors, setErrors, set } = useFormState(() => initialValues(config.fields, item));
  const [busy, setBusy] = useState(false);
  const clearError = (name) => setErrors((current) => ({ ...current, [name]: undefined }));
  const formId = useId();

  const save = useMutation({
    mutationFn: () => {
      const payload = toPayload(config.fields, values);
      return item ? api.patch(`${config.endpoint}/${item.id}`, payload) : api.post(config.endpoint, payload);
    },
    onSuccess: () => {
      toast.success(item ? 'Changes saved' : `New ${config.singular} added`);
      onSaved();
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      size={config.size}
      title={item ? `Edit ${config.singular}` : `Add ${config.singular}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={save.isPending} disabled={busy}>
            {item ? 'Save changes' : 'Add'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && !save.isPending) save.mutate();
        }}
      >
        {config.fields
          .filter((field) => !field.hidden?.(values))
          .map((field) => {
            const className = field.full ? 'sm:col-span-2' : undefined;
            if (field.type === 'switch') {
              return (
                <div key={field.name} className={className}>
                  <Switch
                    label={field.label}
                    description={field.description}
                    checked={values[field.name]}
                    onChange={(next) => set(field.name, next)}
                  />
                </div>
              );
            }
            return (
              <Field key={field.name} label={field.label} required={field.required} error={errors[field.name]} className={className}>
                {(props) => <Control field={field} values={values} set={set} clearError={clearError} props={props} setBusy={setBusy} config={config} />}
              </Field>
            );
          })}
      </form>
    </Modal>
  );
}
