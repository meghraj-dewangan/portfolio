import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FolderKanban, ImageOff, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { SortableList } from '../components/common/SortableList.jsx';
import { StorageBadge } from '../components/common/StorageBadge.jsx';
import { buttonClass, IconButton } from '../components/ui/Button.jsx';
import { useConfirm } from '../components/ui/Confirm.jsx';
import { Badge, EmptyState, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Switch } from '../components/ui/Field.jsx';
import { PageHeader, SearchInput, Segmented } from '../components/ui/Page.jsx';
import { env } from '../config/env.js';
import { useReorder } from '../hooks/useReorder.js';
import { api, errorMessage, get } from '../lib/api.js';
import { cn, formatNumber } from '../lib/utils.js';

const queryKey = ['projects'];
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
];

export default function ProjectsPage() {
  const client = useQueryClient();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const { data, isPending, error, refetch } = useQuery({ queryKey, queryFn: () => get('/admin/projects') });
  const reorder = useReorder(queryKey, '/admin/projects');
  const refresh = () => client.invalidateQueries({ queryKey });
  const onError = (failure) => toast.error(errorMessage(failure));

  const update = useMutation({
    mutationFn: ({ id, ...changes }) => api.patch(`/admin/projects/${id}`, changes),
    onSuccess: () => {
      toast.success('Project updated');
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/projects/${id}`),
    onSuccess: () => {
      toast.success('Project deleted');
      refresh();
    },
    onError,
  });

  async function askDelete(project) {
    const ok = await confirm({
      title: 'Delete this project?',
      message: `"${project.title}" and its images will be removed. Stored files move to the trash.`,
    });
    if (ok) remove.mutate(project.id);
  }

  const term = search.trim().toLowerCase();
  const items = (data ?? []).filter(
    (project) =>
      (filter === 'all' || project.status === filter) &&
      `${project.title} ${project.category} ${project.techStack.join(' ')}`.toLowerCase().includes(term),
  );
  const filtered = Boolean(term) || filter !== 'all';

  const addButton = (
    <Link to="/projects/new" className={buttonClass()}>
      <Plus className="size-4" /> New project
    </Link>
  );

  return (
    <>
      <PageHeader title="Projects" description="Your work, in the order visitors see it." actions={addButton} />

      {isPending ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyState icon={FolderKanban} title="No projects yet" message="Add your first project with images and links." action={addButton} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <Segmented options={FILTERS} value={filter} onChange={setFilter} />
            <SearchInput value={search} onChange={setSearch} placeholder="Search projects" />
          </div>

          <SortableList items={items} disabled={filtered} onReorder={(next) => reorder.mutate(next)}>
            {(project, handle) => (
              <div className="flex flex-wrap items-center gap-2.5 py-2 pr-2 pl-2.5">
                {handle}
                <Link to={`/projects/${project.id}`} className="grid h-11 w-18 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-2 text-muted">
                  {project.cover ? <img src={project.cover.thumb} alt="" className="size-full object-cover" /> : <ImageOff className="size-5" />}
                </Link>
                <div className="min-w-0 flex-1 basis-40">
                  <Link to={`/projects/${project.id}`} className="line-clamp-2 text-sm font-semibold break-words hover:text-accent sm:line-clamp-1">
                    {project.title}
                  </Link>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <Badge tone={project.status === 'published' ? 'success' : 'warning'}>
                      {project.status === 'published' ? 'Published' : 'Draft'}
                    </Badge>
                    <StorageBadge driver={project.cover?.driver} />
                    <span>{project.category}</span>
                    <span>· {formatNumber(project.views)} {project.views === 1 ? 'view' : 'views'}</span>
                  </p>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <div className="mr-1 flex items-center gap-2" title={project.status === 'published' ? 'Visible on frontend' : 'Hidden from frontend'}>
                    <Switch
                      checked={project.status === 'published'}
                      onChange={(next) => update.mutate({ id: project.id, status: next ? 'published' : 'draft' })}
                      aria-label={project.status === 'published' ? 'Hide from frontend' : 'Show on frontend'}
                    />
                  </div>
                  <IconButton
                    label={project.featured ? 'Remove from featured' : 'Mark as featured'}
                    onClick={() => update.mutate({ id: project.id, featured: !project.featured })}
                  >
                    <Star className={cn('size-4', project.featured && 'fill-amber-400 text-amber-400')} />
                  </IconButton>
                  {project.status === 'published' && (
                    <a
                      href={`${env.siteUrl}/projects/${project.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="View on site"
                      title="View on site"
                      className={buttonClass('ghost', 'icon')}
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                  <Link to={`/projects/${project.id}`} aria-label="Edit" title="Edit" className={buttonClass('ghost', 'icon')}>
                    <Pencil className="size-4" />
                  </Link>
                  <IconButton label="Delete" variant="dangerGhost" onClick={() => askDelete(project)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              </div>
            )}
          </SortableList>

          {items.length === 0 && <p className="py-10 text-center text-sm text-muted">No projects match.</p>}
        </>
      )}
    </>
  );
}
