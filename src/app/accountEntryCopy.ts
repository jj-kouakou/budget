import type { AccountType, Settings } from '../domain/types';
import { UNCATEGORIZED_LABEL } from '../data/ledger';
import type {
  AccountEntryKind,
  AccountEntryListItem,
} from '../data/ledger';
import { formatAmount } from '../domain/money';
import { accountWithTypeLabel } from './labels';

const KIND_LABELS: Record<AccountEntryKind, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
};

export function accountEntryKindLabel(kind: AccountEntryKind): string {
  return KIND_LABELS[kind];
}

export function accountEntryLabel(row: AccountEntryListItem): string {
  if (row.kind !== 'transfer') {
    return row.categoryName ?? UNCATEGORIZED_LABEL;
  }
  const other = accountWithTypeLabel(
    row.otherAccountName ?? 'Unknown account',
    row.otherAccountType,
  );
  return row.direction === 'out' ? `to ${other}` : `from ${other}`;
}

export function accountEntryAmountText(
  accountType: AccountType,
  row: Pick<AccountEntryListItem, 'direction' | 'amountMinor'>,
  settings: Settings,
): string {
  const formatted = formatAmount(
    row.amountMinor,
    settings.currency,
    settings.currencyExponent,
  );
  if (accountType === 'credit') {
    return row.direction === 'out'
      ? `${formatted} more owed`
      : `${formatted} less owed`;
  }
  return row.direction === 'out' ? `${formatted} out` : `${formatted} in`;
}

export function accountEntryAccessibleName(
  accountType: AccountType,
  row: AccountEntryListItem,
  settings: Settings,
): string {
  return `${accountEntryKindLabel(row.kind)}: ${accountEntryLabel(row)}, ${accountEntryAmountText(accountType, row, settings)}, ${row.date}`;
}
