import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Save } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { GalleryUpload } from '../components/common/GalleryUpload.jsx';
import { ImageUpload } from '../components/common/ImageUpload.jsx';
import { MarkdownEditor } from '../components/common/MarkdownEditor.jsx';
import { TagInput } from '../components/common/TagInput.jsx';
import { Button, buttonClass } from '../components/ui/Button.jsx';
import { ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Combobox, DatePicker, Field, Input, Switch, Textarea } from '../components/ui/Field.jsx';
import { PageHeader, Section } from '../components/ui/Page.jsx';
import { env } from '../config/env.js';
import { useFormState } from '../hooks/useFormState.js';
import { useUnsavedWarning } from '../hooks/useUnsavedWarning.js';
import { api, errorMessage, fieldErrors, get } from '../lib/api.js';

const toForm = (project) => ({
  title: project?.title ?? '',
  slug: project?.slug ?? '',
  summary: project?.summary ?? '',
  description: project?.description ?? '',
  category: project?.category ?? 'Full Stack',
  techStack: project?.techStack ?? [],
  features: project?.features ?? [],
  cover: project?.cover ?? null,
  gallery: project?.gallery ?? [],
  liveUrl: project?.liveUrl ?? '',
  githubUrl: project?.githubUrl ?? '',
  client: project?.client ?? '',
  role: project?.role ?? '',
  completedAt: project?.completedAt?.slice(0, 10) ?? '',
  featured: project?.featured ?? false,
  status: project?.status ?? 'published',
});

function ProjectForm({ project }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const { values, errors, setErrors, set, dirty, reset } = useFormState(() => toForm(project));
  const [coverBusy, setCoverBusy] = useState(false);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const allowNavigation = useUnsavedWarning(dirty);
  const busy = coverBusy || galleryBusy;

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        ...values,
        cover: values.cover?.id ?? null,
        gallery: values.gallery.map((item) => item.id),
      };
      const request = project
        ? api.patch(`/admin/projects/${project.id}`, payload)
        : api.post('/admin/projects', payload);
      return (await request).data.data;
    },
    onSuccess: (saved) => {
      toast.success(project ? 'Project saved' : 'Project created');
      client.setQueryData(['project', saved.id], saved);
      client.invalidateQueries({ queryKey: ['projects'] });
      reset(toForm(saved));
      if (!project) {
        allowNavigation();
        navigate(`/projects/${saved.id}`, { replace: true });
      }
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });

  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !save.isPending) save.mutate();
      }}
    >
      <Link to="/projects" className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> All projects
      </Link>
      <PageHeader
        title={project ? 'Edit project' : 'New project'}
        description={project ? project.title : 'Images are saved in a folder named after the title.'}
        actions={
          <>
            {project && values.status === 'published' && !dirty && (
              <a href={`${env.siteUrl}/projects/${values.slug}`} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
                <ExternalLink className="size-4" /> View
              </a>
            )}
            <Button type="submit" loading={save.isPending} disabled={busy}>
              <Save className="size-4" /> {busy ? 'Uploading…' : 'Save project'}
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="space-y-4">
          <Section title="Basics">
            <Field label="Title" required error={errors.title}>
              {(props) => <Input {...props} {...bind('title')} placeholder="E-commerce website" />}
            </Field>
            <Field label="Short summary" required error={errors.summary} hint={`Shown on the project card · ${values.summary.length}/300`}>
              {(props) => <Textarea {...props} rows={3} maxLength={300} {...bind('summary')} />}
            </Field>
          </Section>

          <Section title="Images">
            <ImageUpload
              label="Cover image"
              value={values.cover}
              onChange={(asset) => set('cover', asset)}
              category="projects"
              itemName={values.title}
              needsName
              role="cover"
              className="aspect-video max-w-sm"
              onBusyChange={setCoverBusy}
            />
            <GalleryUpload
              label="Gallery"
              value={values.gallery}
              onChange={(update) => set('gallery', update)}
              category="projects"
              itemName={values.title}
              needsName
              onBusyChange={setGalleryBusy}
            />
          </Section>

          <Section title="Content">
            <Field label="Full description" error={errors.description} hint="Formatting uses Markdown. Use the buttons above the box.">
              {(props) => <MarkdownEditor {...props} value={values.description} onChange={(next) => set('description', next)} />}
            </Field>
            <Field label="Key features" error={errors.features} hint="Press Enter after each feature">
              {(props) => <TagInput {...props} value={values.features} onChange={(next) => set('features', next)} />}
            </Field>
          </Section>

          <Section title="Details and links">
            <Field label="Tech stack" error={errors.techStack}>
              {(props) => <TagInput {...props} value={values.techStack} onChange={(next) => set('techStack', next)} placeholder="React, Node.js…" />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Live link" error={errors.liveUrl}>
                {(props) => <Input {...props} type="url" placeholder="https://" {...bind('liveUrl')} />}
              </Field>
              <Field label="GitHub link" error={errors.githubUrl}>
                {(props) => <Input {...props} type="url" placeholder="https://github.com/…" {...bind('githubUrl')} />}
              </Field>
              <Field label="Your role" error={errors.role}>
                {(props) => <Input {...props} placeholder="Full stack developer" {...bind('role')} />}
              </Field>
              <Field label="Client" error={errors.client}>
                {(props) => <Input {...props} {...bind('client')} />}
              </Field>
              <Field label="Completed on" error={errors.completedAt}>
                {(props) => <DatePicker {...props} {...bind('completedAt')} />}
              </Field>
            </div>
          </Section>
        </div>

        <div className="space-y-4 xl:sticky xl:top-17">
          <Section title="Publishing">
            <Switch
              label="Show on frontend"
              description={values.status === 'published' ? 'Visible on your public portfolio' : 'Hidden from frontend (saved as draft)'}
              checked={values.status === 'published'}
              onChange={(next) => set('status', next ? 'published' : 'draft')}
            />
            <Switch label="Featured" description="Highlighted on your site" checked={values.featured} onChange={(next) => set('featured', next)} />
            <Field label="Category" error={errors.category}>
              {(props) => <Combobox {...props} options={['Full Stack', 'Frontend', 'Backend', 'Mobile', 'UI/UX']} {...bind('category')} />}
            </Field>
            {project && (
              <Field label="Page address" error={errors.slug} hint="Changing this breaks links you have already shared">
                {(props) => <Input {...props} {...bind('slug')} />}
              </Field>
            )}
          </Section>
        </div>
      </div>
    </form>
  );
}

export default function ProjectFormPage() {
  const { id } = useParams();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['project', id],
    queryFn: () => get(`/admin/projects/${id}`),
    enabled: Boolean(id),
    // the form copies this once, so it must never start from an old cached copy
    gcTime: 0,
    refetchOnReconnect: false,
  });

  if (id && isPending) return <ListSkeleton rows={5} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return <ProjectForm key={id ?? 'new'} project={id ? data : null} />;
}
