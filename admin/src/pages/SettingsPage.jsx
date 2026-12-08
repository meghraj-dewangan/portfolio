import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Eye, EyeOff, Save } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { ImageUpload } from '../components/common/ImageUpload.jsx';
import { SortableList } from '../components/common/SortableList.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/Field.jsx';
import { PageHeader, Section, Segmented } from '../components/ui/Page.jsx';
import { env } from '../config/env.js';
import { useFormState } from '../hooks/useFormState.js';
import { useUnsavedWarning } from '../hooks/useUnsavedWarning.js';
import { api, errorMessage, fieldErrors, get } from '../lib/api.js';
import { cn } from '../lib/utils.js';

const TABS = [
  { value: 'general', label: 'General' },
  { value: 'appearance', label: 'Appearance' },
  { value: 'sections', label: 'Sections' },
  { value: 'seo', label: 'SEO' },
];

const ACCENTS = ['#14b8a6', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e'];

const toForm = ({ effectiveSiteName: _name, seo, sections, ...rest }) => ({
  ...rest,
  seoTitle: seo.title,
  seoDescription: seo.description,
  seoKeywords: seo.keywords,
  ogImage: seo.ogImage,
  sections: sections.map((section) => ({ ...section, id: section.key })),
});

const toPayload = ({ seoTitle, seoDescription, seoKeywords, ogImage, logo, favicon, sections, ...rest }) => ({
  ...rest,
  logo: logo?.id ?? null,
  favicon: favicon?.id ?? null,
  seo: { title: seoTitle, description: seoDescription, keywords: seoKeywords, ogImage: ogImage?.id ?? null },
  sections: sections.map(({ id: _id, ...section }) => section),
});

function SettingsForm({ settings }) {
  const [tab, setTab] = useState('general');
  const { values, errors, setErrors, set, dirty, reset } = useFormState(() => toForm(settings));
  const [busy, setBusy] = useState({});
  useUnsavedWarning(dirty);

  const track = (key) => (value) => setBusy((current) => (current[key] === value ? current : { ...current, [key]: value }));
  // stable callbacks, so the upload components do not report in a loop
  const trackLogo = useCallback(track('logo'), []);
  const trackFavicon = useCallback(track('favicon'), []);
  const trackOg = useCallback(track('og'), []);

  const save = useMutation({
    mutationFn: async () => (await api.patch('/admin/settings', toPayload(values))).data.data,
    onSuccess: (saved) => {
      toast.success('Settings saved');
      reset(toForm(saved));
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });

  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });
  const setSection = (key, changes) =>
    set('sections', (list) => list.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!save.isPending) save.mutate();
      }}
    >
      <PageHeader
        title="Site settings"
        description="Control how your public website looks and behaves."
        actions={
          <Button type="submit" loading={save.isPending} disabled={Object.values(busy).some(Boolean)}>
            <Save className="size-4" /> Save settings
          </Button>
        }
      />
      <div className="mb-4">
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </div>

      {/* tabs are hidden rather than removed so unsaved uploads are not lost */}
      <div className={cn('max-w-3xl space-y-4', tab !== 'general' && 'hidden')}>
        <Section title="Identity">
          <Field label="Site name" error={errors.siteName} hint={`Leave empty to use "${env.appName}" from the environment`}>
            {(props) => <Input {...props} {...bind('siteName')} maxLength={60} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUpload label="Logo" value={values.logo} onChange={(a) => set('logo', a)} category="settings" role="logo" fit="contain" className="h-32" onBusyChange={trackLogo} hint="Shown in the header" />
            <ImageUpload label="Favicon" value={values.favicon} onChange={(a) => set('favicon', a)} category="settings" role="favicon" fit="contain" className="h-32" onBusyChange={trackFavicon} hint="Square, used in the browser tab" />
          </div>
        </Section>
        <Section title="Text">
          <Field label="Footer text" error={errors.footerText}>
            {(props) => <Textarea {...props} rows={2} {...bind('footerText')} placeholder="A short line about you" />}
          </Field>
          <Field label="Contact section note" error={errors.contactNote}>
            {(props) => <Textarea {...props} rows={2} {...bind('contactNote')} placeholder="Have a project in mind? Send me a message." />}
          </Field>
        </Section>
      </div>

      <div className={cn('max-w-3xl space-y-4', tab !== 'appearance' && 'hidden')}>
        <Section title="Accent colour" description="Used for buttons, links and highlights on your site.">
          <div className="flex flex-wrap items-center gap-3">
            {ACCENTS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Use ${color}`}
                aria-pressed={values.accentColor === color}
                onClick={() => set('accentColor', color)}
                style={{ background: color }}
                className="grid size-7 place-items-center rounded-full ring-offset-2 ring-offset-surface transition-transform hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-ink"
              >
                {values.accentColor === color && <Check className="size-3.5 text-white" />}
              </button>
            ))}
            <label className="flex items-center gap-2 text-sm text-muted">
              Custom
              <input type="color" value={values.accentColor} onChange={(e) => set('accentColor', e.target.value)} className="swatch" />
            </label>
          </div>
          {errors.accentColor && <p className="text-xs text-danger">{errors.accentColor}</p>}
          <Field label="Default theme" hint="Visitors can still switch it themselves">
            {(props) => (
              <Select {...props} {...bind('defaultTheme')}>
                <option value="system">Match the visitor's device</option>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </Select>
            )}
          </Field>
        </Section>
      </div>

      <div className={cn('max-w-3xl', tab !== 'sections' && 'hidden')}>
        <Section title="Home page sections" description="Drag to reorder, rename headings, or hide what you do not need. The hero always stays first.">
          <SortableList items={values.sections} onReorder={(next) => set('sections', next)}>
            {(section, handle) => (
              <div className="flex items-center gap-3 p-3">
                {handle}
                <div className={cn('grid flex-1 gap-2 sm:grid-cols-2', !section.visible && 'opacity-50')}>
                  <Input aria-label={`${section.key} heading`} value={section.title} maxLength={60} onChange={(e) => setSection(section.key, { title: e.target.value })} />
                  <Input aria-label={`${section.key} subheading`} value={section.subtitle} maxLength={120} onChange={(e) => setSection(section.key, { subtitle: e.target.value })} />
                </div>
                <span className="hidden w-24 text-xs text-muted capitalize md:block">{section.key}</span>
                <IconButton label={section.visible ? `Hide ${section.key}` : `Show ${section.key}`} onClick={() => setSection(section.key, { visible: !section.visible })}>
                  {section.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                </IconButton>
              </div>
            )}
          </SortableList>
        </Section>
      </div>

      <div className={cn('max-w-3xl', tab !== 'seo' && 'hidden')}>
        <Section title="Search and sharing" description="How your site appears on Google and when the link is shared.">
          <Field label="Page title" error={errors['seo.title']} hint={`${values.seoTitle.length}/70`}>
            {(props) => <Input {...props} {...bind('seoTitle')} maxLength={70} />}
          </Field>
          <Field label="Description" error={errors['seo.description']} hint={`${values.seoDescription.length}/200`}>
            {(props) => <Textarea {...props} rows={3} {...bind('seoDescription')} maxLength={200} />}
          </Field>
          <Field label="Keywords" error={errors['seo.keywords']} hint="Comma separated">
            {(props) => <Input {...props} {...bind('seoKeywords')} maxLength={300} />}
          </Field>
          <ImageUpload label="Share image" value={values.ogImage} onChange={(a) => set('ogImage', a)} category="settings" role="share" className="aspect-[1200/630] max-w-md" onBusyChange={trackOg} hint="1200 × 630 works best" />
        </Section>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['settings-form'],
    queryFn: () => get('/admin/settings'),
    gcTime: 0,
    refetchOnReconnect: false,
  });

  if (isPending) return <ListSkeleton rows={4} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return <SettingsForm settings={data} />;
}
