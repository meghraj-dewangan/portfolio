import { useMutation, useQuery } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ImageUpload } from '../components/common/ImageUpload.jsx';
import { MarkdownEditor } from '../components/common/MarkdownEditor.jsx';
import { TagInput } from '../components/common/TagInput.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Field, Input, Switch, Textarea } from '../components/ui/Field.jsx';
import { PageHeader, Section } from '../components/ui/Page.jsx';
import { useFormState } from '../hooks/useFormState.js';
import { useUnsavedWarning } from '../hooks/useUnsavedWarning.js';
import { api, errorMessage, fieldErrors, get } from '../lib/api.js';

const toForm = ({ resume: _resume, ...profile }) => ({
  ...profile,
  stats: profile.stats.map((item) => ({ ...item, key: crypto.randomUUID() })),
});

function ProfileForm({ profile }) {
  const { values, errors, setErrors, set, dirty, reset } = useFormState(() => toForm(profile));
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [aboutBusy, setAboutBusy] = useState(false);
  useUnsavedWarning(dirty);

  const save = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch('/admin/profile', {
        ...values,
        avatar: values.avatar?.id ?? null,
        aboutImage: values.aboutImage?.id ?? null,
        stats: values.stats
          .filter((item) => item.label.trim() && item.value.trim())
          .map(({ label, value }) => ({ label, value })),
      });
      return data.data;
    },
    onSuccess: (saved) => {
      toast.success('Profile saved');
      reset(toForm(saved));
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });

  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });
  const setStat = (key, field, value) =>
    set('stats', (list) => list.map((item) => (item.key === key ? { ...item, [field]: value } : item)));

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!save.isPending) save.mutate();
      }}
    >
      <PageHeader
        title="Profile"
        description="Who you are. This fills the hero and about sections."
        actions={
          <Button type="submit" loading={save.isPending} disabled={avatarBusy || aboutBusy}>
            <Save className="size-4" /> Save profile
          </Button>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Section title="Introduction">
          <div className="flex flex-wrap items-start gap-4">
            <ImageUpload
              label="Your photo"
              value={values.avatar}
              onChange={(asset) => set('avatar', asset)}
              category="profile"
              role="avatar"
              round
              onBusyChange={setAvatarBusy}
              hint="Square works best"
            />
            <div className="min-w-48 flex-1">
              <ImageUpload
                label="About section image"
                value={values.aboutImage}
                onChange={(asset) => set('aboutImage', asset)}
                category="profile"
                role="about"
                className="h-32"
                onBusyChange={setAboutBusy}
              />
            </div>
          </div>
          <Field label="Full name" error={errors.name}>
            {(props) => <Input {...props} {...bind('name')} />}
          </Field>
          <Field label="Headline" error={errors.headline} hint="One strong line about what you do">
            {(props) => <Input {...props} {...bind('headline')} />}
          </Field>
          <Field label="Roles" error={errors.roles} hint="Typed out one after another on your home page">
            {(props) => <TagInput {...props} max={10} value={values.roles} onChange={(next) => set('roles', next)} placeholder="Full Stack Developer" />}
          </Field>
          <Field label="Short intro" error={errors.intro}>
            {(props) => <Textarea {...props} rows={3} maxLength={500} {...bind('intro')} />}
          </Field>
        </Section>

        <div className="space-y-4">
          <Section title="Contact details" description="Shown publicly in the contact section.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Public email" error={errors.email}>
                {(props) => <Input {...props} type="email" {...bind('email')} />}
              </Field>
              <Field label="Phone" error={errors.phone}>
                {(props) => <Input {...props} type="tel" {...bind('phone')} />}
              </Field>
            </div>
            <Field label="Location" error={errors.location}>
              {(props) => <Input {...props} {...bind('location')} />}
            </Field>
            <Switch label="Open to work" description="Shows a green badge on your home page" checked={values.available} onChange={(next) => set('available', next)} />
            {values.available && (
              <Field label="Badge text" error={errors.availabilityLabel}>
                {(props) => <Input {...props} {...bind('availabilityLabel')} />}
              </Field>
            )}
          </Section>

          <Section title="Highlights" description="Numbers that count up in the about section (up to 6).">
            {values.stats.map((stat) => (
              <div key={stat.key} className="flex gap-2">
                <Input aria-label="Value" placeholder="10+" value={stat.value} maxLength={20} onChange={(e) => setStat(stat.key, 'value', e.target.value)} className="w-24" />
                <Input aria-label="Label" placeholder="Projects completed" value={stat.label} maxLength={40} onChange={(e) => setStat(stat.key, 'label', e.target.value)} />
                <IconButton label="Remove highlight" variant="dangerGhost" onClick={() => set('stats', (list) => list.filter((item) => item.key !== stat.key))}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            ))}
            {values.stats.length < 6 && (
              <Button variant="secondary" size="sm" onClick={() => set('stats', (list) => [...list, { key: crypto.randomUUID(), label: '', value: '' }])}>
                <Plus className="size-4" /> Add highlight
              </Button>
            )}
          </Section>
        </div>

        <Section title="About me" className="xl:col-span-2">
          <Field error={errors.about} hint="Formatting uses Markdown">
            {(props) => <MarkdownEditor {...props} aria-label="About me" value={values.about} onChange={(next) => set('about', next)} />}
          </Field>
        </Section>
      </div>
    </form>
  );
}

export default function ProfilePage() {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['profile'],
    queryFn: () => get('/admin/profile'),
    gcTime: 0,
    refetchOnReconnect: false,
  });

  if (isPending) return <ListSkeleton rows={5} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return <ProfileForm profile={data} />;
}
