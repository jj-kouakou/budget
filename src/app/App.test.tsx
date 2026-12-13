import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

describe('App shell action bar', () => {
  it('shows Add expense and Menu on home', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('button', { name: 'Add expense' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Menu' }),
    ).toBeInTheDocument();
  });

  it('navigates to the add form from the bar', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';

    render(<App ledger={ledger} />);
    await user.click(
      await screen.findByRole('button', { name: 'Add expense' }),
    );

    expect(window.location.hash).toBe('#/add');
    expect(
      await screen.findByRole('heading', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it('hides the bar on the four form routes', async () => {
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

    for (const hash of [
      '#/add',
      '#/add/income',
      '#/add/transfer',
      `#/entry/${entry.id}`,
    ]) {
      window.location.hash = hash;
      const view = render(<App ledger={ledger} />);
      await screen.findByRole('main');

      expect(
        screen.queryByRole('button', { name: 'Add expense' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Menu' }),
      ).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it.each([
    '#/category?m=2026-11&c=cat_groceries',
    '#/income',
    '#/transfers',
    '#/accounts',
    '#/categories',
    '#/backup',
  ])('shows the bar on %s', async (hash) => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = hash;

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('button', { name: 'Menu' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it('removes the home bottom navigation but keeps one Add expense', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    window.location.hash = '#/?m=2026-11';

    render(<App ledger={ledger} />);
    await screen.findByText('Groceries');

    for (const name of [
      'Income',
      'Transfers',
      'Accounts',
      'Categories',
      'Backup',
    ]) {
      expect(
        screen.queryByRole('button', { name }),
      ).not.toBeInTheDocument();
    }
    expect(
      screen.getAllByRole('button', { name: 'Add expense' }),
    ).toHaveLength(1);
  });

  it('keeps the empty-state invitation on home', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('button', { name: 'Add your first expense' }),
    ).toBeInTheDocument();
  });
});

describe('App menu', () => {
  async function openMenu() {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.addAccount({ name: 'Visa', type: 'credit' });
    window.location.hash = '#/';
    render(<App ledger={ledger} />);
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = await screen.findByRole('dialog');
    return { user, dialog };
  }

  it('opens a modal dialog and focuses Close', async () => {
    await openMenu();

    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('renders the groups and nine items in order', async () => {
    const { dialog } = await openMenu();

    expect(
      within(dialog)
        .getAllByRole('heading')
        .map((heading) => heading.textContent),
    ).toEqual(['Menu', 'Record', 'Browse', 'Manage']);
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'Close',
      'Add expense',
      'Add income',
      'Add transfer',
      'Home',
      'Income',
      'Transfers',
      'Accounts',
      'Categories',
      'Backup',
    ]);
  });

  it.each([
    ['Add expense', '#/add'],
    ['Add income', '#/add/income'],
    ['Add transfer', '#/add/transfer'],
    ['Home', `#/?m=${monthOf(todayLocalDate())}`],
    ['Income', '#/income'],
    ['Transfers', '#/transfers'],
    ['Accounts', '#/accounts'],
    ['Categories', '#/categories'],
    ['Backup', '#/backup'],
  ])('navigates to %s and closes the menu', async (item, hash) => {
    const { user, dialog } = await openMenu();

    await user.click(
      within(dialog).getByRole('button', { name: item }),
    );

    await waitFor(() => expect(window.location.hash).toBe(hash));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on a backdrop click and returns focus to Menu', async () => {
    const { user } = await openMenu();

    const backdrop = document.querySelector('.app-menu-backdrop');
    expect(backdrop).not.toBeNull();
    await user.click(backdrop as Element);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });

  it('closes on Escape and returns focus to Menu', async () => {
    const { user } = await openMenu();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });

  it('closes on Close and returns focus to Menu', async () => {
    const { user } = await openMenu();

    await user.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });

  it('closes on back and keeps the current hash', async () => {
    const { dialog } = await openMenu();
    expect(dialog).toBeInTheDocument();
    const hash = window.location.hash;

    await act(async () => {
      window.history.back();
    });

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.location.hash).toBe(hash);
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });

  it('pushes one history entry on open and replaces it on close', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';
    render(<App ledger={ledger} />);
    await screen.findByRole('button', { name: 'Menu' });
    const before = window.history.length;

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await screen.findByRole('dialog');

    expect(window.history.length).toBe(before + 1);
    expect(window.history.state).toEqual({ appMenu: true });

    await user.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.history.state).toBe(null);
    expect(window.history.length).toBe(before + 1);
  });

  it('does not push a second entry when the trigger closes the menu', async () => {
    const { user } = await openMenu();
    const openedLength = window.history.length;

    await user.click(screen.getByRole('button', { name: 'Menu' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.history.length).toBe(openedLength);
    expect(window.history.state).toBe(null);
  });

  it('wraps Tab and Shift+Tab inside the dialog', async () => {
    const { user, dialog } = await openMenu();

    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(
      within(dialog).getByRole('button', { name: 'Backup' }),
    ).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('closes when the route changes externally', async () => {
    await openMenu();

    window.location.hash = '#/income';

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(window.location.hash).toBe('#/income');
    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
  });
});

describe('Slice 09 acceptance', () => {
  it('quick-adds from the menu and remembers the category', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';

    render(<App ledger={ledger} />);
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Add expense' }),
    );

    await screen.findByRole('heading', { name: 'Add expense' });
    await user.type(screen.getByLabelText('Amount'), '12.34');
    await user.click(screen.getByRole('button', { name: 'All categories' }));
    await user.click(
      screen.getByRole('button', { name: 'Groceries, Expenses category' }),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Spent'),
    ).toBeInTheDocument();
    expect(screen.getByText('Spent').closest('.spent')).toHaveTextContent(
      '12.34',
    );
    expect((await db.settings.get('app'))?.lastExpenseCategoryId).toBe(
      'cat_groceries',
    );
    expect(window.location.hash).toBe(
      `#/?m=${monthOf(todayLocalDate())}`,
    );
  });

  it('keeps the bar after visiting Income from the menu and closes the menu', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/';

    render(<App ledger={ledger} />);
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    let dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Income' }));

    expect(
      await screen.findByRole('heading', { name: 'Income' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add expense' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Home' }));

    expect(
      await screen.findByRole('heading', {
        name: formatMonth(monthOf(todayLocalDate())),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it.each([
    '#/income',
    '#/transfers',
    '#/accounts',
    '#/categories',
    '#/backup',
  ])('reaches Add expense from %s', async (hash) => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = hash;

    render(<App ledger={ledger} />);
    await user.click(
      await screen.findByRole('button', { name: 'Add expense' }),
    );

    expect(window.location.hash).toBe('#/add');
    expect(
      await screen.findByRole('heading', { name: 'Add expense' }),
    ).toBeInTheDocument();
  });

  it('cannot open the menu on a form route', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    window.location.hash = '#/add';

    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Add expense' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Menu' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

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
