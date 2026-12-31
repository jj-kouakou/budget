import type { MainSection, NavTarget } from './navigation';

export function AppNavBar({
  current,
  onSelect,
}: {
  current: MainSection | null;
  onSelect: (target: NavTarget) => void;
}) {
  return (
    <nav className="app-nav" aria-label="Main">
      <div className="app-nav-inner">
        <button
          type="button"
          aria-current={current === 'home' ? 'page' : undefined}
          onClick={() => onSelect('home')}
        >
          Home
        </button>
        <button
          type="button"
          aria-current={current === 'income' ? 'page' : undefined}
          onClick={() => onSelect('income')}
        >
          Income
        </button>
        <button
          type="button"
          className="button-primary app-nav-add"
          onClick={() => onSelect('add')}
        >
          Add expense
        </button>
        <button
          type="button"
          aria-current={current === 'transfers' ? 'page' : undefined}
          onClick={() => onSelect('transfers')}
        >
          Transfers
        </button>
        <button
          type="button"
          aria-current={current === 'accounts' ? 'page' : undefined}
          onClick={() => onSelect('accounts')}
        >
          Accounts
        </button>
      </div>
    </nav>
  );
}
