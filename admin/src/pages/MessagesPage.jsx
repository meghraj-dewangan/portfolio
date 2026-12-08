import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCheck, Inbox, Mail, MailOpen, Phone, Reply, Trash2 } from 'lucide-react';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button, buttonClass, IconButton } from '../components/ui/Button.jsx';
import { useConfirm } from '../components/ui/Confirm.jsx';
import { EmptyState, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { PageHeader, Pagination, SearchInput, Segmented } from '../components/ui/Page.jsx';
import { api, errorMessage, get } from '../lib/api.js';
import { cn, formatDateTime, timeAgo } from '../lib/utils.js';

export default function MessagesPage() {
  const client = useQueryClient();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search);

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['messages', { page, status, term }],
    queryFn: async () => (await api.get('/admin/messages', { params: { page, status, search: term } })).data,
    placeholderData: (previous) => previous,
  });

  // the opened message may not be on this page (e.g. from a notification)
  const selected = useQuery({
    queryKey: ['messages', 'one', openId],
    queryFn: () => get(`/admin/messages/${openId}`),
    enabled: Boolean(openId),
  });

  const refresh = () => {
    client.invalidateQueries({ queryKey: ['messages'] });
    client.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const onError = (failure) => toast.error(errorMessage(failure));

  const setRead = useMutation({
    mutationFn: ({ id, isRead }) => api.patch(`/admin/messages/${id}`, { isRead }),
    onSuccess: refresh,
    onError,
  });
  const readAll = useMutation({ mutationFn: () => api.patch('/admin/messages/read-all'), onSuccess: refresh, onError });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/messages/${id}`),
    onSuccess: () => {
      toast.success('Message deleted');
      setParams({}, { replace: true });
      refresh();
    },
    onError,
  });

  const open = (id) => setParams({ open: id });
  const message = openId ? selected.data : null;

  // opening a message marks it read once; "mark as unread" afterwards is respected
  const handled = useRef(null);
  const markRead = setRead.mutate;
  useEffect(() => {
    if (!openId) {
      handled.current = null;
      return;
    }
    if (message?.id !== openId || handled.current === openId) return;
    handled.current = openId;
    if (!message.isRead) markRead({ id: openId, isRead: true });
  }, [openId, message, markRead]);

  async function askDelete(id) {
    if (await confirm({ title: 'Delete this message?', message: 'This cannot be undone.' })) remove.mutate(id);
  }

  return (
    <>
      <PageHeader
        title="Messages"
        description="Sent through the contact form on your site."
        actions={
          <Button variant="secondary" onClick={() => readAll.mutate()} disabled={!data?.meta.unread}>
            <CheckCheck className="size-4" /> Mark all read
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: `Unread${data?.meta.unread ? ` (${data.meta.unread})` : ''}` },
          ]}
        />
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search messages"
        />
      </div>

      {isPending ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.meta.total === 0 && !openId ? (
        <EmptyState icon={Inbox} title="No messages" message={search || status !== 'all' ? 'Nothing matches this filter.' : 'Messages from visitors will appear here.'} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className={cn(openId && 'hidden lg:block')}>
            <ul className="card divide-y overflow-hidden">
              {data.data.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => open(item.id)}
                    aria-current={openId === item.id}
                    className={cn('block w-full px-3 py-2.5 text-left transition-colors hover:bg-surface-2/70', openId === item.id && 'bg-surface-2 shadow-[inset_2px_0_0_var(--accent)] hover:bg-surface-2')}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn('truncate text-sm', item.isRead ? 'font-medium' : 'font-semibold')}>
                        {!item.isRead && <span className="mr-1.5 inline-block size-1.5 rounded-full bg-accent align-middle" />}
                        {item.name}
                      </span>
                      <span className="shrink-0 text-2xs text-muted">{timeAgo(item.createdAt)}</span>
                    </span>
                    <span className="block truncate text-xs text-muted">{item.subject || item.message}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Pagination page={page} pages={data.meta.pages} onChange={setPage} />
          </div>

          <div className={cn(!openId && 'hidden lg:block')}>
            {!openId ? (
              <EmptyState icon={Mail} title="Select a message" message="Choose one from the list to read it." />
            ) : selected.isPending ? (
              <ListSkeleton rows={3} />
            ) : selected.error ? (
              <ErrorState error={selected.error} onRetry={() => setParams({})} />
            ) : (
              <article key={message.id} className="card animate-rise p-4 sm:p-5">
                <button type="button" onClick={() => setParams({})} className="mb-3 inline-flex items-center gap-1 text-sm text-muted lg:hidden">
                  <ArrowLeft className="size-4" /> Back to list
                </button>
                <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold break-words">{message.subject || 'No subject'}</h2>
                    <p className="mt-1 text-sm">
                      <span className="font-medium">{message.name}</span>{' '}
                      <a href={`mailto:${message.email}`} className="break-all text-accent hover:underline">
                        {message.email}
                      </a>
                    </p>
                    {message.phone && (
                      <a href={`tel:${message.phone}`} className="mt-1 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
                        <Phone className="size-3.5" /> {message.phone}
                      </a>
                    )}
                    <p className="mt-1 text-xs text-muted">{formatDateTime(message.createdAt)}</p>
                  </div>
                  <div className="flex gap-1">
                    <IconButton
                      label={message.isRead ? 'Mark as unread' : 'Mark as read'}
                      onClick={() => setRead.mutate({ id: message.id, isRead: !message.isRead })}
                    >
                      {message.isRead ? <Mail className="size-4" /> : <MailOpen className="size-4" />}
                    </IconButton>
                    <IconButton label="Delete message" variant="dangerGhost" onClick={() => askDelete(message.id)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                </header>
                <p className="py-4 text-sm leading-relaxed break-words whitespace-pre-wrap">{message.message}</p>
                <a
                  href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject || 'Your message'}`)}`}
                  className={buttonClass()}
                >
                  <Reply className="size-4" /> Reply by email
                </a>
              </article>
            )}
          </div>
        </div>
      )}
    </>
  );
}
