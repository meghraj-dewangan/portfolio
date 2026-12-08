import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button.jsx';
import { Badge, Skeleton } from '../../components/ui/Feedback.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Section } from '../../components/ui/Page.jsx';
import { PasswordPrompt } from '../../components/ui/PasswordPrompt.jsx';
import { env } from '../../config/env.js';
import { useUnsavedWarning } from '../../hooks/useUnsavedWarning.js';
import { api, errorMessage, fieldErrors } from '../../lib/api.js';
import { formatDateTime } from '../../lib/utils.js';
import { useRecoveryStatus } from './useRecoveryStatus.js';

/** The codes are shown this one time only, so closing needs a deliberate "I saved them". */
function NewCodes({ codes, email, onClose }) {
  const [saved, setSaved] = useState(false);
  // Back, reload and closing the tab would lose the codes for good
  useUnsavedWarning(!saved);
  const text = `${env.appName} admin recovery codes\nAccount: ${email}\nEach code works once.\n\n${codes.join('\n')}\n`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setSaved(true);
      toast.success('Codes copied');
    } catch {
      toast.error('Could not copy. Use Download instead.');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
    setSaved(true);
  };

  return (
    <Modal
      open
      // a stray click or Escape must not throw the codes away
      onClose={() => (saved ? onClose() : toast.error('Copy or download the codes first'))}
      title="Save your recovery codes"
      description="They are shown only now. Keep them somewhere safe, not in this browser."
      size="sm"
      footer={
        <Button onClick={onClose} disabled={!saved}>
          I have saved them
        </Button>
      }
    >
      <ul className="grid gap-2 rounded-lg bg-surface-2 p-3 font-mono text-xs sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code} className="text-center select-all">
            {code}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" size="sm" onClick={copy}>
          <Copy className="size-3.5" /> Copy
        </Button>
        <Button variant="secondary" size="sm" onClick={download}>
          <Download className="size-3.5" /> Download
        </Button>
      </div>
    </Modal>
  );
}

export function RecoveryCodes({ me }) {
  const client = useQueryClient();
  const { data, error } = useRecoveryStatus();
  const [asking, setAsking] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [codes, setCodes] = useState(null);

  const close = () => {
    setAsking(false);
    setPasswordError('');
  };

  const create = useMutation({
    mutationFn: async (currentPassword) =>
      (await api.post('/auth/recovery-codes', { currentPassword })).data.data.codes,
    onSuccess: (next) => {
      close();
      setCodes(next);
      client.invalidateQueries({ queryKey: ['recovery-codes'] });
    },
    onError: (failure) => {
      const message = fieldErrors(failure).currentPassword;
      if (message) setPasswordError(message);
      else {
        close();
        toast.error(errorMessage(failure));
      }
    },
  });

  const remaining = data?.remaining ?? 0;

  return (
    <Section
      title="Recovery codes"
      description="Reset a forgotten password without email. Each code works once."
    >
      {error ? (
        <p className="text-sm text-danger">{errorMessage(error)}</p>
      ) : !data ? (
        <Skeleton className="h-6 w-40" />
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={remaining === 0 ? 'danger' : remaining <= 3 ? 'warning' : 'success'}>
            {remaining === 0 ? 'No codes' : `${remaining} unused`}
          </Badge>
          {remaining > 0 && data.createdAt && <span className="text-xs text-muted">Made {formatDateTime(data.createdAt)}</span>}
        </div>
      )}
      <Button variant={remaining === 0 ? 'primary' : 'secondary'} onClick={() => setAsking(true)} disabled={!data}>
        <KeyRound className="size-4" /> {remaining === 0 ? 'Create recovery codes' : 'Make new codes'}
      </Button>

      {asking && (
        <PasswordPrompt
          title="Create recovery codes"
          description={remaining > 0 ? 'Your old codes will stop working.' : 'Confirm it is you.'}
          confirmLabel="Create codes"
          error={passwordError}
          loading={create.isPending}
          onClose={close}
          onConfirm={(password) => create.mutate(password)}
        />
      )}
      {codes && <NewCodes codes={codes} email={me.email} onClose={() => setCodes(null)} />}
    </Section>
  );
}
