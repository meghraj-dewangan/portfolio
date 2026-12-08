import { Download, Mail, MapPin } from 'lucide-react';
import { CountUp } from '../components/animations/CountUp.jsx';
import { Reveal } from '../components/animations/Reveal.jsx';
import { buttonClass } from '../components/ui/Button.jsx';
import { Markdown } from '../components/ui/Markdown.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { SmartImage } from '../components/ui/SmartImage.jsx';
import { resumeUrl } from '../config/env.js';
import { cn } from '../lib/utils.js';

export function About({ section, data }) {
  const { profile } = data;
  const image = profile.aboutImage;

  return (
    <Section id="about" title={section.title} subtitle={section.subtitle}>
      <div className={cn('grid items-center gap-12', image ? 'lg:grid-cols-[0.8fr_1.2fr] lg:gap-16' : 'mx-auto max-w-3xl')}>
        {image && (
          <Reveal from="right" className="relative mx-auto w-full max-w-sm">
            <div aria-hidden className="absolute inset-0 translate-x-4 translate-y-4 rounded-3xl border-2 border-accent/50" />
            <SmartImage
              image={image}
              alt={`About ${profile.name}`}
              sizes="(min-width: 1024px) 400px, 90vw"
              className="relative aspect-[4/5] rounded-3xl shadow-2xl"
              imgClassName="hover:scale-105"
            />
          </Reveal>
        )}

        <Reveal from="left" delay={0.1}>
          {profile.about && <Markdown>{profile.about}</Markdown>}

          <ul className="mt-6 flex flex-wrap gap-3">
            {profile.location && (
              <li className="chip text-sm">
                <MapPin className="size-4 text-accent-text" /> {profile.location}
              </li>
            )}
            {profile.email && (
              <li>
                <a href={`mailto:${profile.email}`} className="chip text-sm break-all hover:border-accent">
                  <Mail className="size-4 shrink-0 text-accent-text" /> {profile.email}
                </a>
              </li>
            )}
          </ul>

          {profile.stats.length > 0 && (
            <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {profile.stats.map((stat) => (
                <div key={stat.label} className="card card-hover flex flex-col-reverse p-4 text-center">
                  <dt className="text-xs text-muted">{stat.label}</dt>
                  <dd className="gradient-text font-display text-3xl font-bold">
                    <CountUp value={stat.value} />
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {profile.hasResume && (
            <a href={resumeUrl} className={buttonClass('primary', 'mt-8')}>
              <Download className="size-4" /> Download resume
            </a>
          )}
        </Reveal>
      </div>
    </Section>
  );
}
