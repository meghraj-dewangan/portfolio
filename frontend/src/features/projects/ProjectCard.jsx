import { ArrowUpRight, ExternalLink, Star } from 'lucide-react';
import { FaGithub } from 'react-icons/fa6';
import { Link, useViewTransitionState } from 'react-router';
import { iconButtonClass } from '../../components/ui/Button.jsx';
import { SmartImage } from '../../components/ui/SmartImage.jsx';
import { initials } from '../../lib/utils.js';

const MAX_TAGS = 4;

export function ProjectCard({ project, priority = false, heading: Heading = 'h3' }) {
  const to = `/projects/${project.slug}`;
  // only the clicked card morphs into the detail page cover
  const transitioning = useViewTransitionState(to);
  const extra = project.techStack.length - MAX_TAGS;

  return (
    <article className="card card-hover group relative flex h-full flex-col overflow-hidden">
      <div className="aspect-[16/10] overflow-hidden" style={{ viewTransitionName: transitioning ? 'project-cover' : undefined }}>
        {project.cover ? (
          <SmartImage
            image={project.cover}
            alt={`${project.title} preview`}
            sizes="(min-width: 768px) 560px, 100vw"
            priority={priority}
            className="size-full"
            imgClassName="group-hover:scale-[1.06]"
          />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-accent/25 to-accent-2/20 font-display text-4xl font-bold text-accent-text">
            {initials(project.title)}
          </div>
        )}
      </div>

      {project.featured && (
        <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          <Star className="size-3 fill-amber-400 text-amber-400" /> Featured
        </span>
      )}

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="mb-1.5 text-xs font-semibold tracking-wider text-accent-text uppercase">{project.category}</p>
        <Heading className="text-xl font-semibold">
          {/* the ::after layer makes the whole card clickable */}
          <Link to={to} viewTransition className="after:absolute after:inset-0">
            {project.title}
          </Link>
        </Heading>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{project.summary}</p>

        {project.techStack.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Technologies">
            {project.techStack.slice(0, MAX_TAGS).map((tech) => (
              <li key={tech} className="chip">
                {tech}
              </li>
            ))}
            {extra > 0 && <li className="chip">+{extra}</li>}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent-text" aria-hidden>
            View details
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
          </span>
          <div className="relative z-10 flex gap-2">
            {project.githubUrl && (
              <a href={project.githubUrl} target="_blank" rel="noreferrer noopener" aria-label={`${project.title} source code`} className={iconButtonClass('', 'size-9')}>
                <FaGithub className="size-4" />
              </a>
            )}
            {project.liveUrl && (
              <a href={project.liveUrl} target="_blank" rel="noreferrer noopener" aria-label={`${project.title} live site`} className={iconButtonClass('', 'size-9')}>
                <ExternalLink className="size-4" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
