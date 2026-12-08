import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router';
import { toast } from 'sonner';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { useConfirm } from '../components/ui/Confirm.jsx';
import { Badge, ErrorState, ListSkeleton } from '../components/ui/Feedback.jsx';
import { Field, Input, PasswordInput, Switch } from '../components/ui/Field.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/Page.jsx';
import { isStrongPassword, useMe } from '../features/auth/auth.js';
import { PasswordRules } from '../features/auth/PasswordRules.jsx';
import { useFormState } from '../hooks/useFormState.js';
import { api, errorMessage, fieldErrors, get } from '../lib/api.js';
import { formatDateTime } from '../lib/utils.js';

function NewAdmin({ onClose, onSaved }) {
  const { values, errors, setErrors, set } = useFormState({ name: '', email: '', phone: '', password: '' });
  const save = useMutation({
    mutationFn: () => api.post('/admin/users', values),
    onSuccess: () => {
      toast.success('Admin added');
      onSaved();
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    },
  });
  const bind = (name) => ({ value: values[name], onChange: (event) => set(name, event.target.value) });

  return (
    <Modal
      open
      onClose={onClose}
      title="Add admin"
      description="They can manage content, but not other admins."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="new-admin" loading={save.isPending} disabled={!isStrongPassword(values.password)}>
            Add admin
          </Button>
        </>
      }
    >
      <form
        id="new-admin"
        noValidate
        autoComplete="off"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Name" required error={errors.name}>
          {(props) => <Input {...props} {...bind('name')} />}
        </Field>
        <Field label="Email" required error={errors.email}>
          {(props) => <Input {...props} type="email" autoComplete="off" {...bind('email')} />}
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          {(props) => <Input {...props} type="tel" {...bind('phone')} />}
        </Field>
        <Field label="Password" required error={errors.password}>
          {(props) => <PasswordInput {...props} autoComplete="new-password" {...bind('password')} />}
        </Field>
        <PasswordRules value={values.password} />
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const { data: me } = useMe();
  const client = useQueryClient();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const isOwner = me.role === 'owner';

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: () => get('/admin/users'),
    enabled: isOwner,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['users'] });
  const onError = (failure) => toast.error(errorMessage(failure));

  const toggle = useMutation({
    mutationFn: (user) => api.patch(`/admin/users/${user.id}`, { isActive: !user.isActive }),
    onSuccess: refresh,
    onError,
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      toast.success('Admin removed');
      refresh();
    },
    onError,
  });

  if (!isOwner) return <Navigate to="/" replace />;

  return (
    <>
      <PageHeader
        title="Admin users"
        description="Each email and mobile number can belong to only one account."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus className="size-4" /> Add admin
          </Button>
        }
      />
      {isPending ? (
        <ListSkeleton rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <ul className="card divide-y">
          {data.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                  {user.name}
                  <Badge tone={user.role === 'owner' ? 'accent' : 'neutral'}>{user.role === 'owner' ? 'Owner' : 'Admin'}</Badge>
                  {!user.isActive && <Badge tone="danger">Disabled</Badge>}
                </p>
                <p className="text-xs text-muted">
                  {user.email}
                  {user.phone && ` · ${user.phone}`}
                </p>
                <p className="text-xs text-muted">
                  {user.lastLoginAt ? `Last login ${formatDateTime(user.lastLoginAt)}` : 'Never logged in'}
                </p>
              </div>
              {user.role !== 'owner' && (
                <div className="flex items-center gap-3">
                  <Switch checked={user.isActive} onChange={() => toggle.mutate(user)} label={<span className="sr-only">Active</span>} />
                  <IconButton
                    label="Remove admin"
                    variant="dangerGhost"
                    onClick={async () => {
                      if (await confirm({ title: 'Remove this admin?', message: `${user.email} will lose access.`, confirmLabel: 'Remove' })) {
                        remove.mutate(user.id);
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <NewAdmin
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            refresh();
          }}
        />
      )}
    </>
  );
}
