import { describe, expect, it } from 'vitest';
import type { Category } from './types';
import {
  isValidMonthlyTarget,
  targetProgressFor,
  visibleExpenseTarget,
} from './targets';

function category(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat_groceries',
    name: 'Groceries',
    side: 'expense',
    archived: false,
    ...overrides,
  };
}

describe('isValidMonthlyTarget', () => {
  it.each([1, 50000, Number.MAX_SAFE_INTEGER])(
    'accepts positive safe integer %s',
    (value) => {
      expect(isValidMonthlyTarget(value)).toBe(true);
    },
  );

  it.each([
    0,
    -1,
    -50000,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    '500',
    null,
    undefined,
    true,
  ])('rejects invalid value %s', (value) => {
    expect(isValidMonthlyTarget(value)).toBe(false);
  });
});

describe('visibleExpenseTarget', () => {
  it('returns the target for an active expense category', () => {
    expect(
      visibleExpenseTarget(category({ side: 'expense', monthlyTargetMinor: 50000 })),
    ).toBe(50000);
  });

  it('returns the target for an active both category', () => {
    expect(
      visibleExpenseTarget(category({ side: 'both', monthlyTargetMinor: 50000 })),
    ).toBe(50000);
  });

  it('hides the target for income-only and archived categories', () => {
    expect(
      visibleExpenseTarget(category({ side: 'income', monthlyTargetMinor: 50000 })),
    ).toBeUndefined();
    expect(
      visibleExpenseTarget(
        category({ archived: true, monthlyTargetMinor: 50000 }),
      ),
    ).toBeUndefined();
  });

  it('returns undefined for a missing category or one without a target', () => {
    expect(visibleExpenseTarget(undefined)).toBeUndefined();
    expect(visibleExpenseTarget(category())).toBeUndefined();
  });

  it('does not mutate the category', () => {
    const row = Object.freeze(category({ monthlyTargetMinor: 50000 }));

    expect(visibleExpenseTarget(row)).toBe(50000);
    expect(row).toEqual({
      id: 'cat_groceries',
      name: 'Groceries',
      side: 'expense',
      archived: false,
      monthlyTargetMinor: 50000,
    });
  });
});

describe('targetProgressFor', () => {
  it('returns undefined when there is no target', () => {
    expect(targetProgressFor(undefined, 42000)).toBeUndefined();
  });

  it('returns positive remaining when spending is under target', () => {
    expect(targetProgressFor(50000, 42000)).toEqual({
      targetMinor: 50000,
      remainingMinor: 8000,
    });
  });

  it('returns zero remaining when spending equals target', () => {
    expect(targetProgressFor(50000, 50000)).toEqual({
      targetMinor: 50000,
      remainingMinor: 0,
    });
  });

  it('returns negative remaining when spending is over target', () => {
    expect(targetProgressFor(50000, 55000)).toEqual({
      targetMinor: 50000,
      remainingMinor: -5000,
    });
  });
});
