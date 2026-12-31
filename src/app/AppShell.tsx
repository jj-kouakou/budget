import { useEffect, type ReactNode } from 'react';
import { AppNavBar } from './AppNavBar';
import {
  backFallbackFor,
  goBack,
  homeTabRoute,
  isFormRoute,
  mainSectionFor,
  navigate,
  rememberHomeMonth,
  useScrollRestoration,
  type NavTarget,
} from './navigation';
import type { Route } from './router';
import { routeToHash } from './router';

export function AppShell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const showChrome = !isFormRoute(route);
  const activeSection = mainSectionFor(route);
  const moreActive =
    route.name === 'categories' || route.name === 'backup';
  const backFallback = backFallbackFor(route);

  useScrollRestoration(routeToHash(route));

  useEffect(() => {
    if (route.name === 'home') {
      rememberHomeMonth(route.month);
    }
  }, [route]);

  function selectNav(target: NavTarget) {
    if (target === 'add') {
      navigate({ name: 'add' });
      return;
    }
    if (target === 'home') {
      const next = homeTabRoute(route);
      if (next !== null) {
        navigate(next);
      }
      return;
    }
    if (route.name === target) {
      return;
    }
    if (target === 'income') {
      navigate({ name: 'income' });
    } else if (target === 'transfers') {
      navigate({ name: 'transfers' });
    } else {
      navigate({ name: 'accounts' });
    }
  }

  return (
    <div className={showChrome ? 'app-shell app-shell--with-nav' : 'app-shell'}>
      {showChrome ? (
        <AppNavBar current={activeSection} onSelect={selectNav} />
      ) : null}
      <header className="app-topbar">
        <div className="app-topbar-back">
          {backFallback !== null ? (
            <button
              type="button"
              className="app-back"
              onClick={() => goBack(backFallback)}
            >
              Back
            </button>
          ) : null}
        </div>
        <div className="app-topbar-more">
          {showChrome ? (
            <button
              type="button"
              className="app-more"
              aria-haspopup="dialog"
              aria-expanded="false"
              aria-controls="more-menu"
              aria-current={moreActive ? 'page' : undefined}
            >
              More
            </button>
          ) : null}
        </div>
      </header>
      <main className="app-content">{children}</main>
    </div>
  );
}
