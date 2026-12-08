import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CircleCheck, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonClass } from '../../components/ui/Button.jsx';
import { ErrorState, Spinner } from '../../components/ui/Feedback.jsx';
import { Field, Input, PasswordInput } from '../../components/ui/Field.jsx';
import { Segmented } from '../../components/ui/Page.jsx';
import { isStrongPassword } from '../../features/auth/auth.js';
import { PasswordRules } from '../../features/auth/PasswordRules.jsx';
import { api, errorMessage, fieldErrors, get } from '../../lib/api.js';

const METHODS = [
  { value: 'email', label: 'Email link' },
  { value: 'code', label: 'Recovery code' },
];

const Alert = ({ error }) =>
  error && (
    <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
      {errorMessage(error)}
    </p>
  );

function Done({ icon: Icon, title, children }) {
  return (
    <div className="animate-pop text-center">
      <span className="mx-auto mb-4 grid size-10 place-items-center rounded-full bg-accent-soft text-accent">
        <Icon className="size-7" />
      </span>
      <h1 className="text-xl font-semibold">{title}</h1>
      {children}
    </div>
  );
}

const Identifier = ({ value, onChange }) => (
  <Field label="Email or mobile number">
    {(props) => <Input {...props} autoFocus autoComplete="username" value={value} onChange={(e) => onChange(e.target.value)} />}
  </Field>
);

function ByEmail({ identifier, setIdentifier, request }) {
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        request.mutate();
      }}
    >
      <Alert error={request.error} />
      <Identifier value={identifier} onChange={setIdentifier} />
      <p className="text-xs text-muted">We will email a reset link to the address on your account.</p>
      <Button type="submit" className="w-full" loading={request.isPending} disabled={!identifier.trim()}>
        Send reset link
      </Button>
    </form>
  );
}

function ByCode({ identifier, setIdentifier, reset }) {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const errors = fieldErrors(reset.error);
  const mismatch = confirm && confirm !== password;
  const ready = identifier.trim() && code.trim() && isStrongPassword(password) && confirm === password;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) reset.mutate({ identifier, code, password });
      }}
    >
      <Alert error={reset.error} />
      <Identifier value={identifier} onChange={setIdentifier} />
      <Field label="Recovery code" error={errors.code} hint="One of the codes you saved from My account">
        {(props) => (
          <Input
            {...props}
            className="font-mono uppercase"
            autoComplete="off"
            spellCheck={false}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        )}
      </Field>
      <Field label="New password" error={errors.password}>
        {(props) => <PasswordInput {...props} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <PasswordRules value={password} />
      <Field label="Repeat password" error={mismatch ? 'Passwords do not match' : undefined}>
        {(props) => <PasswordInput {...props} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
      </Field>
      <Button type="submit" className="w-full" loading={reset.isPending} disabled={!ready}>
        Reset password
      </Button>
    </form>
  );
}

export default function ForgotPasswordPage() {
  const [chosen, setChosen] = useState('email');
  // shared, so switching method does not lose what was typed
  const [identifier, setIdentifier] = useState('');

  const options = useQuery({ queryKey: ['reset-options'], queryFn: () => get('/auth/reset-options'), gcTime: 0 });
  const request = useMutation({
    mutationFn: async () => (await api.post('/auth/forgot-password', { identifier })).data.message,
  });
  const reset = useMutation({
    mutationFn: async (values) => (await api.post('/auth/reset-with-code', values)).data.data,
  });

  const back = (
    <Link to="/login" className="mt-6 flex items-center justify-center gap-1.5 text-sm text-muted hover:text-ink">
      <ArrowLeft className="size-4" /> Back to login
    </Link>
  );

  if (reset.isSuccess) {
    const { remaining } = reset.data;
    return (
      <Done icon={CircleCheck} title="Password updated">
        <p className="mt-2 text-sm text-muted">All sessions were signed out. That code cannot be used again.</p>
        <p className="mt-1 mb-6 text-sm text-muted">
          {remaining > 0 ? `${remaining} recovery code(s) left.` : 'That was your last code: make new ones in My account.'}
        </p>
        <Link to="/login" className={buttonClass()}>
          Go to login
        </Link>
      </Done>
    );
  }

  if (request.isSuccess) {
    return (
      <>
        <Done icon={MailCheck} title="Check your email">
          <p className="mt-2 text-sm text-muted">{request.data}</p>
          <p className="mt-1 text-sm text-muted">The link works once and expires soon. Check the spam folder too.</p>
          <Button variant="secondary" size="sm" className="mt-5" onClick={() => request.reset()}>
            Back
          </Button>
        </Done>
        {back}
      </>
    );
  }

  const emailOn = options.data?.email;
  const method = emailOn ? chosen : 'code';

  return (
    <>
      <h1 className="text-xl font-semibold">Forgot password?</h1>
      <p className="mt-1 mb-6 text-sm text-muted">
        {emailOn ? 'Choose how you want to reset it.' : 'Reset it with one of your recovery codes.'}
      </p>
      {options.isPending ? (
        <Spinner className="mx-auto" />
      ) : options.error ? (
        <ErrorState error={options.error} onRetry={options.refetch} />
      ) : (
        <>
          {emailOn ? (
            <div className="mb-5">
              <Segmented options={METHODS} value={method} onChange={setChosen} />
            </div>
          ) : (
            <p className="mb-5 rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
              Reset by email is off because email has not been set up for this site.
            </p>
          )}
          {method === 'email' ? (
            <ByEmail identifier={identifier} setIdentifier={setIdentifier} request={request} />
          ) : (
            <ByCode identifier={identifier} setIdentifier={setIdentifier} reset={reset} />
          )}
          <details className="mt-5 text-xs text-muted">
            <summary className="cursor-pointer font-medium">No code and no email?</summary>
            <p className="mt-2">
              Whoever runs the server can restore the owner login from <code>backend/.env</code> with{' '}
              <code>npm run admin:reset --prefix backend</code>.
            </p>
          </details>
        </>
      )}
      {back}
    </>
  );
}
