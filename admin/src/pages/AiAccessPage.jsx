import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Copy, Unplug } from 'lucide-react';
import { Navigate } from 'react-router';
import { toast } from 'sonner';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { useConfirm } from '../components/ui/Confirm.jsx';
import { Badge, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Switch } from '../components/ui/Field.jsx';
import { PageHeader, Section } from '../components/ui/Page.jsx';
import { useMe } from '../features/auth/auth.js';
import { api, errorMessage, get, unwrap } from '../lib/api.js';
import { formatDateTime, timeAgo } from '../lib/utils.js';

const KEY = ['ai-access'];

const copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied');
  } catch {
    toast.error('Could not copy. Select the text and copy it yourself.');
  }
};

function CopyLine({ value, label }) {
  return (
    <div className="flex items-center gap-1 rounded-md border bg-surface-2 py-1 pr-1 pl-2.5">
      <code className="min-w-0 flex-1 font-mono text-xs select-all [overflow-wrap:anywhere]">{value}</code>
      <IconButton label={label} onClick={() => copy(value)}>
        <Copy className="size-3.5" />
      </IconButton>
    </div>
  );
}

const isThisComputerOnly = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

function HowToConnect({ url }) {
  return (
    <Section title="How to connect" description="Your assistant opens this panel, where you approve it with your password.">
      <div className="space-y-1">
        <p className="text-xs font-medium">Server address</p>
        <CopyLine value={url} label="Copy server address" />
        {isThisComputerOnly(url) && (
          <p className="text-2xs text-warning">
            This address works only on this computer. Apps that run online, such as ChatGPT, need the backend hosted on a
            public https address.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium">Claude Code</p>
        <p className="text-xs text-muted">Run this once in a terminal:</p>
        <CopyLine value={`claude mcp add --transport http portfolio ${url}`} label="Copy command" />
        <p className="text-xs text-muted">
          Then start Claude Code, type <code className="font-mono">/mcp</code>, choose portfolio and authenticate.
        </p>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium">ChatGPT and other apps</p>
        <p className="text-xs text-muted">
          Add a custom MCP connector with the server address and sign-in type OAuth. Whether you can, and whether it may
          change things, depends on your plan with that app.
        </p>
      </div>
    </Section>
  );
}

function Connections({ items, onRemove, onRemoveAll }) {
  return (
    <Section
      title="Connected apps"
      description="Removing an app signs it out at once. Changing your password removes them all."
      actions={
        items.length > 1 && (
          <Button variant="secondary" size="sm" onClick={onRemoveAll}>
            Disconnect all
          </Button>
        )
      }
    >
      {items.length === 0 ? (
        <p className="text-sm text-muted">No app is connected.</p>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
                <Bot className="size-4" />
              </span>
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                  {item.name}
                  <Badge tone={item.access === 'write' ? 'warning' : 'neutral'}>
                    {item.access === 'write' ? 'Can change' : 'Read only'}
                  </Badge>
                </p>
                <p className="text-xs text-muted">
                  {item.redirectHost} · connected {formatDateTime(item.connectedAt)}
                </p>
                <p className="text-xs text-muted">{item.lastUsedAt ? `Last used ${timeAgo(item.lastUsedAt)}` : 'Not used yet'}</p>
              </div>
              <IconButton label={`Disconnect ${item.name}`} variant="dangerGhost" onClick={() => onRemove(item)}>
                <Unplug className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const words = (tool) => {
  const text = tool.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function Activity({ items }) {
  return (
    <Section title="Recent activity" description="The last 50 changes made or attempted by connected apps.">
      {items.length === 0 ? (
        <p className="text-sm text-muted">Nothing has been changed by an AI app.</p>
      ) : (
        <ul className="-mr-2 max-h-96 divide-y overflow-y-auto pr-2">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-52 [overflow-wrap:anywhere]">
                <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                  {words(item.tool)}
                  {!item.ok && <Badge tone="danger">Failed</Badge>}
                </p>
                {item.detail && <p className="text-xs text-muted">{item.detail}</p>}
              </div>
              <p className="text-2xs text-muted">
                {item.app} · {timeAgo(item.at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export default function AiAccessPage() {
  const { data: me } = useMe();
  const client = useQueryClient();
  const confirm = useConfirm();
  const isOwner = me.role === 'owner';

  const { data, isPending, error, refetch } = useQuery({
    queryKey: KEY,
    queryFn: () => get('/admin/ai'),
    enabled: isOwner,
    // new connections and changes appear while the page is open
    refetchInterval: 10_000,
  });

  const change = useMutation({
    mutationFn: ({ method, url, body }) => api({ method, url, data: body }).then(unwrap),
    onSuccess: (overview, { done }) => {
      client.setQueryData(KEY, overview);
      toast.success(done);
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  });
  const update = (body, done) => change.mutate({ method: 'patch', url: '/admin/ai', body, done });

  const remove = async (item) => {
    const ok = await confirm({
      title: `Disconnect ${item.name}?`,
      message: 'It must be approved again before it can do anything.',
      confirmLabel: 'Disconnect',
    });
    if (ok) change.mutate({ method: 'delete', url: `/admin/ai/connections/${item.id}`, done: 'App disconnected' });
  };
  const removeAll = async () => {
    const ok = await confirm({
      title: 'Disconnect every app?',
      message: 'Each one must be approved again.',
      confirmLabel: 'Disconnect all',
    });
    if (ok) change.mutate({ method: 'delete', url: '/admin/ai/connections', done: 'All apps disconnected' });
  };

  if (!isOwner) return <Navigate to="/" replace />;

  return (
    <>
      <PageHeader title="AI access" description="Let an AI assistant manage this portfolio for you, using MCP." />
      {isPending ? (
        <ListSkeleton rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <Section title="Permissions">
              <Switch
                label="Allow AI access"
                description="When off, every connected app is blocked."
                checked={data.enabled}
                disabled={change.isPending}
                onChange={(enabled) => update({ enabled }, enabled ? 'AI access is on' : 'AI access is off')}
              />
              <Switch
                label="Read only"
                description="Apps can look, but cannot create, change or delete."
                checked={data.readOnly}
                disabled={change.isPending}
                onChange={(readOnly) => update({ readOnly }, readOnly ? 'Read only is on' : 'Read only is off')}
              />
              <p className="border-t pt-3 text-xs text-muted">
                Never available to AI apps: passwords, recovery codes, email and Drive keys, and admin accounts. Connected
                apps can read your contact messages and files.
              </p>
            </Section>
            <HowToConnect url={data.url} />
          </div>
          <div className="min-w-0 space-y-4">
            <Connections items={data.connections} onRemove={remove} onRemoveAll={removeAll} />
            <Activity items={data.activity} />
          </div>
        </div>
      )}
    </>
  );
}
