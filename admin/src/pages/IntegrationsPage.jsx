import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2, PlugZap, Save, Send, Unplug } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { Badge, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Input } from '../components/ui/Field.jsx';
import { PageHeader, Section, Segmented } from '../components/ui/Page.jsx';
import { PasswordPrompt } from '../components/ui/PasswordPrompt.jsx';
import { useMe } from '../features/auth/auth.js';
import { SettingField } from '../features/integrations/SettingField.jsx';
import { useUnsavedWarning } from '../hooks/useUnsavedWarning.js';
import { api, errorMessage, fieldErrors, get } from '../lib/api.js';
import { cn } from '../lib/utils.js';

const TABS = [
  { value: 'storage', label: 'Google Drive' },
  { value: 'email', label: 'Email' },
  { value: 'limits', label: 'Limits & security' },
];

const TAB_FIELDS = {
  storage: ['STORAGE_DRIVER', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'GOOGLE_DRIVE_ROOT_FOLDER'],
  email: [
    'MAIL_PROVIDER', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD',
    'RESEND_API_KEY', 'MAIL_FROM', 'CONTACT_RECEIVER_EMAIL',
  ],
  limits: ['MAX_FILE_SIZE_MB', 'LOGIN_MAX_ATTEMPTS', 'LOGIN_LOCK_MINUTES', 'RESET_TOKEN_MINUTES', 'DEFAULT_COUNTRY_CODE', 'APP_TIMEZONE'],
};

const GOOGLE_RESULTS = {
  connected: ['success', 'Google Drive connected. New uploads now go to Drive.'],
  denied: ['error', 'Google access was not allowed, so nothing changed.'],
  expired: ['error', 'That sign-in link expired. Press "Connect Google Drive" again.'],
  no_token: ['error', 'Google did not send a refresh token. Try connecting again.'],
  failed: ['error', 'Google sign-in failed. Check the client ID, client secret and that the Drive API is enabled.'],
};

const MAIL_STATUS = {
  smtp: 'Sending with SMTP',
  resend: 'Sending with Resend',
};

const TIMEZONES = Intl.supportedValuesOf?.('timeZone') ?? [];

function SetupSteps({ redirectUri }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy. Select the text and copy it.');
    }
  };

  return (
    <details className="rounded-md border bg-surface-2/50 px-3 py-2 text-xs">
      <summary className="cursor-pointer font-medium">How to get the client ID and secret</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
        <li>
          Open{' '}
          <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer" className="text-accent underline">
            Google Cloud Console
          </a>{' '}
          and create a project.
        </li>
        <li>Enable the "Google Drive API".</li>
        <li>Set up the OAuth consent screen and publish it. In "Testing" mode the sign-in expires after 7 days.</li>
        <li>Create an "OAuth client ID" of type "Web application" and add the redirect address below.</li>
        <li>Paste the client ID and secret here, save, then press "Connect Google Drive".</li>
      </ol>
      <div className="mt-2 flex items-center gap-2">
        <Input readOnly value={redirectUri} aria-label="Redirect address" onFocus={(event) => event.target.select()} />
        <IconButton label="Copy redirect address" variant="secondary" onClick={copy}>
          <Copy className="size-4" />
        </IconButton>
      </div>
    </details>
  );
}

function Integrations({ data }) {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = TAB_FIELDS[params.get('tab')] ? params.get('tab') : 'storage';
  const setTab = (next) => setParams({ tab: next }, { replace: true });

  const [draft, setDraft] = useState({});
  const [errors, setErrors] = useState({});
  const [prompt, setPrompt] = useState(null); // 'save' | 'connect' | 'disconnect'
  const [passwordError, setPasswordError] = useState('');
  const dirty = Object.keys(draft).length > 0;
  useUnsavedWarning(dirty);

  const without = (object, key) => {
    const { [key]: _removed, ...rest } = object;
    return rest;
  };
  const form = {
    fields: data.fields,
    draft,
    errors,
    change: (key, value, current) => {
      setErrors((list) => without(list, key));
      setDraft((list) => (value === current ? without(list, key) : { ...list, [key]: value }));
    },
    reset: (key) => setDraft((list) => ({ ...list, [key]: null })),
    undo: (key) => setDraft((list) => without(list, key)),
  };

  const refresh = (next) => {
    client.setQueryData(['integrations'], next);
    // the upload limit and storage card are shown elsewhere too
    client.invalidateQueries({ queryKey: ['limits'] });
    client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const closePrompt = () => {
    setPrompt(null);
    setPasswordError('');
  };

  const onFailure = (error) => {
    const list = fieldErrors(error);
    if (list.currentPassword) {
      setPasswordError(list.currentPassword);
      return;
    }
    closePrompt();
    setErrors(list);
    // show the tab that holds the first problem
    const problem = TABS.find(({ value }) => TAB_FIELDS[value].some((key) => list[key]));
    if (problem) setTab(problem.value);
    toast.error(errorMessage(error));
  };

  const update = useMutation({
    mutationFn: async ({ currentPassword, values }) =>
      (await api.patch('/admin/integrations', { currentPassword, values }, { timeout: 45000 })).data.data,
    onSuccess: (next, { message, disconnect }) => {
      refresh(next);
      setDraft((list) => (disconnect ? without(without(list, 'STORAGE_DRIVER'), 'GOOGLE_REFRESH_TOKEN') : {}));
      setErrors({});
      closePrompt();
      toast.success(message);
    },
    onError: onFailure,
  });

  const connect = useMutation({
    mutationFn: async (currentPassword) =>
      (await api.post('/admin/integrations/google/connect', { currentPassword })).data.data,
    onSuccess: ({ url }) => window.location.assign(url),
    onError: onFailure,
  });

  const test = useMutation({
    mutationFn: async (what) => (await api.post(`/admin/integrations/test-${what}`, null, { timeout: 45000 })).data,
    onSuccess: ({ message }) => toast.success(message),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['integrations'] }),
  });

  const { fields, storage, filesInDrive } = data;
  const hasClient = fields.GOOGLE_CLIENT_ID.value && fields.GOOGLE_CLIENT_SECRET.configured;
  const driveSelected = storage.driver === 'drive';

  const badge = !storage.ok ? (
    <Badge tone="danger">Not connected</Badge>
  ) : (
    <Badge tone="success">{driveSelected ? 'Google Drive is working' : 'Using the local folder'}</Badge>
  );

  const connectBlocker = dirty ? 'Save your changes first.' : !hasClient ? 'Add and save the client ID and secret first.' : '';
  const mailBlocker = dirty ? 'Save your changes first.' : !data.mailProvider ? 'Set up SMTP or Resend first.' : '';
  const grid = 'grid items-start gap-x-3 gap-y-3 sm:grid-cols-2';

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Integrations"
        description="What you save here takes priority over the backend .env file."
        actions={
          <>
            {dirty && (
              <Button variant="ghost" onClick={() => { setDraft({}); setErrors({}); }}>
                Discard
              </Button>
            )}
            <Button onClick={() => setPrompt('save')} disabled={!dirty}>
              <Save className="size-4" /> Save changes
            </Button>
          </>
        }
      />
      <div className="mb-3">
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </div>

      <form noValidate onSubmit={(event) => { event.preventDefault(); if (dirty) setPrompt('save'); }}>
        {/* lets Enter submit from any field */}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden />

        <div className={cn('space-y-3', tab !== 'storage' && 'hidden')}>
          <Section
            dense
            title="Where uploads are stored"
            actions={
              <>
                {badge}
                <Button variant="secondary" size="sm" loading={test.isPending && test.variables === 'storage'} onClick={() => test.mutate('storage')}>
                  <PlugZap className="size-3.5" /> Test connection
                </Button>
              </>
            }
          >
            <div className={grid}>
              <SettingField
                form={form}
                name="STORAGE_DRIVER"
                label="Store new uploads in"
                options={[
                  { value: 'local', label: 'Local folder on the server' },
                  { value: 'drive', label: 'Google Drive' },
                ]}
                hint="Free hosting deletes local files, so use Drive when live."
              />
              <SettingField form={form} name="GOOGLE_DRIVE_ROOT_FOLDER" label="Top folder name in Drive" maxLength={80} />
            </div>
            {filesInDrive > 0 && (
              <p className="rounded-md bg-warning/12 px-3 py-2 text-xs text-warning">
                {filesInDrive} {filesInDrive === 1 ? 'file is' : 'files are'} stored in Google Drive. They only keep
                loading while the same Google account stays connected.
              </p>
            )}
          </Section>

          <Section
            dense
            title="Google account"
            description={connectBlocker || 'The app can only see files it creates, never the rest of your Drive.'}
            actions={
              <>
                {fields.GOOGLE_REFRESH_TOKEN.source === 'admin' && (
                  <Button variant="dangerGhost" size="sm" onClick={() => setPrompt('disconnect')}>
                    <Unplug className="size-3.5" /> Disconnect
                  </Button>
                )}
                <Button size="sm" onClick={() => setPrompt('connect')} disabled={Boolean(connectBlocker)}>
                  <Link2 className="size-3.5" />
                  {fields.GOOGLE_REFRESH_TOKEN.configured ? 'Reconnect Google Drive' : 'Connect Google Drive'}
                </Button>
              </>
            }
          >
            <div className={grid}>
              <SettingField form={form} name="GOOGLE_CLIENT_ID" label="Client ID" placeholder="xxxx.apps.googleusercontent.com" />
              <SettingField form={form} name="GOOGLE_CLIENT_SECRET" label="Client secret" secret />
              <SettingField
                form={form}
                name="GOOGLE_REFRESH_TOKEN"
                label="Refresh token"
                secret
                hint="Filled by the Connect button."
                className="sm:col-span-2"
              />
            </div>
            <SetupSteps redirectUri={data.googleRedirectUri} />
          </Section>
        </div>

        <div className={cn('space-y-3', tab !== 'email' && 'hidden')}>
          <Section
            dense
            title="Email delivery"
            description={
              mailBlocker
                ? `${mailBlocker} Recovery codes work without email.`
                : '"Reset by email" is offered on the login screen.'
            }
            actions={
              <>
                <Badge tone={data.mailProvider ? 'success' : 'warning'}>
                  {MAIL_STATUS[data.mailProvider] ?? 'Email is off'}
                </Badge>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={Boolean(mailBlocker)}
                  loading={test.isPending && test.variables === 'email'}
                  onClick={() => test.mutate('email')}
                >
                  <Send className="size-3.5" /> Send test email
                </Button>
              </>
            }
          >
            <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SettingField
                form={form}
                name="MAIL_PROVIDER"
                label="Send email with"
                options={[
                  { value: 'auto', label: 'Automatic' },
                  { value: 'smtp', label: 'SMTP only' },
                  { value: 'resend', label: 'Resend only' },
                ]}
              />
              <SettingField form={form} name="MAIL_FROM" label="Sender" placeholder="Your Name <hello@yourdomain.com>" />
              <SettingField
                form={form}
                name="CONTACT_RECEIVER_EMAIL"
                label="Contact messages go to"
                type="email"
                placeholder={data.receiver}
                hint={`Currently ${data.receiver}.`}
              />
            </div>
          </Section>

          <Section dense title="SMTP" description='Gmail: smtp.gmail.com, port 587 and an "App password", not your normal one.'>
            <div className={grid}>
              <SettingField form={form} name="SMTP_HOST" label="SMTP server" placeholder="smtp.gmail.com" />
              <SettingField form={form} name="SMTP_PORT" label="Port" type="number" min={1} max={65535} placeholder="587 or 465" />
              <SettingField form={form} name="SMTP_USER" label="Username" placeholder="you@gmail.com" />
              <SettingField form={form} name="SMTP_PASSWORD" label="Password" secret />
            </div>
          </Section>

          <Section dense title="Resend" description="Use this where SMTP is blocked, such as Render's free plan.">
            <div className={grid}>
              <SettingField form={form} name="RESEND_API_KEY" label="Resend API key" secret hint="From resend.com, under API Keys." />
            </div>
          </Section>
        </div>

        <div className={cn('space-y-3', tab !== 'limits' && 'hidden')}>
          <Section dense title="Uploads and region">
            <div className={grid}>
              <SettingField form={form} name="MAX_FILE_SIZE_MB" label="Largest file allowed (MB)" type="number" min={1} max={25} />
              <SettingField
                form={form}
                name="APP_TIMEZONE"
                label="Timezone"
                suggestions={TIMEZONES}
                hint="Used for upload date folders and daily statistics."
              />
            </div>
          </Section>
          <Section dense title="Login security">
            <div className={grid}>
              <SettingField form={form} name="LOGIN_MAX_ATTEMPTS" label="Wrong passwords before lock" type="number" min={3} max={20} />
              <SettingField form={form} name="LOGIN_LOCK_MINUTES" label="Lock for (minutes)" type="number" min={1} max={1440} />
              <SettingField form={form} name="RESET_TOKEN_MINUTES" label="Reset link works for (minutes)" type="number" min={5} max={120} />
              <SettingField form={form} name="DEFAULT_COUNTRY_CODE" label="Default country code" inputMode="numeric" maxLength={5} />
            </div>
          </Section>
        </div>
      </form>

      <p className="mt-4 text-xs text-muted">
        The database address, login secrets, ports and site addresses stay in .env on purpose: a wrong value there
        would stop the server or lock you out of this panel.
      </p>

      {prompt === 'save' && (
        <PasswordPrompt
          title="Save changes"
          description="Confirm it is you."
          confirmLabel="Save"
          error={passwordError}
          loading={update.isPending}
          onClose={closePrompt}
          onConfirm={(currentPassword) => update.mutate({ currentPassword, values: draft, message: 'Settings saved' })}
        />
      )}
      {prompt === 'connect' && (
        <PasswordPrompt
          title="Connect Google Drive"
          description="You will be taken to Google. After you allow access, new uploads go to Drive."
          confirmLabel="Continue to Google"
          error={passwordError}
          loading={connect.isPending || connect.isSuccess}
          onClose={closePrompt}
          onConfirm={(currentPassword) => connect.mutate(currentPassword)}
        />
      )}
      {prompt === 'disconnect' && (
        <PasswordPrompt
          title="Disconnect Google Drive"
          description={
            filesInDrive > 0
              ? 'New uploads will go to the local folder. Files already in Drive may stop loading.'
              : 'New uploads will go to the local folder.'
          }
          confirmLabel="Disconnect"
          error={passwordError}
          loading={update.isPending}
          onClose={closePrompt}
          onConfirm={(currentPassword) =>
            update.mutate({
              currentPassword,
              values: { STORAGE_DRIVER: 'local', GOOGLE_REFRESH_TOKEN: null },
              message: 'Google Drive disconnected',
              disconnect: true,
            })
          }
        />
      )}
    </div>
  );
}

export default function IntegrationsPage() {
  const { data: me } = useMe();
  const isOwner = me.role === 'owner';
  const [params, setParams] = useSearchParams();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => get('/admin/integrations', { timeout: 45000 }),
    enabled: isOwner,
  });

  // the result of the Google round trip arrives in the address
  const result = params.get('google');
  useEffect(() => {
    if (!result) return;
    const [kind, message] = GOOGLE_RESULTS[result] ?? GOOGLE_RESULTS.failed;
    // the id stops a repeated effect from showing it twice
    toast[kind](message, { id: 'google-connect', duration: 8000 });
    setParams({ tab: 'storage' }, { replace: true });
  }, [result, setParams]);

  if (!isOwner) return <Navigate to="/" replace />;
  if (isPending) return <ListSkeleton rows={4} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return <Integrations data={data} />;
}
