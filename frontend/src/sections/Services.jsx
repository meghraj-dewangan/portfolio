import { Check } from 'lucide-react';
import { Reveal } from '../components/animations/Reveal.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { SmartImage } from '../components/ui/SmartImage.jsx';
import { SERVICE_ICONS } from '../features/icons.js';

// the glow follows the cursor; written to CSS variables so React does not re-render
const follow = (event) => {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--x', `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty('--y', `${event.clientY - box.top}px`);
};

export function Services({ section, data }) {
  return (
    <Section id="services" title={section.title} subtitle={section.subtitle}>
      <div className="flex flex-wrap justify-center gap-5">
        {data.services.map((service, index) => {
          const Icon = SERVICE_ICONS[service.icon] ?? SERVICE_ICONS.code;
          return (
            <Reveal
              key={service.id}
              delay={(index % 3) * 0.1}
              className="w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.834rem)]"
            >
              <article onPointerMove={follow} className="card card-hover group relative h-full overflow-hidden">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{ background: 'radial-gradient(280px circle at var(--x) var(--y), color-mix(in oklab, var(--accent) 16%, transparent), transparent 70%)' }}
                />
                {service.image && (
                  <SmartImage image={service.image} alt="" sizes="(min-width: 1024px) 360px, 100vw" className="aspect-video" imgClassName="group-hover:scale-105" />
                )}
                <div className="relative p-6">
                  <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-accent/12 text-accent-text transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                    <Icon className="size-6" />
                  </span>
                  <h3 className="text-lg font-semibold">{service.title}</h3>
                  {service.description && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted">{service.description}</p>}
                  {service.features.length > 0 && (
                    <ul className="mt-4 space-y-2 text-sm">
                      {service.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-accent-text" /> {feature}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
