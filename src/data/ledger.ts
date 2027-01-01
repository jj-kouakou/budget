import type { Settings } from '../domain/types';
import {
  collectCategoryUse,
  inferCategorySide,
  isCategorySide,
  isOriginalStarterCategory,
} from '../domain/categories';
import type { BudgetDatabase } from './db';
import { createAccountsApi } from './ledgerAccounts';
import { createBackupApi } from './ledgerBackup';
import { createCategoriesApi } from './ledgerCategories';
import { createEntriesApi } from './ledgerEntries';
import { createReportsApi } from './ledgerReports';
import { SUGGESTED_CATEGORIES } from './seed';
import type { Ledger } from './ledgerShared';

export type {
  AccountBalanceListItem,
  AccountEffect,
  AccountEntries,
  AccountEntryDirection,
  AccountEntryKind,
  AccountEntryListItem,
  AddAccountInput,
  CategorizedEntryInput,
  CategoryEntries,
  CategoryInput,
  CategorySpend,
  CategoryUsage,
  EntryListItem,
  IncomeListItem,
  Ledger,
  LedgerErrorCode,
  MonthSummary,
  TransferInput,
  TransferListItem,
} from './ledgerShared';
export {
  LedgerError,
  UNCATEGORIZED_CATEGORY_ID,
  UNCATEGORIZED_LABEL,
} from './ledgerShared';

type StoredCategoryRow = {
  id: string;
  name: string;
  archived: boolean;
  side?: unknown;
};

async function migrateCategorySides(db: BudgetDatabase): Promise<void> {
  const rows: StoredCategoryRow[] = await db.categories.toArray();
  if (rows.every((row) => isCategorySide(row.side))) {
    return;
  }
  const entries = await db.entries.toArray();
  const use = collectCategoryUse(entries);
  for (const row of rows) {
    if (isCategorySide(row.side)) {
      continue;
    }
    const side = inferCategorySide(
      use.get(row.id),
      isOriginalStarterCategory(row.id),
    );
    await db.categories.update(row.id, { side });
  }
}

export function createLedger(db: BudgetDatabase): Ledger {
  return {
    ...createBackupApi(db),
    ...createAccountsApi(db),
    ...createCategoriesApi(db),
    ...createEntriesApi(db),
    ...createReportsApi(db),

    async initialize() {
      await db.transaction(
        'rw',
        db.settings,
        db.categories,
        db.entries,
        async () => {
          const settings = await db.settings.get('app');
          if (!settings) {
            await db.settings.add({
              id: 'app',
              currency: 'CAD',
              currencyExponent: 2,
            });

            for (const suggested of SUGGESTED_CATEGORIES) {
              if (!(await db.categories.get(suggested.id))) {
                await db.categories.add({
                  ...suggested,
                  archived: false,
                });
              }
            }
            return;
          }
          await migrateCategorySides(db);
        },
      );
    },

    async getSettings(): Promise<Settings> {
      const settings = await db.settings.get('app');
      if (!settings) {
        throw new Error('Ledger not initialized');
      }
      return settings;
    },
  };
}
