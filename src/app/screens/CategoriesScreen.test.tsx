import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { monthOf, todayLocalDate } from '../../domain/calendar';
import { BudgetDatabase } from '../../data/db';
import { createLedger } from '../../data/ledger';
import { AddExpenseScreen } from './AddExpenseScreen';
import { CategoriesScreen } from './CategoriesScreen';
import { CategoryEntriesScreen } from './CategoryEntriesScreen';
import { HomeScreen } from './HomeScreen';

let db: BudgetDatabase;

beforeEach(async () => {
  db = new BudgetDatabase(`budget-test-${crypto.randomUUID()}`);
  window.location.hash = '';
  const ledger = createLedger(db);
  await ledger.initialize();
});

afterEach(async () => {
  await db.delete();
});

async function renderScreen() {
  const view = render(<CategoriesScreen ledger={createLedger(db)} />);
  await screen.findByLabelText('Category name');
  return view;
}

function rowFor(name: string): HTMLElement {
  const cell = screen.getByText(name, { selector: '.category-name' });
  return cell.closest('li') as HTMLElement;
}

function groupFor(title: string): HTMLElement {
  const heading = screen.getByRole('heading', { name: title });
  return heading.closest('section') as HTMLElement;
}

function addForm(): HTMLFormElement {
  return screen.getByLabelText('Category name').closest('form') as HTMLFormElement;
}

describe('CategoriesScreen', () => {
  it('renders the three active groups, including empty ones, and no Archived group', async () => {
    await renderScreen();

    expect(groupFor('Expenses')).toBeInTheDocument();
    expect(groupFor('Income')).toBeInTheDocument();
    expect(groupFor('Both')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Archived' }),
    ).not.toBeInTheDocument();
  });

  it('lists active categories by side, alphabetical within each group', async () => {
    await db.categories.update('cat_bills', { archived: true });
    await renderScreen();

    const expenseNames = within(groupFor('Expenses'))
      .getAllByRole('listitem')
      .map((row) => row.querySelector('.category-name')?.textContent);
    expect(expenseNames).toEqual([
      'Eating out',
      'Fun',
      'Groceries',
      'Health',
      'Housing',
      'Other',
      'Shopping',
      'Transport',
    ]);

    const incomeNames = within(groupFor('Income'))
      .getAllByRole('listitem')
      .map((row) => row.querySelector('.category-name')?.textContent);
    expect(incomeNames).toEqual([
      'Freelance',
      'Gifts',
      'Other income',
      'Salary',
    ]);

    expect(
      within(groupFor('Archived')).getByText('Bills'),
    ).toBeInTheDocument();
  });

  it('shows a both category once under Both and an archived both once under Archived with its side', async () => {
    const ledger = createLedger(db);
    const shared = await ledger.addCategory({ name: 'Shared', side: 'both' });
    await renderScreen();

    expect(within(groupFor('Both')).getByText('Shared')).toBeInTheDocument();
    expect(
      within(groupFor('Expenses')).queryByText('Shared'),
    ).not.toBeInTheDocument();
    expect(
      within(groupFor('Income')).queryByText('Shared'),
    ).not.toBeInTheDocument();

    await ledger.setCategoryArchived(shared.id, true);
    await waitFor(() =>
      expect(within(groupFor('Archived')).getByText('Shared')).toBeInTheDocument(),
    );
    const archivedRow = rowFor('Shared');
    expect(within(archivedRow).getByText('Archived')).toBeInTheDocument();
    expect(within(archivedRow).getByText('Both')).toBeInTheDocument();
    expect(
      within(groupFor('Both')).queryByText('Shared'),
    ).not.toBeInTheDocument();
  });

  it('announces each active row side and labels the groups', async () => {
    await renderScreen();

    const groceries = rowFor('Groceries');
    expect(within(groceries).getByText('Expenses category')).toHaveClass(
      'visually-hidden',
    );
    expect(within(rowFor('Salary')).getByText('Income category')).toBeInTheDocument();
    expect(
      within(addForm()).getByRole('group', { name: 'Available for' }),
    ).toBeInTheDocument();
    expect(groupFor('Expenses').querySelector('ul')).toHaveAttribute(
      'aria-labelledby',
      'category-group-expense',
    );
  });

  it('defaults the add form to Expenses and presets the side from a group action', async () => {
    const user = userEvent.setup();
    await renderScreen();

    expect(
      within(addForm()).getByRole('button', { name: 'Expenses' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(
      screen.getByRole('button', { name: 'Add income category' }),
    );

    expect(
      within(addForm()).getByRole('button', { name: 'Income' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Category name')).toHaveFocus();
  });

  it('adds a category with its side, clears the name, and keeps the side', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    await ledger.addAccount({ name: 'Checking', type: 'checking' });
    const view = await renderScreen();

    await user.click(within(addForm()).getByRole('button', { name: 'Income' }));
    await user.type(screen.getByLabelText('Category name'), 'Bonus');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    await waitFor(() =>
      expect(within(groupFor('Income')).getByText('Bonus')).toBeInTheDocument(),
    );
    expect(screen.getByLabelText('Category name')).toHaveValue('');
    expect(screen.getByLabelText('Category name')).toHaveFocus();
    expect(
      within(addForm()).getByRole('button', { name: 'Income' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      (await ledger.listCategories()).find((category) => category.name === 'Bonus'),
    ).toMatchObject({ side: 'income', archived: false });

    view.unmount();
    render(<AddExpenseScreen ledger={ledger} />);
    await screen.findByLabelText('Amount');
    expect(
      screen.queryByRole('button', { name: 'Bonus, Income category' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'All categories' }),
    ).toBeInTheDocument();
  });

  it('allows the same name on the other side and names the existing side on a duplicate', async () => {
    const user = userEvent.setup();
    await renderScreen();

    await user.type(screen.getByLabelText('Category name'), ' groceries ');
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    expect(
      await screen.findByText(
        'A category named “Groceries” already exists for Expenses.',
      ),
    ).toBeInTheDocument();

    await user.click(within(addForm()).getByRole('button', { name: 'Income' }));
    await user.clear(screen.getByLabelText('Category name'));
    await user.type(screen.getByLabelText('Category name'), 'Groceries');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    await waitFor(() =>
      expect(within(groupFor('Income')).getByText('Groceries')).toBeInTheDocument(),
    );
    expect(await db.categories.count()).toBe(14);
  });

  it('refuses a both category name that either side already holds', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    await ledger.addCategory({ name: 'Shared', side: 'both' });
    await renderScreen();

    await user.type(screen.getByLabelText('Category name'), 'Shared');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(
      await screen.findByText(
        'A category named “Shared” already exists for both expenses and income.',
      ),
    ).toBeInTheDocument();
  });

  it('names an archived category that already holds the name on its side', async () => {
    const user = userEvent.setup();
    await db.categories.update('cat_fun', { archived: true });
    await renderScreen();

    await user.type(screen.getByLabelText('Category name'), 'fun');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(
      await screen.findByText(
        'A category named “Fun” already exists for Expenses.',
      ),
    ).toBeInTheDocument();
  });

  it('rejects empty and overlong names without writing', async () => {
    const user = userEvent.setup();
    await renderScreen();

    await user.click(screen.getByRole('button', { name: 'Add category' }));
    expect(
      await screen.findByText(
        'Enter a category name of 60 characters or fewer.',
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Category name'), {
      target: { value: 'a'.repeat(61) },
    });
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(
      await screen.findByText(
        'Enter a category name of 60 characters or fewer.',
      ),
    ).toBeInTheDocument();
    expect(await db.categories.count()).toBe(13);
  });

  it('returns home for the current month from Back', async () => {
    const user = userEvent.setup();
    await renderScreen();

    await user.click(await screen.findByRole('button', { name: 'Back' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/?m=${monthOf(todayLocalDate())}`),
    );
  });

  it('renames and re-sides a category without history and propagates the name', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-10-14',
    });
    const entriesBefore = await db.entries.toArray();
    const settingsBefore = await db.settings.toArray();
    const view = await renderScreen();

    const row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    const input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'Food');
    await user.click(within(row).getByRole('button', { name: 'Both' }));
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(within(groupFor('Both')).getByText('Food')).toBeInTheDocument(),
    );
    expect(await db.entries.toArray()).toEqual(entriesBefore);
    expect(await db.settings.toArray()).toEqual(settingsBefore);

    view.unmount();
    render(<HomeScreen ledger={ledger} month="2026-10" />);
    const homeRow = await screen.findByRole('listitem');
    expect(homeRow).toHaveTextContent('Food');
    expect(homeRow).toHaveTextContent('12.34');

    cleanup();
    render(
      <CategoryEntriesScreen
        ledger={ledger}
        month="2026-10"
        categoryId="cat_groceries"
      />,
    );
    expect(
      await screen.findByRole('heading', { name: 'Food · October 2026' }),
    ).toBeInTheDocument();
  });

  it('renames an archived category from the Archived group', async () => {
    const user = userEvent.setup();
    await db.categories.update('cat_fun', { archived: true });
    await renderScreen();

    const row = rowFor('Fun');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    const input = within(row).getByLabelText('Rename Fun');
    await user.clear(input);
    await user.type(input, 'Leisure');
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      const renamed = rowFor('Leisure');
      expect(within(renamed).getByText('Archived')).toBeInTheDocument();
    });
  });

  it('shows the duplicate copy with the existing side and keeps the old name', async () => {
    const user = userEvent.setup();
    await renderScreen();

    const row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    const input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'Transport');
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(
        'A category named “Transport” already exists for Expenses.',
      ),
    ).toBeInTheDocument();
    expect((await db.categories.get('cat_groceries'))?.name).toBe('Groceries');

    await user.click(within(row).getByRole('button', { name: 'Cancel' }));
    expect(rowFor('Groceries')).toBeInTheDocument();
  });

  it('renames to its own name with different capitalisation', async () => {
    const user = userEvent.setup();
    await renderScreen();

    const row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    const input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'GROCERIES');
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(rowFor('GROCERIES')).toBeInTheDocument());
  });

  it('discards the draft on Cancel and Escape', async () => {
    const user = userEvent.setup();
    await renderScreen();

    let row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    let input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'Nope');
    await user.click(within(row).getByRole('button', { name: 'Cancel' }));
    expect(rowFor('Groceries')).toBeInTheDocument();

    row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'Nope{Escape}');
    expect(rowFor('Groceries')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Nope')).not.toBeInTheDocument();
  });

  it('reports a stale row as unknown and keeps the form', async () => {
    const user = userEvent.setup();
    await renderScreen();

    const row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    await db.categories.delete('cat_groceries');

    const staleLabel = await screen.findByText('Rename Groceries', {
      selector: 'label',
    });
    const staleForm = staleLabel.closest('form') as HTMLFormElement;
    await user.click(within(staleForm).getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('That category no longer exists.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Rename Groceries')).toBeInTheDocument();
  });

  it('warns before a side change strands expense history and cancels with the draft', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-10-14',
    });
    const entriesBefore = await db.entries.toArray();
    const summaryBefore = await ledger.monthSummary('2026-10');
    await renderScreen();

    const row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    const input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'Food');
    await user.click(within(row).getByRole('button', { name: 'Income' }));
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    const warning = await screen.findByRole('group', {
      name: 'Confirm category side change',
    });
    expect(warning).toHaveTextContent('“Groceries” has 1 expense entry.');
    expect(within(warning).getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await user.click(within(warning).getByRole('button', { name: 'Cancel' }));
    expect(within(row).getByLabelText('Rename Groceries')).toHaveValue('Food');
    expect(within(row).getByRole('button', { name: 'Income' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(row).getByRole('button', { name: 'Save' })).toHaveFocus();

    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await user.click(
      within(
        await screen.findByRole('group', {
          name: 'Confirm category side change',
        }),
      ).getByRole('button', { name: 'Save anyway' }),
    );

    await waitFor(() =>
      expect(within(groupFor('Income')).getByText('Food')).toBeInTheDocument(),
    );
    expect(await db.entries.toArray()).toEqual(entriesBefore);
    const summaryAfter = await ledger.monthSummary('2026-10');
    expect(summaryAfter.totalMinor).toBe(summaryBefore.totalMinor);
    expect(
      summaryAfter.rows.map((row) => [
        row.categoryId,
        row.amountMinor,
        row.previousAmountMinor,
      ]),
    ).toEqual(
      summaryBefore.rows.map((row) => [
        row.categoryId,
        row.amountMinor,
        row.previousAmountMinor,
      ]),
    );
  });

  it('names a plural count and warns when income history stops being offered', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addIncome({
      amountMinor: 1000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-10-14',
    });
    await ledger.addIncome({
      amountMinor: 2000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-10-15',
    });
    await renderScreen();

    const row = rowFor('Other income');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    await user.click(within(row).getByRole('button', { name: 'Expenses' }));
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    const warning = await screen.findByRole('group', {
      name: 'Confirm category side change',
    });
    expect(warning).toHaveTextContent('“Other income” has 2 income entries.');
  });

  it('does not warn when a side change removes no used side or only renames', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-10-14',
    });
    await renderScreen();

    let row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    let input = within(row).getByLabelText('Rename Groceries');
    await user.clear(input);
    await user.type(input, 'Food');
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(within(groupFor('Expenses')).getByText('Food')).toBeInTheDocument(),
    );

    row = rowFor('Food');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    await user.click(within(row).getByRole('button', { name: 'Both' }));
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(within(groupFor('Both')).getByText('Food')).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('group', { name: 'Confirm category side change' }),
    ).not.toBeInTheDocument();
  });

  it('archives and unarchives without touching history or totals', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-10-14',
    });
    const entriesBefore = await db.entries.toArray();
    const settingsBefore = await db.settings.toArray();
    const view = await renderScreen();

    let row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Archive' }));

    await waitFor(() => {
      row = rowFor('Groceries');
      expect(within(row).getByText('Archived')).toBeInTheDocument();
    });
    expect(
      within(row).getByRole('button', { name: 'Unarchive' }),
    ).toBeInTheDocument();
    expect(
      within(groupFor('Expenses')).queryByText('Groceries'),
    ).not.toBeInTheDocument();

    view.unmount();
    render(<HomeScreen ledger={ledger} month="2026-10" />);
    expect(await screen.findByRole('listitem')).toHaveTextContent('12.34');

    cleanup();
    render(
      <CategoryEntriesScreen
        ledger={ledger}
        month="2026-10"
        categoryId="cat_groceries"
      />,
    );
    expect(
      await screen.findByRole('heading', { name: 'Groceries · October 2026' }),
    ).toBeInTheDocument();

    cleanup();
    await renderScreen();
    row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Unarchive' }));

    await waitFor(() => {
      expect(within(groupFor('Expenses')).getByText('Groceries')).toBeInTheDocument();
    });
    expect(await db.entries.toArray()).toEqual(entriesBefore);
    expect(await db.settings.toArray()).toEqual(settingsBefore);
  });

  it('shows the suggested action with a count, adds, announces, and removes it', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    for (const id of [
      'cat_income_salary',
      'cat_income_freelance',
      'cat_income_gifts',
      'cat_income_other',
    ]) {
      await db.categories.delete(id);
    }
    await renderScreen();

    const action = await screen.findByRole('button', {
      name: 'Add suggested categories (4)',
    });
    await user.click(action);

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Added 4 suggested categories.',
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Add suggested categories/ }),
      ).not.toBeInTheDocument(),
    );
    expect(await db.categories.count()).toBe(13);
    expect(
      within(groupFor('Income')).getByText('Salary'),
    ).toBeInTheDocument();
    expect(await ledger.listMissingSuggestedCategories()).toEqual([]);
  });

  it('announces zero when a stale suggested action is pressed again', async () => {
    const user = userEvent.setup();
    for (const id of [
      'cat_income_salary',
      'cat_income_freelance',
      'cat_income_gifts',
      'cat_income_other',
    ]) {
      await db.categories.delete(id);
    }
    await renderScreen();

    const action = await screen.findByRole('button', {
      name: 'Add suggested categories (4)',
    });
    await user.click(action);
    await screen.findByText('Added 4 suggested categories.');

    fireEvent.click(action);

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'No suggested categories to add.',
      ),
    );
  });

  it('does not show the suggested action on a fresh install', async () => {
    await renderScreen();

    expect(
      screen.queryByRole('button', { name: /Add suggested categories/ }),
    ).not.toBeInTheDocument();
  });

  it('shows the add target field for expense and both, hides it for income, and retains the text', async () => {
    const user = userEvent.setup();
    await renderScreen();
    const form = addForm();

    expect(
      within(form).getByLabelText('Monthly target (optional)'),
    ).toBeInTheDocument();
    await user.type(within(form).getByLabelText('Monthly target (optional)'), '500');

    await user.click(within(form).getByRole('button', { name: 'Both' }));
    expect(
      within(form).getByLabelText('Monthly target (optional)'),
    ).toHaveValue('500');

    await user.click(within(form).getByRole('button', { name: 'Income' }));
    expect(
      within(form).queryByLabelText('Monthly target (optional)'),
    ).not.toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: 'Both' }));
    expect(
      within(form).getByLabelText('Monthly target (optional)'),
    ).toHaveValue('500');
  });

  it('adds a target, clears the form, and leaves blank targets absent', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    await renderScreen();
    const form = addForm();

    await user.type(screen.getByLabelText('Category name'), 'Coffee');
    await user.type(within(form).getByLabelText('Monthly target (optional)'), '500');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    await waitFor(() =>
      expect(within(groupFor('Expenses')).getByText('Coffee')).toBeInTheDocument(),
    );
    const coffee = (await ledger.listCategories()).find(
      (category) => category.name === 'Coffee',
    );
    expect(coffee?.monthlyTargetMinor).toBe(50000);
    expect(screen.getByLabelText('Category name')).toHaveValue('');
    expect(
      within(form).getByLabelText('Monthly target (optional)'),
    ).toHaveValue('');
    expect(screen.getByLabelText('Category name')).toHaveFocus();

    await user.type(screen.getByLabelText('Category name'), 'Tea');
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    await waitFor(() =>
      expect(within(groupFor('Expenses')).getByText('Tea')).toBeInTheDocument(),
    );
    const tea = (await ledger.listCategories()).find(
      (category) => category.name === 'Tea',
    );
    expect(tea).toBeDefined();
    expect('monthlyTargetMinor' in tea!).toBe(false);
  });

  it('rejects invalid add target input without writing', async () => {
    const user = userEvent.setup();
    await renderScreen();
    const form = addForm();

    await user.type(screen.getByLabelText('Category name'), 'Coffee');
    await user.type(within(form).getByLabelText('Monthly target (optional)'), '0');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(
      await screen.findByText('Enter a positive monthly target.'),
    ).toBeInTheDocument();
    expect(await db.categories.count()).toBe(13);
    expect(screen.getByLabelText('Category name')).toHaveValue('Coffee');
  });

  it('initializes, validates, updates, and clears a target in edit', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'expense',
      monthlyTargetMinor: 50000,
    });
    await renderScreen();

    let row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    let target = within(row).getByLabelText(
      'Monthly target (optional) for Groceries',
    );
    expect(target).toHaveValue('500.00');

    await user.clear(target);
    await user.type(target, 'abc');
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Enter a positive monthly target.'),
    ).toBeInTheDocument();
    expect((await db.categories.get('cat_groceries'))?.monthlyTargetMinor).toBe(
      50000,
    );

    target = within(row).getByLabelText(
      'Monthly target (optional) for Groceries',
    );
    await user.clear(target);
    await user.type(target, '750');
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(
        within(rowFor('Groceries')).queryByLabelText(
          'Monthly target (optional) for Groceries',
        ),
      ).not.toBeInTheDocument(),
    );
    expect((await db.categories.get('cat_groceries'))?.monthlyTargetMinor).toBe(
      75000,
    );

    row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    target = within(row).getByLabelText(
      'Monthly target (optional) for Groceries',
    );
    await user.clear(target);
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(
        within(rowFor('Groceries')).queryByLabelText(
          'Monthly target (optional) for Groceries',
        ),
      ).not.toBeInTheDocument(),
    );
    const cleared = await db.categories.get('cat_groceries');
    expect('monthlyTargetMinor' in cleared!).toBe(false);
  });

  it('preserves a hidden target when editing a name on an income category and restores it on an expense side', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'expense',
      monthlyTargetMinor: 50000,
    });
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'income',
    });
    await renderScreen();

    let row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    expect(
      within(row).queryByLabelText('Monthly target (optional) for Groceries'),
    ).not.toBeInTheDocument();
    const nameInput = within(row).getByLabelText('Rename Groceries');
    await user.clear(nameInput);
    await user.type(nameInput, 'Groceries money');
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(
        within(groupFor('Income')).getByText('Groceries money'),
      ).toBeInTheDocument(),
    );
    expect(await db.categories.get('cat_groceries')).toMatchObject({
      name: 'Groceries money',
      side: 'income',
      monthlyTargetMinor: 50000,
    });

    row = rowFor('Groceries money');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    await user.click(within(row).getByRole('button', { name: 'Expenses' }));
    expect(
      within(row).getByLabelText(
        'Monthly target (optional) for Groceries money',
      ),
    ).toHaveValue('500.00');
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(
        within(groupFor('Expenses')).getByText('Groceries money'),
      ).toBeInTheDocument(),
    );
    expect(await db.categories.get('cat_groceries')).toMatchObject({
      side: 'expense',
      monthlyTargetMinor: 50000,
    });
  });

  it('keeps the target semantics through the side-change warning and cancel', async () => {
    const user = userEvent.setup();
    const ledger = createLedger(db);
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-10-14',
    });
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'expense',
      monthlyTargetMinor: 50000,
    });
    await renderScreen();

    const row = rowFor('Groceries');
    await user.click(within(row).getByRole('button', { name: 'Rename' }));
    const nameInput = within(row).getByLabelText('Rename Groceries');
    await user.clear(nameInput);
    await user.type(nameInput, 'Food');
    await user.click(within(row).getByRole('button', { name: 'Income' }));
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    const warning = await screen.findByRole('group', {
      name: 'Confirm category side change',
    });
    expect(warning).toHaveTextContent('“Groceries” has 1 expense entry.');
    await user.click(within(warning).getByRole('button', { name: 'Cancel' }));
    expect(within(row).getByLabelText('Rename Groceries')).toHaveValue('Food');
    await user.click(within(row).getByRole('button', { name: 'Expenses' }));
    expect(
      within(row).getByLabelText('Monthly target (optional) for Groceries'),
    ).toHaveValue('500.00');

    await user.click(within(row).getByRole('button', { name: 'Income' }));
    await user.click(within(row).getByRole('button', { name: 'Save' }));
    const again = await screen.findByRole('group', {
      name: 'Confirm category side change',
    });
    await user.click(within(again).getByRole('button', { name: 'Save anyway' }));

    await waitFor(() =>
      expect(within(groupFor('Income')).getByText('Food')).toBeInTheDocument(),
    );
    expect(await db.categories.get('cat_groceries')).toMatchObject({
      name: 'Food',
      side: 'income',
      monthlyTargetMinor: 50000,
    });
  });
});
