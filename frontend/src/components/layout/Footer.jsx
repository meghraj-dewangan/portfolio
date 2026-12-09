import { ArrowUp, ArrowUpRight, Download, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router';
import { navSections } from '../../features/portfolio/usePortfolio.js';
import { useSectionNav } from '../../hooks/useSectionNav.js';
import { useInstallApp } from '../../lib/pwa.js';
import { Reveal } from '../animations/Reveal.jsx';
import { buttonClass } from '../ui/Button.jsx';
import { SocialLinks } from '../ui/SocialLinks.jsx';
import { Brand } from './Brand.jsx';

export function Footer({ data }) {
  const { profile, settings, social } = data;
  const goTo = useSectionNav();
  const install = useInstallApp();
  const sections = navSections(data);
  const hasContact = sections.some((item) => item.key === 'contact');
  const contacts = [
    profile.email && { icon: Mail, text: profile.email, href: `mailto:${profile.email}` },
    profile.phone && { icon: Phone, text: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
    profile.location && { icon: MapPin, text: profile.location },
  ].filter(Boolean);

  return (
    <footer className="relative border-t bg-surface/60">
      <div className="wrap pt-16 pb-[calc(4rem+env(safe-area-inset-bottom))]">
        {hasContact && (
          <Reveal className="mb-16 flex flex-col items-center gap-6 border-b pb-16 text-center">
            <h2 className="section-title max-w-2xl font-bold">
              Let&apos;s build something <span className="gradient-text">great together</span>
            </h2>
            <a href="/#contact" onClick={goTo('contact')} className={buttonClass()}>
              Say hello <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </Reveal>
        )}

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.2fr]">
          <div className="space-y-4">
            <Brand settings={settings} />
            <p className="max-w-sm text-sm leading-relaxed text-muted">{settings.footerText || profile.headline}</p>
            <SocialLinks links={social} />
          </div>

          <nav aria-label="Footer">
            <h3 className="mb-4 text-sm font-semibold">Quick links</h3>
            <ul className="space-y-2.5 text-sm text-muted">
              {sections.map(({ key, label }) => (
                <li key={key}>
                  <a href={`/#${key}`} onClick={goTo(key)} className="transition-colors hover:text-accent-text">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {contacts.length > 0 && (
            <div>
              <h3 className="mb-4 text-sm font-semibold">Contact</h3>
              <ul className="space-y-3 text-sm text-muted">
                {contacts.map(({ icon: Icon, text, href }) => (
                  <li key={text} className="flex items-start gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-accent-text" />
                    {href ? (
                      <a href={href} className="break-all transition-colors hover:text-accent-text">
                        {text}
                      </a>
                    ) : (
                      <span>{text}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-xs text-muted">
          <p>
            © {new Date().getFullYear()} {profile.name || settings.siteName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/privacy-policy" className="py-1 font-medium hover:text-accent-text">
              Privacy Policy
            </Link>
            <Link to="/terms" className="py-1 font-medium hover:text-accent-text">
              Terms
            </Link>
            {install && (
              <button type="button" onClick={install} className="inline-flex items-center gap-1.5 py-1 font-medium hover:text-accent-text">
                <Download className="size-3.5" /> Install app
              </button>
            )}
            <a href="/" onClick={goTo('')} className="inline-flex items-center gap-1.5 py-1 font-medium hover:text-accent-text">
              Back to top <ArrowUp className="size-3.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
