import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonClass } from '../../components/ui/Button.jsx';
import { Field, PasswordInput } from '../../components/ui/Field.jsx';
import { isStrongPassword } from '../../features/auth/auth.js';
import { PasswordRules } from '../../features/auth/PasswordRules.jsx';
import { api, errorMessage } from '../../lib/api.js';
import { endSession } from '../../lib/queryClient.js';

function Notice({ icon: Icon, tone, title, message, to, action }) {
  return (
    <div className="animate-pop text-center">
      <Icon className={`mx-auto mb-3 size-9 ${tone}`} />
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 mb-6 text-sm text-muted">{message}</p>
      <Link to={to} className={buttonClass()}>
        {action}
      </Link>
    </div>
  );
}

export default function ResetPasswordPage() {
  const client = useQueryClient();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const reset = useMutation({
    mutationFn: () => api.post('/auth/reset-password', { token, password }),
    // the server ended every session, including one open in this browser
    onSuccess: () => endSession(client),
  });

  if (reset.isSuccess) {
    return (
      <Notice
        icon={CircleCheck}
        tone="text-success"
        title="Password updated"
        message="All other sessions were signed out. Log in with your new password."
        to="/login"
        action="Go to login"
      />
    );
  }

  if (!token || reset.error?.response?.data?.code === 'BAD_RESET_TOKEN') {
    return (
      <Notice
        icon={TriangleAlert}
        tone="text-warning"
        title="Link not valid"
        message="This reset link is invalid, already used or expired. Request a new one."
        to="/forgot-password"
        action="Request new link"
      />
    );
  }

  const mismatch = confirm && confirm !== password;

  return (
    <>
      <h1 className="text-xl font-semibold">Set a new password</h1>
      <p className="mt-1 mb-8 text-sm text-muted">Choose something you have not used before.</p>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          reset.mutate();
        }}
      >
        {reset.error && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {errorMessage(reset.error)}
          </p>
        )}
        <Field label="New password">
          {(props) => <PasswordInput {...props} autoFocus autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <PasswordRules value={password} />
        <Field label="Repeat password" error={mismatch ? 'Passwords do not match' : undefined}>
          {(props) => <PasswordInput {...props} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
        </Field>
        <Button type="submit" className="w-full" loading={reset.isPending} disabled={!isStrongPassword(password) || confirm !== password}>
          Update password
        </Button>
      </form>
    </>
  );
}
