import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Button } from './Button.jsx';
import { Modal } from './Modal.jsx';

const ConfirmContext = createContext(null);

/** `const confirm = useConfirm(); if (await confirm({ title })) ...` */
export function ConfirmProvider({ children }) {
  const [options, setOptions] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(
    (next) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setOptions(next);
      }),
    [],
  );

  const answer = (value) => {
    resolver.current?.(value);
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(options)}
        onClose={() => answer(false)}
        title={options?.title ?? ''}
        description={options?.message}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => answer(false)}>
              Cancel
            </Button>
            <Button variant={options?.tone ?? 'danger'} onClick={() => answer(true)}>
              {options?.confirmLabel ?? 'Delete'}
            </Button>
          </>
        }
      />
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
