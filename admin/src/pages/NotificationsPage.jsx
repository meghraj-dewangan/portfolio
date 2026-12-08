import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { PageHeader, Pagination, Segmented } from '../components/ui/Page.jsx';
import { NotificationItem } from '../features/notifications/NotificationItem.jsx';
import { useNotificationActions, useNotifications } from '../features/notifications/notifications.js';

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const { data, isPending, error, refetch } = useNotifications({ page, limit: 20, unread: filter === 'unread' });
  const actions = useNotificationActions();

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Everything that happened on your site. Kept for 90 days."
        actions={
          <>
            <Button variant="secondary" onClick={() => actions.markAllRead.mutate()} disabled={!data?.meta.unread}>
              <CheckCheck className="size-4" /> Mark all read
            </Button>
            <Button variant="secondary" onClick={() => actions.clearRead.mutate()}>
              <Trash2 className="size-4" /> Clear read
            </Button>
          </>
        }
      />
      <div className="mb-4">
        <Segmented
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: `Unread${data?.meta.unread ? ` (${data.meta.unread})` : ''}` },
          ]}
        />
      </div>

      {isPending ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.data.length === 0 ? (
        <EmptyState icon={Bell} title="Nothing here" message="New messages and activity will appear here." />
      ) : (
        <>
          <ul className="card divide-y overflow-hidden">
            {data.data.map((item) => (
              <NotificationItem key={item.id} item={item} onOpen={actions.open} onRemove={(id) => actions.remove.mutate(id)} />
            ))}
          </ul>
          <Pagination page={page} pages={data.meta.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}
