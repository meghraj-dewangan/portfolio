import { SOCIAL } from '../../features/icons.js';
import { cn } from '../../lib/utils.js';

export function SocialLinks({ links, className }) {
  if (!links.length) return null;
  return (
    <ul className={cn('flex flex-wrap gap-3', className)}>
      {links.map((link) => {
        const { icon: Icon, label, color, fill = color, on = '#fff' } = SOCIAL[link.platform] ?? SOCIAL.website;
        const external = /^https?:/i.test(link.url);
        return (
          <li key={link.id}>
            <a
              href={link.url}
              aria-label={link.label || label}
              title={link.label || label}
              className="social-link"
              style={{ '--brand': color, '--brand-fill': fill, '--brand-on': on }}
              {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
            >
              <Icon className="size-5" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
