import type { CategorizedEntryKind, CategorySide } from './types';

export interface CategoryUse {
  expense: boolean;
  income: boolean;
}

export interface CategoryUseSource {
  kind?: unknown;
  categoryId?: unknown;
}

export const ORIGINAL_STARTER_CATEGORY_IDS: Readonly<Record<string, true>> =
  Object.freeze({
    cat_groceries: true,
    cat_eating_out: true,
    cat_transport: true,
    cat_housing: true,
    cat_bills: true,
    cat_shopping: true,
    cat_health: true,
    cat_fun: true,
    cat_other: true,
  });

export function isCategorySide(value: unknown): value is CategorySide {
  return value === 'expense' || value === 'income' || value === 'both';
}

export function sideOffers(
  side: CategorySide,
  kind: CategorizedEntryKind,
): boolean {
  return side === 'both' || side === kind;
}

export function sidesOverlap(
  left: CategorySide,
  right: CategorySide,
): boolean {
  return left === 'both' || right === 'both' || left === right;
}

export function collectCategoryUse(
  entries: readonly CategoryUseSource[],
): Map<string, CategoryUse> {
  const use = new Map<string, CategoryUse>();
  for (const entry of entries) {
    const categoryId = entry.categoryId;
    if (typeof categoryId !== 'string' || categoryId.length === 0) {
      continue;
    }
    if (entry.kind !== 'expense' && entry.kind !== 'income') {
      continue;
    }
    const current = use.get(categoryId) ?? {
      expense: false,
      income: false,
    };
    current[entry.kind] = true;
    use.set(categoryId, current);
  }
  return use;
}

export function inferCategorySide(
  use: CategoryUse | undefined,
  originalStarter: boolean,
): CategorySide {
  if (use === undefined) {
    return originalStarter ? 'expense' : 'both';
  }
  if (use.expense && use.income) {
    return 'both';
  }
  if (use.expense) {
    return 'expense';
  }
  if (use.income) {
    return 'income';
  }
  return originalStarter ? 'expense' : 'both';
}

export function isOriginalStarterCategory(id: string): boolean {
  return ORIGINAL_STARTER_CATEGORY_IDS[id] === true;
}
