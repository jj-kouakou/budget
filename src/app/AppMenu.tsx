import type { KeyboardEventHandler, RefObject } from 'react';
import { monthOf, todayLocalDate } from '../domain/calendar';
import type { Route } from './router';

export function AppMenu({
  onClose,
  onSelect,
  closeRef,
  dialogRef,
  onKeyDown,
}: {
  onClose: () => void;
  onSelect: (route: Route) => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  dialogRef: RefObject<HTMLDivElement | null>;
  onKeyDown: KeyboardEventHandler<HTMLDivElement>;
}) {
  const currentMonth = monthOf(todayLocalDate());

  return (
    <div
      id="app-menu"
      className="app-menu"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-menu-title"
      ref={dialogRef}
      onKeyDown={onKeyDown}
    >
      <div className="app-menu-header">
        <h2 id="app-menu-title">Menu</h2>
        <button type="button" ref={closeRef} onClick={onClose}>
          Close
        </button>
      </div>

      <section aria-labelledby="menu-record">
        <h3 id="menu-record">Record</h3>
        <ul>
          <li>
            <button type="button" onClick={() => onSelect({ name: 'add' })}>
              Add expense
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onSelect({ name: 'add-income' })}
            >
              Add income
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onSelect({ name: 'add-transfer' })}
            >
              Add transfer
            </button>
          </li>
        </ul>
      </section>

      <section aria-labelledby="menu-browse">
        <h3 id="menu-browse">Browse</h3>
        <ul>
          <li>
            <button
              type="button"
              onClick={() => onSelect({ name: 'home', month: currentMonth })}
            >
              Home
            </button>
          </li>
          <li>
            <button type="button" onClick={() => onSelect({ name: 'income' })}>
              Income
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onSelect({ name: 'transfers' })}
            >
              Transfers
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onSelect({ name: 'accounts' })}
            >
              Accounts
            </button>
          </li>
        </ul>
      </section>

      <section aria-labelledby="menu-manage">
        <h3 id="menu-manage">Manage</h3>
        <ul>
          <li>
            <button
              type="button"
              onClick={() => onSelect({ name: 'categories' })}
            >
              Categories
            </button>
          </li>
          <li>
            <button type="button" onClick={() => onSelect({ name: 'backup' })}>
              Backup
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
}
