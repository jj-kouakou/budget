import type { AccountType, Settings } from '../domain/types';
import { formatAmount } from '../domain/money';

export function accountBalanceText(
  type: AccountType,
  balanceMinor: number,
  settings: Settings,
): string {
  const formatted = (amountMinor: number) =>
    formatAmount(
      amountMinor,
      settings.currency,
      settings.currencyExponent,
    );

  if (type === 'credit') {
    if (balanceMinor < 0) {
      return `${formatted(-balanceMinor)} owed`;
    }
    if (balanceMinor === 0) {
      return `${formatted(0)} owed`;
    }
    return `${formatted(balanceMinor)} in credit`;
  }

  if (balanceMinor < 0) {
    return `${formatted(balanceMinor)} overdrawn`;
  }
  return formatted(balanceMinor);
}
