import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatAmount } from '../../domain/money';
import { BudgetDatabase } from '../../data/db';
import { createLedger } from '../../data/ledger';
import type { Ledger } from '../../data/ledger';
import { AccountEntriesScreen } from './AccountEntriesScreen';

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

function renderScreen(accountId: string) {
  return render(
    <AccountEntriesScreen ledger={ledger} accountId={accountId} />,
  );
}

function money(amountMinor: number): string {
  return formatAmount(amountMinor, 'CAD', 2);
}

describe('AccountEntriesScreen', () => {
  it('shows the account name, type, and checking or credit balance wording', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
      openingBalanceMinor: 10000,
    });
    await ledger.addExpense({
      amountMinor: 2500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const overdrawn = await ledger.addAccount({
      name: 'Overdrawn',
      type: 'savings',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: overdrawn.id,
      date: '2026-11-02',
    });
    const visa = await ledger.addAccount({
      name: 'Visa',
      type: 'credit',
    });
    await ledger.addExpense({
      amountMinor: 5000,
      categoryId: 'cat_groceries',
      accountId: visa.id,
      date: '2026-11-02',
    });
    const emptyCard = await ledger.addAccount({
      name: 'Empty card',
      type: 'credit',
    });
    const overpaid = await ledger.addAccount({
      name: 'Overpaid',
      type: 'credit',
    });
    await ledger.addTransfer({
      amountMinor: 6000,
      accountId: checking.id,
      toAccountId: overpaid.id,
      date: '2026-11-03',
    });

    const view = renderScreen(checking.id);
    expect(
      await screen.findByRole('heading', { name: 'Checking' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Checking', { selector: '.account-type' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(money(1500), { selector: '.account-balance' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Checking', { selector: '.account-type' })
        .closest('.account-view-summary'),
    ).toHaveTextContent(`Checking · ${money(1500)}`);
    view.unmount();

    const overdrawnView = renderScreen(overdrawn.id);
    expect(
      await screen.findByText(`${money(-1234)} overdrawn`, {
        selector: '.account-balance',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Savings', { selector: '.account-type' }),
    ).toBeInTheDocument();
    overdrawnView.unmount();

    const visaView = renderScreen(visa.id);
    expect(
      await screen.findByText(`${money(5000)} owed`, {
        selector: '.account-balance',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Credit card', { selector: '.account-type' }),
    ).toBeInTheDocument();
    visaView.unmount();

    const emptyView = renderScreen(emptyCard.id);
    expect(
      await screen.findByText(`${money(0)} owed`, {
        selector: '.account-balance',
      }),
    ).toBeInTheDocument();
    emptyView.unmount();

    renderScreen(overpaid.id);
    expect(
      await screen.findByText(`${money(6000)} in credit`, {
        selector: '.account-balance',
      }),
    ).toBeInTheDocument();
  });

  it('lists expense, income, and transfer rows newest first with exact copy', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
      openingBalanceMinor: 10000,
    });
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-12-01',
    });
    await ledger.addIncome({
      amountMinor: 200000,
      categoryId: 'cat_income_salary',
      accountId: checking.id,
      date: '2026-12-15',
    });
    await ledger.addTransfer({
      amountMinor: 5000,
      accountId: checking.id,
      toAccountId: savings.id,
      date: '2026-12-10',
    });
    await ledger.addTransfer({
      amountMinor: 2000,
      accountId: savings.id,
      toAccountId: checking.id,
      date: '2026-12-05',
    });

    renderScreen(checking.id);

    const rows = await screen.findAllByRole('button');
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      `Income: Salary, ${money(200000)} in, 2026-12-15`,
      `Transfer: to Savings · Savings, ${money(5000)} out, 2026-12-10`,
      `Transfer: from Savings · Savings, ${money(2000)} in, 2026-12-05`,
      `Expense: Groceries, ${money(1234)} out, 2026-12-01`,
    ]);
    expect(
      screen.getByText(money(205766), { selector: '.account-balance' }),
    ).toBeInTheDocument();

    const expenseRow = rows[3];
    if (expenseRow === undefined) {
      throw new Error('Missing expense row');
    }
    expect(within(expenseRow).getByText('Expense')).toBeInTheDocument();
    expect(within(expenseRow).getByText('Groceries')).toBeInTheDocument();
    expect(
      within(expenseRow).getByText(`${money(1234)} out`),
    ).toBeInTheDocument();
    expect(within(expenseRow).getByText('2026-12-01')).toBeInTheDocument();
  });

  it('uses credit-card direction copy and transfer labels on both sides', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const visa = await ledger.addAccount({
      name: 'Visa',
      type: 'credit',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: visa.id,
      date: '2026-12-01',
    });
    await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: visa.id,
      date: '2026-12-10',
    });

    const checkingView = renderScreen(checking.id);
    expect(
      await screen.findByRole('button', {
        name: `Transfer: to Visa · Credit card, ${money(24000)} out, 2026-12-10`,
      }),
    ).toBeInTheDocument();
    checkingView.unmount();

    renderScreen(visa.id);
    expect(
      await screen.findByRole('button', {
        name: `Transfer: from Checking · Checking, ${money(24000)} less owed, 2026-12-10`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: `Expense: Groceries, ${money(1234)} more owed, 2026-12-01`,
      }),
    ).toBeInTheDocument();
  });

  it('keeps archived and renamed category labels and falls back to Uncategorized', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-12-01',
    });
    await ledger.addExpense({
      amountMinor: 200,
      categoryId: 'cat_fun',
      accountId: checking.id,
      date: '2026-12-02',
    });
    await db.categories.update('cat_groceries', { archived: true });
    await db.categories.update('cat_fun', { name: 'Entertainment' });
    await db.entries.bulkAdd([
      {
        id: 'missing-category',
        kind: 'expense',
        date: '2026-12-03',
        amountMinor: 300,
        accountId: checking.id,
        categoryId: 'cat_missing',
      },
      {
        id: 'no-category',
        kind: 'income',
        date: '2026-12-04',
        amountMinor: 400,
        accountId: checking.id,
      },
    ]);

    renderScreen(checking.id);

    expect(
      await screen.findByRole('button', {
        name: `Expense: Groceries, ${money(100)} out, 2026-12-01`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: `Expense: Entertainment, ${money(200)} out, 2026-12-02`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: `Expense: Uncategorized, ${money(300)} out, 2026-12-03`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: `Income: Uncategorized, ${money(400)} in, 2026-12-04`,
      }),
    ).toBeInTheDocument();
  });

  it('shows the empty message for an account with no entries or only an opening', async () => {
    const empty = await ledger.addAccount({
      name: 'Empty',
      type: 'checking',
    });
    const withOpening = await ledger.addAccount({
      name: 'Opening only',
      type: 'savings',
      openingBalanceMinor: 25000,
    });

    const emptyView = renderScreen(empty.id);
    expect(
      await screen.findByText('No entries on this account yet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(money(0), { selector: '.account-balance' }),
    ).toBeInTheDocument();
    emptyView.unmount();

    renderScreen(withOpening.id);
    expect(
      await screen.findByText('No entries on this account yet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(money(25000), { selector: '.account-balance' }),
    ).toBeInTheDocument();
  });

  it('opens the entry correction screen when a row is tapped', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-12-01',
    });
    renderScreen(checking.id);

    await user.click(
      await screen.findByRole('button', {
        name: `Expense: Groceries, ${money(1234)} out, 2026-12-01`,
      }),
    );

    expect(window.location.hash).toBe(`#/entry/${entry.id}`);
  });

  it('shows Account not found for an unknown account and Go to Accounts works', async () => {
    const user = userEvent.setup();
    renderScreen('missing');

    expect(
      await screen.findByRole('heading', { name: 'Account not found' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('This account no longer exists.'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Go to Accounts' }),
    );

    expect(window.location.hash).toBe('#/accounts');
  });

  it('updates rows and balance live and shows not found if the account disappears', async () => {
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    renderScreen(checking.id);
    await screen.findByText('No entries on this account yet.');

    const entry = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-12-01',
    });
    expect(
      await screen.findByRole('button', {
        name: `Expense: Groceries, ${money(1234)} out, 2026-12-01`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(`${money(-1234)} overdrawn`, {
        selector: '.account-balance',
      }),
    ).toBeInTheDocument();

    await ledger.updateExpense(entry.id, {
      amountMinor: 500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-12-01',
    });
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: `Expense: Groceries, ${money(500)} out, 2026-12-01`,
        }),
      ).toBeInTheDocument(),
    );
    expect(
      screen.getByText(`${money(-500)} overdrawn`, {
        selector: '.account-balance',
      }),
    ).toBeInTheDocument();

    await ledger.deleteExpense(entry.id);
    await waitFor(() =>
      expect(
        screen.getByText('No entries on this account yet.'),
      ).toBeInTheDocument(),
    );

    await db.accounts.delete(checking.id);
    expect(
      await screen.findByRole('heading', { name: 'Account not found' }),
    ).toBeInTheDocument();
  });
});
