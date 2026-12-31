import type { Category, TargetProgress } from './types';
import { sideOffers } from './categories';

export function isValidMonthlyTarget(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function visibleExpenseTarget(
  category: Category | undefined,
): number | undefined {
  if (
    category === undefined ||
    category.archived ||
    !sideOffers(category.side, 'expense')
  ) {
    return undefined;
  }
  return category.monthlyTargetMinor;
}

export function targetProgressFor(
  targetMinor: number | undefined,
  spentMinor: number,
): TargetProgress | undefined {
  if (targetMinor === undefined) {
    return undefined;
  }
  return {
    targetMinor,
    remainingMinor: targetMinor - spentMinor,
  };
}
