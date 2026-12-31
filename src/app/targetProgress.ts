import type { TargetProgress } from '../domain/types';
import { formatAmount } from '../domain/money';

export interface TargetProgressCopy {
  visible: string;
  accessible: string;
  isOver: boolean;
}

export function targetProgressCopy(
  target: TargetProgress,
  currency: string,
  exponent: number,
): TargetProgressCopy {
  const isOver = target.remainingMinor < 0;
  const remainingText = formatAmount(
    Math.abs(target.remainingMinor),
    currency,
    exponent,
  );
  const status = isOver ? `${remainingText} over` : `${remainingText} remaining`;
  return {
    visible: `Target ${formatAmount(target.targetMinor, currency, exponent)} · ${status}`,
    accessible: `target ${formatAmount(target.targetMinor, currency, exponent)}, ${status}`,
    isOver,
  };
}
