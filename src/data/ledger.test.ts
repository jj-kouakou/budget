import { afterEach, describe, expect, it } from 'vitest';
import type { Account, AccountType, Category, Entry } from '../domain/types';
import { BudgetDatabase, SCHEMA_VERSION } from './db';
import {
  BACKUP_SCHEMA_VERSION,
  createBackupFile,
  parseBackupFile,
  serializeBackup,
} from '../domain/backup';
import type { BackupData } from '../domain/backup';
import {
  MAX_MONTH,
  MIN_MONTH,
  isValidLocalDate,
  todayLocalDate,
} from '../domain/calendar';
import {
  LedgerError,
  UNCATEGORIZED_CATEGORY_ID,
  UNCATEGORIZED_LABEL,
  createLedger,
} from './ledger';
import type { Ledger, AccountBalanceListItem } from './ledger';
import { SUGGESTED_CATEGORIES } from './seed';
import { entryFieldErrors } from '../app/entryFieldErrors';

const databases: BudgetDatabase[] = [];

function openDatabase(): BudgetDatabase {
  const db = new BudgetDatabase(`budget-test-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(databases.splice(0).map((db) => db.delete()));
});

describe('database schema', () => {
  it('uses schema version 1 with the declared tables and indexes', async () => {
    const db = openDatabase();
    await db.open();

    expect(SCHEMA_VERSION).toBe(1);
    expect(
      db.tables.map((table) => [
        table.name,
        Object.keys(table.schema.idxByName).sort(),
      ]),
    ).toEqual([
      ['accounts', ['createdAt']],
      ['categories', []],
      ['entries', ['date']],
      ['settings', []],
    ]);
  });
});

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 'acct-1',
    name: 'Checking',
    type: 'checking',
    createdAt: '2026-11-01T12:00:00.000Z',
    ...overrides,
  };
}

function balanceRow(
  rows: AccountBalanceListItem[],
  id: string,
): AccountBalanceListItem {
  const row = rows.find((candidate) => candidate.id === id);
  if (!row) {
    throw new Error(`Missing balance row for ${id}`);
  }
  return row;
}

describe('initialize', () => {
  it('seeds CAD settings and thirteen suggested categories', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);

    await ledger.initialize();

    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
    });
    const categories = await db.categories.toArray();
    expect(categories).toHaveLength(13);
    const byId = (left: { id: string }, right: { id: string }) =>
      left.id.localeCompare(right.id);
    expect(
      categories
        .sort(byId)
        .map((category) => [category.id, category.name, category.side]),
    ).toEqual(
      [...SUGGESTED_CATEGORIES]
        .sort(byId)
        .map((category) => [category.id, category.name, category.side]),
    );
    expect(categories.every((category) => category.archived === false)).toBe(
      true,
    );
    expect(categories.every((category) => category.side !== 'both')).toBe(
      true,
    );
  });

  it('leaves accounts empty', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);

    await ledger.initialize();

    expect(await db.accounts.count()).toBe(0);
  });

  it('is idempotent and never overwrites existing rows', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.settings.update('app', { lastAccountId: 'acct-1' });
    await db.categories.update('cat_groceries', {
      name: 'Food',
      archived: true,
    });

    await ledger.initialize();

    expect(await db.categories.count()).toBe(13);
    expect(await db.categories.get('cat_groceries')).toEqual({
      id: 'cat_groceries',
      name: 'Food',
      side: 'expense', archived: true,
    });
    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
      lastAccountId: 'acct-1',
    });
  });
});

describe('accounts', () => {
  it('adds a trimmed account without writing an entry', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    const account = await ledger.addAccount({
      name: '  Checking  ',
      type: 'checking',
    });

    expect(account.name).toBe('Checking');
    expect(account.type).toBe('checking');
    expect(account.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(new Date(account.createdAt).toISOString()).toBe(account.createdAt);
    expect(await db.entries.count()).toBe(0);
    expect(await db.accounts.get(account.id)).toEqual(account);
  });

  it.each(['', '   ', 'a'.repeat(61)])(
    'rejects an invalid name %j',
    async (name) => {
      const db = openDatabase();
      const ledger = createLedger(db);
      await ledger.initialize();

      const error = await ledger
        .addAccount({ name, type: 'checking' })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-name' });
    },
  );

  it('accepts a 60-character name', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    const account = await ledger.addAccount({
      name: 'a'.repeat(60),
      type: 'savings',
    });

    expect(account.name).toHaveLength(60);
  });

  it('rejects an invalid account type', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    const error = await ledger
      .addAccount({ name: 'Card', type: 'cash' as 'credit' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'invalid-account-type' });
  });

  it('allows duplicate account names', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    await ledger.addAccount({ name: 'Visa', type: 'credit' });
    await ledger.addAccount({ name: 'Visa', type: 'credit' });

    expect(await db.accounts.count()).toBe(2);
  });

  it('lists accounts by createdAt then id', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.accounts.bulkAdd([
      makeAccount({
        id: 'acct-b',
        createdAt: '2026-11-01T12:00:00.000Z',
      }),
      makeAccount({
        id: 'acct-a',
        createdAt: '2026-11-01T12:00:00.000Z',
      }),
      makeAccount({
        id: 'acct-earlier',
        createdAt: '2026-10-01T12:00:00.000Z',
      }),
    ]);

    expect((await ledger.listAccounts()).map((account) => account.id)).toEqual([
      'acct-earlier',
      'acct-a',
      'acct-b',
    ]);
  });

  it('renames an account and leaves existing entries referencing it', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.accounts.add(makeAccount());
    await db.entries.add({
      id: 'entry-1',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 1234,
      accountId: 'acct-1',
      categoryId: 'cat_groceries',
    });

    await ledger.renameAccount('acct-1', '  Chequing  ');

    expect(await db.accounts.get('acct-1')).toEqual(
      makeAccount({ name: 'Chequing' }),
    );
    expect(await db.entries.get('entry-1')).toEqual({
      id: 'entry-1',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 1234,
      accountId: 'acct-1',
      categoryId: 'cat_groceries',
    });
  });

  it('rejects an empty rename', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.accounts.add(makeAccount());

    const error = await ledger
      .renameAccount('acct-1', '   ')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'invalid-name' });
  });

  it('rejects renaming an unknown account', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    const error = await ledger
      .renameAccount('missing', 'Name')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-account' });
  });
});

describe('category writes', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    return { db, ledger };
  }

  it('adds a trimmed active category and lists the stored row', async () => {
    const { ledger } = await setup();

    const category = await ledger.addCategory({ name: '  Coffee  ', side: 'expense' });

    expect(category).toMatchObject({ name: 'Coffee', archived: false });
    expect(category.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(await ledger.listCategories()).toContainEqual(category);
  });

  it.each(['', '   ', 'a'.repeat(61)])(
    'rejects an invalid category name %j',
    async (name) => {
      const { ledger } = await setup();

      const error = await ledger
        .addCategory({ name: name, side: 'expense' })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-name' });
    },
  );

  it('accepts a 60-character category name', async () => {
    const { ledger } = await setup();

    const category = await ledger.addCategory({ name: 'a'.repeat(60), side: 'expense' });

    expect(category.name).toHaveLength(60);
  });

  it('refuses a duplicate name ignoring case and spaces, naming the stored category', async () => {
    const { db, ledger } = await setup();

    const error = await ledger
      .addCategory({ name: ' groceries ', side: 'expense' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({
      code: 'duplicate-category-name',
      existingCategoryName: 'Groceries',
    });
    expect(await db.categories.count()).toBe(13);
  });

  it('refuses a duplicate name held by an archived category', async () => {
    const { db, ledger } = await setup();
    await db.categories.update('cat_groceries', { archived: true });

    const error = await ledger
      .addCategory({ name: 'GROCERIES', side: 'expense' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({
      code: 'duplicate-category-name',
      existingCategoryName: 'Groceries',
    });
  });

  it('renames a category, trimming the name', async () => {
    const { db, ledger } = await setup();

    await ledger.updateCategory('cat_groceries', { name: '  Food  ', side: 'expense' });

    expect(await db.categories.get('cat_groceries')).toEqual({
      id: 'cat_groceries',
      name: 'Food',
      side: 'expense', archived: false,
    });
  });

  it('allows renaming a category to its own name with different capitalisation', async () => {
    const { db, ledger } = await setup();

    await ledger.updateCategory('cat_groceries', { name: 'GROCERIES', side: 'expense' });

    expect((await db.categories.get('cat_groceries'))?.name).toBe('GROCERIES');
  });

  it('refuses renaming to another category name', async () => {
    const { db, ledger } = await setup();

    const error = await ledger
      .updateCategory('cat_groceries', { name: 'Transport', side: 'expense' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({
      code: 'duplicate-category-name',
      existingCategoryName: 'Transport',
    });
    expect((await db.categories.get('cat_groceries'))?.name).toBe('Groceries');
  });

  it('refuses renaming an unknown category', async () => {
    const { ledger } = await setup();

    const error = await ledger
      .updateCategory('cat_missing', { name: 'Food', side: 'expense' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-category' });
  });

  it('propagates a rename to a past month without changing totals or entries', async () => {
    const { db, ledger } = await setup();
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-10-14',
    });

    await ledger.updateCategory('cat_groceries', { name: 'Food', side: 'expense' });

    expect(await db.entries.get(entry.id)).toEqual(entry);
    const summary = await ledger.monthSummary('2026-10');
    expect(summary.totalMinor).toBe(1234);
    expect(summary.rows).toEqual([
      {
        categoryId: 'cat_groceries',
        name: 'Food',
        amountMinor: 1234,
        previousAmountMinor: 0,
      },
    ]);
    const entries = await ledger.categoryEntries('2026-10', 'cat_groceries');
    expect(entries.categoryName).toBe('Food');
    expect(entries.totalMinor).toBe(1234);
  });

  it('archives and unarchives idempotently', async () => {
    const { db, ledger } = await setup();

    await ledger.setCategoryArchived('cat_fun', true);
    expect((await db.categories.get('cat_fun'))?.archived).toBe(true);

    await ledger.setCategoryArchived('cat_fun', true);
    expect(await db.categories.get('cat_fun')).toEqual({
      id: 'cat_fun',
      name: 'Fun',
      side: 'expense', archived: true,
    });

    await ledger.setCategoryArchived('cat_fun', false);
    expect((await db.categories.get('cat_fun'))?.archived).toBe(false);
  });

  it('allows archiving every seed category', async () => {
    const { ledger } = await setup();

    for (const category of await ledger.listCategories()) {
      await ledger.setCategoryArchived(category.id, true);
    }

    expect(
      (await ledger.listCategories()).every((category) => category.archived),
    ).toBe(true);
  });

  it('refuses archiving an unknown category', async () => {
    const { ledger } = await setup();

    const error = await ledger
      .setCategoryArchived('cat_missing', true)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-category' });
  });

  it('round-trips added, renamed, and archived categories through backup data', async () => {
    const { ledger } = await setup();
    const older = await ledger.readBackupData();

    await ledger.addCategory({ name: 'Coffee', side: 'expense' });
    await ledger.updateCategory('cat_groceries', { name: 'Dining', side: 'expense' });
    await ledger.setCategoryArchived('cat_fun', true);
    const newer = await ledger.readBackupData();

    const secondDb = openDatabase();
    const second = createLedger(secondDb);
    await second.initialize();

    await second.restoreBackup(newer);
    const restored = await second.listCategories();
    const byId = (left: { id: string }, right: { id: string }) =>
      left.id.localeCompare(right.id);
    expect([...restored].sort(byId)).toEqual([...newer.categories].sort(byId));
    expect(restored.some((category) => category.name === 'Coffee')).toBe(true);
    expect(
      restored.find((category) => category.id === 'cat_groceries'),
    ).toMatchObject({ name: 'Dining', archived: false });
    expect(
      restored.find((category) => category.id === 'cat_fun'),
    ).toMatchObject({ archived: true });

    await second.restoreBackup(older);
    const restoredOlder = await second.listCategories();
    expect(restoredOlder.some((category) => category.name === 'Coffee')).toBe(
      false,
    );
    expect(
      restoredOlder.find((category) => category.id === 'cat_groceries')?.name,
    ).toBe('Groceries');
    expect(
      restoredOlder.find((category) => category.id === 'cat_fun')?.archived,
    ).toBe(false);
    expect([...restoredOlder].sort(byId)).toEqual(
      [...older.categories].sort(byId),
    );
  });

  it('adds an expense category with a positive monthly target', async () => {
    const { ledger } = await setup();

    const category = await ledger.addCategory({
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: 7500,
    });

    expect(category.monthlyTargetMinor).toBe(7500);
    expect(
      (await ledger.listCategories()).find((row) => row.id === category.id),
    ).toMatchObject({ monthlyTargetMinor: 7500 });
  });

  it('adds a both category with a target and omits the property when absent', async () => {
    const { db, ledger } = await setup();

    const withTarget = await ledger.addCategory({
      name: 'Shared',
      side: 'both',
      monthlyTargetMinor: 12000,
    });
    const withoutTarget = await ledger.addCategory({
      name: 'Coffee',
      side: 'expense',
    });

    expect(withTarget.monthlyTargetMinor).toBe(12000);
    expect('monthlyTargetMinor' in withoutTarget).toBe(false);
    expect('monthlyTargetMinor' in (await db.categories.get(withoutTarget.id))!).toBe(
      false,
    );
  });

  it('rejects a target on an income-only category', async () => {
    const { db, ledger } = await setup();

    const error = await ledger
      .addCategory({
        name: 'Bonus',
        side: 'income',
        monthlyTargetMinor: 50000,
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'category-target-not-allowed' });
    expect(await db.categories.count()).toBe(13);
  });

  it.each([
    0,
    -100,
    12.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])('rejects invalid target %s', async (monthlyTargetMinor) => {
    const { db, ledger } = await setup();

    const error = await ledger
      .addCategory({
        name: 'Coffee',
        side: 'expense',
        monthlyTargetMinor,
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'invalid-category-target' });
    expect(await db.categories.count()).toBe(13);
  });

  it('sets, preserves, and clears a target through updateCategory', async () => {
    const { db, ledger } = await setup();
    const category = await ledger.addCategory({
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: 10000,
    });

    await ledger.updateCategory(category.id, {
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: 25000,
    });
    expect((await db.categories.get(category.id))?.monthlyTargetMinor).toBe(
      25000,
    );

    await ledger.updateCategory(category.id, {
      name: 'Coffee',
      side: 'expense',
    });
    expect((await db.categories.get(category.id))?.monthlyTargetMinor).toBe(
      25000,
    );

    await ledger.updateCategory(category.id, {
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: null,
    });
    const cleared = await db.categories.get(category.id);
    expect(cleared).toBeDefined();
    expect('monthlyTargetMinor' in cleared!).toBe(false);
  });

  it('preserves a hidden target across side changes and name-only income edits', async () => {
    const { db, ledger } = await setup();
    const category = await ledger.addCategory({
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: 10000,
    });

    await ledger.updateCategory(category.id, {
      name: 'Coffee',
      side: 'income',
    });
    expect(await db.categories.get(category.id)).toMatchObject({
      side: 'income',
      monthlyTargetMinor: 10000,
    });

    await ledger.updateCategory(category.id, {
      name: 'Coffee money',
      side: 'income',
    });
    expect(await db.categories.get(category.id)).toMatchObject({
      name: 'Coffee money',
      side: 'income',
      monthlyTargetMinor: 10000,
    });

    await ledger.updateCategory(category.id, {
      name: 'Coffee money',
      side: 'expense',
    });
    expect(await db.categories.get(category.id)).toMatchObject({
      side: 'expense',
      monthlyTargetMinor: 10000,
    });
  });

  it('rejects an explicit target on an income update and clears a hidden target with null', async () => {
    const { db, ledger } = await setup();
    const category = await ledger.addCategory({
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: 10000,
    });
    await ledger.updateCategory(category.id, {
      name: 'Coffee',
      side: 'income',
    });

    const error = await ledger
      .updateCategory(category.id, {
        name: 'Coffee',
        side: 'income',
        monthlyTargetMinor: 20000,
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'category-target-not-allowed' });
    expect((await db.categories.get(category.id))?.monthlyTargetMinor).toBe(
      10000,
    );

    await ledger.updateCategory(category.id, {
      name: 'Coffee',
      side: 'income',
      monthlyTargetMinor: null,
    });
    const cleared = await db.categories.get(category.id);
    expect('monthlyTargetMinor' in cleared!).toBe(false);
  });

  it('preserves a target through archive and unarchive', async () => {
    const { db, ledger } = await setup();
    const category = await ledger.addCategory({
      name: 'Coffee',
      side: 'expense',
      monthlyTargetMinor: 10000,
    });

    await ledger.setCategoryArchived(category.id, true);
    expect(await db.categories.get(category.id)).toMatchObject({
      archived: true,
      monthlyTargetMinor: 10000,
    });

    await ledger.setCategoryArchived(category.id, false);
    expect(await db.categories.get(category.id)).toMatchObject({
      archived: false,
      monthlyTargetMinor: 10000,
    });
  });
});

describe('addExpense', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, account };
  }

  it('writes one expense and remembers the account', async () => {
    const { db, ledger, account } = await setup();

    const entry = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });

    expect(entry).toMatchObject({
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 1234,
      accountId: account.id,
      categoryId: 'cat_groceries',
    });
    expect(entry).not.toHaveProperty('toAccountId');
    expect(await db.entries.get(entry.id)).toEqual(entry);
    expect((await db.settings.get('app'))?.lastAccountId).toBe(account.id);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects amount %s',
    async (amountMinor) => {
      const { db, ledger, account } = await setup();

      const error = await ledger
        .addExpense({
          amountMinor,
          categoryId: 'cat_groceries',
          accountId: account.id,
          date: '2026-11-02',
        })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-amount' });
      expect(await db.entries.count()).toBe(0);
    },
  );

  it('rejects an invalid date', async () => {
    const { db, ledger, account } = await setup();

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'cat_groceries',
        accountId: account.id,
        date: '2026-02-30',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'invalid-date' });
    expect(await db.entries.count()).toBe(0);
  });

  it('rejects an unknown account', async () => {
    const { db, ledger } = await setup();

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'cat_groceries',
        accountId: 'missing',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-account' });
    expect(await db.entries.count()).toBe(0);
  });

  it('rejects an unknown category', async () => {
    const { db, ledger, account } = await setup();

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'missing',
        accountId: account.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-category' });
    expect(await db.entries.count()).toBe(0);
  });

  it('reports invalid amount before an unknown account', async () => {
    const { ledger } = await setup();

    const error = await ledger
      .addExpense({
        amountMinor: 0,
        categoryId: 'cat_groceries',
        accountId: 'missing',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'invalid-amount' });
  });

  it('rejects an archived category and writes nothing', async () => {
    const { db, ledger, account } = await setup();
    await db.categories.update('cat_groceries', { archived: true });

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'cat_groceries',
        accountId: account.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'archived-category' });
    expect(await db.entries.count()).toBe(0);
  });

  it('reports a missing category as unknown, not archived', async () => {
    const { ledger, account } = await setup();

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'cat_missing',
        accountId: account.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-category' });
  });

  it('aborts when settings are missing', async () => {
    const { db, ledger, account } = await setup();
    await db.settings.delete('app');

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'cat_groceries',
        accountId: account.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ message: 'Ledger not initialized' });
    expect(await db.entries.count()).toBe(0);
  });
});

describe('monthSummary', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('groups expenses by category across accounts, including credit', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1200,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 800,
      categoryId: 'cat_groceries',
      accountId: card.id,
      date: '2026-11-03',
    });
    await ledger.addExpense({
      amountMinor: 500,
      categoryId: 'cat_transport',
      accountId: card.id,
      date: '2026-11-04',
    });

    const summary = await ledger.monthSummary('2026-11');

    expect(summary).toEqual({
      month: '2026-11',
      totalMinor: 2500,
      previousMonth: '2026-10',
      previousMonthHasSpending: false,
      rows: [
        {
          categoryId: 'cat_groceries',
          name: 'Groceries',
          amountMinor: 2000,
          previousAmountMinor: 0,
        },
        {
          categoryId: 'cat_transport',
          name: 'Transport',
          amountMinor: 500,
          previousAmountMinor: 0,
        },
      ],
    });
  });

  it('sorts by amount, then name, then category id', async () => {
    const { db, ledger, checking } = await setup();
    await db.categories.bulkAdd([
      { id: 'cat_z_same', name: 'Same', side: 'expense', archived: false },
      { id: 'cat_a_same', name: 'Same', side: 'expense', archived: false },
    ]);
    await db.entries.bulkAdd([
      {
        id: 'entry-groceries',
        kind: 'expense',
        date: '2026-11-01',
        amountMinor: 500,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-health',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: checking.id,
        categoryId: 'cat_health',
      },
      {
        id: 'entry-same-z',
        kind: 'expense',
        date: '2026-11-03',
        amountMinor: 500,
        accountId: checking.id,
        categoryId: 'cat_z_same',
      },
      {
        id: 'entry-same-a',
        kind: 'expense',
        date: '2026-11-04',
        amountMinor: 500,
        accountId: checking.id,
        categoryId: 'cat_a_same',
      },
      {
        id: 'entry-big',
        kind: 'expense',
        date: '2026-11-05',
        amountMinor: 900,
        accountId: checking.id,
        categoryId: 'cat_fun',
      },
    ]);

    const summary = await ledger.monthSummary('2026-11');

    expect(summary.rows.map((row) => row.categoryId)).toEqual([
      'cat_fun',
      'cat_groceries',
      'cat_health',
      'cat_a_same',
      'cat_z_same',
    ]);
    expect(summary.rows.reduce((sum, row) => sum + row.amountMinor, 0)).toBe(
      summary.totalMinor,
    );
  });

  it('excludes other months and puts backdated entries in their month', async () => {
    const { ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-10-31',
    });
    await ledger.addExpense({
      amountMinor: 2000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-01',
    });

    expect((await ledger.monthSummary('2026-10')).totalMinor).toBe(1000);
    expect((await ledger.monthSummary('2026-11')).totalMinor).toBe(2000);
  });

  it('returns an empty summary for a month with no spending', async () => {
    const { ledger } = await setup();

    expect(await ledger.monthSummary('2026-11')).toEqual({
      month: '2026-11',
      totalMinor: 0,
      previousMonth: '2026-10',
      previousMonthHasSpending: false,
      rows: [],
    });
  });

  it('keeps a missing category as an Uncategorized row', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'entry-missing-category',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 750,
      accountId: checking.id,
      categoryId: 'cat_missing',
    });

    expect(await ledger.monthSummary('2026-11')).toEqual({
      month: '2026-11',
      totalMinor: 750,
      previousMonth: '2026-10',
      previousMonthHasSpending: false,
      rows: [
        {
          categoryId: 'cat_missing',
          name: 'Uncategorized',
          amountMinor: 750,
          previousAmountMinor: 0,
        },
      ],
    });
  });

  it('ignores non-expense kinds', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'entry-income',
        kind: 'income',
        date: '2026-11-01',
        amountMinor: 1000,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
      {
        id: 'entry-transfer',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 2000,
        accountId: checking.id,
        toAccountId: checking.id,
      },
      {
        id: 'entry-opening',
        kind: 'opening',
        date: '2026-11-03',
        amountMinor: -3000,
        accountId: checking.id,
      },
      {
        id: 'entry-expense',
        kind: 'expense',
        date: '2026-11-04',
        amountMinor: 400,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
    ]);

    const summary = await ledger.monthSummary('2026-11');

    expect(summary.totalMinor).toBe(400);
    expect(summary.rows).toEqual([
      {
        categoryId: 'cat_other',
        name: 'Other',
        amountMinor: 400,
        previousAmountMinor: 0,
      },
    ]);
  });

  it('throws RangeError for a malformed month', async () => {
    const { ledger } = await setup();

    await expect(ledger.monthSummary('2026-13')).rejects.toThrow(RangeError);
  });

  describe('comparison', () => {
    it('returns both months for categories with spending in either', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 1500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-10-05',
      });
      await ledger.addExpense({
        amountMinor: 300,
        categoryId: 'cat_health',
        accountId: checking.id,
        date: '2026-10-06',
      });
      await ledger.addExpense({
        amountMinor: 1200,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-02',
      });
      await ledger.addExpense({
        amountMinor: 800,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-03',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_transport',
        accountId: checking.id,
        date: '2026-11-04',
      });

      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 2500,
        previousMonth: '2026-10',
        previousMonthHasSpending: true,
        rows: [
          {
            categoryId: 'cat_groceries',
            name: 'Groceries',
            amountMinor: 2000,
            previousAmountMinor: 1500,
          },
          {
            categoryId: 'cat_transport',
            name: 'Transport',
            amountMinor: 500,
            previousAmountMinor: 0,
          },
          {
            categoryId: 'cat_health',
            name: 'Health',
            amountMinor: 0,
            previousAmountMinor: 300,
          },
        ],
      });
    });

    it('zero-fills the previous amount when only the current month has spending', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-02',
      });
      await ledger.addExpense({
        amountMinor: 300,
        categoryId: 'cat_transport',
        accountId: checking.id,
        date: '2026-11-03',
      });

      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 800,
        previousMonth: '2026-10',
        previousMonthHasSpending: false,
        rows: [
          {
            categoryId: 'cat_groceries',
            name: 'Groceries',
            amountMinor: 500,
            previousAmountMinor: 0,
          },
          {
            categoryId: 'cat_transport',
            name: 'Transport',
            amountMinor: 300,
            previousAmountMinor: 0,
          },
        ],
      });
    });

    it('zero-fills the current amount when only the previous month has spending', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 1000,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-10-05',
      });
      await ledger.addExpense({
        amountMinor: 300,
        categoryId: 'cat_health',
        accountId: checking.id,
        date: '2026-10-06',
      });

      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 0,
        previousMonth: '2026-10',
        previousMonthHasSpending: true,
        rows: [
          {
            categoryId: 'cat_groceries',
            name: 'Groceries',
            amountMinor: 0,
            previousAmountMinor: 1000,
          },
          {
            categoryId: 'cat_health',
            name: 'Health',
            amountMinor: 0,
            previousAmountMinor: 300,
          },
        ],
      });
    });

    it('returns no rows when neither month has spending', async () => {
      const { ledger } = await setup();

      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 0,
        previousMonth: '2026-10',
        previousMonthHasSpending: false,
        rows: [],
      });
    });

    it('orders current rows first, then previous-only rows, with name and id tie-breaks', async () => {
      const { db, ledger, checking } = await setup();
      await db.categories.bulkAdd([
        { id: 'cat_a_same_current', name: 'Same current', side: 'expense', archived: false },
        { id: 'cat_z_same_current', name: 'Same current', side: 'expense', archived: false },
        { id: 'cat_a_same_prev', name: 'Same prev', side: 'expense', archived: false },
        { id: 'cat_z_same_prev', name: 'Same prev', side: 'expense', archived: false },
      ]);
      await ledger.addExpense({
        amountMinor: 900,
        categoryId: 'cat_fun',
        accountId: checking.id,
        date: '2026-11-01',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-02',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_health',
        accountId: checking.id,
        date: '2026-11-03',
      });
      await ledger.addExpense({
        amountMinor: 200,
        categoryId: 'cat_z_same_current',
        accountId: checking.id,
        date: '2026-11-04',
      });
      await ledger.addExpense({
        amountMinor: 200,
        categoryId: 'cat_a_same_current',
        accountId: checking.id,
        date: '2026-11-05',
      });
      await ledger.addExpense({
        amountMinor: 50,
        categoryId: 'cat_fun',
        accountId: checking.id,
        date: '2026-10-01',
      });
      await ledger.addExpense({
        amountMinor: 700,
        categoryId: 'cat_housing',
        accountId: checking.id,
        date: '2026-10-02',
      });
      await ledger.addExpense({
        amountMinor: 400,
        categoryId: 'cat_transport',
        accountId: checking.id,
        date: '2026-10-03',
      });
      await ledger.addExpense({
        amountMinor: 400,
        categoryId: 'cat_bills',
        accountId: checking.id,
        date: '2026-10-04',
      });
      await ledger.addExpense({
        amountMinor: 100,
        categoryId: 'cat_z_same_prev',
        accountId: checking.id,
        date: '2026-10-05',
      });
      await ledger.addExpense({
        amountMinor: 100,
        categoryId: 'cat_a_same_prev',
        accountId: checking.id,
        date: '2026-10-06',
      });

      const summary = await ledger.monthSummary('2026-11');

      expect(summary.rows.map((row) => row.categoryId)).toEqual([
        'cat_fun',
        'cat_groceries',
        'cat_health',
        'cat_a_same_current',
        'cat_z_same_current',
        'cat_housing',
        'cat_bills',
        'cat_transport',
        'cat_a_same_prev',
        'cat_z_same_prev',
      ]);
      expect(summary.rows[5]?.previousAmountMinor).toBe(700);
      expect(summary.rows[9]?.previousAmountMinor).toBe(100);
    });

    it('compares January with the previous December', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 800,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-12-05',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2027-01-05',
      });

      expect(await ledger.monthSummary('2027-01')).toEqual({
        month: '2027-01',
        totalMinor: 500,
        previousMonth: '2026-12',
        previousMonthHasSpending: true,
        rows: [
          {
            categoryId: 'cat_groceries',
            name: 'Groceries',
            amountMinor: 500,
            previousAmountMinor: 800,
          },
        ],
      });
    });

    it('returns a null predecessor at the lower bound and a real one at the upper bound', async () => {
      const { ledger } = await setup();

      expect(await ledger.monthSummary(MIN_MONTH)).toEqual({
        month: MIN_MONTH,
        totalMinor: 0,
        previousMonth: null,
        previousMonthHasSpending: false,
        rows: [],
      });

      const upper = await ledger.monthSummary(MAX_MONTH);
      expect(upper.previousMonth).toBe('9999-11');
      expect(upper.previousMonthHasSpending).toBe(false);
    });

    it('keeps totalMinor as the sum of current amounts only', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 300,
        categoryId: 'cat_health',
        accountId: checking.id,
        date: '2026-10-05',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-05',
      });

      const summary = await ledger.monthSummary('2026-11');

      expect(summary.totalMinor).toBe(500);
      expect(summary.totalMinor).toBe(
        summary.rows.reduce((sum, row) => sum + row.amountMinor, 0),
      );
      expect(summary.rows.find((row) => row.categoryId === 'cat_health')).toEqual(
        {
          categoryId: 'cat_health',
          name: 'Health',
          amountMinor: 0,
          previousAmountMinor: 300,
        },
      );
    });

    it('ignores non-expense kinds in both months and an income-only predecessor', async () => {
      const { db, ledger, checking } = await setup();
      await db.entries.bulkAdd([
        {
          id: 'oct-income',
          kind: 'income',
          date: '2026-10-01',
          amountMinor: 2000,
          accountId: checking.id,
          categoryId: 'cat_other',
        },
        {
          id: 'oct-transfer',
          kind: 'transfer',
          date: '2026-10-02',
          amountMinor: 500,
          accountId: checking.id,
          toAccountId: checking.id,
        },
        {
          id: 'oct-opening',
          kind: 'opening',
          date: '2026-10-03',
          amountMinor: -3000,
          accountId: checking.id,
        },
        {
          id: 'nov-income',
          kind: 'income',
          date: '2026-11-01',
          amountMinor: 1000,
          accountId: checking.id,
          categoryId: 'cat_other',
        },
        {
          id: 'nov-transfer',
          kind: 'transfer',
          date: '2026-11-02',
          amountMinor: 500,
          accountId: checking.id,
          toAccountId: checking.id,
        },
        {
          id: 'nov-opening',
          kind: 'opening',
          date: '2026-11-03',
          amountMinor: -3000,
          accountId: checking.id,
        },
        {
          id: 'nov-expense',
          kind: 'expense',
          date: '2026-11-04',
          amountMinor: 400,
          accountId: checking.id,
          categoryId: 'cat_groceries',
        },
      ]);

      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 400,
        previousMonth: '2026-10',
        previousMonthHasSpending: false,
        rows: [
          {
            categoryId: 'cat_groceries',
            name: 'Groceries',
            amountMinor: 400,
            previousAmountMinor: 0,
          },
        ],
      });
      expect(await ledger.monthSummary('2026-10')).toEqual({
        month: '2026-10',
        totalMinor: 0,
        previousMonth: '2026-09',
        previousMonthHasSpending: false,
        rows: [],
      });
    });

    it('keeps a missing category id and the sentinel as distinct rows', async () => {
      const { db, ledger, checking } = await setup();
      await db.entries.bulkAdd([
        {
          id: 'nov-missing-category',
          kind: 'expense',
          date: '2026-11-02',
          amountMinor: 750,
          accountId: checking.id,
          categoryId: 'cat_missing',
        },
        {
          id: 'nov-no-category',
          kind: 'expense',
          date: '2026-11-03',
          amountMinor: 250,
          accountId: checking.id,
        },
      ]);

      expect((await ledger.monthSummary('2026-11')).rows).toEqual([
        {
          categoryId: 'cat_missing',
          name: UNCATEGORIZED_LABEL,
          amountMinor: 750,
          previousAmountMinor: 0,
        },
        {
          categoryId: UNCATEGORIZED_CATEGORY_ID,
          name: UNCATEGORIZED_LABEL,
          amountMinor: 250,
          previousAmountMinor: 0,
        },
      ]);
    });

    it('shows a renamed category in both columns and keeps an archived one', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 1000,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-10-05',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-05',
      });

      await ledger.updateCategory('cat_groceries', { name: 'Food', side: 'expense' });

      expect((await ledger.monthSummary('2026-11')).rows).toEqual([
        {
          categoryId: 'cat_groceries',
          name: 'Food',
          amountMinor: 500,
          previousAmountMinor: 1000,
        },
      ]);
      expect((await ledger.monthSummary('2026-10')).rows).toEqual([
        {
          categoryId: 'cat_groceries',
          name: 'Food',
          amountMinor: 1000,
          previousAmountMinor: 0,
        },
      ]);

      await ledger.setCategoryArchived('cat_groceries', true);

      expect((await ledger.monthSummary('2026-11')).rows).toEqual([
        {
          categoryId: 'cat_groceries',
          name: 'Food',
          amountMinor: 500,
          previousAmountMinor: 1000,
        },
      ]);
      expect((await ledger.monthSummary('2026-10')).rows).toEqual([
        {
          categoryId: 'cat_groceries',
          name: 'Food',
          amountMinor: 1000,
          previousAmountMinor: 0,
        },
      ]);
    });

    it('reflects corrections and removals in both months', async () => {
      const { ledger, checking } = await setup();
      const entry = await ledger.addExpense({
        amountMinor: 1000,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-02',
      });

      await ledger.updateExpense(entry.id, {
        amountMinor: 700,
        categoryId: 'cat_transport',
        accountId: checking.id,
        date: '2026-10-15',
      });

      expect(await ledger.monthSummary('2026-10')).toEqual({
        month: '2026-10',
        totalMinor: 700,
        previousMonth: '2026-09',
        previousMonthHasSpending: false,
        rows: [
          {
            categoryId: 'cat_transport',
            name: 'Transport',
            amountMinor: 700,
            previousAmountMinor: 0,
          },
        ],
      });
      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 0,
        previousMonth: '2026-10',
        previousMonthHasSpending: true,
        rows: [
          {
            categoryId: 'cat_transport',
            name: 'Transport',
            amountMinor: 0,
            previousAmountMinor: 700,
          },
        ],
      });

      await ledger.updateExpense(entry.id, {
        amountMinor: 700,
        categoryId: 'cat_fun',
        accountId: checking.id,
        date: '2026-10-15',
      });

      expect((await ledger.monthSummary('2026-10')).rows).toEqual([
        {
          categoryId: 'cat_fun',
          name: 'Fun',
          amountMinor: 700,
          previousAmountMinor: 0,
        },
      ]);
      expect((await ledger.monthSummary('2026-11')).rows).toEqual([
        {
          categoryId: 'cat_fun',
          name: 'Fun',
          amountMinor: 0,
          previousAmountMinor: 700,
        },
      ]);

      await ledger.deleteExpense(entry.id);

      expect(await ledger.monthSummary('2026-10')).toEqual({
        month: '2026-10',
        totalMinor: 0,
        previousMonth: '2026-09',
        previousMonthHasSpending: false,
        rows: [],
      });
      expect(await ledger.monthSummary('2026-11')).toEqual({
        month: '2026-11',
        totalMinor: 0,
        previousMonth: '2026-10',
        previousMonthHasSpending: false,
        rows: [],
      });
    });

    it('agrees with categoryEntries for current and previous-only rows', async () => {
      const { ledger, checking } = await setup();
      await ledger.addExpense({
        amountMinor: 1000,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-10-05',
      });
      await ledger.addExpense({
        amountMinor: 300,
        categoryId: 'cat_health',
        accountId: checking.id,
        date: '2026-10-06',
      });
      await ledger.addExpense({
        amountMinor: 500,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-05',
      });

      const summary = await ledger.monthSummary('2026-11');
      for (const row of summary.rows) {
        const list = await ledger.categoryEntries('2026-11', row.categoryId);
        expect(list.totalMinor).toBe(row.amountMinor);
      }

      const previousOnly = await ledger.categoryEntries(
        '2026-11',
        'cat_health',
      );
      expect(previousOnly.totalMinor).toBe(0);
      expect(previousOnly.rows).toEqual([]);
    });

    describe('targets', () => {
      it('attaches target progress for active expense and both categories and counts expenses only', async () => {
        const { ledger, checking } = await setup();
        await ledger.updateCategory('cat_groceries', {
          name: 'Groceries',
          side: 'expense',
          monthlyTargetMinor: 50000,
        });
        const shared = await ledger.addCategory({
          name: 'Shared',
          side: 'both',
          monthlyTargetMinor: 10000,
        });
        await ledger.addExpense({
          amountMinor: 42000,
          categoryId: 'cat_groceries',
          accountId: checking.id,
          date: '2026-11-02',
        });
        await ledger.addExpense({
          amountMinor: 7000,
          categoryId: shared.id,
          accountId: checking.id,
          date: '2026-11-03',
        });
        await ledger.addIncome({
          amountMinor: 3000,
          categoryId: shared.id,
          accountId: checking.id,
          date: '2026-11-04',
        });

        const summary = await ledger.monthSummary('2026-11');

        expect(summary.totalMinor).toBe(49000);
        expect(
          summary.rows.find((row) => row.categoryId === 'cat_groceries'),
        ).toEqual({
          categoryId: 'cat_groceries',
          name: 'Groceries',
          amountMinor: 42000,
          previousAmountMinor: 0,
          target: { targetMinor: 50000, remainingMinor: 8000 },
        });
        expect(
          summary.rows.find((row) => row.categoryId === shared.id),
        ).toEqual({
          categoryId: shared.id,
          name: 'Shared',
          amountMinor: 7000,
          previousAmountMinor: 0,
          target: { targetMinor: 10000, remainingMinor: 3000 },
        });
      });

      it('includes targeted zero-spend categories and omits untargeted zero rows', async () => {
        const { ledger } = await setup();
        await ledger.updateCategory('cat_groceries', {
          name: 'Groceries',
          side: 'expense',
          monthlyTargetMinor: 50000,
        });

        const summary = await ledger.monthSummary('2026-11');

        expect(summary.totalMinor).toBe(0);
        expect(summary.previousMonthHasSpending).toBe(false);
        expect(summary.rows).toEqual([
          {
            categoryId: 'cat_groceries',
            name: 'Groceries',
            amountMinor: 0,
            previousAmountMinor: 0,
            target: { targetMinor: 50000, remainingMinor: 50000 },
          },
        ]);
      });

      it('omits targets for archived and income-only categories with history', async () => {
        const { ledger, checking } = await setup();
        await ledger.updateCategory('cat_groceries', {
          name: 'Groceries',
          side: 'expense',
          monthlyTargetMinor: 50000,
        });
        await ledger.addExpense({
          amountMinor: 1000,
          categoryId: 'cat_groceries',
          accountId: checking.id,
          date: '2026-11-02',
        });
        await ledger.setCategoryArchived('cat_groceries', true);

        await ledger.updateCategory('cat_other', {
          name: 'Other',
          side: 'expense',
          monthlyTargetMinor: 20000,
        });
        await ledger.addExpense({
          amountMinor: 500,
          categoryId: 'cat_other',
          accountId: checking.id,
          date: '2026-11-03',
        });
        await ledger.updateCategory('cat_other', {
          name: 'Other',
          side: 'income',
        });

        const summary = await ledger.monthSummary('2026-11');
        const groceries = summary.rows.find(
          (row) => row.categoryId === 'cat_groceries',
        );
        const other = summary.rows.find((row) => row.categoryId === 'cat_other');

        expect(groceries).toEqual({
          categoryId: 'cat_groceries',
          name: 'Groceries',
          amountMinor: 1000,
          previousAmountMinor: 0,
        });
        expect(other).toEqual({
          categoryId: 'cat_other',
          name: 'Other',
          amountMinor: 500,
          previousAmountMinor: 0,
        });
        expect('target' in groceries!).toBe(false);
        expect('target' in other!).toBe(false);
      });

      it('computes under, exact, and over remaining values and keeps previous amounts actual', async () => {
        const { ledger, checking } = await setup();
        await ledger.updateCategory('cat_groceries', {
          name: 'Groceries',
          side: 'expense',
          monthlyTargetMinor: 50000,
        });
        await ledger.updateCategory('cat_transport', {
          name: 'Transport',
          side: 'expense',
          monthlyTargetMinor: 50000,
        });
        await ledger.updateCategory('cat_fun', {
          name: 'Fun',
          side: 'expense',
          monthlyTargetMinor: 50000,
        });
        await ledger.addExpense({
          amountMinor: 42000,
          categoryId: 'cat_groceries',
          accountId: checking.id,
          date: '2026-11-02',
        });
        await ledger.addExpense({
          amountMinor: 50000,
          categoryId: 'cat_transport',
          accountId: checking.id,
          date: '2026-11-03',
        });
        await ledger.addExpense({
          amountMinor: 55000,
          categoryId: 'cat_fun',
          accountId: checking.id,
          date: '2026-11-04',
        });
        await ledger.addExpense({
          amountMinor: 9000,
          categoryId: 'cat_groceries',
          accountId: checking.id,
          date: '2026-10-02',
        });

        const summary = await ledger.monthSummary('2026-11');
        const targets = new Map(
          summary.rows.map((row) => [row.categoryId, row]),
        );

        expect(targets.get('cat_groceries')?.target).toEqual({
          targetMinor: 50000,
          remainingMinor: 8000,
        });
        expect(targets.get('cat_groceries')?.previousAmountMinor).toBe(9000);
        expect(targets.get('cat_transport')?.target).toEqual({
          targetMinor: 50000,
          remainingMinor: 0,
        });
        expect(targets.get('cat_fun')?.target).toEqual({
          targetMinor: 50000,
          remainingMinor: -5000,
        });
        expect(summary.totalMinor).toBe(147000);
      });
    });

    it('keeps the schema at 1 and the backup at 3', () => {
      expect(SCHEMA_VERSION).toBe(1);
      expect(BACKUP_SCHEMA_VERSION).toBe(3);
    });
  });
});

describe('categories and settings reads', () => {
  it('lists active categories before archived, alphabetical within each group', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.categories.add({ id: 'cat_aaa', name: 'Bills', side: 'expense', archived: true });

    expect((await ledger.listCategories()).map((category) => category.id)).toEqual([
      'cat_bills',
      'cat_eating_out',
      'cat_income_freelance',
      'cat_fun',
      'cat_income_gifts',
      'cat_groceries',
      'cat_health',
      'cat_housing',
      'cat_other',
      'cat_income_other',
      'cat_income_salary',
      'cat_shopping',
      'cat_transport',
      'cat_aaa',
    ]);
  });

  it('breaks same-name ties by id inside a group', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.categories.bulkAdd([
      { id: 'cat_z_same', name: 'Same', side: 'expense', archived: false },
      { id: 'cat_a_same', name: 'Same', side: 'expense', archived: false },
    ]);

    const sameIds = (await ledger.listCategories())
      .filter((category) => category.name === 'Same')
      .map((category) => category.id);

    expect(sameIds).toEqual(['cat_a_same', 'cat_z_same']);
  });

  it('returns the seeded settings row', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    expect(await ledger.getSettings()).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
    });
  });

  it('throws a plain Error when settings are missing', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.settings.delete('app');

    const error = await ledger.getSettings().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ message: 'Ledger not initialized' });
  });
});

describe('categoryEntries', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('returns only the requested category and month, newest first', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1200,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 800,
      categoryId: 'cat_groceries',
      accountId: card.id,
      date: '2026-11-03',
    });
    await ledger.addExpense({
      amountMinor: 500,
      categoryId: 'cat_transport',
      accountId: card.id,
      date: '2026-11-04',
    });
    await ledger.addExpense({
      amountMinor: 999,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-10-31',
    });

    const result = await ledger.categoryEntries('2026-11', 'cat_groceries');

    expect(result.month).toBe('2026-11');
    expect(result.categoryId).toBe('cat_groceries');
    expect(result.categoryName).toBe('Groceries');
    expect(result.totalMinor).toBe(2000);
    expect(result.rows.map((row) => [row.amountMinor, row.date])).toEqual([
      [800, '2026-11-03'],
      [1200, '2026-11-02'],
    ]);
    expect(result.rows.map((row) => row.accountName)).toEqual([
      'Visa',
      'Checking',
    ]);
    expect(result.rows.map((row) => row.accountType)).toEqual([
      'credit',
      'checking',
    ]);
  });

  it('sorts same-day rows by id descending, not insertion order', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'entry-b',
        kind: 'expense',
        date: '2026-11-05',
        amountMinor: 200,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-a',
        kind: 'expense',
        date: '2026-11-05',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
    ]);

    const result = await ledger.categoryEntries('2026-11', 'cat_groceries');

    expect(result.rows.map((row) => row.id)).toEqual(['entry-b', 'entry-a']);
    expect(result.rows.reduce((sum, row) => sum + row.amountMinor, 0)).toBe(
      result.totalMinor,
    );
  });

  it('matches the month summary total for every row of a mixed month', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1200,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 800,
      categoryId: 'cat_groceries',
      accountId: card.id,
      date: '2026-11-03',
    });
    await ledger.addExpense({
      amountMinor: 500,
      categoryId: 'cat_transport',
      accountId: card.id,
      date: '2026-11-04',
    });

    const summary = await ledger.monthSummary('2026-11');

    expect(summary.totalMinor).toBe(2500);
    for (const row of summary.rows) {
      const list = await ledger.categoryEntries('2026-11', row.categoryId);
      expect(list.totalMinor).toBe(row.amountMinor);
    }
  });

  it('returns an empty list with the resolved category name', async () => {
    const { ledger } = await setup();

    expect(await ledger.categoryEntries('2026-11', 'cat_transport')).toEqual({
      month: '2026-11',
      categoryId: 'cat_transport',
      categoryName: 'Transport',
      totalMinor: 0,
      rows: [],
    });
  });

  it('throws RangeError for a malformed month', async () => {
    const { ledger } = await setup();

    await expect(
      ledger.categoryEntries('2026-13', 'cat_groceries'),
    ).rejects.toThrow(RangeError);
  });

  it('groups a raw entry without a category under the sentinel', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'entry-orphan-category',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 750,
      accountId: checking.id,
    });

    const result = await ledger.categoryEntries(
      '2026-11',
      UNCATEGORIZED_CATEGORY_ID,
    );

    expect(result.categoryName).toBe(UNCATEGORIZED_LABEL);
    expect(result.totalMinor).toBe(750);
    expect(result.rows).toEqual([
      {
        id: 'entry-orphan-category',
        date: '2026-11-02',
        amountMinor: 750,
        accountId: checking.id,
        accountName: 'Checking',
        accountType: 'checking',
      },
    ]);
    expect((await ledger.monthSummary('2026-11')).rows).toEqual([
      {
        categoryId: UNCATEGORIZED_CATEGORY_ID,
        name: UNCATEGORIZED_LABEL,
        amountMinor: 750,
        previousAmountMinor: 0,
      },
    ]);
  });

  it('degrades a missing account to Unknown account and keeps the amount', async () => {
    const { db, ledger } = await setup();
    await db.entries.add({
      id: 'entry-orphan-account',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 4500,
      accountId: 'acct-missing',
      categoryId: 'cat_groceries',
    });

    const result = await ledger.categoryEntries('2026-11', 'cat_groceries');

    expect(result.rows).toEqual([
      {
        id: 'entry-orphan-account',
        date: '2026-11-02',
        amountMinor: 4500,
        accountId: 'acct-missing',
        accountName: 'Unknown account',
        accountType: null,
      },
    ]);
    expect(result.totalMinor).toBe(4500);
  });

  it('degrades a missing category to Uncategorized and keeps the amount', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'entry-orphan-category-row',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 300,
      accountId: checking.id,
      categoryId: 'cat_missing',
    });

    const result = await ledger.categoryEntries('2026-11', 'cat_missing');

    expect(result.categoryName).toBe(UNCATEGORIZED_LABEL);
    expect(result.totalMinor).toBe(300);
  });

  it('resolves an archived category name', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await db.categories.update('cat_groceries', { archived: true });

    expect(
      (await ledger.categoryEntries('2026-11', 'cat_groceries')).categoryName,
    ).toBe('Groceries');
  });

  it('ignores non-expense kinds', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'entry-income',
        kind: 'income',
        date: '2026-11-01',
        amountMinor: 1000,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-opening',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: -3000,
        accountId: checking.id,
      },
      {
        id: 'entry-expense',
        kind: 'expense',
        date: '2026-11-03',
        amountMinor: 400,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
    ]);

    const result = await ledger.categoryEntries('2026-11', 'cat_groceries');

    expect(result.rows.map((row) => row.id)).toEqual(['entry-expense']);
    expect(result.totalMinor).toBe(400);
  });

  it('returns target progress with and without entries and omits hidden or uncategorized targets', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'expense',
      monthlyTargetMinor: 50000,
    });
    await ledger.addExpense({
      amountMinor: 42000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const withEntries = await ledger.categoryEntries('2026-11', 'cat_groceries');
    expect(withEntries.totalMinor).toBe(42000);
    expect(withEntries.target).toEqual({
      targetMinor: 50000,
      remainingMinor: 8000,
    });
    expect(withEntries.rows).toHaveLength(1);

    const noTarget = await ledger.categoryEntries('2026-11', 'cat_transport');
    expect(noTarget.target).toBeUndefined();
    expect('target' in noTarget).toBe(false);

    await ledger.updateCategory('cat_fun', {
      name: 'Fun',
      side: 'expense',
      monthlyTargetMinor: 20000,
    });
    const emptyWithTarget = await ledger.categoryEntries('2026-11', 'cat_fun');
    expect(emptyWithTarget.rows).toEqual([]);
    expect(emptyWithTarget.target).toEqual({
      targetMinor: 20000,
      remainingMinor: 20000,
    });

    await ledger.setCategoryArchived('cat_groceries', true);
    const archived = await ledger.categoryEntries('2026-11', 'cat_groceries');
    expect(archived.target).toBeUndefined();
    expect('target' in archived).toBe(false);

    await db.entries.add({
      id: 'entry-uncategorized-target',
      kind: 'expense',
      date: '2026-11-05',
      amountMinor: 100,
      accountId: checking.id,
    });
    const uncategorized = await ledger.categoryEntries(
      '2026-11',
      UNCATEGORIZED_CATEGORY_ID,
    );
    expect(uncategorized.target).toBeUndefined();
    expect('target' in uncategorized).toBe(false);
  });
});

describe('getEntry', () => {
  it('returns the stored row for a known id', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const entry = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });

    expect(await ledger.getEntry(entry.id)).toEqual(entry);
  });

  it('returns null, never undefined, for an unknown id', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    const result = await ledger.getEntry('missing');

    expect(result).toBeNull();
    expect(result).not.toBeUndefined();
  });

  it('returns a non-expense row unchanged', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const income: Entry = {
      id: 'entry-income',
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 5000,
      accountId: 'acct-1',
      categoryId: 'cat_other',
    };
    await db.entries.add(income);

    expect(await ledger.getEntry('entry-income')).toEqual(income);
  });
});

describe('updateExpense', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('keeps an entry filed under its own archived category', async () => {
    const { db, ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await db.categories.update('cat_groceries', { archived: true });

    const updated = await ledger.updateExpense(entry.id, {
      amountMinor: 450,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-05',
    });

    expect(updated.categoryId).toBe('cat_groceries');
    expect(await db.entries.get(entry.id)).toEqual({
      id: entry.id,
      kind: 'expense',
      date: '2026-11-05',
      amountMinor: 450,
      accountId: checking.id,
      categoryId: 'cat_groceries',
    });
  });

  it('refuses moving an entry to a different archived category', async () => {
    const { db, ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const before = await db.entries.get(entry.id);
    await db.categories.update('cat_groceries', { archived: true });
    await db.categories.update('cat_fun', { archived: true });

    const error = await ledger
      .updateExpense(entry.id, {
        amountMinor: 1000,
        categoryId: 'cat_fun',
        accountId: checking.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'archived-category' });
    expect(await db.entries.get(entry.id)).toEqual(before);
  });

  it('reports a missing category as unknown on update', async () => {
    const { ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const error = await ledger
      .updateExpense(entry.id, {
        amountMinor: 1000,
        categoryId: 'cat_missing',
        accountId: checking.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-category' });
  });

  it('overwrites the four fields and preserves identity', async () => {
    const { db, ledger, checking, card } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const updated = await ledger.updateExpense(entry.id, {
      amountMinor: 450,
      categoryId: 'cat_eating_out',
      accountId: card.id,
      date: '2026-11-03',
    });

    expect(updated).toEqual({
      id: entry.id,
      kind: 'expense',
      date: '2026-11-03',
      amountMinor: 450,
      accountId: card.id,
      categoryId: 'cat_eating_out',
    });
    expect(await db.entries.get(entry.id)).toEqual(updated);
  });

  it('leaves every other entry untouched', async () => {
    const { db, ledger, checking } = await setup();
    const first = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const second = await ledger.addExpense({
      amountMinor: 500,
      categoryId: 'cat_transport',
      accountId: checking.id,
      date: '2026-11-05',
    });
    const before = await db.entries.get(second.id);

    await ledger.updateExpense(first.id, {
      amountMinor: 2000,
      categoryId: 'cat_fun',
      accountId: checking.id,
      date: '2026-11-04',
    });

    expect(await db.entries.get(second.id)).toEqual(before);
  });

  it('moves an amount between category rows and between months', async () => {
    const { ledger, checking, card } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 500,
      categoryId: 'cat_transport',
      accountId: card.id,
      date: '2026-11-05',
    });

    await ledger.updateExpense(entry.id, {
      amountMinor: 700,
      categoryId: 'cat_transport',
      accountId: card.id,
      date: '2026-12-01',
    });

    expect(await ledger.monthSummary('2026-11')).toEqual({
      month: '2026-11',
      totalMinor: 500,
      previousMonth: '2026-10',
      previousMonthHasSpending: false,
      rows: [
        {
          categoryId: 'cat_transport',
          name: 'Transport',
          amountMinor: 500,
          previousAmountMinor: 0,
        },
      ],
    });
    expect(await ledger.monthSummary('2026-12')).toEqual({
      month: '2026-12',
      totalMinor: 700,
      previousMonth: '2026-11',
      previousMonthHasSpending: true,
      rows: [
        {
          categoryId: 'cat_transport',
          name: 'Transport',
          amountMinor: 700,
          previousAmountMinor: 500,
        },
      ],
    });
  });

  it('rejects an unknown id before anything else', async () => {
    const { ledger } = await setup();

    const error = await ledger
      .updateExpense('missing', {
        amountMinor: 0,
        categoryId: 'cat_groceries',
        accountId: 'acct-missing',
        date: '2026-02-30',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-entry' });
  });

  it('rejects a raw non-expense row', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'entry-income',
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 1000,
      accountId: checking.id,
      categoryId: 'cat_other',
    });

    const error = await ledger
      .updateExpense('entry-income', {
        amountMinor: 1000,
        categoryId: 'cat_other',
        accountId: checking.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'unsupported-entry-kind' });
  });

  it.each([
    [{ amountMinor: 0 }, 'invalid-amount'],
    [{ date: '2026-02-30' }, 'invalid-date'],
    [{ accountId: 'acct-missing' }, 'unknown-account'],
    [{ categoryId: 'cat_missing' }, 'unknown-category'],
  ] as const)('rejects %j with %s', async (override, code) => {
    const { db, ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const error = await ledger
      .updateExpense(entry.id, {
        amountMinor: 1000,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-02',
        ...override,
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code });
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('reports an invalid amount before an unknown account', async () => {
    const { ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const error = await ledger
      .updateExpense(entry.id, {
        amountMinor: -5,
        categoryId: 'cat_groceries',
        accountId: 'acct-missing',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'invalid-amount' });
  });

  it('succeeds when saving identical values', async () => {
    const { ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    expect(
      await ledger.updateExpense(entry.id, {
        amountMinor: 1000,
        categoryId: 'cat_groceries',
        accountId: checking.id,
        date: '2026-11-02',
      }),
    ).toEqual(entry);
  });

  it('does not change settings.lastAccountId', async () => {
    const { db, ledger, checking, card } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    await ledger.updateExpense(entry.id, {
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: card.id,
      date: '2026-11-02',
    });
    await ledger.deleteExpense(entry.id);

    expect((await db.settings.get('app'))?.lastAccountId).toBe(checking.id);
  });
});

describe('deleteExpense', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, checking };
  }

  it('removes exactly one row and returns its snapshot', async () => {
    const { db, ledger, checking } = await setup();
    const first = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const second = await ledger.addExpense({
      amountMinor: 500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-03',
    });

    const removed = await ledger.deleteExpense(first.id);

    expect(removed).toEqual(first);
    expect(await db.entries.get(first.id)).toBeUndefined();
    expect(await ledger.getEntry(second.id)).toEqual(second);
    expect(await ledger.monthSummary('2026-11')).toEqual({
      month: '2026-11',
      totalMinor: 500,
      previousMonth: '2026-10',
      previousMonthHasSpending: false,
      rows: [
        {
          categoryId: 'cat_groceries',
          name: 'Groceries',
          amountMinor: 500,
          previousAmountMinor: 0,
        },
      ],
    });
  });

  it('empties the month when it was the last entry', async () => {
    const { ledger, checking } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    await ledger.deleteExpense(entry.id);

    expect(await ledger.monthSummary('2026-11')).toEqual({
      month: '2026-11',
      totalMinor: 0,
      previousMonth: '2026-10',
      previousMonthHasSpending: false,
      rows: [],
    });
  });

  it('rejects an unknown id', async () => {
    const { ledger } = await setup();

    const error = await ledger
      .deleteExpense('missing')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-entry' });
  });

  it('rejects a raw non-expense row and keeps it', async () => {
    const { db, ledger, checking } = await setup();
    const opening: Entry = {
      id: 'entry-opening',
      kind: 'opening',
      date: '2026-11-02',
      amountMinor: -3000,
      accountId: checking.id,
    };
    await db.entries.add(opening);

    const error = await ledger
      .deleteExpense('entry-opening')
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'unsupported-entry-kind' });
    expect(await db.entries.get('entry-opening')).toEqual(opening);
  });
});

describe('transfers', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('writes exactly one transfer row and returns it', async () => {
    const { db, ledger, checking, card } = await setup();

    const entry = await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    expect(entry).toMatchObject({
      kind: 'transfer',
      date: '2026-11-02',
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: card.id,
    });
    expect(entry).not.toHaveProperty('categoryId');
    expect(await db.entries.get(entry.id)).toEqual(entry);
    expect(await db.entries.count()).toBe(1);
  });

  it('accepts a credit account on either side', async () => {
    const { ledger, checking, card } = await setup();

    const fromCard = await ledger.addTransfer({
      amountMinor: 500,
      accountId: card.id,
      toAccountId: checking.id,
      date: '2026-11-02',
    });
    const toCard = await ledger.addTransfer({
      amountMinor: 700,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });

    expect(fromCard.accountId).toBe(card.id);
    expect(fromCard.toAccountId).toBe(checking.id);
    expect(toCard.accountId).toBe(checking.id);
    expect(toCard.toAccountId).toBe(card.id);
  });

  it('rejects the same account on both sides and writes nothing', async () => {
    const { db, ledger, checking } = await setup();

    const error = await ledger
      .addTransfer({
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: checking.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'same-transfer-account' });
    expect(await db.entries.count()).toBe(0);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects amount %s',
    async (amountMinor) => {
      const { db, ledger, checking, card } = await setup();

      const error = await ledger
        .addTransfer({
          amountMinor,
          accountId: checking.id,
          toAccountId: card.id,
          date: '2026-11-02',
        })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-amount' });
      expect(await db.entries.count()).toBe(0);
    },
  );

  it.each(['', '2026-02-30', '2026-1-1', '2026-11-02x'])(
    'rejects date %j',
    async (date) => {
      const { db, ledger, checking, card } = await setup();

      const error = await ledger
        .addTransfer({
          amountMinor: 100,
          accountId: checking.id,
          toAccountId: card.id,
          date,
        })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-date' });
      expect(await db.entries.count()).toBe(0);
    },
  );

  it('rejects an unknown source and an unknown destination', async () => {
    const { db, ledger, checking, card } = await setup();

    const unknownSource = await ledger
      .addTransfer({
        amountMinor: 100,
        accountId: 'missing',
        toAccountId: card.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);
    const unknownDestination = await ledger
      .addTransfer({
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: 'missing',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(unknownSource).toMatchObject({ code: 'unknown-account' });
    expect(unknownDestination).toMatchObject({ code: 'unknown-to-account' });
    expect(await db.entries.count()).toBe(0);
  });

  it('checks amount, date, same-account, then source and destination', async () => {
    const { ledger, checking, card } = await setup();

    const sameAccount = await ledger
      .addTransfer({
        amountMinor: 100,
        accountId: 'missing-a',
        toAccountId: 'missing-a',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);
    const amountBeforeDate = await ledger
      .addTransfer({
        amountMinor: 0,
        accountId: checking.id,
        toAccountId: card.id,
        date: '2026-02-30',
      })
      .catch((caught: unknown) => caught);
    const dateBeforeAccount = await ledger
      .addTransfer({
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: checking.id,
        date: '2026-02-30',
      })
      .catch((caught: unknown) => caught);
    const sourceBeforeDestination = await ledger
      .addTransfer({
        amountMinor: 100,
        accountId: 'missing-a',
        toAccountId: 'missing-b',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(sameAccount).toMatchObject({ code: 'same-transfer-account' });
    expect(amountBeforeDate).toMatchObject({ code: 'invalid-amount' });
    expect(dateBeforeAccount).toMatchObject({ code: 'invalid-date' });
    expect(sourceBeforeDestination).toMatchObject({
      code: 'unknown-account',
    });
  });

  it('does not change settings.lastAccountId', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.settings.update('app', { lastAccountId: card.id });

    await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    expect((await db.settings.get('app'))?.lastAccountId).toBe(card.id);
  });

  it('addTransfer and addExpense each still write one row', async () => {
    const { db, ledger, checking, card } = await setup();

    await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 200,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-03',
    });

    expect(await db.entries.count()).toBe(2);
  });

  it('lists only transfers, never expenses, income, or openings', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'entry-expense',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-income',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 200,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
      {
        id: 'entry-opening',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: -300,
        accountId: checking.id,
      },
      {
        id: 'entry-transfer',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 400,
        accountId: checking.id,
        toAccountId: card.id,
      },
    ]);

    const rows = await ledger.listTransfers();

    expect(rows.map((row) => row.id)).toEqual(['entry-transfer']);
  });

  it('orders by date descending, then id descending', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'a',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: card.id,
      },
      {
        id: 'b',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 200,
        accountId: checking.id,
        toAccountId: card.id,
      },
      {
        id: 'c',
        kind: 'transfer',
        date: '2026-11-03',
        amountMinor: 300,
        accountId: checking.id,
        toAccountId: card.id,
      },
    ]);

    const rows = await ledger.listTransfers();

    expect(rows.map((row) => row.id)).toEqual(['c', 'b', 'a']);
  });

  it('joins both account names and types', async () => {
    const { ledger, checking, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    const rows = await ledger.listTransfers();

    expect(rows).toEqual([
      {
        id: entry.id,
        date: '2026-11-02',
        amountMinor: 24000,
        accountId: checking.id,
        accountName: 'Checking',
        accountType: 'checking',
        toAccountId: card.id,
        toAccountName: 'Visa',
        toAccountType: 'credit',
      },
    ]);
  });

  it('keeps rows whose accounts are missing and degrades both sides', async () => {
    const { db, ledger } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'missing-source',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: 'gone-source',
        toAccountId: 'gone-destination',
      },
    ]);

    const rows = await ledger.listTransfers();

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      accountId: 'gone-source',
      accountName: 'Unknown account',
      accountType: null,
      toAccountId: 'gone-destination',
      toAccountName: 'Unknown account',
      toAccountType: null,
    });
  });

  it('shows renamed accounts on later reads without rewriting the entry', async () => {
    const { db, ledger, checking, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    await ledger.renameAccount(checking.id, 'Current');
    await ledger.renameAccount(card.id, 'Rewards card');

    const rows = await ledger.listTransfers();

    expect(rows[0]?.accountName).toBe('Current');
    expect(rows[0]?.toAccountName).toBe('Rewards card');
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('returns an empty list for an empty table', async () => {
    const { ledger } = await setup();

    expect(await ledger.listTransfers()).toEqual([]);
  });

  it('keeps a corrupt transfer with no destination', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'corrupt',
      kind: 'transfer',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: checking.id,
    });

    const rows = await ledger.listTransfers();

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 'corrupt',
      toAccountId: '',
      toAccountName: 'Unknown account',
      toAccountType: null,
    });
  });

  it('includes transfers from every month in one array', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2025-01-15',
    });
    await ledger.addTransfer({
      amountMinor: 200,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2027-01-01',
    });

    const rows = await ledger.listTransfers();

    expect(rows.map((row) => row.date)).toEqual([
      '2027-01-01',
      '2025-01-15',
    ]);
  });
});

describe('transfer corrections', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, savings, card };
  }

  it('updates the four editable fields on the one row', async () => {
    const { db, ledger, checking, savings, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    const updated = await ledger.updateTransfer(entry.id, {
      amountMinor: 2500,
      accountId: savings.id,
      toAccountId: checking.id,
      date: '2025-01-15',
    });

    expect(updated).toMatchObject({
      id: entry.id,
      kind: 'transfer',
      amountMinor: 2500,
      accountId: savings.id,
      toAccountId: checking.id,
      date: '2025-01-15',
    });
    expect(await db.entries.count()).toBe(1);
    expect(await db.entries.get(entry.id)).toEqual(updated);
    expect(await ledger.listTransfers()).toEqual([
      {
        id: entry.id,
        date: '2025-01-15',
        amountMinor: 2500,
        accountId: savings.id,
        accountName: 'Savings',
        accountType: 'savings',
        toAccountId: checking.id,
        toAccountName: 'Checking',
        toAccountType: 'checking',
      },
    ]);
  });

  it('rejects a missing id and a non-transfer id', async () => {
    const { db, ledger, checking, card } = await setup();
    const expense = await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const missing = await ledger
      .updateTransfer('missing', {
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: card.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);
    const wrongKind = await ledger
      .updateTransfer(expense.id, {
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: card.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(missing).toMatchObject({ code: 'unknown-entry' });
    expect(wrongKind).toMatchObject({ code: 'unsupported-entry-kind' });
    expect(await db.entries.get(expense.id)).toEqual(expense);
    expect(await db.entries.count()).toBe(1);
  });

  it('rejects the same account, invalid amount, invalid date, and unknown accounts', async () => {
    const { db, ledger, checking, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    const sameAccount = await ledger
      .updateTransfer(entry.id, {
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: checking.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);
    const invalidAmount = await ledger
      .updateTransfer(entry.id, {
        amountMinor: 0,
        accountId: checking.id,
        toAccountId: card.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);
    const invalidDate = await ledger
      .updateTransfer(entry.id, {
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: card.id,
        date: '2026-02-30',
      })
      .catch((caught: unknown) => caught);
    const unknownSource = await ledger
      .updateTransfer(entry.id, {
        amountMinor: 100,
        accountId: 'missing',
        toAccountId: card.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);
    const unknownDestination = await ledger
      .updateTransfer(entry.id, {
        amountMinor: 100,
        accountId: checking.id,
        toAccountId: 'missing',
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(sameAccount).toMatchObject({ code: 'same-transfer-account' });
    expect(invalidAmount).toMatchObject({ code: 'invalid-amount' });
    expect(invalidDate).toMatchObject({ code: 'invalid-date' });
    expect(unknownSource).toMatchObject({ code: 'unknown-account' });
    expect(unknownDestination).toMatchObject({
      code: 'unknown-to-account',
    });
    expect(await db.entries.count()).toBe(1);
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('does not change settings.lastAccountId', async () => {
    const { db, ledger, checking, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    await db.settings.update('app', { lastAccountId: card.id });

    await ledger.updateTransfer(entry.id, {
      amountMinor: 200,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });

    expect((await db.settings.get('app'))?.lastAccountId).toBe(card.id);
  });

  it('preserves a stray categoryId on a restored transfer', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.entries.add({
      id: 'restored',
      kind: 'transfer',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      categoryId: 'cat_groceries',
    });

    const updated = await ledger.updateTransfer('restored', {
      amountMinor: 200,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });

    expect(updated).toMatchObject({
      id: 'restored',
      kind: 'transfer',
      amountMinor: 200,
      date: '2026-11-03',
      categoryId: 'cat_groceries',
    });
    expect(await db.entries.get('restored')).toEqual(updated);
  });

  it('moves a row in listTransfers order when its date changes', async () => {
    const { ledger, checking, card } = await setup();
    const first = await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    const second = await ledger.addTransfer({
      amountMinor: 200,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });

    await ledger.updateTransfer(first.id, {
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-04',
    });

    expect((await ledger.listTransfers()).map((row) => row.id)).toEqual([
      first.id,
      second.id,
    ]);
  });

  it('removes exactly one row and returns its snapshot', async () => {
    const { db, ledger, checking, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 100,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    await ledger.addTransfer({
      amountMinor: 200,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });

    const removed = await ledger.deleteTransfer(entry.id);

    expect(removed).toEqual(entry);
    expect(await db.entries.get(entry.id)).toBeUndefined();
    expect((await ledger.listTransfers()).map((row) => row.amountMinor)).toEqual([
      200,
    ]);
  });

  it('rejects deleting a missing id and a non-transfer id', async () => {
    const { db, ledger, checking } = await setup();
    const expense = await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const missing = await ledger
      .deleteTransfer('missing')
      .catch((caught: unknown) => caught);
    const wrongKind = await ledger
      .deleteTransfer(expense.id)
      .catch((caught: unknown) => caught);

    expect(missing).toMatchObject({ code: 'unknown-entry' });
    expect(wrongKind).toMatchObject({ code: 'unsupported-entry-kind' });
    expect(await db.entries.get(expense.id)).toEqual(expense);
  });

  it('leaves spending reads unchanged', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const entry = await ledger.addTransfer({
      amountMinor: 500,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    const summary = await ledger.monthSummary('2026-11');
    const entries = await ledger.categoryEntries('2026-11', 'cat_groceries');

    await ledger.deleteTransfer(entry.id);

    expect(await ledger.monthSummary('2026-11')).toEqual(summary);
    expect(await ledger.categoryEntries('2026-11', 'cat_groceries')).toEqual(
      entries,
    );
  });
});

describe('transfer spending invariants', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('leaves the current month summary unchanged', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const snapshot = await ledger.monthSummary('2026-11');

    await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });

    expect(await ledger.monthSummary('2026-11')).toEqual(snapshot);
  });

  it('does not create a previous-month comparison row', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const snapshot = await ledger.monthSummary('2026-11');

    await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-10-03',
    });

    const summary = await ledger.monthSummary('2026-11');
    expect(summary).toEqual(snapshot);
    expect(summary.previousMonthHasSpending).toBe(false);
  });

  it('keeps an earlier-month transfer out of that month', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.entries.add({
      id: 'stray-category-transfer',
      kind: 'transfer',
      date: '2025-01-15',
      amountMinor: 500,
      accountId: checking.id,
      toAccountId: card.id,
      categoryId: 'cat_groceries',
    });

    const summary = await ledger.monthSummary('2025-01');
    const entries = await ledger.categoryEntries('2025-01', 'cat_groceries');

    expect(summary.totalMinor).toBe(0);
    expect(summary.rows).toEqual([]);
    expect(entries.rows).toEqual([]);
    expect(entries.totalMinor).toBe(0);
  });

  it('leaves current and previous summaries unchanged after correction and removal', async () => {
    const { ledger, checking, card } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 2000,
      categoryId: 'cat_transport',
      accountId: checking.id,
      date: '2026-10-02',
    });
    const entry = await ledger.addTransfer({
      amountMinor: 500,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-03',
    });
    const current = await ledger.monthSummary('2026-11');
    const previous = await ledger.monthSummary('2026-10');

    await ledger.updateTransfer(entry.id, {
      amountMinor: 900,
      accountId: card.id,
      toAccountId: checking.id,
      date: '2026-10-04',
    });
    expect(await ledger.monthSummary('2026-11')).toEqual(current);
    expect(await ledger.monthSummary('2026-10')).toEqual(previous);

    await ledger.deleteTransfer(entry.id);
    expect(await ledger.monthSummary('2026-11')).toEqual(current);
    expect(await ledger.monthSummary('2026-10')).toEqual(previous);
  });
});

describe('transfer backup round-trip', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  async function roundTrip(ledger: Ledger): Promise<Ledger> {
    const data = await ledger.readBackupData();
    const file = createBackupFile(
      data,
      new Date('2026-11-11T12:00:00.000Z'),
    );
    const parsed = parseBackupFile(serializeBackup(file));
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(parsed.data);
    return restored;
  }

  it('reproduces a transfer exactly through a backup file', async () => {
    const { ledger, checking, card } = await setup();
    const entry = await ledger.addTransfer({
      amountMinor: 24000,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });

    const data = await ledger.readBackupData();
    expect(data.entries).toContainEqual(entry);

    const restored = await roundTrip(ledger);

    expect(await restored.listTransfers()).toEqual([
      {
        id: entry.id,
        date: '2026-11-02',
        amountMinor: 24000,
        accountId: checking.id,
        accountName: 'Checking',
        accountType: 'checking',
        toAccountId: card.id,
        toAccountName: 'Visa',
        toAccountType: 'credit',
      },
    ]);
  });

  it('restores an empty transfers list from a v1 file without transfers', async () => {
    const { ledger } = await setup();

    const restored = await roundTrip(ledger);

    expect(await restored.listTransfers()).toEqual([]);
  });

  it('round-trips a stray categoryId and keeps it out of spending', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.entries.add({
      id: 'stray-category-transfer',
      kind: 'transfer',
      date: '2026-11-02',
      amountMinor: 500,
      accountId: checking.id,
      toAccountId: card.id,
      categoryId: 'cat_groceries',
    });

    const restored = await roundTrip(ledger);

    expect((await restored.listTransfers())[0]).toMatchObject({
      id: 'stray-category-transfer',
      amountMinor: 500,
    });
    expect((await restored.monthSummary('2026-11')).totalMinor).toBe(0);
    expect(
      (await restored.categoryEntries('2026-11', 'cat_groceries')).rows,
    ).toEqual([]);
  });

  it('lists a restored transfer whose account is missing', async () => {
    const data: BackupData = {
      accounts: [],
      categories: [],
      entries: [
        {
          id: 'orphan-transfer',
          kind: 'transfer',
          date: '2026-11-02',
          amountMinor: 500,
          accountId: 'gone-source',
          toAccountId: 'gone-destination',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    };
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(data);

    expect(await restored.listTransfers()).toEqual([
      {
        id: 'orphan-transfer',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: 'gone-source',
        accountName: 'Unknown account',
        accountType: null,
        toAccountId: 'gone-destination',
        toAccountName: 'Unknown account',
        toAccountType: null,
      },
    ]);
  });

  it('lists a restored self-transfer', async () => {
    const data: BackupData = {
      accounts: [
        {
          id: 'acct-1',
          name: 'Checking',
          type: 'checking',
          createdAt: '2026-11-01T12:00:00.000Z',
        },
      ],
      categories: [],
      entries: [
        {
          id: 'self-transfer',
          kind: 'transfer',
          date: '2026-11-02',
          amountMinor: 500,
          accountId: 'acct-1',
          toAccountId: 'acct-1',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    };
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(data);

    expect(await restored.listTransfers()).toHaveLength(1);
  });

  it('keeps the schema at 1 and the backup at 3', () => {
    expect(SCHEMA_VERSION).toBe(1);
    expect(BACKUP_SCHEMA_VERSION).toBe(3);
  });
});

describe('backup operations', () => {
  function backupData(): BackupData {
    return {
      accounts: [
        {
          id: 'acct-z',
          name: 'Visa',
          type: 'credit' as const,
          createdAt: '2026-11-02T14:03:00.000Z',
        },
      ],
      categories: [
        { id: 'cat_food', name: 'Food', side: 'expense', archived: false },
        { id: 'cat_fun', name: 'Fun', side: 'expense', archived: true },
      ],
      entries: [
        {
          id: 'entry-2',
          kind: 'opening' as const,
          date: '2026-11-02',
          amountMinor: -24000,
          accountId: 'acct-z',
        },
        {
          id: 'entry-1',
          kind: 'expense' as const,
          date: '2026-11-03',
          amountMinor: 1842,
          accountId: 'acct-z',
          categoryId: 'cat_food',
        },
      ],
      settings: { currency: 'EUR', currencyExponent: 2 },
    };
  }

  async function snapshot(db: BudgetDatabase) {
    return {
      accounts: await db.accounts.toArray(),
      categories: await db.categories.toArray(),
      entries: await db.entries.toArray(),
      settings: await db.settings.toArray(),
    };
  }

  it('readBackupData returns every row sorted by id and only the currency pair', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.accounts.bulkAdd([
      makeAccount({ id: 'acct-b', name: 'Savings' }),
      makeAccount({ id: 'acct-a', name: 'Checking' }),
    ]);
    await db.entries.bulkAdd([
      {
        id: 'entry-b',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: 'acct-a',
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-a',
        kind: 'income',
        date: '2026-11-03',
        amountMinor: 900,
        accountId: 'acct-a',
        categoryId: 'cat_other',
      },
    ]);
    await db.settings.update('app', {
      lastAccountId: 'acct-a',
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });

    const data = await ledger.readBackupData();

    expect(data.accounts.map((account) => account.id)).toEqual([
      'acct-a',
      'acct-b',
    ]);
    expect(data.categories.map((category) => category.id)).toEqual([
      'cat_bills',
      'cat_eating_out',
      'cat_fun',
      'cat_groceries',
      'cat_health',
      'cat_housing',
      'cat_income_freelance',
      'cat_income_gifts',
      'cat_income_other',
      'cat_income_salary',
      'cat_other',
      'cat_shopping',
      'cat_transport',
    ]);
    expect(data.entries.map((entry) => entry.id)).toEqual([
      'entry-a',
      'entry-b',
    ]);
    expect(data.settings).toEqual({ currency: 'CAD', currencyExponent: 2 });
    expect('lastAccountId' in data.settings).toBe(false);
    expect('lastBackupAt' in data.settings).toBe(false);
  });

  it('carries category targets through readBackupData and restoreBackup', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.categories.update('cat_groceries', { monthlyTargetMinor: 50000 });

    const data = await ledger.readBackupData();
    expect(
      data.categories.find((category) => category.id === 'cat_groceries')
        ?.monthlyTargetMinor,
    ).toBe(50000);

    const secondDb = openDatabase();
    const second = createLedger(secondDb);
    await second.initialize();
    await second.restoreBackup(data);

    const restored = (await second.listCategories()).find(
      (category) => category.id === 'cat_groceries',
    );
    expect(restored?.monthlyTargetMinor).toBe(50000);
  });

  it('restores a v2 backup without adding target properties', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const parsed = parseBackupFile(
      JSON.stringify({
        format: 'budget-backup',
        schemaVersion: 2,
        exportedAt: '2026-11-10T19:42:11.000Z',
        data: {
          accounts: [],
          categories: [
            { id: 'cat_food', name: 'Food', side: 'expense', archived: false },
          ],
          entries: [],
          settings: { currency: 'CAD', currencyExponent: 2 },
        },
      }),
    );

    await ledger.restoreBackup(parsed.data);

    const category = await db.categories.get('cat_food');
    expect(category).toEqual({
      id: 'cat_food',
      name: 'Food',
      side: 'expense',
      archived: false,
    });
    expect('monthlyTargetMinor' in category!).toBe(false);
  });

  it('readBackupData throws before initialize', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);

    const error = await ledger
      .readBackupData()
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ message: 'Ledger not initialized' });
  });

  it('restoreBackup replaces all four tables, preserves lastBackupAt, and drops lastAccountId', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const old = await ledger.addAccount({ name: 'Checking', type: 'checking' });
    await ledger.addExpense({
      amountMinor: 700,
      categoryId: 'cat_groceries',
      accountId: old.id,
      date: '2026-11-02',
    });
    await db.settings.update('app', {
      lastAccountId: old.id,
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });

    await ledger.restoreBackup(backupData());

    expect((await db.accounts.toArray()).map((account) => account.name)).toEqual([
      'Visa',
    ]);
    expect(await db.categories.count()).toBe(2);
    expect(
      (await db.entries.toArray()).map((entry) => [entry.id, entry.amountMinor]),
    ).toEqual([
      ['entry-1', 1842],
      ['entry-2', -24000],
    ]);
    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'EUR',
      currencyExponent: 2,
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });
  });

  it('restoreBackup omits lastBackupAt when the previous ledger had none', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    await ledger.restoreBackup(backupData());

    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'EUR',
      currencyExponent: 2,
    });
  });

  it('restoreBackup accepts entries whose account or category is missing', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    await ledger.restoreBackup({
      accounts: [],
      categories: [],
      entries: [
        {
          id: 'orphan',
          kind: 'expense',
          date: '2026-11-03',
          amountMinor: 300,
          accountId: 'missing-account',
          categoryId: 'missing-category',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    });

    expect(await ledger.readBackupData()).toEqual({
      accounts: [],
      categories: [],
      entries: [
        {
          id: 'orphan',
          kind: 'expense',
          date: '2026-11-03',
          amountMinor: 300,
          accountId: 'missing-account',
          categoryId: 'missing-category',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    });
  });

  it('fails on duplicate entry ids and leaves the previous ledger byte-for-byte intact', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    await ledger.addExpense({
      amountMinor: 700,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const before = await snapshot(db);
    const data = backupData();
    data.entries.push({ ...data.entries[0]! });

    const error = await ledger
      .restoreBackup(data)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(await snapshot(db)).toEqual(before);
  });

  it('markBackupSaved writes only lastBackupAt', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.settings.update('app', { lastAccountId: 'acct-1' });

    await ledger.markBackupSaved('2026-11-10T19:42:11.000Z');

    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
      lastAccountId: 'acct-1',
      lastBackupAt: '2026-11-10T19:42:11.000Z',
    });
  });

  it('markBackupSaved throws before initialize', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);

    const error = await ledger
      .markBackupSaved('2026-11-10T19:42:11.000Z')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ message: 'Ledger not initialized' });
  });

  it('does not re-seed starter categories after a reduced restore', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.settings.update('app', {
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });

    await ledger.restoreBackup(backupData());
    await ledger.initialize();

    expect(
      (await db.categories.toArray()).map((category) => category.id).sort(),
    ).toEqual(['cat_food', 'cat_fun']);
    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'EUR',
      currencyExponent: 2,
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });
  });
});

describe('income record and list', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, savings, card };
  }

  async function addIncome(
    ledger: Ledger,
    overrides: Partial<{
      amountMinor: number;
      categoryId: string;
      accountId: string;
      date: string;
    }> = {},
    accountId = 'acct-default',
  ) {
    return ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId,
      date: '2026-11-02',
      ...overrides,
    });
  }

  it('writes one income row without a destination account', async () => {
    const { db, ledger, checking } = await setup();
    await db.settings.update('app', { lastAccountId: checking.id });

    const entry = await addIncome(ledger, {}, checking.id);

    expect(entry).toMatchObject({
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 240000,
      accountId: checking.id,
      categoryId: 'cat_income_other',
    });
    expect(entry).not.toHaveProperty('toAccountId');
    expect(await db.entries.get(entry.id)).toEqual(entry);
    expect(await db.entries.count()).toBe(1);
    expect((await db.settings.get('app'))?.lastAccountId).toBe(
      checking.id,
    );
  });

  it.each(['checking', 'savings', 'credit'] as const)(
    'accepts a %s account',
    async (type) => {
      const { db, ledger } = await setup();
      const account = await ledger.addAccount({ name: type, type });

      await addIncome(ledger, {}, account.id);

      expect(await db.entries.count()).toBe(1);
    },
  );

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects amount %s',
    async (amountMinor) => {
      const { db, ledger, checking } = await setup();

      const error = await addIncome(
        ledger,
        { amountMinor },
        checking.id,
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-amount' });
      expect(await db.entries.count()).toBe(0);
    },
  );

  it.each(['', '2026-02-30', '02/11/2026'])(
    'rejects date %j',
    async (date) => {
      const { db, ledger, checking } = await setup();

      const error = await addIncome(
        ledger,
        { date },
        checking.id,
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-date' });
      expect(await db.entries.count()).toBe(0);
    },
  );

  it('rejects an unknown account and an unknown category', async () => {
    const { db, ledger, checking } = await setup();

    const accountError = await addIncome(
      ledger,
      { accountId: 'acct-missing' },
      'acct-missing',
    ).catch((caught: unknown) => caught);
    expect(accountError).toMatchObject({ code: 'unknown-account' });


    const categoryError = await addIncome(
      ledger,
      { categoryId: 'cat-missing' },
      checking.id,
    ).catch((caught: unknown) => caught);
    expect(categoryError).toMatchObject({ code: 'unknown-category' });

    expect(await db.entries.count()).toBe(0);
  });

  it('rejects an archived category', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.setCategoryArchived('cat_income_other', true);

    const error = await addIncome(
      ledger,
      {},
      checking.id,
    ).catch((caught: unknown) => caught);

    expect(error).toMatchObject({ code: 'archived-category' });
    expect(await db.entries.count()).toBe(0);
  });

  it('uses the documented validation precedence', async () => {
    const { ledger, checking } = await setup();
    await ledger.setCategoryArchived('cat_income_other', true);

    await expect(
      addIncome(
        ledger,
        {
          amountMinor: 0,
          date: '2026-02-30',
          accountId: 'acct-missing',
          categoryId: 'cat-missing',
        },
        'acct-missing',
      ),
    ).rejects.toMatchObject({ code: 'invalid-amount' });

    await expect(
      addIncome(
        ledger,
        { date: '2026-02-30', accountId: 'acct-missing' },
        'acct-missing',
      ),
    ).rejects.toMatchObject({ code: 'invalid-date' });

    await expect(
      addIncome(ledger, { categoryId: 'cat-missing' }, 'acct-missing'),
    ).rejects.toMatchObject({ code: 'unknown-account' });

    await expect(
      addIncome(ledger, {}, checking.id),
    ).rejects.toMatchObject({ code: 'archived-category' });
  });

  it('keeps addExpense, addTransfer, and addIncome on one write path', async () => {
    const { db, ledger, checking, card } = await setup();

    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addTransfer({
      amountMinor: 200,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    await addIncome(ledger, {}, checking.id);

    expect(await db.entries.count()).toBe(3);
  });

  it('lists only income, joined and ordered newest first', async () => {
    const { db, ledger, checking, card } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'a',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
      {
        id: 'b',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 200,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
      {
        id: 'c',
        kind: 'income',
        date: '2025-01-15',
        amountMinor: 300,
        accountId: card.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'expense',
        kind: 'expense',
        date: '2026-11-03',
        amountMinor: 400,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'transfer',
        kind: 'transfer',
        date: '2026-11-04',
        amountMinor: 500,
        accountId: checking.id,
        toAccountId: card.id,
      },
      {
        id: 'opening',
        kind: 'opening',
        date: '2026-11-05',
        amountMinor: 600,
        accountId: checking.id,
      },
    ]);

    const rows = await ledger.listIncome();

    expect(rows.map((row) => row.id)).toEqual(['b', 'a', 'c']);
    expect(rows[0]).toMatchObject({
      categoryName: 'Other',
      accountName: 'Checking',
      accountType: 'checking',
    });
    expect(rows[2]).toMatchObject({
      categoryName: 'Groceries',
      accountName: 'Visa',
      accountType: 'credit',
    });
    expect(rows[0]).not.toHaveProperty('categoryId');
  });

  it('degrades a missing category and a missing categoryId to Uncategorized', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'missing-category',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'gone',
      },
      {
        id: 'no-category',
        kind: 'income',
        date: '2026-11-01',
        amountMinor: 200,
        accountId: checking.id,
      },
    ]);

    const rows = await ledger.listIncome();

    expect(rows.map((row) => row.categoryName)).toEqual([
      UNCATEGORIZED_LABEL,
      UNCATEGORIZED_LABEL,
    ]);
  });

  it('degrades a missing account without dropping the row', async () => {
    const { db, ledger } = await setup();
    await db.entries.add({
      id: 'orphan',
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: 'gone',
      categoryId: 'cat_other',
    });

    expect(await ledger.listIncome()).toEqual([
      {
        id: 'orphan',
        date: '2026-11-02',
        amountMinor: 100,
        categoryName: 'Other',
        accountId: 'gone',
        accountName: 'Unknown account',
        accountType: null,
      },
    ]);
  });

  it('joins current labels without rewriting the entry', async () => {
    const { db, ledger, checking } = await setup();
    const entry = await addIncome(ledger, {}, checking.id);
    await ledger.updateCategory('cat_income_other', {
      name: 'Wages',
      side: 'income',
    });
    await ledger.renameAccount(checking.id, 'Everyday');

    expect((await ledger.listIncome())[0]).toMatchObject({
      categoryName: 'Wages',
      accountName: 'Everyday',
    });
    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('keeps archived category labels and returns every month', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'a',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
      {
        id: 'b',
        kind: 'income',
        date: '2025-01-15',
        amountMinor: 200,
        accountId: checking.id,
        categoryId: 'cat_other',
      },
    ]);
    await ledger.setCategoryArchived('cat_other', true);

    const rows = await ledger.listIncome();

    expect(rows.map((row) => row.categoryName)).toEqual(['Other', 'Other']);
    expect(rows).toHaveLength(2);
  });

  it('returns [] for an empty table', async () => {
    const { ledger } = await setup();
    expect(await ledger.listIncome()).toEqual([]);
  });
});

describe('income corrections', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const entry = await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await db.settings.update('app', { lastAccountId: checking.id });
    return { db, ledger, checking, savings, entry };
  }

  it('updates the four editable fields on one row', async () => {
    const { db, ledger, checking, savings, entry } = await setup();

    const updated = await ledger.updateIncome(entry.id, {
      amountMinor: 250000,
      categoryId: 'cat_income_salary',
      accountId: savings.id,
      date: '2027-01-01',
    });

    expect(updated).toMatchObject({
      id: entry.id,
      kind: 'income',
      amountMinor: 250000,
      categoryId: 'cat_income_salary',
      accountId: savings.id,
      date: '2027-01-01',
    });
    expect(await db.entries.count()).toBe(1);
    expect(await db.entries.get(entry.id)).toEqual(updated);
    expect(await ledger.listIncome()).toMatchObject([
      {
        id: entry.id,
        amountMinor: 250000,
        categoryName: 'Salary',
        accountName: 'Savings',
        date: '2027-01-01',
      },
    ]);
    expect((await db.settings.get('app'))?.lastAccountId).toBe(checking.id);
  });

  it('rejects a missing id and a non-income id before validation', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'expense',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: checking.id,
      categoryId: 'cat_other',
    });

    await expect(
      ledger.updateIncome('missing', {
        amountMinor: 0,
        categoryId: 'gone',
        accountId: 'gone',
        date: 'bad',
      }),
    ).rejects.toMatchObject({ code: 'unknown-entry' });

    await expect(
      ledger.updateIncome('expense', {
        amountMinor: 100,
        categoryId: 'cat_other',
        accountId: checking.id,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'unsupported-entry-kind' });
  });

  it('rejects invalid fields without changing the row', async () => {
    const { db, ledger, entry } = await setup();
    await ledger.setCategoryArchived('cat_income_gifts', true);

    await expect(
      ledger.updateIncome(entry.id, {
        amountMinor: 0,
        categoryId: 'cat_income_gifts',
        accountId: entry.accountId,
        date: entry.date,
      }),
    ).rejects.toMatchObject({ code: 'invalid-amount' });
    await expect(
      ledger.updateIncome(entry.id, {
        amountMinor: 100,
        categoryId: 'cat_income_gifts',
        accountId: entry.accountId,
        date: '2026-02-30',
      }),
    ).rejects.toMatchObject({ code: 'invalid-date' });
    await expect(
      ledger.updateIncome(entry.id, {
        amountMinor: 100,
        categoryId: 'cat_income_gifts',
        accountId: 'gone',
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'unknown-account' });
    await expect(
      ledger.updateIncome(entry.id, {
        amountMinor: 100,
        categoryId: 'gone',
        accountId: entry.accountId,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'unknown-category' });
    await expect(
      ledger.updateIncome(entry.id, {
        amountMinor: 100,
        categoryId: 'cat_income_gifts',
        accountId: entry.accountId,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'archived-category' });

    expect(await db.entries.get(entry.id)).toEqual(entry);
  });

  it('keeps the stored archived category on correction', async () => {
    const { db, ledger, entry } = await setup();
    await ledger.setCategoryArchived('cat_income_other', true);

    const updated = await ledger.updateIncome(entry.id, {
      amountMinor: 999,
      categoryId: 'cat_income_other',
      accountId: entry.accountId,
      date: entry.date,
    });

    expect(updated.categoryId).toBe('cat_income_other');
    expect(await db.entries.get(entry.id)).toEqual(updated);
  });

  it('preserves a stray toAccountId', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'stray',
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: checking.id,
      categoryId: 'cat_other',
      toAccountId: 'stray-destination',
    });

    const updated = await ledger.updateIncome('stray', {
      amountMinor: 200,
      categoryId: 'cat_income_salary',
      accountId: checking.id,
      date: '2026-11-03',
    });

    expect(updated).toMatchObject({
      toAccountId: 'stray-destination',
      amountMinor: 200,
      categoryId: 'cat_income_salary',
      date: '2026-11-03',
    });
    expect((await db.entries.get('stray'))?.toAccountId).toBe(
      'stray-destination',
    );
  });

  it('moves the row when the date changes', async () => {
    const { db, ledger, checking, entry } = await setup();
    await db.entries.add({
      id: 'later',
      kind: 'income',
      date: '2027-01-01',
      amountMinor: 100,
      accountId: checking.id,
      categoryId: 'cat_other',
    });

    await ledger.updateIncome(entry.id, {
      amountMinor: entry.amountMinor,
      categoryId: entry.categoryId ?? 'cat_income_other',
      accountId: entry.accountId,
      date: '2027-02-01',
    });

    expect((await ledger.listIncome()).map((row) => row.id)).toEqual([
      entry.id,
      'later',
    ]);
  });

  it('deletes one row and returns the snapshot', async () => {
    const { db, ledger, entry } = await setup();

    const removed = await ledger.deleteIncome(entry.id);

    expect(removed).toEqual(entry);
    expect(await db.entries.count()).toBe(0);
    expect(await ledger.listIncome()).toEqual([]);
  });

  it('rejects deleting a missing id or a non-income row', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'expense',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: checking.id,
      categoryId: 'cat_other',
    });

    await expect(ledger.deleteIncome('missing')).rejects.toMatchObject({
      code: 'unknown-entry',
    });
    await expect(ledger.deleteIncome('expense')).rejects.toMatchObject({
      code: 'unsupported-entry-kind',
    });
    expect(await db.entries.count()).toBe(2);
  });
});

describe('income spending invariants', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, checking };
  }

  it('leaves the current month summary unchanged', async () => {
    const { ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const before = await ledger.monthSummary('2026-11');

    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-03',
    });

    expect(await ledger.monthSummary('2026-11')).toEqual(before);
  });

  it('leaves the previous-month comparison untouched', async () => {
    const { ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const before = await ledger.monthSummary('2026-11');

    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-10-03',
    });

    const after = await ledger.monthSummary('2026-11');
    expect(after).toEqual(before);
    expect(after.previousMonthHasSpending).toBe(false);
  });

  it('keeps income out of an earlier month and category entries', async () => {
    const { ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const summaryBefore = await ledger.monthSummary('2026-11');
    const entriesBefore = await ledger.categoryEntries(
      '2026-11',
      'cat_groceries',
    );

    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-10-03',
    });
    await ledger.addIncome({
      amountMinor: 300000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-03',
    });

    expect(await ledger.monthSummary('2026-10')).toEqual({
      month: '2026-10',
      totalMinor: 0,
      previousMonth: '2026-09',
      previousMonthHasSpending: false,
      rows: [],
    });
    expect(
      await ledger.categoryEntries('2026-10', 'cat_groceries'),
    ).toMatchObject({ totalMinor: 0, rows: [] });
    expect(await ledger.monthSummary('2026-11')).toEqual(summaryBefore);
    expect(
      await ledger.categoryEntries('2026-11', 'cat_groceries'),
    ).toEqual(entriesBefore);
  });

  it('leaves summaries unchanged after correction and removal', async () => {
    const { ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const currentBefore = await ledger.monthSummary('2026-11');
    const previousBefore = await ledger.monthSummary('2026-12');
    const income = await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-03',
    });

    await ledger.updateIncome(income.id, {
      amountMinor: 1,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2027-01-01',
    });
    expect(await ledger.monthSummary('2026-11')).toEqual(currentBefore);
    expect(await ledger.monthSummary('2026-12')).toEqual(previousBefore);

    await ledger.deleteIncome(income.id);
    expect(await ledger.monthSummary('2026-11')).toEqual(currentBefore);
    expect(await ledger.monthSummary('2026-12')).toEqual(previousBefore);
  });
});

describe('income backup round-trip', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, checking };
  }

  async function roundTrip(ledger: Ledger): Promise<Ledger> {
    const data = await ledger.readBackupData();
    const file = createBackupFile(
      data,
      new Date('2026-11-12T12:00:00.000Z'),
    );
    const parsed = parseBackupFile(serializeBackup(file));
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(parsed.data);
    return restored;
  }

  it('reproduces income exactly through a backup file', async () => {
    const { ledger, checking } = await setup();
    const entry = await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-02',
    });

    const data = await ledger.readBackupData();
    expect(data.entries).toContainEqual(entry);

    const restored = await roundTrip(ledger);

    expect(await restored.listIncome()).toEqual([
      {
        id: entry.id,
        date: '2026-11-02',
        amountMinor: 240000,
        categoryName: 'Other income',
        accountId: checking.id,
        accountName: 'Checking',
        accountType: 'checking',
      },
    ]);
  });

  it('restores an empty income list from a v1 file without income', async () => {
    const { ledger } = await setup();

    const restored = await roundTrip(ledger);

    expect(await restored.listIncome()).toEqual([]);
  });

  it('lists a restored income without a category as Uncategorized', async () => {
    const { ledger } = await setup();
    const data = await ledger.readBackupData();
    data.entries.push({
      id: 'no-category',
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: data.accounts[0]?.id ?? '',
    });
    const file = createBackupFile(
      data,
      new Date('2026-11-12T12:00:00.000Z'),
    );
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(
      parseBackupFile(serializeBackup(file)).data,
    );

    expect((await restored.listIncome())[0]).toMatchObject({
      categoryName: UNCATEGORIZED_LABEL,
    });
  });

  it('round-trips a stray toAccountId and ignores it in spending', async () => {
    const { ledger, checking } = await setup();
    const data = await ledger.readBackupData();
    data.entries.push({
      id: 'stray-income',
      kind: 'income',
      date: '2026-11-02',
      amountMinor: 500,
      accountId: checking.id,
      categoryId: 'cat_other',
      toAccountId: 'somewhere',
    });
    const file = createBackupFile(
      data,
      new Date('2026-11-12T12:00:00.000Z'),
    );
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(
      parseBackupFile(serializeBackup(file)).data,
    );

    expect((await restored.listIncome())[0]).toMatchObject({
      id: 'stray-income',
      amountMinor: 500,
    });
    expect((await restored.monthSummary('2026-11')).totalMinor).toBe(0);
  });

  it('lists a restored income whose account is missing', async () => {
    const data: BackupData = {
      accounts: [],
      categories: [],
      entries: [
        {
          id: 'orphan-income',
          kind: 'income',
          date: '2026-11-02',
          amountMinor: 500,
          accountId: 'gone',
          categoryId: 'gone-category',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    };
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(data);

    expect(await restored.listIncome()).toEqual([
      {
        id: 'orphan-income',
        date: '2026-11-02',
        amountMinor: 500,
        categoryName: UNCATEGORIZED_LABEL,
        accountId: 'gone',
        accountName: 'Unknown account',
        accountType: null,
      },
    ]);
  });

  it('keeps the schema at 1 and the backup at 3', () => {
    expect(SCHEMA_VERSION).toBe(1);
    expect(BACKUP_SCHEMA_VERSION).toBe(3);
  });
});

describe('account balances', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    return { db, ledger };
  }

  async function addAccounts(db: BudgetDatabase): Promise<void> {
    await db.accounts.bulkAdd([
      {
        id: 'acct-b',
        name: 'Savings',
        type: 'savings',
        createdAt: '2026-11-02T12:00:00.000Z',
      },
      {
        id: 'acct-a',
        name: 'Checking',
        type: 'checking',
        createdAt: '2026-11-01T12:00:00.000Z',
      },
      {
        id: 'acct-c',
        name: 'Visa',
        type: 'credit',
        createdAt: '2026-11-03T12:00:00.000Z',
      },
    ]);
  }

  it('returns one row per account in listAccounts order', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);

    const rows = await ledger.listAccountBalances();

    expect(rows).toEqual([
      {
        id: 'acct-a',
        name: 'Checking',
        type: 'checking',
        balanceMinor: 0,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
      {
        id: 'acct-b',
        name: 'Savings',
        type: 'savings',
        balanceMinor: 0,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
      {
        id: 'acct-c',
        name: 'Visa',
        type: 'credit',
        balanceMinor: 0,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
    ]);
    expect(rows.map((row) => row.id)).toEqual(
      (await ledger.listAccounts()).map((account) => account.id),
    );
  });

  it('applies expense, income, transfer, and opening effects', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'expense',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 1000,
        accountId: 'acct-a',
        categoryId: 'cat_groceries',
      },
      {
        id: 'income',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 2000,
        accountId: 'acct-a',
        categoryId: 'cat_other',
      },
      {
        id: 'transfer',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: 'acct-a',
        toAccountId: 'acct-b',
      },
      {
        id: 'opening',
        kind: 'opening',
        date: '2026-11-01',
        amountMinor: 300,
        accountId: 'acct-a',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(rows).toMatchObject([
      {
        id: 'acct-a',
        balanceMinor: 800,
        openingBalanceMinor: 300,
        hasOpeningBalance: true,
      },
      {
        id: 'acct-b',
        balanceMinor: 500,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
      {
        id: 'acct-c',
        balanceMinor: 0,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
    ]);
  });

  it('reduces a credit card amount owed with a transfer to it', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'opening',
        kind: 'opening',
        date: '2026-11-03',
        amountMinor: -24000,
        accountId: 'acct-c',
      },
      {
        id: 'payment',
        kind: 'transfer',
        date: '2026-11-04',
        amountMinor: 10000,
        accountId: 'acct-a',
        toAccountId: 'acct-c',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(rows[2]).toMatchObject({
      id: 'acct-c',
      balanceMinor: -14000,
      openingBalanceMinor: -24000,
      hasOpeningBalance: true,
    });
    expect(rows[0]).toMatchObject({ id: 'acct-a', balanceMinor: -10000 });
  });

  it('debits a transfer source with no destination', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.add({
      id: 'no-destination',
      kind: 'transfer',
      date: '2026-11-02',
      amountMinor: 500,
      accountId: 'acct-a',
    });

    const rows = await ledger.listAccountBalances();

    expect(rows[0]).toMatchObject({ id: 'acct-a', balanceMinor: -500 });
    expect(rows[1]).toMatchObject({ id: 'acct-b', balanceMinor: 0 });
  });

  it('applies each transfer side only to a known account', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'unknown-source',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 700,
        accountId: 'gone',
        toAccountId: 'acct-b',
      },
      {
        id: 'unknown-destination',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 300,
        accountId: 'acct-a',
        toAccountId: 'gone',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(rows[0]).toMatchObject({ id: 'acct-a', balanceMinor: -300 });
    expect(rows[1]).toMatchObject({ id: 'acct-b', balanceMinor: 700 });
    expect(rows).toHaveLength(3);
  });

  it('ignores entries whose account is not in accounts', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'orphan-opening',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: 'gone',
      },
      {
        id: 'orphan-expense',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: 'gone',
        categoryId: 'cat_groceries',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(rows.map((row) => row.id)).toEqual([
      'acct-a',
      'acct-b',
      'acct-c',
    ]);
    expect(rows.every((row) => row.balanceMinor === 0)).toBe(true);
  });

  it('treats an opening of zero as set', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.add({
      id: 'zero-opening',
      kind: 'opening',
      date: '2026-11-01',
      amountMinor: 0,
      accountId: 'acct-a',
    });

    const rows = await ledger.listAccountBalances();

    expect(rows[0]).toEqual({
      id: 'acct-a',
      name: 'Checking',
      type: 'checking',
      balanceMinor: 0,
      openingBalanceMinor: 0,
      hasOpeningBalance: true,
    });
  });

  it('returns the movement sum when no opening exists', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'expense',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 1000,
        accountId: 'acct-b',
        categoryId: 'cat_groceries',
      },
      {
        id: 'income',
        kind: 'income',
        date: '2026-11-03',
        amountMinor: 400,
        accountId: 'acct-b',
        categoryId: 'cat_other',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(rows[1]).toMatchObject({
      id: 'acct-b',
      balanceMinor: -600,
      openingBalanceMinor: 0,
      hasOpeningBalance: false,
    });
  });

  it('sums duplicate openings and reports the opening as set', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'opening-1',
        kind: 'opening',
        date: '2026-11-01',
        amountMinor: 100,
        accountId: 'acct-a',
      },
      {
        id: 'opening-2',
        kind: 'opening',
        date: '2026-11-01',
        amountMinor: 250,
        accountId: 'acct-a',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(rows[0]).toMatchObject({
      balanceMinor: 350,
      openingBalanceMinor: 350,
      hasOpeningBalance: true,
    });
  });

  it('includes future-dated entries and takes no month', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.add({
      id: 'future',
      kind: 'expense',
      date: '2099-01-01',
      amountMinor: 900,
      accountId: 'acct-a',
      categoryId: 'cat_groceries',
    });

    expect((await ledger.listAccountBalances())[0]).toMatchObject({
      balanceMinor: -900,
    });
  });

  it('reflects a rename without changing the balance', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.add({
      id: 'opening',
      kind: 'opening',
      date: '2026-11-01',
      amountMinor: 500,
      accountId: 'acct-a',
    });

    await ledger.renameAccount('acct-a', 'Everyday');

    expect((await ledger.listAccountBalances())[0]).toMatchObject({
      name: 'Everyday',
      balanceMinor: 500,
    });
  });

  it('normalizes a computed negative zero', async () => {
    const { db, ledger } = await setup();
    await addAccounts(db);
    await db.entries.bulkAdd([
      {
        id: 'zero-expense',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 0,
        accountId: 'acct-a',
        categoryId: 'cat_groceries',
      },
      {
        id: 'negative-zero-opening',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: -0,
        accountId: 'acct-b',
      },
    ]);

    const rows = await ledger.listAccountBalances();

    expect(Object.is(rows[0]?.balanceMinor, 0)).toBe(true);
    expect(Object.is(rows[1]?.balanceMinor, 0)).toBe(true);
    expect(Object.is(rows[1]?.openingBalanceMinor, 0)).toBe(true);
  });
});

describe('addAccount with an opening', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    return { db, ledger };
  }

  it('writes no entry when the opening is omitted', async () => {
    const { db, ledger } = await setup();

    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });

    expect(await db.entries.count()).toBe(0);
    expect(await ledger.listAccountBalances()).toEqual([
      {
        id: account.id,
        name: 'Checking',
        type: 'checking',
        balanceMinor: 0,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
    ]);
  });

  it.each([1200, 0, -500])(
    'writes one opening of %s dated the creation local date',
    async (amountMinor) => {
      const { db, ledger } = await setup();

      const account = await ledger.addAccount({
        name: 'Checking',
        type: 'checking',
        openingBalanceMinor: amountMinor,
      });

      expect(await db.accounts.count()).toBe(1);
      expect(await db.entries.toArray()).toEqual([
        {
          id: expect.any(String),
          kind: 'opening',
          date: todayLocalDate(new Date(account.createdAt)),
          amountMinor,
          accountId: account.id,
        },
      ]);
    },
  );

  it('stores a credit opening as ledger-signed and reports it', async () => {
    const { ledger } = await setup();

    const account = await ledger.addAccount({
      name: 'Visa',
      type: 'credit',
      openingBalanceMinor: -24000,
    });

    expect((await ledger.listAccountBalances())[0]).toMatchObject({
      id: account.id,
      balanceMinor: -24000,
      openingBalanceMinor: -24000,
      hasOpeningBalance: true,
    });
  });

  it('normalizes a negative zero opening', async () => {
    const { db, ledger } = await setup();

    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
      openingBalanceMinor: -0,
    });

    const [entry] = await db.entries.toArray();
    expect(entry?.accountId).toBe(account.id);
    expect(Object.is(entry?.amountMinor, 0)).toBe(true);
  });

  it.each([NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects an opening of %s and writes nothing',
    async (openingBalanceMinor) => {
      const { db, ledger } = await setup();

      const error = await ledger
        .addAccount({
          name: 'Checking',
          type: 'checking',
          openingBalanceMinor,
        })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-opening-amount' });
      expect(await db.accounts.count()).toBe(0);
      expect(await db.entries.count()).toBe(0);
    },
  );

  it('checks the name and type before the opening', async () => {
    const { ledger } = await setup();

    await expect(
      ledger.addAccount({
        name: '',
        type: 'checking',
        openingBalanceMinor: NaN,
      }),
    ).rejects.toMatchObject({ code: 'invalid-name' });

    await expect(
      ledger.addAccount({
        name: 'Checking',
        type: 'bad' as AccountType,
        openingBalanceMinor: NaN,
      }),
    ).rejects.toMatchObject({ code: 'invalid-account-type' });
  });

  it('returns the stored account with the same id and createdAt', async () => {
    const { db, ledger } = await setup();

    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
      openingBalanceMinor: 100,
    });

    expect(await db.accounts.get(account.id)).toEqual(account);
  });

  it('does not write settings.lastAccountId', async () => {
    const { db, ledger } = await setup();
    await db.settings.update('app', { lastAccountId: 'acct-existing' });

    await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
      openingBalanceMinor: 100,
    });

    expect((await db.settings.get('app'))?.lastAccountId).toBe(
      'acct-existing',
    );
  });
});

describe('setOpeningBalance', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('creates one opening dated the creation local date', async () => {
    const { db, ledger, checking } = await setup();

    await ledger.setOpeningBalance(checking.id, 1500);

    expect(await db.entries.toArray()).toEqual([
      {
        id: expect.any(String),
        kind: 'opening',
        date: todayLocalDate(new Date(checking.createdAt)),
        amountMinor: 1500,
        accountId: checking.id,
      },
    ]);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: 1500,
      openingBalanceMinor: 1500,
      hasOpeningBalance: true,
    });
  });

  it('updates the same opening on a second call', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.setOpeningBalance(checking.id, 1500);
    const [first] = await db.entries.toArray();

    await ledger.setOpeningBalance(checking.id, 2500);

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      id: first?.id,
      kind: 'opening',
      amountMinor: 2500,
      accountId: checking.id,
    });
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: 2500,
      openingBalanceMinor: 2500,
      hasOpeningBalance: true,
    });
  });

  it('clears every opening and restores the movement-only balance', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.setOpeningBalance(checking.id, 1000);
    await ledger.addExpense({
      amountMinor: 300,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });

    await ledger.setOpeningBalance(checking.id, null);

    expect(await db.entries.toArray()).toEqual([
      expect.objectContaining({ kind: 'expense', amountMinor: 300 }),
    ]);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: -300,
      openingBalanceMinor: 0,
      hasOpeningBalance: false,
    });
  });

  it('is a no-op when clearing an account with no opening', async () => {
    const { db, ledger, checking } = await setup();

    await ledger.setOpeningBalance(checking.id, null);

    expect(await db.entries.count()).toBe(0);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: 0,
      hasOpeningBalance: false,
    });
  });

  it('rejects an unknown account and writes nothing', async () => {
    const { db, ledger } = await setup();

    const error = await ledger
      .setOpeningBalance('missing', 100)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-account' });
    expect(await db.entries.count()).toBe(0);
  });

  it.each([NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects an amount of %s and writes nothing',
    async (amountMinor) => {
      const { db, ledger, checking } = await setup();

      const error = await ledger
        .setOpeningBalance(checking.id, amountMinor)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LedgerError);
      expect(error).toMatchObject({ code: 'invalid-opening-amount' });
      expect(await db.entries.count()).toBe(0);
    },
  );

  it.each([0, -500])('accepts the safe integer %s', async (amountMinor) => {
    const { db, ledger, checking } = await setup();

    await ledger.setOpeningBalance(checking.id, amountMinor);

    const [entry] = await db.entries.toArray();
    expect(entry).toMatchObject({
      kind: 'opening',
      amountMinor,
      accountId: checking.id,
    });
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: amountMinor,
      openingBalanceMinor: amountMinor,
      hasOpeningBalance: true,
    });
  });

  it('normalizes a negative zero amount', async () => {
    const { db, ledger, checking } = await setup();

    await ledger.setOpeningBalance(checking.id, -0);

    const [entry] = await db.entries.toArray();
    expect(Object.is(entry?.amountMinor, 0)).toBe(true);
  });

  it('collapses duplicate openings to the lowest id on set and clear', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'opening-b',
        kind: 'opening',
        date: '2026-11-01',
        amountMinor: 100,
        accountId: checking.id,
      },
      {
        id: 'opening-a',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: 250,
        accountId: checking.id,
      },
    ]);

    await ledger.setOpeningBalance(checking.id, 999);

    expect(await db.entries.toArray()).toEqual([
      {
        id: 'opening-a',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: 999,
        accountId: checking.id,
      },
    ]);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: 999,
      openingBalanceMinor: 999,
      hasOpeningBalance: true,
    });

    await db.entries.add({
      id: 'opening-c',
      kind: 'opening',
      date: '2026-11-03',
      amountMinor: 500,
      accountId: checking.id,
    });
    await ledger.setOpeningBalance(checking.id, null);

    expect(await db.entries.count()).toBe(0);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id)).toMatchObject({
      balanceMinor: 0,
      openingBalanceMinor: 0,
      hasOpeningBalance: false,
    });
  });

  it('preserves stray fields on an updated opening', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'stray',
      kind: 'opening',
      date: '2026-11-01',
      amountMinor: 100,
      accountId: checking.id,
      categoryId: 'cat_groceries',
      toAccountId: 'elsewhere',
    });

    await ledger.setOpeningBalance(checking.id, 400);

    expect(await db.entries.get('stray')).toEqual({
      id: 'stray',
      kind: 'opening',
      date: '2026-11-01',
      amountMinor: 400,
      accountId: checking.id,
      categoryId: 'cat_groceries',
      toAccountId: 'elsewhere',
    });
  });

  it('leaves the account and settings untouched', async () => {
    const { db, ledger, checking } = await setup();
    await db.settings.update('app', { lastAccountId: checking.id });

    await ledger.setOpeningBalance(checking.id, 100);

    expect(await db.accounts.get(checking.id)).toEqual(checking);
    expect((await db.settings.get('app'))?.lastAccountId).toBe(checking.id);
  });

  it('falls back to today for a non-date createdAt', async () => {
    const { db, ledger } = await setup();
    await db.accounts.add({
      id: 'broken',
      name: 'Broken',
      type: 'checking',
      createdAt: 'not-a-date',
    });

    await ledger.setOpeningBalance('broken', 100);

    const [entry] = await db.entries.toArray();
    expect(entry?.date).toBe(todayLocalDate());
    expect(isValidLocalDate(entry?.date ?? '')).toBe(true);
  });
});

describe('account entries', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const savings = await ledger.addAccount({
      name: 'Savings',
      type: 'savings',
    });
    const visa = await ledger.addAccount({
      name: 'Visa',
      type: 'credit',
    });
    return { db, ledger, checking, savings, visa };
  }

  it('returns null for an unknown account', async () => {
    const { ledger } = await setup();

    expect(await ledger.accountEntries('missing')).toBeNull();
  });

  it('returns account details, balance, and mixed movement rows', async () => {
    const { db, ledger, checking, savings, visa } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'opening',
        kind: 'opening',
        date: '2026-11-01',
        amountMinor: 10000,
        accountId: checking.id,
      },
      {
        id: 'expense-1',
        kind: 'expense',
        date: '2026-11-05',
        amountMinor: 1234,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'income-1',
        kind: 'income',
        date: '2026-11-15',
        amountMinor: 200000,
        accountId: checking.id,
        categoryId: 'cat_income_salary',
      },
      {
        id: 'transfer-1',
        kind: 'transfer',
        date: '2026-11-10',
        amountMinor: 5000,
        accountId: checking.id,
        toAccountId: savings.id,
      },
      {
        id: 'savings-expense',
        kind: 'expense',
        date: '2026-11-07',
        amountMinor: 700,
        accountId: savings.id,
        categoryId: 'cat_groceries',
      },
    ]);

    expect(await ledger.accountEntries(checking.id)).toEqual({
      accountId: checking.id,
      accountName: 'Checking',
      accountType: 'checking',
      balanceMinor: 203766,
      rows: [
        {
          id: 'income-1',
          kind: 'income',
          date: '2026-11-15',
          amountMinor: 200000,
          direction: 'in',
          categoryName: 'Salary',
          otherAccountId: null,
          otherAccountName: null,
          otherAccountType: null,
        },
        {
          id: 'transfer-1',
          kind: 'transfer',
          date: '2026-11-10',
          amountMinor: 5000,
          direction: 'out',
          categoryName: null,
          otherAccountId: savings.id,
          otherAccountName: 'Savings',
          otherAccountType: 'savings',
        },
        {
          id: 'expense-1',
          kind: 'expense',
          date: '2026-11-05',
          amountMinor: 1234,
          direction: 'out',
          categoryName: 'Groceries',
          otherAccountId: null,
          otherAccountName: null,
          otherAccountType: null,
        },
      ],
    });

    expect(await ledger.accountEntries(savings.id)).toMatchObject({
      accountId: savings.id,
      accountName: 'Savings',
      accountType: 'savings',
      balanceMinor: 4300,
      rows: [
        {
          id: 'transfer-1',
          kind: 'transfer',
          direction: 'in',
          amountMinor: 5000,
          otherAccountId: checking.id,
          otherAccountName: 'Checking',
          otherAccountType: 'checking',
        },
        {
          id: 'savings-expense',
          kind: 'expense',
          direction: 'out',
          amountMinor: 700,
          categoryName: 'Groceries',
        },
      ],
    });
    expect(await ledger.accountEntries(visa.id)).toMatchObject({
      accountId: visa.id,
      accountName: 'Visa',
      accountType: 'credit',
      balanceMinor: 0,
      rows: [],
    });

    const balances = await ledger.listAccountBalances();
    for (const account of [checking, savings, visa]) {
      expect((await ledger.accountEntries(account.id))?.balanceMinor).toBe(
        balanceRow(balances, account.id).balanceMinor,
      );
    }
  });

  it('sorts rows by date descending then id descending', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'entry-a',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-b',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 200,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'entry-c',
        kind: 'expense',
        date: '2026-11-03',
        amountMinor: 300,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
    ]);

    const result = await ledger.accountEntries(checking.id);

    expect(result?.rows.map((row) => row.id)).toEqual([
      'entry-c',
      'entry-b',
      'entry-a',
    ]);
  });

  it('resolves archived, renamed, missing, and absent category names', async () => {
    const { db, ledger, checking } = await setup();
    await db.categories.update('cat_groceries', { archived: true });
    await db.categories.update('cat_fun', { name: 'Entertainment' });
    await db.entries.bulkAdd([
      {
        id: 'archived',
        kind: 'expense',
        date: '2026-11-01',
        amountMinor: 100,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'renamed',
        kind: 'expense',
        date: '2026-11-02',
        amountMinor: 200,
        accountId: checking.id,
        categoryId: 'cat_fun',
      },
      {
        id: 'missing-category',
        kind: 'expense',
        date: '2026-11-03',
        amountMinor: 300,
        accountId: checking.id,
        categoryId: 'cat_missing',
      },
      {
        id: 'no-category',
        kind: 'income',
        date: '2026-11-04',
        amountMinor: 400,
        accountId: checking.id,
      },
    ]);

    const result = await ledger.accountEntries(checking.id);
    const names = Object.fromEntries(
      (result?.rows ?? []).map((row) => [row.id, row.categoryName]),
    );

    expect(names).toEqual({
      archived: 'Groceries',
      renamed: 'Entertainment',
      'missing-category': 'Uncategorized',
      'no-category': 'Uncategorized',
    });
  });

  it('resolves transfer counterparties and unknown or absent accounts', async () => {
    const { db, ledger, checking, visa } = await setup();
    await db.entries.bulkAdd([
      {
        id: 'to-visa',
        kind: 'transfer',
        date: '2026-11-04',
        amountMinor: 500,
        accountId: checking.id,
        toAccountId: visa.id,
      },
      {
        id: 'to-missing',
        kind: 'transfer',
        date: '2026-11-03',
        amountMinor: 600,
        accountId: checking.id,
        toAccountId: 'acct-missing',
      },
      {
        id: 'no-destination',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 700,
        accountId: checking.id,
      },
    ]);

    const result = await ledger.accountEntries(checking.id);
    const byId = new Map(
      (result?.rows ?? []).map((row) => [row.id, row]),
    );

    expect(byId.get('to-visa')).toMatchObject({
      kind: 'transfer',
      direction: 'out',
      otherAccountId: visa.id,
      otherAccountName: 'Visa',
      otherAccountType: 'credit',
    });
    expect(byId.get('to-missing')).toMatchObject({
      otherAccountId: 'acct-missing',
      otherAccountName: 'Unknown account',
      otherAccountType: null,
    });
    expect(byId.get('no-destination')).toMatchObject({
      otherAccountId: '',
      otherAccountName: 'Unknown account',
      otherAccountType: null,
    });
  });

  it('returns empty rows for an empty account and an opening-only account', async () => {
    const { ledger } = await setup();
    const empty = await ledger.addAccount({
      name: 'Empty',
      type: 'checking',
    });
    const withOpening = await ledger.addAccount({
      name: 'With opening',
      type: 'savings',
      openingBalanceMinor: 25000,
    });

    expect(await ledger.accountEntries(empty.id)).toMatchObject({
      accountId: empty.id,
      balanceMinor: 0,
      rows: [],
    });
    expect(await ledger.accountEntries(withOpening.id)).toMatchObject({
      accountId: withOpening.id,
      balanceMinor: 25000,
      rows: [],
    });
  });

  it('lists a self-transfer once as out and nets it to zero', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'self',
      kind: 'transfer',
      date: '2026-11-02',
      amountMinor: 500,
      accountId: checking.id,
      toAccountId: checking.id,
    });

    const result = await ledger.accountEntries(checking.id);

    expect(result?.balanceMinor).toBe(0);
    expect(result?.rows).toEqual([
      {
        id: 'self',
        kind: 'transfer',
        date: '2026-11-02',
        amountMinor: 500,
        direction: 'out',
        categoryName: null,
        otherAccountId: checking.id,
        otherAccountName: 'Checking',
        otherAccountType: 'checking',
      },
    ]);
  });

  it('reads without writing accounts, entries, categories, or settings', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'expense-1',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: checking.id,
      categoryId: 'cat_groceries',
    });
    const snapshot = async () => ({
      accounts: await db.accounts.toArray(),
      entries: await db.entries.toArray(),
      categories: await db.categories.toArray(),
      settings: await db.settings.toArray(),
    });
    const before = await snapshot();

    await ledger.accountEntries(checking.id);

    expect(await snapshot()).toEqual(before);
  });

  it('matches listAccountBalances for every account after ledger writes', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
      openingBalanceMinor: 10000,
    });
    const visa = await ledger.addAccount({
      name: 'Visa',
      type: 'credit',
      openingBalanceMinor: -24000,
    });
    await ledger.addAccount({ name: 'Empty', type: 'savings' });
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addIncome({
      amountMinor: 200000,
      categoryId: 'cat_income_salary',
      accountId: checking.id,
      date: '2026-11-15',
    });
    await ledger.addTransfer({
      amountMinor: 5000,
      accountId: checking.id,
      toAccountId: visa.id,
      date: '2026-11-10',
    });

    const balances = await ledger.listAccountBalances();
    for (const row of balances) {
      expect((await ledger.accountEntries(row.id))?.balanceMinor).toBe(
        row.balanceMinor,
      );
    }
  });
});

describe('opening balance invariants', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    const card = await ledger.addAccount({ name: 'Visa', type: 'credit' });
    return { db, ledger, checking, card };
  }

  it('leaves spending reads unchanged', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 2000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-10-02',
    });
    const current = await ledger.monthSummary('2026-11');
    const previous = await ledger.monthSummary('2026-10');
    const entries = await ledger.categoryEntries('2026-11', 'cat_groceries');

    await db.entries.bulkAdd([
      {
        id: 'opening-current',
        kind: 'opening',
        date: '2026-11-05',
        amountMinor: 500,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'opening-previous',
        kind: 'opening',
        date: '2026-10-05',
        amountMinor: 700,
        accountId: checking.id,
        categoryId: 'cat_groceries',
      },
    ]);

    expect(await ledger.monthSummary('2026-11')).toEqual(current);
    expect(await ledger.monthSummary('2026-10')).toEqual(previous);
    expect(
      await ledger.categoryEntries('2026-11', 'cat_groceries'),
    ).toEqual(entries);
  });

  it('never lists an opening as income or a transfer', async () => {
    const { db, ledger, checking } = await setup();
    await db.entries.add({
      id: 'opening',
      kind: 'opening',
      date: '2026-11-02',
      amountMinor: 500,
      accountId: checking.id,
    });

    expect(await ledger.listIncome()).toEqual([]);
    expect(await ledger.listTransfers()).toEqual([]);
  });

  it('updates balances after expense, income, and transfer changes', async () => {
    const { ledger, checking, card } = await setup();

    const expense = await ledger.addExpense({
      amountMinor: 1000,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    expect(balanceRow(await ledger.listAccountBalances(), checking.id).balanceMinor).toBe(
      -1000,
    );

    await ledger.updateExpense(expense.id, {
      amountMinor: 1500,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    expect(balanceRow(await ledger.listAccountBalances(), checking.id).balanceMinor).toBe(
      -1500,
    );

    await ledger.deleteExpense(expense.id);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id).balanceMinor).toBe(0);

    const income = await ledger.addIncome({
      amountMinor: 2000,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-02',
    });
    expect(balanceRow(await ledger.listAccountBalances(), checking.id).balanceMinor).toBe(
      2000,
    );

    await ledger.updateIncome(income.id, {
      amountMinor: 2500,
      categoryId: 'cat_income_other',
      accountId: checking.id,
      date: '2026-11-02',
    });
    expect(balanceRow(await ledger.listAccountBalances(), checking.id).balanceMinor).toBe(
      2500,
    );

    await ledger.deleteIncome(income.id);
    expect(balanceRow(await ledger.listAccountBalances(), checking.id).balanceMinor).toBe(0);

    const transfer = await ledger.addTransfer({
      amountMinor: 700,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    const afterAdd = await ledger.listAccountBalances();
    expect(balanceRow(afterAdd, checking.id).balanceMinor).toBe(-700);
    expect(balanceRow(afterAdd, card.id).balanceMinor).toBe(700);

    await ledger.updateTransfer(transfer.id, {
      amountMinor: 900,
      accountId: checking.id,
      toAccountId: card.id,
      date: '2026-11-02',
    });
    const afterUpdate = await ledger.listAccountBalances();
    expect(balanceRow(afterUpdate, checking.id).balanceMinor).toBe(-900);
    expect(balanceRow(afterUpdate, card.id).balanceMinor).toBe(900);

    await ledger.deleteTransfer(transfer.id);
    const afterDelete = await ledger.listAccountBalances();
    expect(balanceRow(afterDelete, checking.id).balanceMinor).toBe(0);
    expect(balanceRow(afterDelete, card.id).balanceMinor).toBe(0);
  });
});

describe('opening balance backup round-trip', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const checking = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, checking };
  }

  async function roundTrip(ledger: Ledger): Promise<Ledger> {
    const data = await ledger.readBackupData();
    const file = createBackupFile(
      data,
      new Date('2026-11-12T12:00:00.000Z'),
    );
    const parsed = parseBackupFile(serializeBackup(file));
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup(parsed.data);
    return restored;
  }

  it('reproduces an opening exactly through a backup file', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.setOpeningBalance(checking.id, -1500);
    await ledger.addExpense({
      amountMinor: 300,
      categoryId: 'cat_groceries',
      accountId: checking.id,
      date: '2026-11-02',
    });
    const data = await ledger.readBackupData();
    expect(data.entries).toContainEqual(
      expect.objectContaining({ kind: 'opening', amountMinor: -1500 }),
    );

    const restored = await roundTrip(ledger);

    expect(await restored.listAccountBalances()).toEqual([
      {
        id: checking.id,
        name: 'Checking',
        type: 'checking',
        balanceMinor: -1800,
        openingBalanceMinor: -1500,
        hasOpeningBalance: true,
      },
    ]);
    const freshDb = openDatabase();
    const fresh = createLedger(freshDb);
    await fresh.restoreBackup(data);
    expect(await freshDb.entries.toArray()).toContainEqual(
      expect.objectContaining({ kind: 'opening', amountMinor: -1500 }),
    );
  });

  it('restores an older file without openings', async () => {
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup({
      accounts: [
        {
          id: 'acct-1',
          name: 'Checking',
          type: 'checking',
          createdAt: '2026-11-01T12:00:00.000Z',
        },
      ],
      categories: [],
      entries: [
        {
          id: 'expense',
          kind: 'expense',
          date: '2026-11-02',
          amountMinor: 300,
          accountId: 'acct-1',
          categoryId: 'cat_groceries',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    });

    expect(await restored.listAccountBalances()).toEqual([
      {
        id: 'acct-1',
        name: 'Checking',
        type: 'checking',
        balanceMinor: -300,
        openingBalanceMinor: 0,
        hasOpeningBalance: false,
      },
    ]);
  });

  it('sums duplicate restored openings and collapses them on set', async () => {
    const fresh = openDatabase();
    const restored = createLedger(fresh);
    await restored.restoreBackup({
      accounts: [
        {
          id: 'acct-1',
          name: 'Checking',
          type: 'checking',
          createdAt: '2026-11-01T12:00:00.000Z',
        },
      ],
      categories: [],
      entries: [
        {
          id: 'opening-b',
          kind: 'opening',
          date: '2026-11-01',
          amountMinor: 100,
          accountId: 'acct-1',
        },
        {
          id: 'opening-a',
          kind: 'opening',
          date: '2026-11-02',
          amountMinor: 250,
          accountId: 'acct-1',
        },
      ],
      settings: { currency: 'CAD', currencyExponent: 2 },
    });

    expect((await restored.listAccountBalances())[0]).toMatchObject({
      balanceMinor: 350,
      openingBalanceMinor: 350,
      hasOpeningBalance: true,
    });

    await restored.setOpeningBalance('acct-1', 500);

    expect(await fresh.entries.toArray()).toEqual([
      {
        id: 'opening-a',
        kind: 'opening',
        date: '2026-11-02',
        amountMinor: 500,
        accountId: 'acct-1',
      },
    ]);
  });

  it('replaces the destination opening on restore', async () => {
    const { db, ledger, checking } = await setup();
    await ledger.setOpeningBalance(checking.id, 999);
    const data = await ledger.readBackupData();
    data.accounts = [
      {
        id: 'acct-new',
        name: 'New',
        type: 'checking',
        createdAt: '2026-11-05T12:00:00.000Z',
      },
    ];
    data.entries = [
      {
        id: 'opening-new',
        kind: 'opening',
        date: '2026-11-05',
        amountMinor: 100,
        accountId: 'acct-new',
      },
    ];

    await ledger.restoreBackup(data);

    expect(await db.entries.toArray()).toEqual([
      {
        id: 'opening-new',
        kind: 'opening',
        date: '2026-11-05',
        amountMinor: 100,
        accountId: 'acct-new',
      },
    ]);
    expect((await ledger.listAccountBalances())[0]).toMatchObject({
      id: 'acct-new',
      balanceMinor: 100,
      hasOpeningBalance: true,
    });
  });

  it('keeps the schema at 1 and the backup at 3', () => {
    expect(SCHEMA_VERSION).toBe(1);
    expect(BACKUP_SCHEMA_VERSION).toBe(3);
  });
});

describe('remembered categories', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, account };
  }

  it('addExpense remembers the expense category and preserves other settings', async () => {
    const { db, ledger, account } = await setup();
    await db.settings.update('app', {
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });

    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });

    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
      lastAccountId: account.id,
      lastExpenseCategoryId: 'cat_groceries',
      lastBackupAt: '2026-11-09T08:00:00.000Z',
    });
  });

  it('addIncome remembers the income category and leaves lastAccountId alone', async () => {
    const { db, ledger, account } = await setup();
    await db.settings.update('app', { lastAccountId: 'acct-previous' });

    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-02',
    });

    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
      lastAccountId: 'acct-previous',
      lastIncomeCategoryId: 'cat_income_other',
    });
  });

  it('keeps expense and income remembered categories independent', async () => {
    const { db, ledger, account } = await setup();

    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });
    expect(
      (await db.settings.get('app'))?.lastIncomeCategoryId,
    ).toBeUndefined();

    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-02',
    });

    const settings = await db.settings.get('app');
    expect(settings?.lastExpenseCategoryId).toBe('cat_groceries');
    expect(settings?.lastIncomeCategoryId).toBe('cat_income_other');
  });

  it('updates write neither remembered field', async () => {
    const { db, ledger, account } = await setup();
    const expense = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });
    const income = await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-02',
    });
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
      lastIncomeCategoryId: 'cat_income_other',
    });

    await ledger.updateExpense(expense.id, {
      amountMinor: 2000,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-03',
    });
    await ledger.updateIncome(income.id, {
      amountMinor: 250000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-03',
    });

    expect(await db.settings.get('app')).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
      lastAccountId: account.id,
      lastExpenseCategoryId: 'cat_groceries',
      lastIncomeCategoryId: 'cat_income_other',
    });
  });

  it('a failed add writes no entry and leaves settings unchanged', async () => {
    const { db, ledger, account } = await setup();
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
    });
    const before = await db.settings.get('app');

    const error = await ledger
      .addExpense({
        amountMinor: 100,
        categoryId: 'cat_missing',
        accountId: account.id,
        date: '2026-11-02',
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LedgerError);
    expect(error).toMatchObject({ code: 'unknown-category' });
    expect(await db.entries.count()).toBe(0);
    expect(await db.settings.get('app')).toEqual(before);
  });

  it('readBackupData and createBackupFile omit the remembered categories', async () => {
    const { db, ledger } = await setup();
    await db.settings.update('app', {
      lastExpenseCategoryId: 'cat_groceries',
      lastIncomeCategoryId: 'cat_income_other',
    });

    const data = await ledger.readBackupData();

    expect(data.settings).toEqual({ currency: 'CAD', currencyExponent: 2 });
    expect('lastExpenseCategoryId' in data.settings).toBe(false);
    expect('lastIncomeCategoryId' in data.settings).toBe(false);

    const file = createBackupFile(
      data,
      new Date('2026-12-12T10:00:00.000Z'),
    );
    const text = serializeBackup(file);
    expect(file.data.settings).toEqual({
      currency: 'CAD',
      currencyExponent: 2,
    });
    expect(text).not.toContain('lastExpenseCategoryId');
    expect(text).not.toContain('lastIncomeCategoryId');
  });

  it('restoreBackup drops both remembered categories', async () => {
    const { db, ledger, account } = await setup();
    await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.addIncome({
      amountMinor: 240000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-02',
    });

    await ledger.restoreBackup({
      accounts: [],
      categories: [],
      entries: [],
      settings: { currency: 'CAD', currencyExponent: 2 },
    });

    const settings = await ledger.getSettings();
    expect(settings).toEqual({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
    });
    expect(settings.lastExpenseCategoryId).toBeUndefined();
    expect(settings.lastIncomeCategoryId).toBeUndefined();
  });

  it('keeps the schema at 1 and the backup at 3', () => {
    expect(SCHEMA_VERSION).toBe(1);
    expect(BACKUP_SCHEMA_VERSION).toBe(3);
  });
});

describe('category side boot migration', () => {
  type NoSideCategory = Omit<Category, 'side'> & { side?: unknown };

  async function seedLegacyDatabase(
    db: BudgetDatabase,
    categories: NoSideCategory[],
  ): Promise<void> {
    await db.settings.add({
      id: 'app',
      currency: 'CAD',
      currencyExponent: 2,
      lastExpenseCategoryId: 'cat_groceries',
      lastIncomeCategoryId: 'cat_income_other',
    });
    await db.categories.bulkAdd(categories as unknown as Category[]);
    await db.entries.bulkAdd([
      {
        id: 'legacy-expense',
        kind: 'expense',
        date: '2026-10-02',
        amountMinor: 100,
        accountId: 'acct-1',
        categoryId: 'cat_expense_only',
      },
      {
        id: 'legacy-income',
        kind: 'income',
        date: '2026-10-03',
        amountMinor: 200,
        accountId: 'acct-1',
        categoryId: 'cat_income_only',
      },
      {
        id: 'legacy-both-expense',
        kind: 'expense',
        date: '2026-10-04',
        amountMinor: 300,
        accountId: 'acct-1',
        categoryId: 'cat_both',
      },
      {
        id: 'legacy-both-income',
        kind: 'income',
        date: '2026-10-05',
        amountMinor: 400,
        accountId: 'acct-1',
        categoryId: 'cat_both',
      },
    ]);
  }

  function legacyCategories(): NoSideCategory[] {
    return [
      { id: 'cat_expense_only', name: 'Expense only', archived: false },
      { id: 'cat_income_only', name: 'Income only', archived: false },
      { id: 'cat_both', name: 'Both', archived: false },
      { id: 'cat_housing', name: 'Housing', archived: false },
      { id: 'cat_user', name: 'Mine', archived: false },
      {
        id: 'cat_preexisting',
        name: 'Already set',
        side: 'income',
        archived: false,
      },
    ];
  }

  it('classifies existing rows by use and leaves everything else untouched', async () => {
    const db = openDatabase();
    await seedLegacyDatabase(db, legacyCategories());
    const entriesBefore = await db.entries.toArray();
    const settingsBefore = await db.settings.toArray();
    const namesBefore = (await db.categories.toArray()).map((category) => [
      category.id,
      category.name,
      category.archived,
    ]);

    const ledger = createLedger(db);
    await ledger.initialize();

    const categories = await db.categories.toArray();
    expect(
      Object.fromEntries(
        categories.map((category) => [category.id, category.side]),
      ),
    ).toEqual({
      cat_expense_only: 'expense',
      cat_income_only: 'income',
      cat_both: 'both',
      cat_housing: 'expense',
      cat_user: 'both',
      cat_preexisting: 'income',
    });
    expect(await db.entries.toArray()).toEqual(entriesBefore);
    expect(await db.settings.toArray()).toEqual(settingsBefore);
    expect(
      categories.map((category) => [
        category.id,
        category.name,
        category.archived,
      ]),
    ).toEqual(namesBefore);
    expect(categories).toHaveLength(6);
  });

  it('is a no-op on a second boot', async () => {
    const db = openDatabase();
    await seedLegacyDatabase(db, legacyCategories());
    const ledger = createLedger(db);
    await ledger.initialize();
    const categoriesAfterFirst = await db.categories.toArray();
    const entriesAfterFirst = await db.entries.toArray();
    const settingsAfterFirst = await db.settings.toArray();

    await ledger.initialize();

    expect(await db.categories.toArray()).toEqual(categoriesAfterFirst);
    expect(await db.entries.toArray()).toEqual(entriesAfterFirst);
    expect(await db.settings.toArray()).toEqual(settingsAfterFirst);
  });

  it('classifies a side-less row added by an older app on the next boot', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    await db.entries.add({
      id: 'late-expense',
      kind: 'expense',
      date: '2026-11-02',
      amountMinor: 100,
      accountId: 'acct-1',
      categoryId: 'cat_late_used',
    });
    await db.categories.bulkAdd([
      {
        id: 'cat_late_used',
        name: 'Late used',
        archived: false,
      },
      {
        id: 'cat_late_unused',
        name: 'Late unused',
        archived: false,
      },
    ] as unknown as Category[]);

    await ledger.initialize();

    expect((await db.categories.get('cat_late_used'))?.side).toBe('expense');
    expect((await db.categories.get('cat_late_unused'))?.side).toBe('both');
  });

  it('does not seed suggestions into an existing ledger', async () => {
    const db = openDatabase();
    await seedLegacyDatabase(db, legacyCategories());
    const ledger = createLedger(db);

    await ledger.initialize();

    expect(await db.categories.count()).toBe(6);
    expect(
      (await ledger.listMissingSuggestedCategories()).map(
        (suggested) => suggested.id,
      ),
    ).toContain('cat_income_salary');
  });

  it('keeps the Dexie schema version at 1', async () => {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();

    expect(SCHEMA_VERSION).toBe(1);
  });
});

describe('category sides at the ledger seam', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, account };
  }

  it('requires a valid side on add and names the existing side on duplicates', async () => {
    const { db, ledger } = await setup();

    await expect(
      ledger.addCategory({ name: 'Coffee', side: 'refund' as 'both' }),
    ).rejects.toMatchObject({ code: 'invalid-category-side' });
    await expect(
      ledger.addCategory({ name: 'Coffee', side: undefined as never }),
    ).rejects.toMatchObject({ code: 'invalid-category-side' });
    await expect(
      ledger.addCategory({ name: 'groceries', side: 'expense' }),
    ).rejects.toMatchObject({
      code: 'duplicate-category-name',
      existingCategoryName: 'Groceries',
      existingCategorySide: 'expense',
    });
    await expect(
      ledger.addCategory({ name: 'groceries', side: 'both' }),
    ).rejects.toMatchObject({
      code: 'duplicate-category-name',
      existingCategorySide: 'expense',
    });
    expect(await db.categories.count()).toBe(13);
  });

  it('allows one name per non-overlapping side and blocks an archived name', async () => {
    const { db, ledger } = await setup();

    const expense = await ledger.addCategory({
      name: 'Consulting',
      side: 'expense',
    });
    const income = await ledger.addCategory({
      name: 'Consulting',
      side: 'income',
    });
    expect(expense.id).not.toBe(income.id);
    await expect(
      ledger.addCategory({ name: 'Consulting', side: 'both' }),
    ).rejects.toMatchObject({
      code: 'duplicate-category-name',
      existingCategoryName: 'Consulting',
    });

    await ledger.setCategoryArchived(income.id, true);
    await expect(
      ledger.addCategory({ name: 'consulting', side: 'income' }),
    ).rejects.toMatchObject({
      code: 'duplicate-category-name',
      existingCategoryName: 'Consulting',
    });
    expect(await db.categories.count()).toBe(15);
  });

  it('re-sides and renames in one update, excluding self from uniqueness', async () => {
    const { db, ledger } = await setup();

    await ledger.updateCategory('cat_groceries', {
      name: 'GROCERIES',
      side: 'income',
    });

    expect(await db.categories.get('cat_groceries')).toEqual({
      id: 'cat_groceries',
      name: 'GROCERIES',
      side: 'income',
      archived: false,
    });
    await expect(
      ledger.updateCategory('cat_groceries', {
        name: 'Salary',
        side: 'income',
      }),
    ).rejects.toMatchObject({
      code: 'duplicate-category-name',
      existingCategorySide: 'income',
    });
    await expect(
      ledger.updateCategory('cat_missing', {
        name: 'Food',
        side: 'expense',
      }),
    ).rejects.toMatchObject({ code: 'unknown-category' });
  });

  it('allows a side change with history and leaves entries untouched', async () => {
    const { db, ledger, account } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });

    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'income',
    });

    expect(await db.entries.get(entry.id)).toEqual(entry);
    expect((await db.categories.get('cat_groceries'))?.side).toBe('income');
  });

  it('counts usage by kind and ignores transfers and openings', async () => {
    const { db, ledger, account } = await setup();
    const shared = await ledger.addCategory({
      name: 'Shared',
      side: 'both',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: shared.id,
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.addIncome({
      amountMinor: 200,
      categoryId: shared.id,
      accountId: account.id,
      date: '2026-11-03',
    });
    await db.entries.bulkAdd([
      {
        id: 'transfer-with-category',
        kind: 'transfer',
        date: '2026-11-04',
        amountMinor: 300,
        accountId: account.id,
        toAccountId: account.id,
        categoryId: shared.id,
      },
      {
        id: 'opening-with-category',
        kind: 'opening',
        date: '2026-11-05',
        amountMinor: 400,
        accountId: account.id,
        categoryId: shared.id,
      },
    ]);

    expect(await ledger.categoryUsage(shared.id)).toEqual({
      expenseEntries: 1,
      incomeEntries: 1,
    });
    expect(await ledger.categoryUsage('cat_fun')).toEqual({
      expenseEntries: 0,
      incomeEntries: 0,
    });
    await expect(ledger.categoryUsage('cat_missing')).rejects.toMatchObject({
      code: 'unknown-category',
    });
  });

  it('returns at most five recent categories, newest by date then id', async () => {
    const { ledger, account } = await setup();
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
        accountId: account.id,
        date,
      });
    }

    expect(
      (await ledger.listRecentCategories('expense')).map(
        (category) => category.id,
      ),
    ).toEqual([
      'cat_groceries',
      'cat_housing',
      'cat_bills',
      'cat_shopping',
      'cat_health',
    ]);
  });

  it('orders a both category independently per side', async () => {
    const { ledger, account } = await setup();
    const shared = await ledger.addCategory({
      name: 'Shared',
      side: 'both',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: shared.id,
      accountId: account.id,
      date: '2026-11-01',
    });
    await ledger.addIncome({
      amountMinor: 100,
      categoryId: shared.id,
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-03',
    });
    await ledger.addIncome({
      amountMinor: 100,
      categoryId: 'cat_income_salary',
      accountId: account.id,
      date: '2026-11-04',
    });

    expect(
      (await ledger.listRecentCategories('expense')).map(
        (category) => category.id,
      ),
    ).toEqual(['cat_fun', shared.id]);
    expect(
      (await ledger.listRecentCategories('income')).map(
        (category) => category.id,
      ),
    ).toEqual(['cat_income_salary', shared.id]);
  });

  it('skips archived, side-mismatched, and missing recent categories', async () => {
    const { db, ledger, account } = await setup();
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-01',
    });
    await ledger.setCategoryArchived('cat_fun', true);
    await db.entries.bulkAdd([
      {
        id: 'raw-income-expense-category',
        kind: 'income',
        date: '2026-11-02',
        amountMinor: 100,
        accountId: account.id,
        categoryId: 'cat_groceries',
      },
      {
        id: 'raw-income-missing-category',
        kind: 'income',
        date: '2026-11-03',
        amountMinor: 100,
        accountId: account.id,
        categoryId: 'gone',
      },
    ]);

    expect(await ledger.listRecentCategories('expense')).toEqual([]);
    expect(await ledger.listRecentCategories('income')).toEqual([]);
  });

  it('drops deleted history and reorders on a corrected date', async () => {
    const { ledger, account } = await setup();
    const fun = await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-01',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_health',
      accountId: account.id,
      date: '2026-11-02',
    });
    expect(
      (await ledger.listRecentCategories('expense')).map(
        (category) => category.id,
      ),
    ).toEqual(['cat_health', 'cat_fun']);

    await ledger.updateExpense(fun.id, {
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-03',
    });
    expect(
      (await ledger.listRecentCategories('expense')).map(
        (category) => category.id,
      ),
    ).toEqual(['cat_fun', 'cat_health']);

    await ledger.deleteExpense(fun.id);
    expect(
      (await ledger.listRecentCategories('expense')).map(
        (category) => category.id,
      ),
    ).toEqual(['cat_health']);
  });

  it('lists a category once at its newest position and ignores transfers and openings', async () => {
    const { db, ledger, account } = await setup();
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-01',
    });
    await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_fun',
      accountId: account.id,
      date: '2026-11-02',
    });
    await db.entries.bulkAdd([
      {
        id: 'transfer',
        kind: 'transfer',
        date: '2026-11-03',
        amountMinor: 100,
        accountId: account.id,
        toAccountId: account.id,
      },
      {
        id: 'opening',
        kind: 'opening',
        date: '2026-11-04',
        amountMinor: 100,
        accountId: account.id,
      },
    ]);

    expect(
      (await ledger.listRecentCategories('expense')).map(
        (category) => category.id,
      ),
    ).toEqual(['cat_fun']);
    expect(await ledger.listRecentCategories('income')).toEqual([]);
  });

  it('returns [] with no history', async () => {
    const { ledger } = await setup();

    expect(await ledger.listRecentCategories('expense')).toEqual([]);
    expect(await ledger.listRecentCategories('income')).toEqual([]);
  });

  it('lists missing suggestions in seed order and adds only those', async () => {
    const { db, ledger } = await setup();
    for (const id of [
      'cat_income_salary',
      'cat_income_freelance',
      'cat_income_gifts',
      'cat_income_other',
    ]) {
      await db.categories.delete(id);
    }

    expect(await ledger.listMissingSuggestedCategories()).toEqual([
      { id: 'cat_income_salary', name: 'Salary', side: 'income' },
      { id: 'cat_income_freelance', name: 'Freelance', side: 'income' },
      { id: 'cat_income_gifts', name: 'Gifts', side: 'income' },
      { id: 'cat_income_other', name: 'Other income', side: 'income' },
    ]);
    const added = await ledger.addSuggestedCategories();
    expect(added.map((category) => category.id)).toEqual([
      'cat_income_salary',
      'cat_income_freelance',
      'cat_income_gifts',
      'cat_income_other',
    ]);
    expect(added.every((category) => category.archived === false)).toBe(true);
    expect(await ledger.listMissingSuggestedCategories()).toEqual([]);
    expect(await ledger.addSuggestedCategories()).toEqual([]);
  });

  it('treats a renamed or archived suggestion as present by id', async () => {
    const { db, ledger } = await setup();
    await ledger.updateCategory('cat_income_salary', {
      name: 'Pay',
      side: 'income',
    });
    await ledger.setCategoryArchived('cat_income_freelance', true);

    expect(await ledger.listMissingSuggestedCategories()).toEqual([]);
    expect(await ledger.addSuggestedCategories()).toEqual([]);
    expect(await db.categories.get('cat_income_salary')).toMatchObject({
      name: 'Pay',
    });
    expect((await db.categories.get('cat_income_freelance'))?.archived).toBe(
      true,
    );
  });

  it('skips a suggestion whose name is held on an overlapping side', async () => {
    const { db, ledger } = await setup();
    await db.categories.delete('cat_income_salary');
    await db.categories.add({
      id: 'cat_user_salary',
      name: 'Salary',
      side: 'income',
      archived: false,
    });

    expect(
      (await ledger.listMissingSuggestedCategories()).map(
        (suggested) => suggested.id,
      ),
    ).not.toContain('cat_income_salary');
    await ledger.addSuggestedCategories();
    expect(await db.categories.get('cat_income_salary')).toBeUndefined();
  });

  it('adds a suggestion whose name is held only on the non-overlapping side', async () => {
    const { db, ledger } = await setup();
    await db.categories.delete('cat_income_salary');
    await db.categories.add({
      id: 'cat_user_salary',
      name: 'Salary',
      side: 'expense',
      archived: false,
    });

    await ledger.addSuggestedCategories();

    expect(await db.categories.get('cat_income_salary')).toMatchObject({
      name: 'Salary',
      side: 'income',
      archived: false,
    });
  });

  it('does not change existing rows and treats an id collision as present', async () => {
    const { db, ledger } = await setup();
    await db.categories.delete('cat_income_salary');
    await db.categories.add({
      id: 'cat_income_salary',
      name: 'Pay',
      side: 'income',
      archived: true,
    });
    const before = await db.categories.get('cat_income_salary');

    expect(await ledger.addSuggestedCategories()).toEqual([]);
    expect(await db.categories.get('cat_income_salary')).toEqual(before);
  });

  it('recomputes missing suggestions inside the write transaction', async () => {
    const { db, ledger } = await setup();
    await db.categories.delete('cat_income_salary');
    expect(
      (await ledger.listMissingSuggestedCategories()).map(
        (suggested) => suggested.id,
      ),
    ).toContain('cat_income_salary');

    await db.categories.add({
      id: 'cat_user_salary',
      name: 'Salary',
      side: 'income',
      archived: false,
    });
    const added = await ledger.addSuggestedCategories();

    expect(added.map((category) => category.id)).not.toContain(
      'cat_income_salary',
    );
    expect(await db.categories.get('cat_income_salary')).toBeUndefined();
  });
});

describe('entry side validation', () => {
  async function setup() {
    const db = openDatabase();
    const ledger = createLedger(db);
    await ledger.initialize();
    const account = await ledger.addAccount({
      name: 'Checking',
      type: 'checking',
    });
    return { db, ledger, account };
  }

  it('rejects an income-only category on an expense and an expense-only category on income', async () => {
    const { ledger, account } = await setup();

    await expect(
      ledger.addExpense({
        amountMinor: 100,
        categoryId: 'cat_income_salary',
        accountId: account.id,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'category-side-mismatch' });
    await expect(
      ledger.addIncome({
        amountMinor: 100,
        categoryId: 'cat_groceries',
        accountId: account.id,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'category-side-mismatch' });
  });

  it('accepts a both category for either kind', async () => {
    const { db, ledger, account } = await setup();
    const shared = await ledger.addCategory({
      name: 'Shared',
      side: 'both',
    });

    await ledger.addExpense({
      amountMinor: 100,
      categoryId: shared.id,
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.addIncome({
      amountMinor: 200,
      categoryId: shared.id,
      accountId: account.id,
      date: '2026-11-03',
    });

    expect(await db.entries.count()).toBe(2);
  });

  it('keeps the archive check before the side check', async () => {
    const { ledger, account } = await setup();
    await ledger.setCategoryArchived('cat_income_salary', true);

    await expect(
      ledger.addExpense({
        amountMinor: 100,
        categoryId: 'cat_income_salary',
        accountId: account.id,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'archived-category' });
    await expect(
      ledger.addExpense({
        amountMinor: 100,
        categoryId: 'cat_missing',
        accountId: account.id,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'unknown-category' });
  });

  it('keeps a stored side-mismatched category on correction and refuses another', async () => {
    const { db, ledger, account } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'income',
    });
    await ledger.updateCategory('cat_fun', {
      name: 'Fun',
      side: 'income',
    });

    const updated = await ledger.updateExpense(entry.id, {
      amountMinor: 200,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-03',
    });
    expect(updated.categoryId).toBe('cat_groceries');

    await expect(
      ledger.updateExpense(entry.id, {
        amountMinor: 200,
        categoryId: 'cat_fun',
        accountId: account.id,
        date: '2026-11-03',
      }),
    ).rejects.toMatchObject({ code: 'category-side-mismatch' });
    expect((await db.entries.get(entry.id))?.categoryId).toBe('cat_groceries');
  });

  it('has the symmetric income correction cases', async () => {
    const { ledger, account } = await setup();
    const entry = await ledger.addIncome({
      amountMinor: 100,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.updateCategory('cat_income_other', {
      name: 'Other income',
      side: 'expense',
    });

    const updated = await ledger.updateIncome(entry.id, {
      amountMinor: 200,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-03',
    });
    expect(updated.categoryId).toBe('cat_income_other');

    await expect(
      ledger.updateIncome(entry.id, {
        amountMinor: 200,
        categoryId: 'cat_groceries',
        accountId: account.id,
        date: '2026-11-03',
      }),
    ).rejects.toMatchObject({ code: 'category-side-mismatch' });
  });

  it('keeps an archived stored category and refuses another archived category', async () => {
    const { db, ledger, account } = await setup();
    const entry = await ledger.addExpense({
      amountMinor: 100,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });
    await ledger.setCategoryArchived('cat_groceries', true);
    await ledger.setCategoryArchived('cat_fun', true);

    await expect(
      ledger.updateExpense(entry.id, {
        amountMinor: 200,
        categoryId: 'cat_groceries',
        accountId: account.id,
        date: '2026-11-02',
      }),
    ).resolves.toMatchObject({ categoryId: 'cat_groceries' });
    await expect(
      ledger.updateExpense(entry.id, {
        amountMinor: 200,
        categoryId: 'cat_fun',
        accountId: account.id,
        date: '2026-11-02',
      }),
    ).rejects.toMatchObject({ code: 'archived-category' });
    expect((await db.entries.get(entry.id))?.categoryId).toBe('cat_groceries');
  });

  it('does not run the category check for transfers or openings', async () => {
    const { ledger, account } = await setup();
    const second = await ledger.addAccount({ name: 'Savings', type: 'savings' });

    await expect(
      ledger.addTransfer({
        amountMinor: 100,
        accountId: account.id,
        toAccountId: second.id,
        date: '2026-11-02',
      }),
    ).resolves.toMatchObject({ kind: 'transfer' });
    await expect(
      ledger.setOpeningBalance(account.id, 500),
    ).resolves.toBeUndefined();
  });

  it('maps category-side-mismatch to the category field', () => {
    expect(entryFieldErrors('category-side-mismatch')).toEqual({
      category: 'That category is not available for this entry. Choose another.',
    });
  });

  it('keeps side-changed history in reports and lists', async () => {
    const { ledger, account } = await setup();
    const expense = await ledger.addExpense({
      amountMinor: 1234,
      categoryId: 'cat_groceries',
      accountId: account.id,
      date: '2026-11-02',
    });
    const income = await ledger.addIncome({
      amountMinor: 5000,
      categoryId: 'cat_income_other',
      accountId: account.id,
      date: '2026-11-03',
    });
    const summaryBefore = await ledger.monthSummary('2026-11');

    await ledger.updateCategory('cat_groceries', {
      name: 'Groceries',
      side: 'income',
    });
    await ledger.updateCategory('cat_income_other', {
      name: 'Other income',
      side: 'expense',
    });

    const summary = await ledger.monthSummary('2026-11');
    expect(summary).toEqual(summaryBefore);
    expect(summary.rows).toContainEqual(
      expect.objectContaining({ categoryId: 'cat_groceries' }),
    );
    const entries = await ledger.categoryEntries('2026-11', 'cat_groceries');
    expect(entries.rows.map((row) => row.id)).toEqual([expense.id]);
    expect((await ledger.listIncome())[0]).toMatchObject({
      id: income.id,
      categoryName: 'Other income',
    });
    expect(await ledger.listRecentCategories('expense')).not.toContainEqual(
      expect.objectContaining({ id: 'cat_groceries' }),
    );
  });
});
