import { useQuery } from '@tanstack/react-query';
import { FolderSearch, Loader2, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSearchParams } from 'react-router';
import { buttonClass } from '../components/ui/Button.jsx';
import { SectionHeading } from '../components/ui/SectionHeading.jsx';
import { usePortfolio } from '../features/portfolio/usePortfolio.js';
import { ProjectCard } from '../features/projects/ProjectCard.jsx';
import { useSeo } from '../hooks/useSeo.js';
import { errorMessage, get } from '../lib/api.js';
import { cn } from '../lib/utils.js';

const ALL = 'All';

export default function ProjectsPage() {
  const data = usePortfolio();
  const siteName = data.profile.name || data.settings.siteName;

  const query = useQuery({
    queryKey: ['projects'],
    queryFn: () => get('/projects'),
    // show what the home page already has while the full list loads
    placeholderData: data.projects.length ? data.projects : undefined,
  });
  const projects = query.data ?? [];

  // filters live in the address bar, so "back" from a project keeps them
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const category = params.get('category') ?? ALL;
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value && value !== ALL) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const categories = [ALL, ...new Set(projects.map((item) => item.category).filter(Boolean))];
  const needle = search.trim().toLowerCase();
  const matches = projects.filter(
    (item) =>
      (category === ALL || item.category === category) &&
      (!needle || [item.title, item.summary, item.category, ...item.techStack].join(' ').toLowerCase().includes(needle)),
  );

  useSeo({
    title: `Projects · ${siteName}`,
    description: `Projects built by ${siteName}.`,
    image: data.settings.seo.ogImage?.url,
  });

  return (
    <div className="wrap min-h-svh pt-32 pb-24">
      <SectionHeading as="h1" title="All projects" subtitle="My work" />

      <div className="mb-10 flex flex-col items-center gap-5">
        <div className="relative w-full max-w-md">
          <Search aria-hidden className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => update('q', event.target.value)}
            placeholder="Search by name or technology…"
            aria-label="Search projects"
            className="field rounded-full px-11 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button type="button" onClick={() => update('q', '')} aria-label="Clear search" className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-muted hover:text-ink">
              <X className="size-4" />
            </button>
          )}
        </div>

        {categories.length > 2 && (
          <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by category">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => update('category', item)}
                className={cn(
                  'relative rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                  category === item ? 'border-transparent text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                {category === item && (
                  <motion.span layoutId="category-pill" className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                )}
                <span className="relative">{item}</span>
              </button>
            ))}
          </div>
        )}
        <p className="sr-only" role="status">
          {matches.length} projects shown
        </p>
      </div>

      {query.isPending ? (
        <div className="grid place-items-center py-20">
          <Loader2 className="size-8 animate-spin text-accent" />
        </div>
      ) : query.isError && !projects.length ? (
        <div className="py-16 text-center">
          <p className="mb-5 text-muted">{errorMessage(query.error)}</p>
          <button type="button" className={buttonClass()} onClick={() => query.refetch()}>
            Try again
          </button>
        </div>
      ) : matches.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-16 text-center">
          <FolderSearch className="mx-auto mb-4 size-10 text-muted" />
          <p className="font-semibold">{projects.length ? 'No project matches your search' : 'Projects are coming soon'}</p>
          {projects.length > 0 && (
            <button type="button" className={buttonClass('outline', 'mt-5')} onClick={() => setParams({}, { replace: true, preventScrollReset: true })}>
              Clear filters
            </button>
          )}
        </motion.div>
      ) : (
        <motion.div layout className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {matches.map((project, index) => (
              <motion.div
                key={project.id}
                layout
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.3 }}
              >
                <ProjectCard project={project} priority={index < 3} heading="h2" />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
