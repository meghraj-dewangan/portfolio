import { initials } from '../../lib/utils.js';

export function Brand({ settings }) {
  if (settings.logo) {
    return <img src={settings.logo.url} alt={settings.siteName} className="h-9 max-w-44 object-contain" />;
  }
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-accent font-display text-sm font-bold text-accent-ink">
        {initials(settings.siteName)}
      </span>
      <span className="max-w-44 truncate font-display font-semibold">{settings.siteName}</span>
    </span>
  );
}
