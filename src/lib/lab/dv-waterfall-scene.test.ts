import { describe, expect, it } from 'vitest';
import { niceCeil, waterfallScene } from './dv-waterfall-scene';

describe('waterfallScene', () => {
  it('floats each bar on the running total of its own kind', () => {
    const s = waterfallScene([
      { labelKey: 'cap', dv: 8.5, kind: 'gain' },
      { labelKey: 'orbit', dv: 7.8, kind: 'cost' },
      { labelKey: 'boost', dv: 0.4, kind: 'gain' },
      { labelKey: 'losses', dv: 1.6, kind: 'cost' },
    ]);
    const want = [
      [0, 8.5],
      [0, 7.8],
      [8.5, 8.9],
      [7.8, 9.4],
    ];
    s.bars.forEach((b, i) => {
      expect(b.from).toBeCloseTo(want[i][0], 12);
      expect(b.to).toBeCloseTo(want[i][1], 12);
    });
    expect(s.available).toBeCloseTo(8.9, 12);
    expect(s.needed).toBeCloseTo(9.4, 12);
    expect(s.margin).toBeCloseTo(-0.5, 12);
  });

  it('stacks a reference ledger the same way and keeps every top under the axis', () => {
    const s = waterfallScene(
      [
        { labelKey: 'cap', dv: 4, kind: 'gain' },
        { labelKey: 'need', dv: 3.9, kind: 'cost' },
      ],
      [
        { labelKey: 'tli', dv: 3.182 },
        { labelKey: 'loi', dv: 0.889 },
      ],
    );
    expect(s.refBars[1].from).toBeCloseTo(3.182, 12);
    expect(s.refTotal).toBeCloseTo(4.071, 12);
    expect(s.axisMax).toBeGreaterThanOrEqual(Math.max(s.available, s.needed, s.refTotal));
  });

  it('a budget has a gain; costs alone are a sum of burns, never a shortfall', () => {
    expect(
      waterfallScene([
        { labelKey: 'a', dv: 8, kind: 'gain' },
        { labelKey: 'b', dv: 9, kind: 'cost' },
      ]).budget,
    ).toBe(true);
    expect(
      waterfallScene([
        { labelKey: 'leave', dv: 6.4, kind: 'cost' },
        { labelKey: 'moi', dv: 5.4, kind: 'cost' },
      ]).budget,
    ).toBe(false);
  });

  it('a negative segment draws as nothing rather than a bar hanging below zero', () => {
    const s = waterfallScene([{ labelKey: 'x', dv: -2, kind: 'cost' }]);
    expect(s.bars[0]).toMatchObject({ from: 0, to: 0 });
  });

  it('niceCeil rounds up to a round number close above', () => {
    expect(niceCeil(10.15)).toBe(12);
    expect(niceCeil(4.4)).toBe(5);
    expect(niceCeil(3.3)).toBe(4);
    expect(niceCeil(2.1)).toBe(2.5);
    expect(niceCeil(0)).toBe(1);
  });
});
