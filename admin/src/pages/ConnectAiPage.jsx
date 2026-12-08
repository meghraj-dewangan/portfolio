/** The approval screen an AI app opens while connecting. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bot, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonClass } from '../components/ui/Button.jsx';
import { Spinner } from '../components/ui/Feedback.jsx';
import { Field, PasswordInput } from '../components/ui/Field.jsx';
import { env } from '../config/env.js';
import { useMe } from '../features/auth/auth.js';
import { ThemeToggle } from '../layouts/ThemeToggle.jsx';
import { api, errorMessage, fieldErrors, get, unwrap } from '../lib/api.js';

function Shell({ children }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-14">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <main className="card w-full max-w-96 animate-rise p-5 sm:p-6">{children}</main>
      <p className="mt-4 text-2xs text-muted">{env.appName} · Admin panel</p>
    </div>
  );
}

function Problem({ title, message, to, action }) {
  return (
    <Shell>
      <h1 className="text-base font-semibold">{title}</h1>
      <p className="mt-1 mb-4 text-sm text-muted">{message}</p>
      <Link to={to} className={buttonClass('secondary', 'md', 'w-full')}>
        {action}
      </Link>
    </Shell>
  );
}

function Choice({ value, selected, onSelect, title, description }) {
  return (
    <label className="flex cursor-pointer gap-2.5 rounded-md border p-2.5 transition-colors has-checked:border-accent has-checked:bg-accent-soft">
      <input
        type="radio"
        name="access"
        value={value}
        checked={selected === value}
        onChange={() => onSelect(value)}
        className="mt-0.5 accent-accent"
      />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted">{description}</span>
      </span>
    </label>
  );
}

function Consent({ ticket, app }) {
  const [access, setAccess] = useState(app.canWrite ? 'write' : 'read');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});

  const decide = useMutation({
    mutationFn: (allow) =>
      api
        .post('/admin/ai/consent', { request: ticket, allow, access, currentPassword: allow ? password : undefined })
        .then(unwrap),
    // back to the app that asked
    onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
    onError: (error) => setErrors(fieldErrors(error)),
  });
  // stays busy while the browser leaves this page
  const busy = decide.isPending || decide.isSuccess;

  return (
    <Shell>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
          <Bot className="size-5" />
        </span>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h1 className="text-base font-semibold">Connect {app.clientName}?</h1>
          <p className="text-xs text-muted">Returns to {app.redirectHost}</p>
        </div>
      </div>

      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setErrors({});
          decide.mutate(true);
        }}
      >
        <p className="rounded-md border bg-surface-2 px-2.5 py-2 text-xs text-muted">
          Continue only if you started this just now. The app chose its own name, so check the address above.
        </p>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-xs font-medium">What may it do?</legend>
          {app.canWrite && (
            <Choice
              value="write"
              selected={access}
              onSelect={setAccess}
              title="View and change"
              description="Create, edit and delete content, upload files and handle messages."
            />
          )}
          <Choice
            value="read"
            selected={access}
            onSelect={setAccess}
            title="View only"
            description="Read content, messages and files. Nothing can be changed."
          />
        </fieldset>

        <Field label="Your password" error={errors.currentPassword}>
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>

        {decide.error && !errors.currentPassword && (
          <p role="alert" className="rounded-md bg-danger/10 px-2.5 py-2 text-xs text-danger">
            {errorMessage(decide.error)}
          </p>
        )}

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={busy} onClick={() => decide.mutate(false)}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" loading={busy} disabled={!password}>
            <ShieldCheck className="size-4" /> Allow
          </Button>
        </div>
      </form>
    </Shell>
  );
}

export default function ConnectAiPage() {
  const { data: me } = useMe();
  const [params] = useSearchParams();
  const ticket = params.get('request') ?? '';
  const isOwner = me.role === 'owner';

  useEffect(() => {
    document.title = `Connect an AI app · ${env.appName} Admin`;
  }, []);

  const { data, isPending, error } = useQuery({
    queryKey: ['ai-consent', ticket],
    queryFn: () => get('/admin/ai/consent', { params: { request: ticket } }),
    enabled: isOwner && Boolean(ticket),
    retry: false,
    // a used request no longer exists, so it must not be asked for again
    refetchOnWindowFocus: false,
  });

  if (!isOwner) {
    return <Problem title="Owner only" message="Only the owner account can connect AI apps." to="/" action="Go to dashboard" />;
  }
  if (!ticket) {
    return (
      <Problem
        title="Nothing to approve"
        message="Start the connection from your AI app. It will open this screen."
        to="/ai-access"
        action="Open AI access"
      />
    );
  }
  if (isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }
  if (error) {
    const off = error.response?.data?.code === 'AI_OFF';
    return (
      <Problem
        title={off ? 'AI access is off' : 'This request cannot be used'}
        message={off ? 'Turn it on, then start the connection again from your AI app.' : errorMessage(error)}
        to="/ai-access"
        action="Open AI access"
      />
    );
  }
  return <Consent ticket={ticket} app={data} />;
}
