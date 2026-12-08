import { useId, useState } from 'react';
import { Button } from './Button.jsx';
import { Field, PasswordInput } from './Field.jsx';
import { Modal } from './Modal.jsx';

/** Asks for the account password before a sensitive change. */
export function PasswordPrompt({ title, description, confirmLabel, error, loading, onClose, onConfirm }) {
  const [password, setPassword] = useState('');
  const formId = useId();

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={loading} disabled={!password}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          if (password && !loading) onConfirm(password);
        }}
      >
        <Field label="Your password" error={error}>
          {(props) => (
            <PasswordInput
              {...props}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          )}
        </Field>
      </form>
    </Modal>
  );
}
