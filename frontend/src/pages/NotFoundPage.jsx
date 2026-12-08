import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { buttonClass } from '../components/ui/Button.jsx';
import { useSeo } from '../hooks/useSeo.js';

export function NotFound({ message = 'The page you are looking for does not exist or has moved.' }) {
  return (
    <div className="grid min-h-svh place-items-center px-5 py-28 text-center">
      <div>
        <motion.p
          className="gradient-text font-display text-8xl font-bold sm:text-9xl"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 140, damping: 12 }}
        >
          404
        </motion.p>
        <h1 className="mt-3 text-2xl font-semibold">Page not found</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{message}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" viewTransition className={buttonClass()}>
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" /> Back home
          </Link>
          <Link to="/projects" viewTransition className={buttonClass('outline')}>
            See projects
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function NotFoundPage() {
  useSeo({ title: 'Page not found' });
  return <NotFound />;
}
