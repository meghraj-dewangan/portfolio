import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button.jsx';
import { Field, Input, PasswordInput, Switch } from '../components/ui/Field.jsx';
import { PageHeader, Section } from '../components/ui/Page.jsx';
import { isStrongPassword, useMe } from '../features/auth/auth.js';
import { PasswordRules } from '../features/auth/PasswordRules.jsx';
import { RecoveryCodes } from '../features/auth/RecoveryCodes.jsx';
import { getAlertPreferences, playChime, saveAlertPreferences } from '../features/notifications/preferences.js';
import { useFormState } from '../hooks/useFormState.js';
import { api, errorMessage, fieldErrors } from '../lib/api.js';

function AccountDetails({ me }) {
  const client = useQueryClient();
  const initial = { name: me.name, email: me.email, phone: me.phone, currentPassword: '' };
  const { values, errors, setErrors, set, dirty, reset } = useFormState(initial);
  const loginChanged = values.email.trim().toLowerCase() !== me.email || values.phone.trim() !== me.phone;

  const save = useMutation({
    mutationFn: async () => (await api.patch('/auth/account', values)).data.data,
    onSuccess: (saved) => {
      toast.success('Account updated');
      client.setQueryData(['me'], saved);
      reset({ name: saved.name, email: saved.email, phone: saved.phone, currentPassword: '' });
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });

  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });

  return (
    <Section title="Your account" description="You can sign in with the email or the mobile number.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Name" error={errors.name}>
          {(props) => <Input {...props} autoComplete="name" {...bind('name')} />}
        </Field>
        <Field label="Email" error={errors.email} hint="Reset links go here when email is set up">
          {(props) => <Input {...props} type="email" autoComplete="email" {...bind('email')} />}
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          {(props) => <Input {...props} type="tel" autoComplete="tel" {...bind('phone')} />}
        </Field>
        {loginChanged && (
          <Field label="Current password" error={errors.currentPassword} hint="Needed to change how you sign in">
            {(props) => <PasswordInput {...props} autoComplete="current-password" {...bind('currentPassword')} />}
          </Field>
        )}
        <Button type="submit" loading={save.isPending} disabled={!dirty}>
          Save account
        </Button>
      </form>
    </Section>
  );
}

function ChangePassword() {
  const empty = { currentPassword: '', newPassword: '', confirm: '' };
  const { values, errors, setErrors, set, reset } = useFormState(empty);
  const mismatch = values.confirm && values.confirm !== values.newPassword;

  const save = useMutation({
    mutationFn: () => api.patch('/auth/password', { currentPassword: values.currentPassword, newPassword: values.newPassword }),
    onSuccess: () => {
      toast.success('Password changed. Other devices were signed out.');
      reset(empty);
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });

  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });

  return (
    <Section title="Change password">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Current password" error={errors.currentPassword}>
          {(props) => <PasswordInput {...props} autoComplete="current-password" {...bind('currentPassword')} />}
        </Field>
        <Field label="New password" error={errors.newPassword}>
          {(props) => <PasswordInput {...props} autoComplete="new-password" {...bind('newPassword')} />}
        </Field>
        <PasswordRules value={values.newPassword} />
        <Field label="Repeat new password" error={mismatch ? 'Passwords do not match' : undefined}>
          {(props) => <PasswordInput {...props} autoComplete="new-password" {...bind('confirm')} />}
        </Field>
        <Button
          type="submit"
          loading={save.isPending}
          disabled={!values.currentPassword || !isStrongPassword(values.newPassword) || values.confirm !== values.newPassword}
        >
          Update password
        </Button>
      </form>
    </Section>
  );
}

function Alerts() {
  const [preferences, setPreferences] = useState(getAlertPreferences);
  const supported = 'Notification' in window;

  const update = (changes) => {
    const next = { ...preferences, ...changes };
    setPreferences(next);
    saveAlertPreferences(next);
  };

  async function toggleBrowser(enabled) {
    if (enabled && (await Notification.requestPermission()) !== 'granted') {
      toast.error('Notifications are blocked in your browser settings');
      return;
    }
    update({ browser: enabled });
  }

  return (
    <Section title="Alerts on this device" description="The bell always updates. These are extras.">
      <Switch
        label="Play a sound"
        checked={preferences.sound}
        onChange={(sound) => {
          update({ sound });
          if (sound) playChime();
        }}
      />
      <Switch
        label="Browser notifications"
        description={supported ? 'Shown while this tab is in the background' : 'Not supported in this browser'}
        disabled={!supported}
        checked={preferences.browser}
        onChange={toggleBrowser}
      />
    </Section>
  );
}

export default function AccountPage() {
  const { data: me } = useMe();
  return (
    <>
      <PageHeader title="My account" description="Sign-in details and preferences." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <AccountDetails me={me} />
          <Alerts />
        </div>
        <div className="space-y-4">
          <ChangePassword />
          <RecoveryCodes me={me} />
        </div>
      </div>
    </>
  );
}
