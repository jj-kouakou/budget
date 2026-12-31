import type { KeyboardEventHandler, RefObject } from 'react';
import type { Route } from './router';

export const MORE_MENU_ITEMS: readonly { label: string; route: Route }[] = [
  { label: 'Categories', route: { name: 'categories' } },
  { label: 'Backup', route: { name: 'backup' } },
];

export function isMoreRoute(route: Route): boolean {
  return MORE_MENU_ITEMS.some((item) => item.route.name === route.name);
}

export function MoreMenu({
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
  return (
    <div
      id="more-menu"
      className="more-menu"
      role="dialog"
      aria-modal="true"
      aria-labelledby="more-menu-title"
      ref={dialogRef}
      onKeyDown={onKeyDown}
    >
      <div className="more-menu-header">
        <h2 id="more-menu-title">More</h2>
        <button type="button" ref={closeRef} onClick={onClose}>
          Close
        </button>
      </div>
      <ul>
        {MORE_MENU_ITEMS.map((item) => (
          <li key={item.route.name}>
            <button type="button" onClick={() => onSelect(item.route)}>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
