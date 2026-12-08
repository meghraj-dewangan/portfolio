import { ArrowUpRight, Briefcase, Calendar, GraduationCap, MapPin } from 'lucide-react';
import { motion, useScroll, useSpring } from 'motion/react';
import { useRef } from 'react';
import { Reveal } from '../components/animations/Reveal.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { formatPeriod } from '../lib/utils.js';

/** A vertical line that fills in as you scroll past each entry. */
function Timeline({ entries, icon: Icon }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 60%'] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 160, damping: 32, restDelta: 0.001 });

  return (
    <div ref={ref} className="relative mx-auto max-w-3xl">
      <div aria-hidden className="absolute top-0 bottom-0 left-5 w-px bg-line" />
      <motion.div aria-hidden className="absolute top-0 bottom-0 left-5 w-0.5 origin-top -translate-x-px bg-accent" style={{ scaleY }} />

      <ol className="space-y-8">
        {entries.map((entry) => (
          <li key={entry.id} className="relative pl-14 sm:pl-16">
            <span aria-hidden className="absolute top-4 left-0 grid size-10 place-items-center rounded-full border-2 border-accent bg-bg text-accent-text">
              <Icon className="size-4.5" />
            </span>
            <Reveal from="left">
              <article className="card card-hover p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted">
                  {entry.period && (
                    <span className="inline-flex items-center gap-1.5 text-accent-text">
                      <Calendar className="size-3.5" /> {entry.period}
                    </span>
                  )}
                  {entry.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5" /> {entry.location}
                    </span>
                  )}
                  {entry.badges?.filter(Boolean).map((badge) => (
                    <span key={badge} className="chip py-0.5">
                      {badge}
                    </span>
                  ))}
                </div>

                <h3 className="mt-2 text-lg font-semibold sm:text-xl">{entry.title}</h3>
                {entry.url ? (
                  <a href={entry.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-muted hover:text-accent-text">
                    {entry.place} <ArrowUpRight className="size-3.5" />
                  </a>
                ) : (
                  <p className="font-medium text-muted">{entry.place}</p>
                )}

                {entry.description && <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-muted">{entry.description}</p>}

                {entry.tags?.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {entry.tags.map((tag) => (
                      <li key={tag} className="chip">
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Experience({ section, data }) {
  const entries = data.experiences.map((item) => ({
    id: item.id,
    title: item.role,
    place: item.company,
    url: item.companyUrl,
    period: formatPeriod(item),
    location: item.location,
    badges: [item.employmentType],
    description: item.description,
    tags: item.technologies,
  }));
  return (
    <Section id="experience" title={section.title} subtitle={section.subtitle}>
      <Timeline entries={entries} icon={Briefcase} />
    </Section>
  );
}

export function Education({ section, data }) {
  const entries = data.education.map((item) => ({
    id: item.id,
    title: [item.degree, item.field].filter(Boolean).join(' · '),
    place: item.institute,
    period: formatPeriod(item),
    badges: [item.percentage != null && `${item.percentage}%`, item.cgpa != null && `CGPA ${item.cgpa}`],
    description: item.description,
  }));
  return (
    <Section id="education" title={section.title} subtitle={section.subtitle}>
      <Timeline entries={entries} icon={GraduationCap} />
    </Section>
  );
}
