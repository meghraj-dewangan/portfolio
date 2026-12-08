import { Award, Expand, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Reveal } from '../components/animations/Reveal.jsx';
import { Lightbox } from '../components/ui/Lightbox.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { SmartImage } from '../components/ui/SmartImage.jsx';
import { formatMonth } from '../lib/utils.js';

export function Certificates({ section, data }) {
  const [open, setOpen] = useState(null);
  const images = data.certificates.map((item) => item.image).filter(Boolean);

  return (
    <Section id="certificates" title={section.title} subtitle={section.subtitle}>
      <div className="flex flex-wrap justify-center gap-5">
        {data.certificates.map((item, index) => (
          <Reveal
            key={item.id}
            from="zoom"
            delay={(index % 3) * 0.1}
            className="w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.834rem)]"
          >
            <article className="card card-hover group flex h-full flex-col overflow-hidden">
              {item.image ? (
                <button
                  type="button"
                  onClick={() => setOpen(images.indexOf(item.image))}
                  aria-label={`View ${item.title} certificate`}
                  className="relative block aspect-[4/3] w-full overflow-hidden"
                >
                  <SmartImage image={item.image} alt={item.title} sizes="(min-width: 1024px) 360px, 100vw" className="size-full" imgClassName="group-hover:scale-105" />
                  <span className="absolute inset-0 grid place-items-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Expand className="size-6" />
                  </span>
                </button>
              ) : (
                <div className="grid aspect-[4/3] place-items-center bg-gradient-to-br from-accent/20 to-accent-2/15">
                  <Award className="size-14 text-accent-text" />
                </div>
              )}
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted">{[item.issuer, formatMonth(item.issueDate)].filter(Boolean).join(' · ')}</p>
                {item.credentialUrl && (
                  <a
                    href={item.credentialUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-accent-text hover:underline"
                  >
                    Verify credential <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </article>
          </Reveal>
        ))}
      </div>
      <Lightbox images={images} index={open} onChange={setOpen} label="Certificate" />
    </Section>
  );
}
