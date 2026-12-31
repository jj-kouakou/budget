import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { AppNavBar } from './AppNavBar';
import { MoreMenu } from './MoreMenu';
import {
  backFallbackFor,
  goBack,
  homeTabRoute,
  isFormRoute,
  mainSectionFor,
  navigate,
  pushMoreMenuEntry,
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
  const [moreOpen, setMoreOpen] = useState(false);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreMoreRef = useRef<(() => void) | null>(null);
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

  function openMore() {
    if (moreOpen) {
      return;
    }
    restoreMoreRef.current = pushMoreMenuEntry();
    setMoreOpen(true);
  }

  function closeMore(options?: { fromPopState?: boolean }) {
    if (!moreOpen) {
      return;
    }
    if (!options?.fromPopState) {
      restoreMoreRef.current?.();
    }
    restoreMoreRef.current = null;
    setMoreOpen(false);
    moreTriggerRef.current?.focus();
  }

  function selectMore(target: Route) {
    closeMore();
    navigate(target);
  }

  useEffect(() => {
    if (!moreOpen) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) {
      return;
    }
    const onPop = () => closeMore({ fromPopState: true });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [moreOpen]);

  useEffect(() => {
    closeMore();
  }, [route.name]);

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMore();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    const enabled = focusable
      ? Array.from(focusable).filter(
          (element) => !element.hasAttribute('disabled'),
        )
      : [];
    const first = enabled[0];
    const last = enabled[enabled.length - 1];
    if (first === undefined || last === undefined) {
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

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
              ref={moreTriggerRef}
              type="button"
              className="app-more"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              aria-controls="more-menu"
              aria-current={moreActive ? 'page' : undefined}
              onClick={moreOpen ? () => closeMore() : openMore}
            >
              More
            </button>
          ) : null}
        </div>
        {moreOpen ? (
          <>
            <div
              className="more-menu-backdrop"
              onClick={() => closeMore()}
              aria-hidden="true"
            />
            <MoreMenu
              onClose={() => closeMore()}
              onSelect={selectMore}
              closeRef={closeRef}
              dialogRef={dialogRef}
              onKeyDown={handleDialogKeyDown}
            />
          </>
        ) : null}
      </header>
      <main className="app-content">{children}</main>
    </div>
  );
}
