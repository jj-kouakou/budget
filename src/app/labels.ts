import type { AccountType, CategorySide } from '../domain/types';

export const ACCOUNT_TYPES: readonly AccountType[] = [
  'checking',
  'savings',
  'credit',
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Checking',
  savings: 'Savings',
  credit: 'Credit card',
};

export function accountWithTypeLabel(
  name: string,
  type: AccountType | null,
): string {
  return type === null ? name : `${name} · ${ACCOUNT_TYPE_LABELS[type]}`;
}

export const CATEGORY_SIDE_LABELS: Record<CategorySide, string> = {
  expense: 'Expenses',
  income: 'Income',
  both: 'Both',
};

export const CATEGORY_SIDE_OPTIONS: readonly {
  id: CategorySide;
  label: string;
}[] = [
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
  { id: 'both', label: 'Both' },
];
