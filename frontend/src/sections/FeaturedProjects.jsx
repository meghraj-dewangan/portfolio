import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Reveal } from '../components/animations/Reveal.jsx';
import { buttonClass } from '../components/ui/Button.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { ProjectCard } from '../features/projects/ProjectCard.jsx';

const SHOWN = 4;

export function FeaturedProjects({ section, data }) {
  const { projects } = data;
  const featured = [...projects.filter((item) => item.featured), ...projects.filter((item) => !item.featured)].slice(0, SHOWN);

  return (
    <Section id="projects" title={section.title} subtitle={section.subtitle}>
      <div className="grid gap-6 md:grid-cols-2">
        {featured.map((project, index) => (
          <Reveal key={project.id} delay={(index % 2) * 0.12}>
            <ProjectCard project={project} />
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-12 text-center">
        <Link to="/projects" viewTransition className={buttonClass('outline')}>
          View all projects{projects.length > featured.length ? ` (${projects.length})` : ''}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </Reveal>
    </Section>
  );
}
