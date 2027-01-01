import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatMonth,
  monthOf,
  todayLocalDate,
} from '../domain/calendar';
import {
  createBackupFile,
  parseBackupFile,
  serializeBackup,
} from '../domain/backup';
import type { BackupData } from '../domain/backup';
import { BudgetDatabase } from '../data/db';
import { createLedger } from '../data/ledger';
import type { Ledger } from '../data/ledger';
import { App } from './App';
import { BootError } from './BootError';
import { boot } from '../main';
import { queryTopbarBack, topbarBack } from '../test/appShell';

let db: BudgetDatabase;
let ledger: Ledger;

beforeEach(async () => {
  db = new BudgetDatabase(`budget-test-${crypto.randomUUID()}`);
  window.location.hash = '';
  window.history.replaceState(null, '');
  ledger = createLedger(db);
  await ledger.initialize();
});

afterEach(async () => {
  await db.delete();
  vi.restoreAllMocks();
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    value: 0,
  });
});

describe('App', () => {
  it('forces the accounts screen with zero accounts, including a deep link', async () => {
    window.location.hash = '#/add';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('forces accounts from a zero-account #/categories deep link', async () => {
    window.location.hash = '#/categories';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('renders the categories screen from #/categories with an account', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/categories';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Categories' }),
    ).toBeInTheDocument();
  });

  it('removes the gate after the first account and Start logging reaches home', async () => {
    const user = userEvent.setup();
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Accounts' });

    await user.type(screen.getByLabelText('Account name'), 'Checking');
    await user.click(screen.getByRole('button', { name: 'Add account' }));
    await user.click(
      await screen.findByRole('button', { name: 'Start logging' }),
    );

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(monthOf(todayLocalDate())),
      }),
    ).toBeInTheDocument();
  });

  it('renders home at the current month from #/', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(monthOf(todayLocalDate())),
      }),
    ).toBeInTheDocument();
  });

  it('renders the add form from #/add', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/add';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it('renders the backup screen from #/backup', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/backup';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Backup' }),
    ).toBeInTheDocument();
  });

  it('renders accounts from #/accounts', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/accounts';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
  });

  it('renders the transfers screen from #/transfers with one account', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/transfers';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Transfers' }),
    ).toBeInTheDocument();
  });

  it('renders the add transfer form from #/add/transfer with two accounts', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.addAccount({ name: 'Visa', type: 'credit' });
    window.location.hash = '#/add/transfer';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Add transfer' }),
    ).toBeInTheDocument();
  });

  it.each([
    '#/transfers',
    '#/add/transfer',
    '#/entry/entry-1',
  ])('forces accounts from a zero-account %s deep link', async (hash) => {
    window.location.hash = hash;

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('renders the transfer editor from a stored transfer', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const visa = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    const entry = await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: visa.id,
      date: '2026-11-02',
    });
    window.location.hash = `#/entry/${entry.id}`;

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Correct transfer' }),
    ).toBeInTheDocument();
  });

  it('renders entry not found for an unknown id', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/entry/missing';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Entry not found' }),
    ).toBeInTheDocument();
  });

  it('renders home for an unknown route without rewriting the hash', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/nope';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(monthOf(todayLocalDate())),
      }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/nope');
  });
});

describe('BootError', () => {
  it('shows the boot failure copy and a Reload button', () => {
    render(<BootError error={new Error('boom')} />);

    expect(
      screen.getByText("Budget couldn't open its local data."),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('renders the boot error when initialize rejects', async () => {
    const failingLedger = createLedger(db);
    failingLedger.initialize = async () => {
      throw new Error('boom');
    };
    const container = document.createElement('div');
    document.body.append(container);

    await act(async () => {
      await boot(failingLedger, container);
    });

    await waitFor(() =>
      expect(container).toHaveTextContent(
        "Budget couldn't open its local data.",
      ),
    );
    container.remove();
  });
});


function restoredData(withAccounts: boolean): BackupData {
  return {
    accounts: withAccounts
      ? [
          {
            id: 'acct-restored',
            name: 'Restored checking',
            type: 'checking',
            createdAt: '2026-11-01T12:00:00.000Z',
          },
        ]
      : [],
    categories: [
      { id: 'cat_food', name: 'Food', side: 'expense', archived: false },
    ],
    entries: withAccounts
      ? [
          {
            id: 'entry-restored',
            kind: 'expense',
            date: todayLocalDate(),
            amountMinor: 4321,
            accountId: 'acct-restored',
            categoryId: 'cat_food',
          },
        ]
      : [],
    settings: { currency: 'CAD', currencyExponent: 2 },
  };
}

function backupUpload(withAccounts: boolean): File {
  return new File(
    [
      serializeBackup(
        createBackupFile(
          restoredData(withAccounts),
          new Date('2026-11-09T08:00:00.000Z'),
        ),
      ),
    ],
    'budget-backup.json',
    { type: 'application/json' },
  );
}

describe('App backup and restore', () => {
  it('allows #/backup with zero accounts and does not bounce it', async () => {
    window.location.hash = '#/backup';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Backup' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/backup');
    expect(
      screen.queryByRole('heading', { name: 'Accounts' }),
    ).not.toBeInTheDocument();
  });

  it('restores from a fresh profile and lands on home with the restored total', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/backup';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Backup' });

    await user.upload(
      screen.getByLabelText('Restore from backup'),
      backupUpload(true),
    );
    await user.click(
      await screen.findByRole('button', { name: 'Restore backup' }),
    );

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(monthOf(todayLocalDate())),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Spent').closest('.spent')).toHaveTextContent(
      '43.21',
    );
    expect(window.location.hash).toBe(
      `#/?m=${monthOf(todayLocalDate())}`,
    );

    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_food',
      accountId: 'acct-restored',
      date: todayLocalDate(),
    });
    await waitFor(() =>
      expect(screen.getByText('Spent').closest('.spent')).toHaveTextContent(
        '44.21',
      ),
    );
  });

  it('lands on accounts when the restored backup has no accounts', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/backup';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Backup' });

    await user.upload(
      screen.getByLabelText('Restore from backup'),
      backupUpload(false),
    );
    await user.click(
      await screen.findByRole('button', { name: 'Restore backup' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('renders the income list from #/income with one account', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/income';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
  });

  it('renders the add income form from #/add/income with one account', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/add/income';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Add income' }),
    ).toBeInTheDocument();
  });

  it('renders the income editor from a stored income', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = `#/entry/${entry.id}`;

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Correct income' }),
    ).toBeInTheDocument();
  });

  it('renders entry not found for an unknown income id', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/entry/missing';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Entry not found' }),
    ).toBeInTheDocument();
  });

  it.each([
    '#/income',
    '#/add/income',
    '#/entry/entry-1',
  ])('forces accounts from a zero-account %s deep link', async (hash) => {
    window.location.hash = hash;

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('shows the empty income list after removing the last income', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = `#/entry/${entry.id}`;

    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Correct income' });
    await user.click(screen.getByRole('button', { name: 'Remove income' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('No income yet.')).toBeInTheDocument();
  });

});

describe('App account view', () => {
  it('renders the account view from a deep link with Accounts current and Add expense reachable', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = `#/accounts/${checking.id}`;

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Checking' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', {
        name: /^Expense: Groceries, .*out, 2026-11-02$/,
      }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(nav)
        .getAllByRole('button')
        .find((button) => button.getAttribute('aria-current') === 'page')
        ?.textContent,
    ).toBe('Accounts');
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
    expect(queryTopbarBack()).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(window.location.hash).toBe('#/add');
    expect(
      await screen.findByRole('heading', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it('replaces with Accounts from top Back on an account deep link', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    window.location.hash = `#/accounts/${checking.id}`;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Checking' });

    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/accounts');
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
  });

  it('shows not found for an unknown account and Go to Accounts works', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/accounts/missing';
    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Account not found' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Go to Accounts' }),
    );

    expect(window.location.hash).toBe('#/accounts');
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
  });

  it('opens an account from Accounts and returns with Back or the Accounts tab', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    window.location.hash = '#/accounts';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Accounts' });

    await user.click(
      await screen.findByRole('button', {
        name: /^View entries for Checking,/,
      }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Checking' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe(`#/accounts/${checking.id}`);
    expect(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole(
        'button',
        { name: 'Accounts' },
      ),
    ).toHaveAttribute('aria-current', 'page');

    await user.click(topbarBack());
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');

    await user.click(
      await screen.findByRole('button', {
        name: /^View entries for Checking,/,
      }),
    );
    await screen.findByRole('heading', { name: 'Checking' });
    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole(
        'button',
        { name: 'Accounts' },
      ),
    );
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('redirects an account deep link to Accounts when no accounts exist', async () => {
    window.location.hash = '#/accounts/missing';
    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('opens an account from Accounts, edits an entry, and returns to Accounts', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = '#/accounts';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Accounts' });

    await user.click(
      await screen.findByRole('button', {
        name: /^View entries for Checking,/,
      }),
    );
    await screen.findByRole('heading', { name: 'Checking' });
    await user.click(
      await screen.findByRole('button', {
        name: /^Expense: Groceries,/,
      }),
    );
    await screen.findByRole('heading', { name: 'Correct expense' });

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByRole('button', {
        name: /^Expense: Groceries,/,
      }),
    ).toBeInTheDocument();

    await user.click(topbarBack());
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('saves Add expense from the account view to Home at the entry month', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    window.location.hash = `#/accounts/${checking.id}`;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Checking' });

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await screen.findByRole('heading', { name: 'Add expense' });
    await user.type(screen.getByLabelText('Amount'), '12.34');
    await user.click(screen.getByRole('button', { name: 'All categories' }));
    await user.click(
      screen.getByRole('button', { name: 'Groceries, Expenses category' }),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const currentMonth = monthOf(todayLocalDate());
    await waitFor(() =>
      expect(window.location.hash).toBe(`#/?m=${currentMonth}`),
    );
    expect(
      await screen.findByRole('heading', {
        name: formatMonth(currentMonth),
      }),
    ).toBeInTheDocument();
  });

  it('restores a backup while an account view is open and shows not found when it disappears', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    window.location.hash = `#/accounts/${checking.id}`;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Checking' });

    await ledger.restoreBackup(restoredData(true));

    expect(
      await screen.findByRole('heading', { name: 'Account not found' }),
    ).toBeInTheDocument();
  });

  it('restores account-list and account-view scroll positions separately', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const scrollTo = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    let scrollY = 0;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: () => scrollY,
    });
    window.location.hash = '#/accounts';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Accounts' });

    scrollY = 120;
    window.dispatchEvent(new Event('scroll'));
    await user.click(
      await screen.findByRole('button', {
        name: /^View entries for Checking,/,
      }),
    );
    await screen.findByRole('heading', { name: 'Checking' });

    scrollY = 80;
    window.dispatchEvent(new Event('scroll'));
    await user.click(
      await screen.findByRole('button', {
        name: /^Expense: Groceries,/,
      }),
    );
    await screen.findByRole('heading', { name: 'Correct expense' });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('heading', { name: 'Checking' });

    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith(0, 80),
    );

    await user.click(topbarBack());
    await screen.findByRole('heading', { name: 'Accounts' });

    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith(0, 120),
    );
  });
});

describe('App navigation bar', () => {
  const currentMonth = monthOf(todayLocalDate());
  const currentHomeHash = `#/?m=${currentMonth}`;

  async function renderHome() {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', {
      name: formatMonth(currentMonth),
    });
    return screen.getByRole('navigation', { name: 'Main' });
  }

  function activeTab(nav: HTMLElement): string | null {
    const active = within(nav)
      .getAllByRole('button')
      .find((button) => button.getAttribute('aria-current') === 'page');
    return active?.textContent ?? null;
  }


  it('shows the five bar items in order with More and no Back on Home', async () => {
    const nav = await renderHome();

    expect(
      within(nav)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Home', 'Income', 'Add expense', 'Transfers', 'Accounts']);
    expect(activeTab(nav)).toBe('Home');
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
    expect(queryTopbarBack()).toBeNull();
  });

  it.each([
    ['#/income', 'Income', 'Income'],
    ['#/transfers', 'Transfers', 'Transfers'],
    ['#/accounts', 'Accounts', 'Accounts'],
    ['#/accounts/missing', 'Account not found', 'Accounts'],
    [
      '#/category?m=2026-11&c=cat_groceries',
      'Groceries · November 2026',
      'Home',
    ],
  ])('marks the active tab on %s', async (hash, heading, expected) => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = hash;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: heading });

    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(activeTab(nav)).toBe(expected);
    expect(
      screen.getByRole('button', { name: 'More' }),
    ).not.toHaveAttribute('aria-current');
  });

  it.each([
    ['#/categories', 'Categories'],
    ['#/backup', 'Backup'],
  ])('marks More current and no main tab on %s', async (hash, heading) => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = hash;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: heading });

    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(activeTab(nav)).toBeNull();
    expect(screen.getByRole('button', { name: 'More' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it.each([
    ['#/category?m=2026-11&c=cat_groceries', 'Groceries · November 2026', true],
    ['#/income', 'Income', false],
    ['#/transfers', 'Transfers', false],
    ['#/accounts', 'Accounts', false],
    ['#/accounts/missing', 'Account not found', true],
    ['#/categories', 'Categories', true],
    ['#/backup', 'Backup', true],
  ])('shows bar and More on %s with Back=%s', async (hash, heading, hasBack) => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = hash;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: heading });

    expect(
      screen.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
    expect(queryTopbarBack() !== null).toBe(hasBack);
  });

  it('hides the bar and More on all four form routes and keeps top Back', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addAccount({ name: 'Visa', type: 'credit' });
    const entry = await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    for (const [hash, heading] of [
      ['#/add', 'Add expense'],
      ['#/add/income', 'Add income'],
      ['#/add/transfer', 'Add transfer'],
      [`#/entry/${entry.id}`, 'Correct expense'],
    ] as const) {
      window.location.hash = hash;
      const view = render(<App ledger={ledger} />);
      await screen.findByRole('heading', { name: heading });

      expect(
        screen.queryByRole('navigation', { name: 'Main' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'More' }),
      ).not.toBeInTheDocument();
      expect(queryTopbarBack()).not.toBeNull();
      view.unmount();
    }
  });

  it('navigates from the bar in one tap and updates the active tab', async () => {
    const user = userEvent.setup();
    const nav = await renderHome();

    await user.click(within(nav).getByRole('button', { name: 'Income' }));
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/income');
    expect(activeTab(screen.getByRole('navigation', { name: 'Main' }))).toBe(
      'Income',
    );

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole(
        'button',
        { name: 'Transfers' },
      ),
    );
    expect(
      await screen.findByRole('heading', { name: 'Transfers' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/transfers');

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole(
        'button',
        { name: 'Accounts' },
      ),
    );
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/accounts');
  });

  it('does nothing when tapping the active tab', async () => {
    const user = userEvent.setup();
    const nav = await renderHome();
    const before = window.history.length;

    await user.click(within(nav).getByRole('button', { name: 'Home' }));

    expect(window.location.hash).toBe('#/');
    expect(window.history.length).toBe(before);
  });

  it.each([
    '#/income',
    '#/transfers',
    '#/accounts',
    '#/accounts/missing',
    '#/categories',
    '#/backup',
  ])('reaches Add expense from %s', async (hash) => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = hash;
    render(<App ledger={ledger} />);
    await screen.findByRole('navigation', { name: 'Main' });

    await user.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(window.location.hash).toBe('#/add');
    expect(
      await screen.findByRole('heading', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it('removes the old Menu button and dialog', async () => {
    await renderHome();

    expect(
      screen.queryByRole('button', { name: 'Menu' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('.app-menu')).toBeNull();
  });

  it('uses the Home fallback for top Back on a deep-linked add form', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/add';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Add expense' });

    await user.click(topbarBack());

    expect(window.location.hash).toBe(currentHomeHash);
    expect(
      await screen.findByRole('heading', {
        name: formatMonth(currentMonth),
      }),
    ).toBeInTheDocument();
  });

  it('uses the Home fallback for top Back on a deep-linked Backup', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/backup';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Backup' });

    await user.click(topbarBack());

    expect(window.location.hash).toBe(currentHomeHash);
    expect(
      await screen.findByRole('heading', {
        name: formatMonth(currentMonth),
      }),
    ).toBeInTheDocument();
  });

  it('keeps the zero-account gate and redirects bar navigation back to Accounts', async () => {
    const user = userEvent.setup();
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Accounts' });
    const nav = screen.getByRole('navigation', { name: 'Main' });

    await user.click(within(nav).getByRole('button', { name: 'Home' }));
    await waitFor(() =>
      expect(window.location.hash).toBe('#/accounts'),
    );
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole(
        'button',
        { name: 'Add expense' },
      ),
    );
    await waitFor(() =>
      expect(window.location.hash).toBe('#/accounts'),
    );
    expect(
      await screen.findByRole('heading', { name: 'Accounts' }),
    ).toBeInTheDocument();
  });
});

describe('App form returns', () => {
  const currentMonth = monthOf(todayLocalDate());

  async function selectGroceries(user: UserEvent) {
    await user.click(screen.getByRole('button', { name: 'All categories' }));
    await user.click(
      screen.getByRole('button', { name: 'Groceries, Expenses category' }),
    );
  }

  it('cancels Add expense back to the Income tab', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/income';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Income' });

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await screen.findByRole('heading', { name: 'Add expense' });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(window.location.hash).toBe('#/income');
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
  });

  it('saves Add expense to Home and returns to Income on browser Back', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/income';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Income' });

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await screen.findByRole('heading', { name: 'Add expense' });
    await user.type(screen.getByLabelText('Amount'), '12.34');
    await selectGroceries(user);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(currentMonth),
      }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe(`#/?m=${currentMonth}`);

    await act(async () => {
      window.history.back();
    });

    await waitFor(() =>
      expect(window.location.hash).toBe('#/income'),
    );
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
  });

  it('saves a backdated Add expense to its month and returns to the origin Home month', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await screen.findByRole('heading', { name: 'Add expense' });
    await user.type(screen.getByLabelText('Amount'), '20.00');
    await selectGroceries(user);
    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2026-10-15' },
    });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-10') }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/?m=2026-10');

    await act(async () => {
      window.history.back();
    });

    await waitFor(() =>
      expect(window.location.hash).toBe('#/?m=2026-11'),
    );
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });

  it('shows top Back and bottom Cancel on entry edit and cancels unchanged', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addExpense({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = '#/category?m=2026-11&c=cat_groceries';
    render(<App ledger={ledger} />);
    await user.click(
      await screen.findByRole('button', { name: /45\.00 on 2026-11-02/ }),
    );
    await screen.findByRole('heading', { name: 'Correct expense' });

    expect(topbarBack()).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cancel' }),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '9.99');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(window.location.hash).toBe(
      '#/category?m=2026-11&c=cat_groceries',
    );
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('returns to the category and then Home after saving a correction unchanged', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = '#/category?m=2026-11&c=cat_groceries';
    render(<App ledger={ledger} />);
    await user.click(
      await screen.findByRole('button', { name: /45\.00 on 2026-11-02/ }),
    );
    await screen.findByRole('heading', { name: 'Correct expense' });
    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '4.50');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });
});

describe('App remembered place', () => {
  const currentMonth = monthOf(todayLocalDate());

  async function openMoreItem(item: string) {
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'More' }));
    const dialog = await screen.findByRole('dialog', { name: 'More' });
    await user.click(within(dialog).getByRole('button', { name: item }));
    return user;
  }

  it('returns Home November on browser Back after visiting Income', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });

    await user.click(screen.getByRole('button', { name: 'Income' }));
    await screen.findByRole('heading', { name: 'Income' });

    await act(async () => {
      window.history.back();
    });

    await waitFor(() =>
      expect(window.location.hash).toBe('#/?m=2026-11'),
    );
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });

  it('returns Home November on the Home tab after visiting Income', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });

    await user.click(screen.getByRole('button', { name: 'Income' }));
    await screen.findByRole('heading', { name: 'Income' });
    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole(
        'button',
        { name: 'Home' },
      ),
    );

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });

  it('returns Home November from Categories top Back', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });

    const user = await openMoreItem('Categories');
    await screen.findByRole('heading', { name: 'Categories' });
    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });

  it('returns Income from Backup top Back', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/income';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Income' });

    const user = await openMoreItem('Backup');
    await screen.findByRole('heading', { name: 'Backup' });
    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/income');
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
  });

  it('falls back to remembered Home month on a deep-linked Backup', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });
    await user.click(screen.getByRole('button', { name: 'Income' }));
    await screen.findByRole('heading', { name: 'Income' });

    window.location.hash = '#/backup';
    await screen.findByRole('heading', { name: 'Backup' });
    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });

  it('falls back to remembered Home month on a deep-linked Add expense', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });
    await user.click(screen.getByRole('button', { name: 'Income' }));
    await screen.findByRole('heading', { name: 'Income' });

    window.location.hash = '#/add';
    await screen.findByRole('heading', { name: 'Add expense' });
    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(
      await screen.findByRole('heading', { name: formatMonth('2026-11') }),
    ).toBeInTheDocument();
  });

  it('falls back from deep-linked Add income to Income', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/add/income';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Add income' });

    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/income');
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
  });

  it('falls back from deep-linked Add transfer to Transfers', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.addAccount({ name: 'Visa', type: 'credit' });
    window.location.hash = '#/add/transfer';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Add transfer' });

    await user.click(topbarBack());

    expect(window.location.hash).toBe('#/transfers');
    expect(
      await screen.findByRole('heading', { name: 'Transfers' }),
    ).toBeInTheDocument();
  });

  it('falls back from a deep-linked entry to Home', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addExpense({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Correct expense' });

    await user.click(topbarBack());

    expect(window.location.hash).toBe(`#/?m=${currentMonth}`);
    expect(
      await screen.findByRole('heading', {
        name: formatMonth(currentMonth),
      }),
    ).toBeInTheDocument();
  });

  it('returns to the origin category when a corrected date moves the entry to December', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = '#/category?m=2026-11&c=cat_groceries';
    render(<App ledger={ledger} />);
    await user.click(
      await screen.findByRole('button', { name: /45\.00 on 2026-11-02/ }),
    );
    await screen.findByRole('heading', { name: 'Correct expense' });
    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2026-12-05' },
    });
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-12&c=cat_groceries',
      ),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Groceries · December 2026',
      }),
    ).toBeInTheDocument();

    await user.click(topbarBack());

    expect(window.location.hash).toBe(
      '#/category?m=2026-11&c=cat_groceries',
    );
    expect(
      await screen.findByText('No entries in this category this month.'),
    ).toBeInTheDocument();
  });

  it('restores the Home list scroll position after returning from a category', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const scrollTo = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    let scrollY = 0;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: () => scrollY,
    });
    window.location.hash = '#/?m=2026-11';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth('2026-11') });

    scrollY = 240;
    window.dispatchEvent(new Event('scroll'));
    await user.click(
      await screen.findByRole('button', { name: /^Groceries, / }),
    );
    await screen.findByRole('heading', { name: 'Groceries · November 2026' });
    await user.click(topbarBack());
    await screen.findByRole('heading', { name: formatMonth('2026-11') });

    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith(0, 240),
    );
  });

  it('quick-adds from the bar, remembers the category, and returns Home', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = `#/?m=${currentMonth}`;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', {
      name: formatMonth(currentMonth),
    });

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await screen.findByRole('heading', { name: 'Add expense' });
    await user.type(screen.getByLabelText('Amount'), '12.34');
    await user.click(screen.getByRole('button', { name: 'All categories' }));
    await user.click(
      screen.getByRole('button', { name: 'Groceries, Expenses category' }),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(currentMonth),
      }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe(`#/?m=${currentMonth}`);
    expect((await db.settings.get('app'))?.lastExpenseCategoryId).toBe(
      'cat_groceries',
    );

    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await screen.findByRole('heading', { name: 'Add expense' });
    expect(
      screen.getByRole('button', { name: 'Groceries, Expenses category' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('App More dialog', () => {
  const currentMonth = monthOf(todayLocalDate());
  const currentHomeHash = `#/?m=${currentMonth}`;

  async function openMore() {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', {
      name: formatMonth(currentMonth),
    });
    const trigger = screen.getByRole('button', { name: 'More' });
    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'More' });
    return { user, trigger, dialog };
  }

  it('opens a dialog with heading More, Close, Categories, Backup and focus on Close', async () => {
    const { trigger, dialog } = await openMore();

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(
      within(dialog)
        .getAllByRole('heading')
        .map((heading) => heading.textContent),
    ).toEqual(['More']);
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Close', 'Categories', 'Backup']);
    expect(
      within(dialog).getByRole('button', { name: 'Close' }),
    ).toHaveFocus();
  });

  it.each([
    ['Categories', '#/categories', 'Categories'],
    ['Backup', '#/backup', 'Backup'],
  ])('selects %s, navigates, closes, and marks More current', async (
    item,
    hash,
    heading,
  ) => {
    const { user, dialog } = await openMore();

    await user.click(within(dialog).getByRole('button', { name: item }));

    await waitFor(() => expect(window.location.hash).toBe(hash));
    expect(
      await screen.findByRole('heading', { name: heading }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('closes on a backdrop click and returns focus to More', async () => {
    const { user, trigger } = await openMore();
    const backdrop = document.querySelector('.more-menu-backdrop');
    expect(backdrop).not.toBeNull();

    await user.click(backdrop as Element);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape and returns focus to More', async () => {
    const { user, trigger } = await openMore();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
  });

  it('closes on Close and returns focus to More', async () => {
    const { user, trigger, dialog } = await openMore();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
  });

  it('closes on phone Back and keeps the current hash', async () => {
    const { trigger, dialog } = await openMore();
    expect(dialog).toBeInTheDocument();
    const hash = window.location.hash;

    await act(async () => {
      window.history.back();
    });

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.location.hash).toBe(hash);
    expect(trigger).toHaveFocus();
  });

  it('preserves appNav on open and restores base state on close', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: formatMonth(currentMonth) });
    await user.click(screen.getByRole('button', { name: 'Income' }));
    await screen.findByRole('heading', { name: 'Income' });
    const base = window.history.state;
    expect(base).toEqual({
      appNav: { depth: 1, from: currentHomeHash },
    });
    const before = window.history.length;

    await user.click(screen.getByRole('button', { name: 'More' }));
    await screen.findByRole('dialog', { name: 'More' });
    expect(window.history.state).toEqual({ ...base, moreMenu: true });
    expect(window.history.length).toBe(before + 1);

    await user.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.history.state).toEqual(base);
    expect(window.history.length).toBe(before + 1);
  });

  it('does not push a second entry when the trigger closes the dialog', async () => {
    const { user, trigger } = await openMore();
    const openedLength = window.history.length;

    await user.click(trigger);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.history.length).toBe(openedLength);
    expect(window.history.state?.moreMenu).toBeUndefined();
  });

  it('wraps Tab and Shift+Tab inside the dialog', async () => {
    const { user, dialog } = await openMore();
    const close = within(dialog).getByRole('button', { name: 'Close' });
    expect(close).toHaveFocus();

    await user.tab({ shift: true });
    expect(
      within(dialog).getByRole('button', { name: 'Backup' }),
    ).toHaveFocus();

    await user.tab();
    expect(close).toHaveFocus();
  });

  it('closes when the route changes externally without overwriting state', async () => {
    await openMore();

    window.location.hash = '#/income';
    const external = { appNav: { depth: 0 }, marker: 'external' };
    window.history.replaceState(external, '');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
    expect(window.history.state).toEqual(external);
  });
});

describe('App quick-add memory', () => {
  it('restores quick-add entries and drops the remembered categories', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: todayLocalDate(),
    });
    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: todayLocalDate(),
    });

    const file = createBackupFile(
      await ledger.readBackupData(),
      new Date('2026-12-12T10:00:00.000Z'),
    );
    await ledger.restoreBackup(parseBackupFile(serializeBackup(file)).data);

    expect(await db.entries.count()).toBe(2);
    expect(
      await ledger.monthSummary(monthOf(todayLocalDate())),
    ).toMatchObject({ totalMinor: 1234 });
    const settings = await ledger.getSettings();
    expect(settings.lastExpenseCategoryId).toBeUndefined();
    expect(settings.lastIncomeCategoryId).toBeUndefined();
  });
});
