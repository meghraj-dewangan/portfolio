import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';
import { useConfirm } from '../components/ui/Confirm.jsx';

/** Asks before leaving a form with unsaved changes. Returns `allow()` to skip once after saving. */
export function useUnsavedWarning(dirty) {
  const confirm = useConfirm();
  const dirtyRef = useRef(dirty);
  const bypass = useRef(false);
  dirtyRef.current = dirty;

  const blocker = useBlocker(
    useCallback(({ currentLocation, nextLocation }) => {
      if (bypass.current) {
        bypass.current = false;
        return false;
      }
      // never trap someone whose session has ended
      if (nextLocation.pathname === '/login') return false;
      return dirtyRef.current && currentLocation.pathname !== nextLocation.pathname;
    }, []),
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    confirm({
      title: 'Discard unsaved changes?',
      message: 'You have changes that are not saved yet.',
      confirmLabel: 'Discard',
    }).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker, confirm]);

  useEffect(() => {
    const warn = (event) => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  return useCallback(() => {
    bypass.current = true;
  }, []);
}
