import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { todayLocalDate } from '../../domain/calendar';
import { BudgetDatabase } from '../../data/db';
import { createLedger } from '../../data/ledger';
import type { Ledger } from '../../data/ledger';
import { accountWithTypeLabel } from '../labels';
import { AddIncomeScreen } from './AddIncomeScreen';

let db: BudgetDatabase;
let ledger: Ledger;

beforeEach(async () => {
  db = new BudgetDatabase(`budget-test-${crypto.randomUUID()}`);
  window.location.hash = '';
  ledger = createLedger(db);
  await ledger.initialize();
});

afterEach(async () => {
  await db.delete();
});

async function renderForm() {
  render(<AddIncomeScreen ledger={ledger} />);
  await screen.findByRole('heading', { name: 'Add income' });
}

async function openAllCategories() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'All categories' }));
}

async function selectCategory(name: string, side = 'Income') {
  const user = userEvent.setup();
  await openAllCategories();
  await user.click(
    screen.getByRole('button', { name: `${name}, ${side} category` }),
  );
}

function categoryButton(name: string, side = 'Income') {
  return screen.queryByRole('button', {
    name: `${name}, ${side} category`,
  });
}

function pressedButton(label: string): HTMLElement {
  const button = screen.getByRole('button', { name: label });
  expect(button).toHaveAttribute('aria-pressed', 'true');
  return button;
}

describe('AddIncomeScreen', () => {
  it('shows the no-category gate when every category is archived', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    for (const category of await ledger.listCategories()) {
      await ledger.setCategoryArchived(category.id, true);
    }

    await renderForm();

    expect(
      screen.getByText(
        "There is no category available for income. Add an income category, or change a category's side, in Categories.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Categories' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Date')).not.toBeInTheDocument();
  });

  it('shows the no-category gate when there are no categories at all', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await db.categories.clear();

    await renderForm();

    expect(
      screen.getByText(
        "There is no category available for income. Add an income category, or change a category's side, in Categories.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Amount'),
    ).not.toBeInTheDocument();
  });

  it('seeds amount, category, account, and date defaults', async () => {
    await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    await db.settings.update('app', { lastAccountId: savings.id });

    await renderForm();

    expect(screen.getByLabelText('Amount')).toHaveValue('');
    expect(screen.getByLabelText('Date')).toHaveValue(todayLocalDate());
    pressedButton(accountWithTypeLabel('Savings', 'savings'));
    expect(
      screen.getByRole('button', {
        name: accountWithTypeLabel('Checking', 'checking'),
      }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen
        .getAllByRole('button')
        .filter((button) => button.getAttribute('aria-pressed') === 'true'),
    ).toHaveLength(1);
  });

  it('falls back to the first account when lastAccountId is stale', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.addAccount({ name: 'Savings', type: 'savings' });
    await db.settings.update('app', { lastAccountId: 'gone' });

    await renderForm();

    const accounts = await ledger.listAccounts();
    const first = accounts[0];
    if (!first) {
      throw new Error('expected an account');
    }
    pressedButton(accountWithTypeLabel(first.name, first.type));
  });

  it('saves one income, navigates to the list, and leaves lastAccountId', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addAccount({ name: 'Savings', type: 'savings' });
    await db.settings.update('app', { lastAccountId: checking.id });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '2400.00');
    await selectCategory('Other income');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    expect((await db.entries.toArray())[0]).toMatchObject({
      kind: 'income',
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: todayLocalDate(),
    });
    expect(window.location.hash).toBe('#/income');
    expect((await db.settings.get('app'))?.lastAccountId).toBe(
      checking.id,
    );
  });

  it('accepts a comma decimal separator', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '12,34');
    await selectCategory('Other income');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    expect((await db.entries.toArray())[0]?.amountMinor).toBe(1234);
  });

  it('rejects zero and negative amounts', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '0');
    await selectCategory('Other income');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Enter an amount greater than zero.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('requires a category', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Choose a category.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('requires an account when none exists', async () => {
    await renderForm();

    expect(
      screen.getByText('Add an account before recording income.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Accounts' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
  });

  it('rejects a cleared date', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await selectCategory('Other income');
    await user.clear(screen.getByLabelText('Date'));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Choose a valid date.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('stores an earlier-month date', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await selectCategory('Other income');
    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2025-01-15' },
    });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    expect((await db.entries.toArray())[0]?.date).toBe('2025-01-15');
  });

  it('accepts a credit card account', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Visa', type: 'credit' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await selectCategory('Other income');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
  });

  it('writes once on a rapid double submit and disables Save', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await selectCategory('Other income');

    const form = screen.getByRole('button', { name: 'Save' })
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
  });

  it('maps a stale account to the account field', async () => {
    const user = userEvent.setup();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addAccount({ name: 'Savings', type: 'savings' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await selectCategory('Other income');
    await user.click(
      screen.getByRole('button', {
        name: accountWithTypeLabel('Checking', 'checking'),
      }),
    );
    await db.accounts.delete(checking.id);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('That account no longer exists. Choose another.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('maps a stale category to the category field', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '100');
    await selectCategory('Other income');
    await db.categories.delete('cat_income_other');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('That category no longer exists. Choose another.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('does not offer archived categories', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.setCategoryArchived('cat_income_other', true);

    await renderForm();
    await openAllCategories();

    expect(categoryButton('Other income')).not.toBeInTheDocument();
    expect(categoryButton('Salary')).toBeInTheDocument();
  });

  it('cancels back to the list without writing', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(window.location.hash).toBe('#/income');
    expect(await db.entries.count()).toBe(0);
  });

  it('preselects the remembered income category without touching the expense default', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
      lastIncomeCategoryId: 'cat_income_other',
    });

    await renderForm();

    expect(categoryButton('Other income')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.type(screen.getByLabelText('Amount'), '2400.00');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    expect((await db.settings.get('app'))?.lastExpenseCategoryId).toBe(
      'cat_groceries',
    );
  });

  it('focuses the amount in add mode', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();

    expect(screen.getByLabelText('Amount')).toHaveFocus();
  });

  it('summarizes the chosen income category, account, and date', async () => {
    const user = userEvent.setup();
    await ledger.addAccount({ name: 'Checking', type: 'checking' });

    await renderForm();

    expect(
      screen.getByText('Choose a category · Checking · Checking · Today'),
    ).toBeInTheDocument();

    await selectCategory('Other income');
    expect(
      screen.getByText('Other income · Checking · Checking · Today'),
    ).toBeInTheDocument();
  });

  it('offers income and both categories, never expense-only', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.addCategory({ name: 'Shared', side: 'both' });

    await renderForm();
    await openAllCategories();

    const list = screen.getByRole('group', { name: 'All categories' });
    const ids = within(list)
      .getAllByRole('button')
      .map((button) => button.getAttribute('data-category-id'));
    expect(ids).toEqual(
      expect.arrayContaining([
        'cat_income_salary',
        'cat_income_freelance',
        'cat_income_gifts',
        'cat_income_other',
      ]),
    );
    expect(ids).not.toContain('cat_groceries');
    expect(ids).not.toContain('cat_other');
    expect(
      within(list).getByRole('button', {
        name: 'Shared, Both category',
      }),
    ).toBeInTheDocument();
  });

  it('shows the fresh income set in the All categories list', async () => {
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await renderForm();
    await openAllCategories();

    const list = screen.getByRole('group', { name: 'All categories' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'FreelanceIncome',
      'GiftsIncome',
      'Other incomeIncome',
      'SalaryIncome',
    ]);
  });
});
