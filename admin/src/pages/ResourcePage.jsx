import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { SortableList } from '../components/common/SortableList.jsx';
import { StorageBadge } from '../components/common/StorageBadge.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { useConfirm } from '../components/ui/Confirm.jsx';
import { Badge, EmptyState, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Switch } from '../components/ui/Field.jsx';
import { PageHeader, SearchInput } from '../components/ui/Page.jsx';
import { ResourceForm } from '../features/content/ResourceForm.jsx';
import { RESOURCES } from '../features/content/resources.js';
import { useReorder } from '../hooks/useReorder.js';
import { api, errorMessage, get } from '../lib/api.js';
import { cn } from '../lib/utils.js';

export default function ResourcePage({ resource }) {
  const config = RESOURCES[resource];
  const client = useQueryClient();
  const confirm = useConfirm();
  const queryKey = ['resource', resource];

  const [editing, setEditing] = useState(null); // null = closed, {} = new, record = edit
  const [search, setSearch] = useState('');

  const { data, isPending, error, refetch } = useQuery({ queryKey, queryFn: () => get(config.endpoint) });
  const reorder = useReorder(queryKey, config.endpoint);
  const refresh = () => client.invalidateQueries({ queryKey });

  const toggle = useMutation({
    mutationFn: (item) => api.patch(`${config.endpoint}/${item.id}`, { visible: !item.visible }),
    onSuccess: (_response, item) => {
      toast.success(item.visible ? 'Hidden from your site' : 'Now visible on your site');
      refresh();
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  });

  const remove = useMutation({
    mutationFn: (item) => api.delete(`${config.endpoint}/${item.id}`),
    onSuccess: () => {
      toast.success('Deleted');
      refresh();
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  });

  async function askDelete(item) {
    const { title } = config.summary(item);
    if (await confirm({ title: `Delete this ${config.singular}?`, message: `"${title}" will be removed permanently.` })) {
      remove.mutate(item);
    }
  }

  const term = search.trim().toLowerCase();
  const items = (data ?? []).filter((item) => {
    if (!term) return true;
    const { title, subtitle } = config.summary(item);
    return `${title} ${subtitle ?? ''}`.toLowerCase().includes(term);
  });

  const addButton = (
    <Button onClick={() => setEditing({})}>
      <Plus className="size-4" /> Add {config.singular}
    </Button>
  );

  return (
    <>
      <PageHeader title={config.title} description={config.description} actions={addButton} />

      {isPending ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyState icon={config.icon} title={`No ${config.title.toLowerCase()} yet`} message={config.description} action={addButton} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SearchInput value={search} onChange={setSearch} />
            <p className="text-xs text-muted">
              {term ? 'Clear the search to reorder' : 'Drag the handle to change the order on your site'}
            </p>
          </div>

          <SortableList items={items} disabled={Boolean(term)} onReorder={(next) => reorder.mutate(next)}>
            {(item, handle) => {
              const { title, subtitle, image, color, icon: Icon = config.icon } = config.summary(item);
              return (
                <div className="flex flex-wrap items-center gap-2.5 py-2 pr-2 pl-2.5">
                  {handle}
                  <div
                    className={cn('grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-accent-soft text-accent', !item.visible && 'opacity-50')}
                    // platform logos use their own colour
                    style={color && { color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}
                  >
                    {image ? <img src={image.thumb} alt="" className="size-full object-cover" /> : <Icon className="size-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                      <span className="min-w-0 break-words sm:truncate">{title}</span>
                      {!item.visible && <Badge>Hidden</Badge>}
                      <StorageBadge driver={image?.driver} className="shrink-0" />
                    </p>
                    {subtitle && <p className="line-clamp-2 text-xs break-words text-muted sm:line-clamp-1">{subtitle}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1 max-sm:w-full max-sm:justify-end">
                    <div className="mr-1 flex items-center" title={item.visible ? 'Visible on frontend' : 'Hidden from frontend'}>
                      <Switch
                        checked={item.visible}
                        onChange={() => toggle.mutate(item)}
                        aria-label={item.visible ? 'Hide from frontend' : 'Show on frontend'}
                      />
                    </div>
                    <IconButton label="Edit" onClick={() => setEditing(item)}>
                      <Pencil className="size-3.5" />
                    </IconButton>
                    <IconButton label="Delete" variant="dangerGhost" onClick={() => askDelete(item)}>
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </div>
                </div>
              );
            }}
          </SortableList>

          {items.length === 0 && <p className="py-10 text-center text-sm text-muted">Nothing matches your search.</p>}
        </>
      )}

      {editing && (
        <ResourceForm
          config={config}
          item={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </>
  );
}
