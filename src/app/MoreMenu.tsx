import type { KeyboardEventHandler, RefObject } from 'react';
import type { Route } from './router';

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
        <li>
          <button
            type="button"
            onClick={() => onSelect({ name: 'categories' })}
          >
            Categories
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() => onSelect({ name: 'backup' })}
          >
            Backup
          </button>
        </li>
      </ul>
    </div>
  );
}
