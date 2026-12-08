import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogIn } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input, PasswordInput } from '../../components/ui/Field.jsx';
import { env } from '../../config/env.js';
import { useFormState } from '../../hooks/useFormState.js';
import { api, errorMessage, fieldErrors } from '../../lib/api.js';

export default function LoginPage() {
  const client = useQueryClient();
  const { values, errors, setErrors, set } = useFormState({ identifier: '', password: '' });

  useEffect(() => {
    document.title = `Log in · ${env.appName} Admin`;
  }, []);

  const login = useMutation({
    mutationFn: async () => (await api.post('/auth/login', values)).data.data,
    // the layout redirects as soon as the user is known
    onSuccess: (me) => client.setQueryData(['me'], me),
    onError: (error) => setErrors(fieldErrors(error)),
  });

  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });

  return (
    <>
      <h1 className="text-xl font-semibold">Welcome back</h1>
      <p className="mt-1 mb-8 text-sm text-muted">Log in to manage your portfolio.</p>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          login.mutate();
        }}
      >
        {login.error && (
          <p role="alert" className="animate-pop rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {errorMessage(login.error)}
          </p>
        )}
        <Field label="Email or mobile number" error={errors.identifier}>
          {(props) => <Input {...props} autoFocus autoComplete="username" {...bind('identifier')} />}
        </Field>
        <Field label="Password" error={errors.password}>
          {(props) => <PasswordInput {...props} autoComplete="current-password" {...bind('password')} />}
        </Field>
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-medium text-accent hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={login.isPending} disabled={!values.identifier || !values.password}>
          <LogIn className="size-4" /> Log in
        </Button>
      </form>
    </>
  );
}
