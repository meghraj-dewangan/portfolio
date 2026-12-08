import { createBrowserRouter, Navigate, useLocation, useRouteError } from 'react-router';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback.jsx';
import { useMe } from '../features/auth/auth.js';

const Loading = () => (
  <div className="grid min-h-dvh place-items-center">
    <Spinner className="size-7" />
  </div>
);

function RequireAuth({ children }) {
  const { data: me, isPending, error, refetch } = useMe();
  const location = useLocation();

  if (isPending) return <Loading />;
  if (error && me === undefined) {
    return (
      <div className="mx-auto max-w-md px-4 py-24">
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

/** Shown if a page fails to load or crashes, e.g. after a new deployment. */
function Crash() {
  const error = useRouteError();
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-24">
      <EmptyState
        title="Something went wrong"
        message="Reload the page. If this keeps happening, check the browser console."
        action={<Button onClick={() => window.location.reload()}>Reload</Button>}
      />
    </div>
  );
}

// each page is a separate chunk, loaded when first visited
const page = (load) => async () => ({ Component: (await load()).default });

const resource = (path, key) => ({
  path,
  lazy: async () => {
    const { default: ResourcePage } = await import('../pages/ResourcePage.jsx');
    // the key gives every content type its own fresh state
    return { Component: () => <ResourcePage key={key} resource={key} /> };
  },
});

export const router = createBrowserRouter([
  {
    errorElement: <Crash />,
    HydrateFallback: Loading,
    children: [
      {
        lazy: page(() => import('../layouts/AuthLayout.jsx')),
        children: [
          { path: '/login', lazy: page(() => import('../pages/auth/LoginPage.jsx')) },
          { path: '/forgot-password', lazy: page(() => import('../pages/auth/ForgotPasswordPage.jsx')) },
          { path: '/reset-password', lazy: page(() => import('../pages/auth/ResetPasswordPage.jsx')) },
        ],
      },
      {
        // a screen of its own, without the panel's menu
        path: '/connect-ai',
        lazy: async () => {
          const { default: ConnectAiPage } = await import('../pages/ConnectAiPage.jsx');
          return {
            Component: () => (
              <RequireAuth>
                <ConnectAiPage />
              </RequireAuth>
            ),
          };
        },
      },
      {
        path: '/',
        lazy: async () => {
          const { default: AdminLayout } = await import('../layouts/AdminLayout.jsx');
          return {
            Component: () => (
              <RequireAuth>
                <AdminLayout />
              </RequireAuth>
            ),
          };
        },
        children: [
          { index: true, lazy: page(() => import('../pages/DashboardPage.jsx')) },
          { path: 'projects', lazy: page(() => import('../pages/ProjectsPage.jsx')) },
          { path: 'projects/new', lazy: page(() => import('../pages/ProjectFormPage.jsx')) },
          { path: 'projects/:id', lazy: page(() => import('../pages/ProjectFormPage.jsx')) },
          { path: 'profile', lazy: page(() => import('../pages/ProfilePage.jsx')) },
          { path: 'resume', lazy: page(() => import('../pages/ResumePage.jsx')) },
          resource('skills', 'skills'),
          resource('experience', 'experiences'),
          resource('education', 'education'),
          resource('services', 'services'),
          resource('certificates', 'certificates'),
          resource('testimonials', 'testimonials'),
          resource('social-links', 'social-links'),
          { path: 'messages', lazy: page(() => import('../pages/MessagesPage.jsx')) },
          { path: 'notifications', lazy: page(() => import('../pages/NotificationsPage.jsx')) },
          { path: 'settings', lazy: page(() => import('../pages/SettingsPage.jsx')) },
          { path: 'integrations', lazy: page(() => import('../pages/IntegrationsPage.jsx')) },
          { path: 'account', lazy: page(() => import('../pages/AccountPage.jsx')) },
          { path: 'users', lazy: page(() => import('../pages/UsersPage.jsx')) },
          { path: 'ai-access', lazy: page(() => import('../pages/AiAccessPage.jsx')) },
          { path: '*', lazy: page(() => import('../pages/NotFoundPage.jsx')) },
        ],
      },
    ],
  },
]);
