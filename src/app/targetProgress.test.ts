import { describe, expect, it } from 'vitest';
import { targetProgressCopy } from './targetProgress';

describe('targetProgressCopy', () => {
  it('formats remaining progress', () => {
    expect(
      targetProgressCopy({ targetMinor: 50000, remainingMinor: 8000 }, 'USD', 2),
    ).toEqual({
      visible: 'Target $500.00 · $80.00 remaining',
      accessible: 'target $500.00, $80.00 remaining',
      isOver: false,
    });
  });

  it('formats exact-target progress as zero remaining, not over', () => {
    expect(
      targetProgressCopy({ targetMinor: 50000, remainingMinor: 0 }, 'USD', 2),
    ).toEqual({
      visible: 'Target $500.00 · $0.00 remaining',
      accessible: 'target $500.00, $0.00 remaining',
      isOver: false,
    });
  });

  it('formats over-target progress with an absolute over amount', () => {
    expect(
      targetProgressCopy({ targetMinor: 50000, remainingMinor: -5000 }, 'USD', 2),
    ).toEqual({
      visible: 'Target $500.00 · $50.00 over',
      accessible: 'target $500.00, $50.00 over',
      isOver: true,
    });
  });
});
