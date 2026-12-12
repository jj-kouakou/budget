import type { ReactNode } from 'react';
import type { Route } from './router';
import { navigate } from './router';

function showsActionBar(route: Route): boolean {
  return (
    route.name !== 'add' &&
    route.name !== 'add-income' &&
    route.name !== 'add-transfer' &&
    route.name !== 'entry'
  );
}

export function AppShell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const showBar = showsActionBar(route);

  return (
    <div className={showBar ? 'app-shell app-shell--with-bar' : 'app-shell'}>
      {showBar ? (
        <header className="app-bar">
          <div className="app-bar-inner">
            <button
              type="button"
              className="button-primary app-bar-add"
              onClick={() => navigate({ name: 'add' })}
            >
              Add expense
            </button>
            <button
              type="button"
              className="app-bar-menu"
              aria-label="Menu"
              aria-haspopup="dialog"
              aria-expanded="false"
              aria-controls="app-menu"
            >
              Menu
            </button>
          </div>
        </header>
      ) : null}
      <main className="app-content">{children}</main>
    </div>
  );
}
