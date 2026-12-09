import { createBrowserRouter } from 'react-router';
import { Preloader, RouteError } from '../components/layout/Screens.jsx';
import PublicLayout from '../layouts/PublicLayout.jsx';
import HomePage from '../pages/HomePage.jsx';

// the home page ships with the app; other pages load when first visited
const lazy = (load) => async () => ({ Component: (await load()).default });

export const router = createBrowserRouter([
  {
    path: '/',
    Component: PublicLayout,
    ErrorBoundary: RouteError,
    HydrateFallback: Preloader,
    children: [
      { index: true, Component: HomePage },
      { path: 'projects', lazy: lazy(() => import('../pages/ProjectsPage.jsx')) },
      { path: 'projects/:slug', lazy: lazy(() => import('../pages/ProjectDetailPage.jsx')) },
      { path: 'privacy-policy', lazy: lazy(() => import('../pages/PrivacyPolicyPage.jsx')) },
      { path: 'terms', lazy: lazy(() => import('../pages/TermsPage.jsx')) },
      { path: '*', lazy: lazy(() => import('../pages/NotFoundPage.jsx')) },
    ],
  },
]);
