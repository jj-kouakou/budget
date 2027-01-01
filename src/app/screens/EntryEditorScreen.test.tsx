import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { monthOf, todayLocalDate } from '../../domain/calendar';
import { formatAmount } from '../../domain/money';
import type { Account, Entry } from '../../domain/types';
import { BudgetDatabase } from '../../data/db';
import { createLedger } from '../../data/ledger';
import type { Ledger } from '../../data/ledger';
import { App } from '../App';
import { topbarBack } from '../../test/appShell';

let db: BudgetDatabase;
let ledger: Ledger;
let checking: Account;

beforeEach(async () => {
  db = new BudgetDatabase(`budget-test-${crypto.randomUUID()}`);
  window.location.hash = '';
  ledger = createLedger(db);
  await ledger.initialize();
  checking = await ledger.addAccount({ name: 'Checking', type: 'checking' });
});

afterEach(async () => {
  await db.delete();
});

async function addExpense(
  amountMinor: number,
  categoryId: string,
  date = '2026-11-02',
): Promise<Entry> {
  return ledger.addExpense({
    amountMinor,
    categoryId,
    accountId: checking.id,
    date,
  });
}

async function selectCategory(
  name: string,
  side = 'Expenses',
  user = userEvent.setup(),
) {
  await user.click(screen.getByRole('button', { name: 'All categories' }));
  await user.click(
    within(screen.getByRole('group', { name: 'All categories' })).getByRole(
      'button',
      { name: `${name}, ${side} category` },
    ),
  );
}

async function openFromCategoryList(amountLabel: RegExp) {
  window.location.hash = '#/category?m=2026-11&c=cat_groceries';
  render(<App ledger={ledger} />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: amountLabel }));
  await screen.findByRole('heading', { name: 'Correct expense' });
  return user;
}

describe('EntryEditorScreen', () => {
  it('opens from a list row with all four fields prefilled', async () => {
    await addExpense(4500, 'cat_groceries', '2026-11-02');

    await openFromCategoryList(/45\.00 on 2026-11-02, Checking/);

    expect(screen.getByLabelText('Amount')).toHaveValue('45.00');
    expect(screen.getByLabelText('Date')).toHaveValue('2026-11-02');
    expect(
      screen.getByRole('button', {
        name: 'Groceries, Expenses category',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'Checking · Checking' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves an amount correction and updates the list and home totals', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '4.50');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect((await screen.findByText('Spent')).closest('.spent')).toHaveTextContent(
      '4.50',
    );
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(450);

    await user.click(topbarBack());

    await waitFor(() =>
      expect(screen.getByText('Spent').closest('.spent')).toHaveTextContent(
        '4.50',
      ),
    );
    expect(
      screen.getByRole('button', { name: /^Groceries, / }),
    ).toHaveAccessibleName(/4\.50$/);
  });

  it('edits a credit-card entry the same way', async () => {
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    const entry = await ledger.addExpense({
      amountMinor: 2500,
      categoryId: 'cat_groceries',
      accountId: card.id,
      date: '2026-11-02',
    });
    const user = await openFromCategoryList(
      /25\.00 on 2026-11-02, Visa/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '20.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(2000);
    expect((await screen.findByText('Spent')).closest('.spent')).toHaveTextContent(
      '20.00',
    );
  });

  it('moves an amount between categories and lands on the new list', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await selectCategory('Transport', 'Expenses', user);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_transport',
      ),
    );
    expect(
      await screen.findByRole('heading', { name: /^Transport · / }),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.categoryId).toBe('cat_transport');
    expect((await screen.findByText('Spent')).closest('.spent')).toHaveTextContent(
      '45.00',
    );

    await user.click(topbarBack());

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect(
      await screen.findByText('No entries in this category this month.'),
    ).toBeInTheDocument();
  });

  it('moves an entry to another month and leaves the old month', async () => {
    await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2026-12-05' },
    });
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-12&c=cat_groceries',
      ),
    );
    expect((await screen.findByText('Spent')).closest('.spent')).toHaveTextContent(
      '45.00',
    );

    await user.click(topbarBack());
    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect(
      await screen.findByText('No entries in this category this month.'),
    ).toBeInTheDocument();
  });

  it('leaves the entry unchanged when Cancel is used without saving', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );
    expect(screen.getAllByRole('button', { name: 'Back' })).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Cancel' }),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '9.99');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect(await db.entries.get(entry.id)).toEqual(entry);
    expect((await screen.findByText('Spent')).closest('.spent')).toHaveTextContent(
      '45.00',
    );
  });

  it('shows not-found for a stale entry id and Go home works', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/entry/missing';
    render(<App ledger={ledger} />);

    expect(
      await screen.findByRole('heading', { name: 'Entry not found' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('This entry no longer exists.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Go home' }));

    expect(window.location.hash).toBe(
      `#/?m=${monthOf(todayLocalDate())}`,
    );
  });

  it('starts a missing stored category as an error and blocks saving', async () => {
    const orphan: Entry = {
      id: 'entry-orphan',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 4500,
      accountId: checking.id,
      categoryId: 'cat_missing',
    };
    await db.entries.add(orphan);
    const user = userEvent.setup();
    window.location.hash = '#/entry/entry-orphan';
    render(<App ledger={ledger} />);

    expect(
      await screen.findByText(
        'That category no longer exists. Choose another.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await db.entries.get('entry-orphan')).toEqual(orphan);
    expect(window.location.hash).toBe('#/entry/entry-orphan');

    await selectCategory('Groceries', 'Expenses', user);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect((await db.entries.get('entry-orphan'))?.categoryId).toBe(
      'cat_groceries',
    );
  });

  it('writes once on a rapid double submit and disables Save changes', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await openFromCategoryList(/45\.00 on 2026-11-02, Checking/);

    const save = screen.getByRole('button', { name: 'Save changes' });
    const form = save.closest('form');
    expect(form).not.toBeNull();

    fireEvent.submit(form as HTMLFormElement);
    fireEvent.submit(form as HTMLFormElement);

    expect(save).toBeDisabled();
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(4500);
  });

  it('opens an archived current category selected and saves without re-filing', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await db.categories.update('cat_groceries', { archived: true });
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();

    const option = await screen.findByRole('button', {
      name: 'Groceries (archived), Expenses category',
    });
    expect(option).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.queryByText('That category no longer exists. Choose another.'),
    ).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '40.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect(await db.entries.get(entry.id)).toMatchObject({
      amountMinor: 4000,
      categoryId: 'cat_groceries',
    });
  });

  it('does not offer another archived category', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await db.categories.update('cat_fun', { archived: true });
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);

    await screen.findByRole('heading', { name: 'Correct expense' });
    await userEvent.setup().click(
      screen.getByRole('button', { name: 'All categories' }),
    );
    expect(
      screen.queryByRole('button', { name: 'Fun, Expenses category' }),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'All categories' })).getByRole(
        'button',
        { name: 'Groceries, Expenses category' },
      ),
    ).toBeInTheDocument();
  });

  it('refuses a stale option list that submits another archived category', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Correct expense' });

    await selectCategory('Fun', 'Expenses', user);
    await db.categories.update('cat_fun', { archived: true });
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Fun, Expenses category' }),
      ).not.toBeInTheDocument(),
    );

    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByText('That category is archived. Choose another.'),
    ).toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toMatchObject({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
    });
  });

  it('does not autofocus, summarize, or rewrite the remembered category when editing', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_fun',
    });
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    expect(screen.getByLabelText('Amount')).not.toHaveFocus();
    expect(document.querySelector('.entry-summary')).toBeNull();

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '40.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(async () => {
      expect((await db.entries.get(entry.id))?.amountMinor).toBe(4000);
    });
    expect((await db.settings.get('app'))?.lastExpenseCategoryId).toBe(
      'cat_fun',
    );
  });
});

describe('EntryEditorScreen removal', () => {
  it('asks for confirmation, keeps the entry on Cancel, and focuses Cancel', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));

    const panel = screen.getByRole('group', { name: 'Confirm removal' });
    expect(panel).toHaveTextContent(
      /45\.00 on 2026-11-02 from Checking\? This cannot be undone\./,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(
      screen.queryByRole('group', { name: 'Confirm removal' }),
    ).not.toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('removes the entry and updates the list and home totals', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await addExpense(800, 'cat_groceries', '2026-11-03');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect(
      await screen.findByRole('heading', { name: /^Groceries · / }),
    ).toBeInTheDocument();
    expect(screen.getByText('Spent').closest('.spent')).toHaveTextContent(
      '8.00',
    );
    expect(await db.entries.get(entry.id)).toBeUndefined();

    await user.click(topbarBack());

    expect(
      await screen.findByRole('button', { name: /^Groceries, / }),
    ).toHaveTextContent('8.00');
  });

  it("lands on home when removing the category's last entry", async () => {
    await addExpense(4500, 'cat_groceries', '2026-11-02');
    await addExpense(500, 'cat_transport', '2026-11-03');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(window.location.hash).toBe('#/?m=2026-11'),
    );
    expect(
      await screen.findByRole('button', { name: /^Transport, / }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Groceries, / }),
    ).not.toBeInTheDocument();
  });

  it('shows the empty home state after removing the month last entry', async () => {
    await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(
      await screen.findByText('No spending yet this month.'),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(screen.getByText('Spent').closest('.spent')).toHaveTextContent(
      '0.00',
    );
  });

  it('removes a credit-card entry the same way', async () => {
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    const entry = await ledger.addExpense({
      amountMinor: 2500,
      categoryId: 'cat_groceries',
      accountId: card.id,
      date: '2026-11-02',
    });
    const user = await openFromCategoryList(
      /25\.00 on 2026-11-02, Visa/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));
    expect(
      screen.getByRole('group', { name: 'Confirm removal' }),
    ).toHaveTextContent(/from Visa\?/);
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(window.location.hash).toBe('#/?m=2026-11'),
    );
    expect(await db.entries.get(entry.id)).toBeUndefined();
  });

  it('names the stored entry even after unsaved form changes', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '99.00');
    await selectCategory('Transport', 'Expenses', user);
    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: '2026-12-01' },
    });

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));

    const panel = screen.getByRole('group', { name: 'Confirm removal' });
    expect(panel).toHaveTextContent(
      /Remove .*45\.00 on 2026-11-02 from Checking\?/,
    );
    expect(panel).not.toHaveTextContent('99.00');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('deletes once on a rapid double Remove', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromCategoryList(
      /45\.00 on 2026-11-02, Checking/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));
    const button = screen.getByRole('button', { name: 'Remove' });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toBeDisabled();
    await waitFor(async () => {
      expect(await db.entries.get(entry.id)).toBeUndefined();
    });
    await waitFor(() =>
      expect(window.location.hash).toBe('#/?m=2026-11'),
    );
  });

  it('shows not-found without redirecting when the entry vanishes', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const url = `#/entry/${entry.id}`;
    await openFromCategoryList(/45\.00 on 2026-11-02, Checking/);

    await db.entries.delete(entry.id);

    expect(
      await screen.findByRole('heading', { name: 'Entry not found' }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe(url);
  });
});

describe('EntryEditorScreen stored categories', () => {
  it('shows and saves a stored category that is now income-only', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'income',
    });
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();

    const selected = await screen.findByRole('button', {
      name: 'Groceries, Income category',
    });
    expect(selected).toHaveAttribute('aria-pressed', 'true');

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '40.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
    expect(await db.entries.get(entry.id)).toMatchObject({
      amountMinor: 4000,
      categoryId: 'cat_groceries',
    });
  });

  it('includes the stored side-mismatched category in All categories and excludes other archived rows', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'income',
    });
    await db.categories.update('cat_fun', { archived: true });
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Correct expense' });

    await user.click(screen.getByRole('button', { name: 'All categories' }));

    const list = screen.getByRole('group', { name: 'All categories' });
    expect(
      within(list).getByRole('button', {
        name: 'Groceries, Income category',
      }),
    ).toBeInTheDocument();
    expect(
      within(list).queryByRole('button', {
        name: 'Fun, Expenses category',
      }),
    ).not.toBeInTheDocument();
  });

  it('refuses switching to another category that became side-mismatched', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Correct expense' });

    await selectCategory('Fun', 'Expenses', user);
    await ledger.updateCategory('cat_fun', {
      name: 'Fun',
      side: 'income',
    });
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByText(
        'That category is not available for this entry. Choose another.',
      ),
    ).toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toMatchObject({
      amountMinor: 4500,
      categoryId: 'cat_groceries',
    });
  });

  it('keeps an archived stored category and refuses another archived category', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    await db.categories.update('cat_groceries', { archived: true });
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();

    const selected = await screen.findByRole('button', {
      name: 'Groceries (archived), Expenses category',
    });
    expect(selected).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );

    window.location.hash = `#/entry/${entry.id}`;
    cleanup();
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Correct expense' });
    const secondUser = userEvent.setup();
    await selectCategory('Fun', 'Expenses', secondUser);
    await db.categories.update('cat_fun', { archived: true });
    await secondUser.click(
      screen.getByRole('button', { name: 'Save changes' }),
    );

    expect(
      await screen.findByText('That category is archived. Choose another.'),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.categoryId).toBe('cat_groceries');
  });

  it('shows recents for the entry kind only', async () => {
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: checking.id,
      date: '2026-11-01',
    });
    await ledger.addIncome({
      amountMinor: 100,
      categoryId: 'cat_income_salary',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-03');
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    await screen.findByRole('heading', { name: 'Correct expense' });

    const recent = screen.getByRole('group', { name: 'Recent' });
    const ids = within(recent)
      .getAllByRole('button')
      .map((button) => button.getAttribute('data-category-id'));
    expect(ids).toEqual(['cat_groceries', 'cat_fun']);
    expect(ids).not.toContain('cat_income_salary');
  });

  it('moves focus when opening, escaping, and selecting in correction', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Correct expense' });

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
    await user.click(
      within(screen.getByRole('group', { name: 'All categories' })).getByRole(
        'button',
        { name: 'Fun, Expenses category' },
      ),
    );
    expect(
      screen.getByRole('button', { name: 'Fun, Expenses category' }),
    ).toHaveFocus();
  });
});

describe('EntryEditorScreen account origins', () => {
  async function openFromAccountList(accountId: string, rowName: RegExp) {
    window.location.hash = `#/accounts/${accountId}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: rowName }),
    );
    await screen.findByRole('heading', {
      name: /^Correct (expense|income|transfer)$/,
    });
    return user;
  }

  it('saves an expense correction back to the account view', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromAccountList(
      checking.id,
      /^Expense: Groceries,/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '4.50');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByRole('heading', { name: 'Checking' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', {
        name: /^Expense: Groceries, .*4\.50 out, 2026-11-02$/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${formatAmount(-450, 'CAD', 2)} overdrawn`,
        { selector: '.account-balance' },
      ),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(450);
  });

  it('cancels an expense correction back to the account view unchanged', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromAccountList(
      checking.id,
      /^Expense: Groceries,/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '9.99');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByRole('button', {
        name: /^Expense: Groceries, .*45\.00 out, 2026-11-02$/,
      }),
    ).toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('removes the last entry and returns to the empty account view', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromAccountList(
      checking.id,
      /^Expense: Groceries,/,
    );

    await user.click(screen.getByRole('button', { name: 'Remove entry' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByText('No entries on this account yet.'),
    ).toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toBeUndefined();
  });

  it('moves an expense to another account and returns to the origin account', async () => {
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    const user = await openFromAccountList(
      checking.id,
      /^Expense: Groceries,/,
    );

    await user.click(
      screen.getByRole('button', { name: 'Savings · Savings' }),
    );
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByText('No entries on this account yet.'),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.accountId).toBe(savings.id);
  });

  it('saves and removes income from the account view', async () => {
    const entry = await ledger.addIncome({
      amountMinor: 200000,
      categoryId: 'cat_income_salary',
      accountId: checking.id,
      date: '2026-11-15',
    });
    const user = await openFromAccountList(
      checking.id,
      /^Income: Salary,/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '2500.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByRole('button', {
        name: /^Income: Salary, .*2,500\.00 in, 2026-11-15$/,
      }),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(250000);

    await user.click(
      screen.getByRole('button', { name: /^Income: Salary,/ }),
    );
    await screen.findByRole('heading', { name: 'Correct income' });
    await user.click(
      screen.getByRole('button', { name: 'Remove income' }),
    );
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByText('No entries on this account yet.'),
    ).toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toBeUndefined();
  });

  it('saves a transfer correction back to the source account', async () => {
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const entry = await ledger.addTransfer({
      amountMinor: 5000,
      accountId: checking.id,
      toAccountId: savings.id,
      date: '2026-11-10',
    });
    const user = await openFromAccountList(
      checking.id,
      /^Transfer: to Savings · Savings,/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '60.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${checking.id}`),
    );
    expect(
      await screen.findByRole('button', {
        name: /^Transfer: to Savings · Savings, .*60\.00 out, 2026-11-10$/,
      }),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(6000);
  });

  it('removes a transfer from the destination account view', async () => {
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const entry = await ledger.addTransfer({
      amountMinor: 5000,
      accountId: checking.id,
      toAccountId: savings.id,
      date: '2026-11-10',
    });
    const user = await openFromAccountList(
      savings.id,
      /^Transfer: from Checking · Checking,/,
    );

    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '60.00');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${savings.id}`),
    );
    expect(
      await screen.findByRole('button', {
        name: /^Transfer: from Checking · Checking, .*60\.00 in, 2026-11-10$/,
      }),
    ).toBeInTheDocument();
    expect((await db.entries.get(entry.id))?.amountMinor).toBe(6000);

    await user.click(
      screen.getByRole('button', {
        name: /^Transfer: from Checking · Checking,/,
      }),
    );
    await screen.findByRole('heading', { name: 'Correct transfer' });
    await user.click(
      screen.getByRole('button', { name: 'Remove transfer' }),
    );
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(`#/accounts/${savings.id}`),
    );
    expect(
      await screen.findByRole('heading', { name: 'Savings' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('No entries on this account yet.'),
    ).toBeInTheDocument();
    expect(await db.entries.get(entry.id)).toBeUndefined();
  });

  it('keeps the category fallback for a deep-linked entry at depth zero', async () => {
    const entry = await addExpense(4500, 'cat_groceries', '2026-11-02');
    window.location.hash = `#/entry/${entry.id}`;
    render(<App ledger={ledger} />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Correct expense' });

    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(window.location.hash).toBe(
        '#/category?m=2026-11&c=cat_groceries',
      ),
    );
  });
});
