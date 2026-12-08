const KEY = 'pf-admin-alerts';

export function getAlertPreferences() {
  try {
    return { sound: false, browser: false, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { sound: false, browser: false };
  }
}

export const saveAlertPreferences = (value) => localStorage.setItem(KEY, JSON.stringify(value));

export function playChime() {
  try {
    const context = new AudioContext();
    const gain = context.createGain();
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);

    [880, 1320].forEach((frequency, index) => {
      const tone = context.createOscillator();
      tone.frequency.value = frequency;
      tone.connect(gain);
      tone.start(context.currentTime + index * 0.12);
      tone.stop(context.currentTime + 0.5);
    });
    setTimeout(() => context.close(), 800);
  } catch {
    // browsers may block audio before the first click
  }
}

export function showBrowserNotification({ title, body, id }) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, tag: id });
  } catch {
    // some mobile browsers only allow this from a service worker
  }
}
