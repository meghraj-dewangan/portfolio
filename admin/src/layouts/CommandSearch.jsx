import { CornerDownLeft, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Modal } from '../components/ui/Modal.jsx';
import { cn } from '../lib/utils.js';
import { NAVIGATION } from './navigation.js';

/** Ctrl/Cmd + K: jump to any page. */
export function CommandSearch({ isOwner }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [active, setActive] = useState(0);

  const items = [
    { to: '/projects/new', label: 'New project', icon: Plus },
    ...NAVIGATION.flatMap((group) => group.items).filter((item) => !item.ownerOnly || isOwner),
  ].filter((item) => item.label.toLowerCase().includes(term.trim().toLowerCase()));

  const close = () => {
    setOpen(false);
    setTerm('');
    setActive(0);
  };

  const go = (item) => {
    if (!item) return;
    close();
    navigate(item.to);
  };

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search pages"
        className="flex h-8 items-center gap-2 rounded-md border bg-bg px-2.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-ink sm:w-60"
      >
        <Search className="size-3.5" />
        <span className="hidden flex-1 text-left sm:block">Search…</span>
        <kbd className="hidden rounded border bg-surface px-1 font-sans text-2xs sm:block">Ctrl K</kbd>
      </button>

      <Modal open={open} onClose={close} title="Go to" size="sm">
        <input
          className="control"
          placeholder="Type a page name"
          aria-label="Page name"
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive((index) => (index + step + items.length) % (items.length || 1));
            }
            if (event.key === 'Enter') go(items[active]);
          }}
        />
        <ul className="mt-2 max-h-72 overflow-y-auto">
          {items.map(({ to, label, icon: Icon }, index) => (
            <li key={to}>
              <button
                type="button"
                ref={index === active ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
                onClick={() => go({ to })}
                onPointerMove={() => setActive(index)}
                className={cn('flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-sm', index === active && 'bg-surface-2 [&>svg]:text-accent')}
              >
                <Icon className="size-4" />
                <span className="flex-1 text-left">{label}</span>
                {index === active && <CornerDownLeft className="size-3.5" />}
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="py-6 text-center text-sm text-muted">No page found.</li>}
        </ul>
      </Modal>
    </>
  );
}
