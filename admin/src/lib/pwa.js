import { useSyncExternalStore } from 'react';

// The behaviour that makes the page feel like an installed app.
let promptEvent = null;
const listeners = new Set();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setupApp() {
  const root = document.documentElement;

  // the phone's status bar follows the light or dark theme
  const meta = document.querySelector('meta[name="theme-color"]');
  const paint = () => {
    const color = getComputedStyle(root).getPropertyValue('--surface').trim();
    if (meta && color) meta.content = color;
  };
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['class'] });
  paint();

  // Safari ignores "user-scalable=no", so pinching is stopped here (touch screens only)
  document.addEventListener(
    'gesturestart',
    (event) => {
      if (window.matchMedia('(pointer: coarse)').matches) event.preventDefault();
    },
    { passive: false },
  );

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    changed();
  });

  // only the built app: in development a worker would serve stale files
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
}

/** A function that opens the browser's install dialog, or null when it cannot be offered. */
export function useInstallApp() {
  const available = useSyncExternalStore(subscribe, () => Boolean(promptEvent));
  if (!available) return null;
  return async () => {
    const event = promptEvent;
    promptEvent = null; // a prompt can only be used once
    changed();
    await event?.prompt();
  };
}
