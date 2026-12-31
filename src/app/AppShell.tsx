import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { AppMenu } from './AppMenu';
import { navigate } from './navigation';
import type { Route } from './router';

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
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const showBar = showsActionBar(route);

  function openMenu() {
    if (open) {
      return;
    }
    window.history.pushState({ appMenu: true }, '');
    setOpen(true);
  }

  function closeMenu(options?: { fromPopState?: boolean }) {
    if (!open) {
      return;
    }
    if (!options?.fromPopState && window.history.state?.appMenu === true) {
      window.history.replaceState(null, '');
    }
    setOpen(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPop = () => closeMenu({ fromPopState: true });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open]);

  useEffect(() => {
    closeMenu();
  }, [route.name]);

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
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
              ref={triggerRef}
              type="button"
              className="app-bar-menu"
              aria-label="Menu"
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls="app-menu"
              onClick={() => (open ? closeMenu() : openMenu())}
            >
              Menu
            </button>
          </div>
          {open ? (
            <>
              <div
                className="app-menu-backdrop"
                onClick={() => closeMenu()}
                aria-hidden="true"
              />
              <AppMenu
                onClose={closeMenu}
                onSelect={(target) => {
                  closeMenu();
                  navigate(target);
                }}
                closeRef={closeRef}
                dialogRef={dialogRef}
                onKeyDown={handleDialogKeyDown}
              />
            </>
          ) : null}
        </header>
      ) : null}
      <main className="app-content">{children}</main>
    </div>
  );
}
