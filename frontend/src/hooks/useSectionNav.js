import { useLocation, useNavigate } from 'react-router';
import { useScrollTo } from '../app/smoothScroll.jsx';

/**
 * Returns click handlers that go to a home page section from anywhere on the site.
 * `before` runs first, e.g. to close a menu.
 */
export function useSectionNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const scrollTo = useScrollTo();

  const go = (key) => {
    if (pathname === '/') {
      window.history.replaceState(window.history.state, '', key ? `#${key}` : '/');
      scrollTo(key || 0);
    } else {
      navigate(key ? `/#${key}` : '/', { viewTransition: true });
    }
  };

  return (key, before) => (event) => {
    // let ctrl/cmd click open a new tab as usual
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    before?.();
    // a moment later, so a closing menu has released its scroll lock
    setTimeout(() => go(key), 60);
  };
}
