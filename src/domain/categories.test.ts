import { describe, expect, it } from 'vitest';
import {
  ORIGINAL_STARTER_CATEGORY_IDS,
  collectCategoryUse,
  inferCategorySide,
  isCategorySide,
  isOriginalStarterCategory,
  sideOffers,
  sidesOverlap,
} from './categories';
import type { CategorySide, Entry } from './types';

describe('sideOffers', () => {
  it.each([
    ['expense', 'expense', true],
    ['expense', 'income', false],
    ['income', 'expense', false],
    ['income', 'income', true],
    ['both', 'expense', true],
    ['both', 'income', true],
  ] as const)('side %s offers %s: %s', (side, kind, expected) => {
    expect(sideOffers(side, kind)).toBe(expected);
  });
});

describe('sidesOverlap', () => {
  const sides: CategorySide[] = ['expense', 'income', 'both'];
  const expected: Record<string, Record<string, boolean>> = {
    expense: { expense: true, income: false, both: true },
    income: { expense: false, income: true, both: true },
    both: { expense: true, income: true, both: true },
  };

  for (const left of sides) {
    for (const right of sides) {
      it(`${left} overlaps ${right}`, () => {
        expect(sidesOverlap(left, right)).toBe(expected[left]![right]);
      });
    }
  }
});

describe('collectCategoryUse', () => {
  function entry(
    id: string,
    kind: Entry['kind'],
    categoryId?: string,
  ): Entry {
    return {
      id,
      kind,
      date: '2026-11-02',
      amountMinor: 100,
      accountId: 'acct-1',
      ...(categoryId === undefined ? {} : { categoryId }),
    };
  }

  it('marks expense-only, income-only, and both use', () => {
    const use = collectCategoryUse([
      entry('e1', 'expense', 'cat_expense'),
      entry('e2', 'income', 'cat_income'),
      entry('e3', 'expense', 'cat_both'),
      entry('e4', 'income', 'cat_both'),
    ]);

    expect(use.get('cat_expense')).toEqual({
      expense: true,
      income: false,
    });
    expect(use.get('cat_income')).toEqual({
      expense: false,
      income: true,
    });
    expect(use.get('cat_both')).toEqual({
      expense: true,
      income: true,
    });
  });

  it('ignores transfers, openings, and rows without a category', () => {
    const use = collectCategoryUse([
      entry('t1', 'transfer', 'cat_transfer'),
      entry('o1', 'opening', 'cat_opening'),
      entry('e1', 'expense'),
      entry('e2', 'income', ''),
    ]);

    expect(use.size).toBe(0);
  });

  it('accepts raw backup objects with unknown fields', () => {
    const use = collectCategoryUse([
      { kind: 'expense', categoryId: 'cat_raw' },
      { kind: 'income', categoryId: 7 },
    ]);

    expect(use.get('cat_raw')).toEqual({
      expense: true,
      income: false,
    });
    expect(use.size).toBe(1);
  });
});

describe('inferCategorySide', () => {
  it('returns expense for expense-only use', () => {
    expect(
      inferCategorySide({ expense: true, income: false }, false),
    ).toBe('expense');
  });

  it('returns income for income-only use', () => {
    expect(
      inferCategorySide({ expense: false, income: true }, false),
    ).toBe('income');
  });

  it('returns both when both kinds use it', () => {
    expect(
      inferCategorySide({ expense: true, income: true }, false),
    ).toBe('both');
  });

  it('returns expense for an unused original starter', () => {
    expect(inferCategorySide(undefined, true)).toBe('expense');
  });

  it('returns both for an unused user category', () => {
    expect(inferCategorySide(undefined, false)).toBe('both');
  });
});

describe('isOriginalStarterCategory', () => {
  it('recognises the nine original starter ids', () => {
    const ids = [
      'cat_groceries',
      'cat_eating_out',
      'cat_transport',
      'cat_housing',
      'cat_bills',
      'cat_shopping',
      'cat_health',
      'cat_fun',
      'cat_other',
    ];

    expect(Object.keys(ORIGINAL_STARTER_CATEGORY_IDS).sort()).toEqual(
      [...ids].sort(),
    );
    for (const id of ids) {
      expect(isOriginalStarterCategory(id)).toBe(true);
    }
  });

  it('rejects the income suggestions and a user id', () => {
    for (const id of [
      'cat_income_salary',
      'cat_income_freelance',
      'cat_income_gifts',
      'cat_income_other',
      'cat_user',
    ]) {
      expect(isOriginalStarterCategory(id)).toBe(false);
    }
  });
});

describe('isCategorySide', () => {
  it('accepts the three sides', () => {
    expect(isCategorySide('expense')).toBe(true);
    expect(isCategorySide('income')).toBe(true);
    expect(isCategorySide('both')).toBe(true);
  });

  it('rejects everything else', () => {
    for (const value of ['', 'Expenses', 'transfer', null, undefined, 1]) {
      expect(isCategorySide(value)).toBe(false);
    }
  });
});
