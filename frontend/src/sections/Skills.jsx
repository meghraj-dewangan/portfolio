import { Reveal } from '../components/animations/Reveal.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { techIcon } from '../features/icons.js';

/** An endless strip of logos. The list is rendered twice so the loop has no gap. */
function Marquee({ skills }) {
  const items = Array.from({ length: Math.ceil(10 / skills.length) }, () => skills).flat();

  return (
    <div className="marquee-mask mb-12 overflow-hidden" aria-hidden>
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {[0, 1].map((copy) => (
          <ul key={copy} className="flex shrink-0 gap-4 pr-4">
            {items.map((skill, index) => {
              const Icon = techIcon(skill.name);
              return (
                <li key={`${skill.id}-${index}`} className="card flex items-center gap-2.5 px-5 py-3 text-sm font-semibold whitespace-nowrap">
                  <Icon className="size-5 text-accent-text" /> {skill.name}
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}

function SkillChip({ skill }) {
  const Icon = techIcon(skill.name);
  return (
    <li className="flex items-center gap-2 rounded-xl border bg-surface-2/60 px-3 py-2 text-sm font-medium transition-colors hover:border-accent/60">
      <Icon className="size-4 shrink-0 text-accent-text" aria-hidden /> {skill.name}
    </li>
  );
}

export function Skills({ section, data }) {
  const { skills } = data;
  const groups = new Map();
  for (const skill of skills) {
    const category = skill.category || 'Other';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(skill);
  }

  return (
    <Section id="skills" title={section.title} subtitle={section.subtitle}>
      {skills.length >= 5 && <Marquee skills={skills} />}

      <div className="flex flex-wrap justify-center gap-5">
        {[...groups].map(([category, items], groupIndex) => (
          <Reveal
            key={category}
            delay={(groupIndex % 3) * 0.1}
            className="w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.834rem)]"
          >
            <div className="card card-hover h-full p-6">
              <h3 className="mb-5 text-lg font-semibold">{category}</h3>
              <ul className="flex flex-wrap gap-2.5">
                {items.map((skill) => (
                  <SkillChip key={skill.id} skill={skill} />
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
