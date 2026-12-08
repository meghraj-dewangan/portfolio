import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, CircleCheck, ExternalLink, Loader2, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FaGithub } from 'react-icons/fa6';
import { Link, useParams } from 'react-router';
import { Reveal } from '../components/animations/Reveal.jsx';
import { TextReveal } from '../components/animations/TextReveal.jsx';
import { buttonClass } from '../components/ui/Button.jsx';
import { Lightbox } from '../components/ui/Lightbox.jsx';
import { Markdown } from '../components/ui/Markdown.jsx';
import { SmartImage } from '../components/ui/SmartImage.jsx';
import { usePortfolio } from '../features/portfolio/usePortfolio.js';
import { useSeo } from '../hooks/useSeo.js';
import { api, errorMessage, get } from '../lib/api.js';
import { formatMonth } from '../lib/utils.js';
import { NotFound } from './NotFoundPage.jsx';

/** Counts one view per project in each browser session. */
function useCountView(slug) {
  useEffect(() => {
    if (!slug) return;
    const key = `pf-viewed:${slug}`;
    if (sessionStorage.getItem(key)) return;
    // marked before sending, so a double run cannot count twice
    sessionStorage.setItem(key, '1');
    api.post(`/projects/${slug}/view`).catch(() => sessionStorage.removeItem(key));
  }, [slug]);
}

function ShareButton({ title }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // the visitor closed the share sheet, or the browser blocked the clipboard
    }
  };

  return (
    <button type="button" onClick={share} className={buttonClass('outline')}>
      {copied ? <Check className="size-4" /> : <Share2 className="size-4" />}
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}

function Links({ project }) {
  return (
    <>
      {project.liveUrl && (
        <a href={project.liveUrl} target="_blank" rel="noreferrer noopener" className={buttonClass()}>
          <ExternalLink className="size-4" /> Live demo
        </a>
      )}
      {project.githubUrl && (
        <a href={project.githubUrl} target="_blank" rel="noreferrer noopener" className={buttonClass('outline')}>
          <FaGithub className="size-4" /> Source code
        </a>
      )}
    </>
  );
}

function Neighbour({ item, direction }) {
  const next = direction === 'next';
  return (
    <Link
      to={`/projects/${item.slug}`}
      viewTransition
      className={`card card-hover group flex flex-col gap-1 p-5 ${next ? 'items-end text-right sm:col-start-2' : ''}`}
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
        {!next && <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-1" />}
        {next ? 'Next project' : 'Previous project'}
        {next && <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />}
      </span>
      <span className="font-display text-lg font-semibold">{item.title}</span>
    </Link>
  );
}

function Detail({ slug }) {
  const data = usePortfolio();
  const siteName = data.profile.name || data.settings.siteName;
  const [open, setOpen] = useState(null);

  const query = useQuery({ queryKey: ['project', slug], queryFn: () => get(`/projects/${slug}`) });
  // the card data we already have lets the page (and its cover transition) appear at once
  const project = query.data ?? data.projects.find((item) => item.slug === slug);
  const missing = query.error?.response?.status === 404;

  useCountView(query.data?.slug);
  useSeo({
    title: project && !missing ? `${project.title} · ${siteName}` : `Project · ${siteName}`,
    description: project?.summary,
    image: project?.cover?.url,
    keywords: project?.techStack.join(', '),
  });

  if (missing) return <NotFound message="This project does not exist or is no longer published." />;

  if (!project) {
    return (
      <div className="grid min-h-svh place-items-center px-5 text-center">
        {query.isError ? (
          <div>
            <p className="mb-5 text-muted">{errorMessage(query.error)}</p>
            <button type="button" className={buttonClass()} onClick={() => query.refetch()}>
              Try again
            </button>
          </div>
        ) : (
          <Loader2 className="size-8 animate-spin text-accent" aria-label="Loading project" />
        )}
      </div>
    );
  }

  const facts = [
    ['Category', project.category],
    ['My role', project.role],
    ['Client', project.client],
    ['Completed', formatMonth(project.completedAt)],
  ].filter(([, value]) => value);
  const gallery = project.gallery ?? [];

  return (
    <article className="wrap pt-28 pb-24">
      <Link to="/projects" viewTransition className="group mb-8 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-accent-text">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" /> All projects
      </Link>

      <header className="mb-10 max-w-3xl">
        <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-accent-text uppercase">{project.category}</p>
        <h1 className="section-title font-bold tracking-tight">
          <TextReveal text={project.title} />
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">{project.summary}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Links project={project} />
          <ShareButton title={project.title} />
        </div>
      </header>

      {project.cover && (
        <div className="mb-14 overflow-hidden rounded-3xl border shadow-2xl shadow-black/10" style={{ viewTransitionName: 'project-cover' }}>
          <SmartImage
            image={project.cover}
            alt={`${project.title} cover`}
            priority
            sizes="(min-width: 1152px) 1088px, 100vw"
            className="aspect-[16/10]"
          />
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-12">
          {query.isPending && <Loader2 className="size-6 animate-spin text-accent" aria-label="Loading details" />}
          {query.isError && <p className="text-sm text-muted">{errorMessage(query.error)}</p>}

          {project.description && (
            <Reveal>
              <h2 className="mb-5 text-2xl font-semibold">About this project</h2>
              <Markdown>{project.description}</Markdown>
            </Reveal>
          )}

          {project.features?.length > 0 && (
            <section>
              <h2 className="mb-5 text-2xl font-semibold">Key features</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {project.features.map((feature, index) => (
                  <Reveal as="li" key={feature} delay={(index % 2) * 0.08} className="card flex items-start gap-3 p-4 text-sm">
                    <CircleCheck className="mt-0.5 size-4.5 shrink-0 text-accent-text" /> {feature}
                  </Reveal>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside>
          <div className="card space-y-5 p-6 lg:sticky lg:top-28">
            <dl className="space-y-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            {project.techStack.length > 0 && (
              <div>
                <h2 className="mb-2.5 text-xs text-muted">Built with</h2>
                <ul className="flex flex-wrap gap-2">
                  {project.techStack.map((tech) => (
                    <li key={tech} className="chip">
                      {tech}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(project.liveUrl || project.githubUrl) && (
              <div className="flex flex-col gap-3 pt-1">
                <Links project={project} />
              </div>
            )}
          </div>
        </aside>
      </div>

      {gallery.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold">Gallery</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((image, index) => (
              <Reveal key={image.id} from="zoom" delay={(index % 3) * 0.08}>
                <button
                  type="button"
                  onClick={() => setOpen(index)}
                  aria-label={`Open image ${index + 1} of ${gallery.length}`}
                  className="card card-hover group block w-full cursor-zoom-in overflow-hidden"
                >
                  <SmartImage
                    image={image}
                    alt={`${project.title} screenshot ${index + 1}`}
                    sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                    className="aspect-[4/3]"
                    imgClassName="group-hover:scale-105"
                  />
                </button>
              </Reveal>
            ))}
          </div>
          <Lightbox images={gallery} index={open} onChange={setOpen} label={project.title} />
        </section>
      )}

      {query.data?.previous && (
        <nav aria-label="More projects" className="mt-20 grid gap-4 border-t pt-10 sm:grid-cols-2">
          <Neighbour item={query.data.previous} direction="previous" />
          {query.data.next && <Neighbour item={query.data.next} direction="next" />}
        </nav>
      )}
    </article>
  );
}

export default function ProjectDetailPage() {
  const { slug } = useParams();
  // remounting per project resets the gallery and replays the entrance animations
  return <Detail key={slug} slug={slug} />;
}
