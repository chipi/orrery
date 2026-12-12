import { describe, expect, it } from 'vitest';
import { entryRangeControl } from './descent';
import { REFERENCE_CASES } from '../reference-cases';

type Fig = {
  footprint: { rangeKm: number; peakG: number }[];
  footLoKm: number;
  footHiKm: number;
  solvedRangeKm: number;
  bankDeg: number;
  reachable: boolean;
  reference: { plannedKm: number; flownKm: number; source: string }[];
};
const fig = (targetRangeKm: number): Fig =>
  entryRangeControl.compute({ liftToDrag: 0.3, targetRangeKm, entryAngleDeg: 1.5 })
    .figure as unknown as Fig;

describe('the entry-range figure', () => {
  it("Apollo 11's planned and flown ranges are R3's n mi in km", () => {
    const a = REFERENCE_CASES.apollo11.values;
    expect(a.entryRangePlanned.original).toEqual({ value: 1285, unit: 'nmi' });
    expect(a.entryRangeFlown.original).toEqual({ value: 1500, unit: 'nmi' });
    expect(fig(3000).reference[0]).toMatchObject({
      plannedKm: 2379.82,
      flownKm: 2778,
      source: 'R3',
    });
  });

  it('a target inside the band is hit; lift up lands farther and lighter than lift down', () => {
    const f = fig(3000);
    expect(f.reachable).toBe(true);
    expect(f.solvedRangeKm).toBeCloseTo(3000, -1);
    const byRange = [...f.footprint].sort((a, b) => a.rangeKm - b.rangeKm);
    expect(byRange[0].peakG).toBeGreaterThan(byRange[byRange.length - 1].peakG);
  });

  it('a target past the band is unreachable', () => {
    expect(fig(4500).reachable).toBe(false);
  });
});
