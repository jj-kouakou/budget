import type {
  CategorizedEntryKind,
  Category,
  CategorySide,
  SuggestedCategory,
} from '../domain/types';
import {
  isCategorySide,
  sideOffers,
  sidesOverlap,
} from '../domain/categories';
import type { BudgetDatabase } from './db';
import {
  LedgerError,
  categoryNameKey,
  requireCategoryName,
} from './ledgerShared';
import type { CategoryInput, CategoryUsage } from './ledgerShared';
import { SUGGESTED_CATEGORIES } from './seed';

function duplicateCategoryMessage(category: Category): string {
  if (category.side === 'both') {
    return `A category named “${category.name}” already exists for both expenses and income.`;
  }
  return `A category named “${category.name}” already exists for ${
    category.side === 'expense' ? 'Expenses' : 'Income'
  }.`;
}

function missingSuggestedCategories(
  categories: readonly Category[],
): SuggestedCategory[] {
  const ids = new Set(categories.map((category) => category.id));
  return SUGGESTED_CATEGORIES.filter((suggested) => {
    if (ids.has(suggested.id)) {
      return false;
    }
    const key = categoryNameKey(suggested.name);
    return !categories.some(
      (category) =>
        sidesOverlap(category.side, suggested.side) &&
        categoryNameKey(category.name) === key,
    );
  });
}

export function createCategoriesApi(db: BudgetDatabase) {
  async function requireUniqueCategoryName(
    name: string,
    side: CategorySide,
    exceptId?: string,
  ): Promise<void> {
    const categories = await db.categories.toArray();
    const key = categoryNameKey(name);
    const existing = categories.find(
      (category) =>
        category.id !== exceptId &&
        categoryNameKey(category.name) === key &&
        sidesOverlap(category.side, side),
    );
    if (existing) {
      throw new LedgerError(
        'duplicate-category-name',
        duplicateCategoryMessage(existing),
        existing.name,
        existing.side,
      );
    }
  }

  return {
    async listCategories(): Promise<Category[]> {
      const categories = await db.categories.toArray();
      return categories.sort(
        (left, right) =>
          Number(left.archived) - Number(right.archived) ||
          left.name.localeCompare(right.name) ||
          left.id.localeCompare(right.id),
      );
    },

    async addCategory(input: CategoryInput): Promise<Category> {
      return db.transaction('rw', db.categories, async () => {
        const trimmed = requireCategoryName(input.name);
        if (!isCategorySide(input.side)) {
          throw new LedgerError(
            'invalid-category-side',
            'Choose Expenses, Income, or Both.',
          );
        }
        await requireUniqueCategoryName(trimmed, input.side);
        const category: Category = {
          id: crypto.randomUUID(),
          name: trimmed,
          side: input.side,
          archived: false,
        };
        await db.categories.add(category);
        return category;
      });
    },

    async updateCategory(id: string, input: CategoryInput): Promise<void> {
      await db.transaction('rw', db.categories, async () => {
        const row = await db.categories.get(id);
        if (!row) {
          throw new LedgerError(
            'unknown-category',
            'That category no longer exists.',
          );
        }
        const trimmed = requireCategoryName(input.name);
        if (!isCategorySide(input.side)) {
          throw new LedgerError(
            'invalid-category-side',
            'Choose Expenses, Income, or Both.',
          );
        }
        await requireUniqueCategoryName(trimmed, input.side, id);
        await db.categories.update(id, {
          name: trimmed,
          side: input.side,
        });
      });
    },

    async setCategoryArchived(
      id: string,
      archived: boolean,
    ): Promise<void> {
      await db.transaction('rw', db.categories, async () => {
        const row = await db.categories.get(id);
        if (!row) {
          throw new LedgerError(
            'unknown-category',
            'That category no longer exists.',
          );
        }
        if (row.archived === archived) {
          return;
        }
        await db.categories.update(id, { archived });
      });
    },

    async categoryUsage(id: string): Promise<CategoryUsage> {
      return db.transaction('r', db.categories, db.entries, async () => {
        const category = await db.categories.get(id);
        if (!category) {
          throw new LedgerError(
            'unknown-category',
            'That category no longer exists.',
          );
        }
        const usage: CategoryUsage = {
          expenseEntries: 0,
          incomeEntries: 0,
        };
        for (const entry of await db.entries.toArray()) {
          if (entry.categoryId !== id) {
            continue;
          }
          if (entry.kind === 'expense') {
            usage.expenseEntries += 1;
          } else if (entry.kind === 'income') {
            usage.incomeEntries += 1;
          }
        }
        return usage;
      });
    },

    async listRecentCategories(
      kind: CategorizedEntryKind,
    ): Promise<Category[]> {
      return db.transaction('r', db.entries, db.categories, async () => {
        const byId = new Map(
          (await db.categories.toArray()).map((category) => [
            category.id,
            category,
          ]),
        );
        const entries = await db.entries.toArray();
        entries.sort(
          (left, right) =>
            right.date.localeCompare(left.date) ||
            right.id.localeCompare(left.id),
        );
        const recent: Category[] = [];
        const seen = new Set<string>();
        for (const entry of entries) {
          if (entry.kind !== kind || entry.categoryId === undefined) {
            continue;
          }
          const category = byId.get(entry.categoryId);
          if (
            category === undefined ||
            category.archived ||
            !sideOffers(category.side, kind) ||
            seen.has(category.id)
          ) {
            continue;
          }
          seen.add(category.id);
          recent.push(category);
          if (recent.length === 5) {
            break;
          }
        }
        return recent;
      });
    },

    async listMissingSuggestedCategories(): Promise<SuggestedCategory[]> {
      return db.transaction('r', db.categories, async () => {
        const categories = await db.categories.toArray();
        return missingSuggestedCategories(categories).map((suggested) => ({
          ...suggested,
        }));
      });
    },

    async addSuggestedCategories(): Promise<Category[]> {
      return db.transaction('rw', db.categories, async () => {
        const categories = await db.categories.toArray();
        const missing = missingSuggestedCategories(categories);
        if (missing.length === 0) {
          return [];
        }
        const added: Category[] = missing.map((suggested) => ({
          ...suggested,
          archived: false,
        }));
        await db.categories.bulkAdd(added);
        return added;
      });
    },
  };
}
