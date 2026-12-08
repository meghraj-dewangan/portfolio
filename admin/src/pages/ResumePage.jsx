import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, FileText, Pencil, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { SortableList } from '../components/common/SortableList.jsx';
import { StorageBadge } from '../components/common/StorageBadge.jsx';
import { UploadProgress } from '../components/common/UploadProgress.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { useConfirm } from '../components/ui/Confirm.jsx';
import { Badge, EmptyState, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Input, Switch } from '../components/ui/Field.jsx';
import { PageHeader } from '../components/ui/Page.jsx';
import { useReorder } from '../hooks/useReorder.js';
import { useUpload } from '../hooks/useUpload.js';
import { api, errorMessage, get } from '../lib/api.js';
import { cn, formatBytes, formatDateTime } from '../lib/utils.js';

const queryKey = ['resumes'];

export default function ResumePage() {
  const client = useQueryClient();
  const confirm = useConfirm();
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');
  const { upload, progress, uploading, maxFileSizeMb } = useUpload();

  const { data, isPending, error, refetch } = useQuery({
    queryKey,
    queryFn: () => get('/admin/resumes'),
  });
  const reorder = useReorder(queryKey, '/admin/resumes');

  const invalidate = () => {
    client.invalidateQueries({ queryKey });
    client.invalidateQueries({ queryKey: ['profile'] });
    client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const create = useMutation({
    mutationFn: (payload) => api.post('/admin/resumes', payload),
    onSuccess: (res) => {
      const created = res.data.data;
      // the upload itself already said where the file went
      toast.success(created.active ? 'Resume added and live on your frontend' : 'Resume added. Turn it on to show it on your frontend');
      invalidate();
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  });

  const update = useMutation({
    mutationFn: ({ id, ...changes }) => api.patch(`/admin/resumes/${id}`, changes),
    onSuccess: (res, vars) => {
      if (vars.active !== undefined) {
        toast.success(res.data.data.active ? 'Now live on your frontend (others turned off)' : 'Hidden from your frontend');
      } else {
        toast.success(`Saved. It now downloads as ${res.data.data.downloadName}`);
      }
      setEditingId(null);
      invalidate();
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/resumes/${id}`),
    onSuccess: () => {
      toast.success('Resume deleted');
      invalidate();
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  });

  async function handleFiles(fileList) {
    const files = Array.from(fileList ?? []).filter(Boolean);
    if (!files.length || uploading) return;
    for (const file of files) {
      const title = file.name.replace(/\.pdf$/i, '').trim() || 'Resume';
      const asset = await upload(file, { category: 'resume', itemName: title, role: 'resume' });
      if (asset) {
        await create.mutateAsync({ title: title.slice(0, 120), file: asset.id });
      }
    }
  }

  async function askRemove(item) {
    const ok = await confirm({
      title: 'Delete this resume?',
      message: item.active
        ? `"${item.title}" is currently shown on your frontend. Deleting it will hide the download button until you turn another one on.`
        : `"${item.title}" will be removed permanently.`,
      confirmLabel: 'Delete',
    });
    if (ok) remove.mutate(item.id);
  }

  async function downloadFile(item) {
    try {
      const res = await api.get(`/admin/resumes/${item.id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = item.downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (failure) {
      toast.error(errorMessage(failure));
    }
  }

  if (isPending) return <ListSkeleton rows={3} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const resumes = data ?? [];
  const live = resumes.some((item) => item.active);
  const busy = uploading || create.isPending;
  const choose = () => input.current.click();

  const chooseButton = (
    <Button onClick={choose} loading={busy}>
      {!busy && <Upload className="size-3.5" />} Choose PDF
    </Button>
  );

  // files can be dropped anywhere on the page, with or without saved resumes
  const dropArea = {
    onDragOver: (event) => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      setOver(true);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOver(false);
    },
    onDrop: (event) => {
      event.preventDefault();
      setOver(false);
      handleFiles(event.dataTransfer.files);
    },
  };

  return (
    <div {...dropArea} className="min-h-[60dvh]">
      <PageHeader
        title="Resumes"
        description="The one switched on appears on your site. Rename a resume to set its download file name."
        // with nothing saved yet, the button sits in the middle of the page instead
        actions={resumes.length > 0 && chooseButton}
      />

      {uploading && (
        <div className="card mb-3 grid place-items-center p-4">
          <UploadProgress value={progress} />
        </div>
      )}

      {resumes.length === 0 ? (
        <div className={cn('rounded-lg', over && 'ring-2 ring-accent')}>
          <EmptyState
            icon={FileText}
            title="No resume yet"
            message={`Drop PDF files here or choose them. Up to ${maxFileSizeMb}MB each.`}
            action={chooseButton}
          />
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <p>
              {resumes.length} saved · {live ? 'one is live on your site' : 'none is live, so the download button is hidden'}
            </p>
            <p>PDF up to {maxFileSizeMb}MB · you can also drop files here</p>
          </div>

          <div className={cn('rounded-lg', over && 'ring-2 ring-accent ring-offset-4 ring-offset-bg')}>
        <SortableList items={resumes} onReorder={(next) => reorder.mutate(next)}>
          {(item, handle) => {
            const isEditing = editingId === item.id;
            return (
              <div className="flex flex-wrap items-center gap-2.5 py-2 pr-2 pl-2.5">
                {handle}
                <div
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-md',
                    item.active ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted opacity-70',
                  )}
                >
                  <FileText className="size-4" />
                </div>

                <div className="min-w-0 flex-1 sm:min-w-44">
                  {isEditing ? (
                    <form
                      className="flex flex-wrap items-center gap-x-2 gap-y-1"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const trimmed = draftTitle.trim();
                        if (!trimmed) return;
                        update.mutate({ id: item.id, title: trimmed });
                      }}
                    >
                      <Input
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        maxLength={120}
                        className="h-8 min-w-0 flex-1 text-sm"
                        aria-label="Resume name"
                        autoFocus
                      />
                      <IconButton type="submit" label="Save title">
                        <Check className="size-4 text-success" />
                      </IconButton>
                      <IconButton label="Cancel" onClick={() => setEditingId(null)}>
                        <X className="size-4" />
                      </IconButton>
                      <p className="w-full text-xs text-muted">Visitors get the file with this name.</p>
                    </form>
                  ) : (
                    <>
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        <span className="min-w-0 [overflow-wrap:anywhere] sm:truncate">{item.title}</span>
                        {item.active ? <Badge tone="success">Live on frontend</Badge> : <Badge>Hidden</Badge>}
                        <StorageBadge driver={item.file?.driver} />
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Downloads as <span className="font-medium break-all text-ink">{item.downloadName}</span>
                        {' · '}
                        {item.file?.size ? `${formatBytes(item.file.size)} · ` : ''}
                        {item.file?.uploadedAt ? `uploaded ${formatDateTime(item.file.uploadedAt)}` : ''}
                      </p>
                    </>
                  )}
                </div>

                <div className="ml-auto flex shrink-0 items-center gap-1 max-sm:w-full max-sm:justify-end">
                  <div
                    className="mr-1 flex items-center gap-2"
                    title={item.active ? 'Shown on frontend (click to hide)' : 'Show on frontend (turns others off)'}
                  >
                    <Switch
                      checked={item.active}
                      disabled={update.isPending}
                      onChange={(next) => update.mutate({ id: item.id, active: next })}
                      aria-label={item.active ? `Hide ${item.title} from frontend` : `Show ${item.title} on frontend`}
                    />
                  </div>
                  <IconButton
                    label="Rename"
                    onClick={() => {
                      setEditingId(item.id);
                      setDraftTitle(item.title);
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </IconButton>
                  <IconButton label="Download PDF" onClick={() => downloadFile(item)}>
                    <Download className="size-3.5" />
                  </IconButton>
                  <IconButton label="Delete" variant="dangerGhost" onClick={() => askRemove(item)}>
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </div>
              </div>
            );
          }}
        </SortableList>
          </div>
        </>
      )}

      <input
        ref={input}
        type="file"
        multiple
        accept="application/pdf"
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}
