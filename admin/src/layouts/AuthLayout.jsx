import { Navigate, Outlet, useLocation } from 'react-router';
import { Spinner } from '../components/ui/Feedback.jsx';
import { env } from '../config/env.js';
import { useMe } from '../features/auth/auth.js';
import { ThemeToggle } from './ThemeToggle.jsx';

export default function AuthLayout() {
  const { data: me, isPending } = useMe();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }
  // a reset link must work even in a browser that is still signed in
  if (me && location.pathname !== '/reset-password') {
    return <Navigate to={location.state?.from ?? '/'} replace />;
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-14">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="mb-5 flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-md bg-accent text-sm font-semibold text-accent-ink">
          {env.appName.charAt(0).toUpperCase()}
        </span>
        <p className="text-base font-semibold">{env.appName}</p>
      </div>

      <main key={location.pathname} className="card w-full max-w-88 animate-rise p-5 sm:p-6">
        <Outlet />
      </main>

      <p className="mt-4 text-2xs text-muted">Admin panel</p>
    </div>
  );
}
