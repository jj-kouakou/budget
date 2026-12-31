import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { monthOf, todayLocalDate } from '../../domain/calendar';
import { BudgetDatabase } from '../../data/db';
import { createLedger } from '../../data/ledger';
import type { Ledger } from '../../data/ledger';
import { AddExpenseScreen } from './AddExpenseScreen';

let db: BudgetDatabase;
let ledger: Ledger;

beforeEach(async () => {
  db = new BudgetDatabase(`budget-test-${crypto.randomUUID()}`);
  window.location.hash = '';
  ledger = createLedger(db);
  await ledger.initialize();
  await ledger.addAccount({ name: 'Checking', type: 'checking' });
  await ledger.addAccount({ name: 'Visa', type: 'credit' });
});

afterEach(async () => {
  await db.delete();
});

async function renderForm() {
  render(<AddExpenseScreen ledger={ledger} />);
  await screen.findByLabelText('Amount');
}

async function openAllCategories() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'All categories' }));
}

async function selectCategory(name: string, side = 'Expenses') {
  const user = userEvent.setup();
  await openAllCategories();
  await user.click(
    screen.getByRole('button', { name: `${name}, ${side} category` }),
  );
}

function categoryButton(name: string, side = 'Expenses') {
  return screen.queryByRole('button', {
    name: `${name}, ${side} category`,
  });
}

describe('AddExpenseScreen', () => {
  it('saves an expense and navigates to its month', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '12.34');
    await selectCategory('Groceries');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    const entry = (await db.entries.toArray())[0];
    expect(entry).toMatchObject({
      kind: 'expense',
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      date: todayLocalDate(),
    });
    expect(window.location.hash).toBe(
      `#/?m=${monthOf(todayLocalDate())}`,
    );
  });

  it('cancels to the current Home month without writing', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(window.location.hash).toBe(
      `#/?m=${monthOf(todayLocalDate())}`,
    );
    expect(await db.entries.count()).toBe(0);
  });

  it('defaults the date to today', async () => {
    await renderForm();

    expect(screen.getByLabelText('Date')).toHaveValue(todayLocalDate());
  });

  it('accepts a comma as the decimal separator', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '12,34');
    await selectCategory('Groceries');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    expect((await db.entries.toArray())[0]?.amountMinor).toBe(1234);
  });

  it('rejects a zero amount and writes nothing', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '0');
    await selectCategory('Groceries');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Enter an amount greater than zero.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('requires a category', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '10');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Choose a category.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('rejects a cleared date', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '10');
    await selectCategory('Groceries');
    await user.clear(screen.getByLabelText('Date'));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Choose a valid date.')).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('preselects the last-used account', async () => {
    const accounts = await ledger.listAccounts();
    const visa = accounts.find((account) => account.name === 'Visa');
    expect(visa).toBeDefined();
    await db.settings.update('app', { lastAccountId: visa?.id });

    await renderForm();

    expect(
      screen.getByRole('button', { name: 'Visa · Credit card' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'Checking · Checking' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('writes one entry on a rapid double submit and disables Save', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '10');
    await selectCategory('Groceries');
    const save = screen.getByRole('button', { name: 'Save' });
    const form = save.closest('form');
    expect(form).not.toBeNull();

    fireEvent.submit(form as HTMLFormElement);
    fireEvent.submit(form as HTMLFormElement);

    expect(save).toBeDisabled();
    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
  });

  it('maps a stale account to an account error', async () => {
    const user = userEvent.setup();
    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '10');
    await selectCategory('Groceries');
    await user.click(
      screen.getByRole('button', { name: 'Visa · Credit card' }),
    );

    const visa = (await ledger.listAccounts()).find(
      (account) => account.name === 'Visa',
    );
    await db.accounts.delete(visa?.id ?? '');
    fireEvent.submit(
      screen.getByRole('button', { name: 'Save' }).closest(
        'form',
      ) as HTMLFormElement,
    );

    expect(
      await screen.findByText('That account no longer exists. Choose another.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('maps a stale category to a category error', async () => {
    const user = userEvent.setup();
    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '10');
    await selectCategory('Groceries');

    await db.categories.delete('cat_groceries');
    fireEvent.submit(
      screen.getByRole('button', { name: 'Save' }).closest(
        'form',
      ) as HTMLFormElement,
    );

    expect(
      await screen.findByText(
        'That category no longer exists. Choose another.',
      ),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('does not offer an archived category but still offers active ones', async () => {
    await db.categories.update('cat_groceries', { archived: true });
    await renderForm();

    await openAllCategories();

    expect(categoryButton('Groceries')).not.toBeInTheDocument();
    expect(categoryButton('Eating out')).toBeInTheDocument();
  });

  it('renders the zero-account gate before the no-active-category state', async () => {
    await db.accounts.clear();
    await db.categories.clear();

    render(<AddExpenseScreen ledger={ledger} />);

    expect(
      await screen.findByText('Add an account before logging an expense.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "There is no category available for expenses. Add an expense category, or change a category's side, in Categories.",
      ),
    ).not.toBeInTheDocument();
  });

  it('points to Categories instead of a form when every category is archived', async () => {
    const user = userEvent.setup();
    await db.categories.toCollection().modify({ archived: true });
    render(<AddExpenseScreen ledger={ledger} />);

    expect(
      await screen.findByText(
        "There is no category available for expenses. Add an expense category, or change a category's side, in Categories.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Category' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Account' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Categories' }));

    expect(window.location.hash).toBe('#/categories');
  });

  it('shows the same pointer state when the ledger has no categories', async () => {
    const user = userEvent.setup();
    await db.categories.clear();
    render(<AddExpenseScreen ledger={ledger} />);

    expect(
      await screen.findByText(
        "There is no category available for expenses. Add an expense category, or change a category's side, in Categories.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Categories' }));

    expect(window.location.hash).toBe('#/categories');
  });

  it('maps a category archived after render to the archived error', async () => {
    const user = userEvent.setup();
    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '10');
    await selectCategory('Groceries');

    await db.categories.update('cat_groceries', { archived: true });
    await waitFor(() =>
      expect(categoryButton('Groceries')).not.toBeInTheDocument(),
    );
    fireEvent.submit(
      screen.getByRole('button', { name: 'Save' }).closest(
        'form',
      ) as HTMLFormElement,
    );

    expect(
      await screen.findByText('That category is archived. Choose another.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('preselects the remembered expense category', async () => {
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
    });

    await renderForm();

    expect(categoryButton('Groceries')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('ignores an archived remembered category', async () => {
    const user = userEvent.setup();
    await db.categories.update('cat_groceries', { archived: true });
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
    });

    await renderForm();

    const categoryGroup = screen.getByRole('group', { name: 'Category' });
    expect(
      within(categoryGroup).queryAllByRole('button', { pressed: true }),
    ).toHaveLength(0);

    await user.type(screen.getByLabelText('Amount'), '10');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Choose a category.'),
    ).toBeInTheDocument();
    expect(await db.entries.count()).toBe(0);
  });

  it('ignores a deleted remembered category', async () => {
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_missing',
    });

    await renderForm();

    const categoryGroup = screen.getByRole('group', { name: 'Category' });
    expect(
      within(categoryGroup).queryAllByRole('button', { pressed: true }),
    ).toHaveLength(0);
  });

  it('leaves no category pressed when none is remembered', async () => {
    await renderForm();

    const categoryGroup = screen.getByRole('group', { name: 'Category' });
    expect(
      within(categoryGroup).queryAllByRole('button', { pressed: true }),
    ).toHaveLength(0);
  });

  it('remembers the saved category', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.type(screen.getByLabelText('Amount'), '12.34');
    await selectCategory('Groceries');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(1);
    });
    expect((await db.settings.get('app'))?.lastExpenseCategoryId).toBe(
      'cat_groceries',
    );
  });

  it('focuses the amount in add mode', async () => {
    await renderForm();

    expect(screen.getByLabelText('Amount')).toHaveFocus();
  });

  it('summarizes the chosen category, account, and date', async () => {
    const user = userEvent.setup();
    await renderForm();
    await user.click(
      screen.getByRole('button', { name: 'Checking · Checking' }),
    );

    expect(
      screen.getByText('Choose a category · Checking · Checking · Today'),
    ).toBeInTheDocument();

    await selectCategory('Groceries');
    expect(
      screen.getByText('Groceries · Checking · Checking · Today'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Visa · Credit card' }),
    );
    expect(
      screen.getByText('Groceries · Visa · Credit card · Today'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2026-11-02' },
    });
    expect(
      screen.getByText('Groceries · Visa · Credit card · 2026-11-02'),
    ).toBeInTheDocument();
  });

  it('offers expense and both categories, never income-only', async () => {
    await ledger.addCategory({ name: 'Shared', side: 'both' });
    await renderForm();

    await openAllCategories();

    expect(categoryButton('Groceries')).toBeInTheDocument();
    expect(categoryButton('Shared', 'Both')).toBeInTheDocument();
    expect(categoryButton('Salary', 'Income')).not.toBeInTheDocument();
  });

  it('shows at most five recent categories, newest first', async () => {
    const checking = (await ledger.listAccounts())[0]!;
    const used = [
      ['cat_fun', '2026-11-01'],
      ['cat_health', '2026-11-02'],
      ['cat_shopping', '2026-11-03'],
      ['cat_bills', '2026-11-04'],
      ['cat_housing', '2026-11-05'],
      ['cat_groceries', '2026-11-06'],
    ] as const;
    for (const [categoryId, date] of used) {
      await ledger.addExpense({
        amountMinor: 100,
        categoryId,
        accountId: checking.id,
        date,
      });
    }

    await renderForm();

    const recent = screen.getByRole('group', { name: 'Recent' });
    expect(
      within(recent)
        .getAllByRole('button')
        .map((button) => button.getAttribute('data-category-id')),
    ).toEqual([
      'cat_groceries',
      'cat_housing',
      'cat_bills',
      'cat_shopping',
      'cat_health',
    ]);
  });

  it('shows the full active expense and both list under All categories', async () => {
    await ledger.addCategory({ name: 'Shared', side: 'both' });
    await db.categories.update('cat_fun', { archived: true });
    await renderForm();

    await openAllCategories();

    const list = screen.getByRole('group', { name: 'All categories' });
    const ids = within(list)
      .getAllByRole('button')
      .map((button) => button.getAttribute('data-category-id'));
    expect(ids).toContain('cat_groceries');
    expect(ids).toContain('cat_other');
    expect(ids).not.toContain('cat_fun');
    expect(ids).not.toContain('cat_income_salary');
    expect(ids).not.toContain('cat_income_other');
  });

  it('renders a selected category that is not recent above Recent', async () => {
    const checking = (await ledger.listAccounts())[0]!;
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_fun',
    });

    await renderForm();

    expect(categoryButton('Fun')).toHaveAttribute('aria-pressed', 'true');
    expect(categoryButton('Groceries')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('hides All categories when every available category is already shown', async () => {
    const checking = (await ledger.listAccounts())[0]!;
    await db.categories.toCollection().modify({ archived: true });
    await db.categories.update('cat_groceries', { archived: false });
    await db.categories.update('cat_fun', { archived: false });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: checking.id,
      date: '2026-11-03',
    });

    await renderForm();

    expect(
      screen.queryByRole('button', { name: 'All categories' }),
    ).not.toBeInTheDocument();
  });

  it('saves the id chosen from a recent chip', async () => {
    const user = userEvent.setup();
    const checking = (await ledger.listAccounts())[0]!;
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-03',
    });

    await renderForm();
    await user.type(screen.getByLabelText('Amount'), '10');
    await user.click(categoryButton('Fun')!);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(await db.entries.count()).toBe(3);
    });
    expect(
      (await db.entries.toArray()).find(
        (entry) => entry.amountMinor === 1000,
      )?.categoryId,
    ).toBe('cat_fun');
  });

  it('moves focus when opening, escaping, and selecting', async () => {
    const user = userEvent.setup();
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
    });
    await renderForm();

    await user.click(screen.getByRole('button', { name: 'All categories' }));
    expect(
      within(screen.getByRole('group', { name: 'All categories' })).getByRole(
        'button',
        { name: 'Groceries, Expenses category' },
      ),
    ).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'All categories' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'All categories' }));
    await user.click(categoryButton('Eating out')!);
    expect(categoryButton('Eating out')).toHaveFocus();
    expect(
      screen.queryByRole('group', { name: 'All categories' }),
    ).not.toBeInTheDocument();
  });
});
