import { describe, expect, it } from 'vitest';
import {
  RANGE_CONTROL,
  entryBankCos,
  holdsLiftUpThroughPulse,
  solveRangeControlBank,
} from './entry-guidance';

describe('the entry computer, flown on its own', () => {
  it('holds lift up on a lunar return (11 km/s), not on an orbital entry (7.8 km/s)', () => {
    expect(holdsLiftUpThroughPulse(11_000)).toBe(true);
    expect(holdsLiftUpThroughPulse(7_800)).toBe(false);
  });

  it('flies lift up until the first pulse is past, then the commanded bank', () => {
    // rising to the peak: held lift up
    expect(entryBankCos(true, 5, 5, -0.3)).toBe(1);
    // under 2 g there is no pulse yet
    expect(entryBankCos(true, 1.5, 1, -0.3)).toBe(1);
    // past the peak by more than 10 %: the bank
    expect(entryBankCos(true, 6, 5, -0.3)).toBe(-0.3);
    // an orbital entry banks from the start
    expect(entryBankCos(false, 0, 0, -0.3)).toBe(-0.3);
  });

  it('solves the bank that lands on the target, on a range that grows with lift', () => {
    const run = (u: number): { landingDownrangeKm: number } => ({
      landingDownrangeKm: 1500 + 500 * u,
    });
    const s = solveRangeControlBank(1750, run);
    expect(s.targetReachable).toBe(true);
    expect(s.entryBankCos).toBeCloseTo(0.5, 6);
    expect(s.result.landingDownrangeKm).toBeCloseTo(1750, 3);
  });

  it('clamps to the footprint edge and says so when the target is out of reach', () => {
    const s = solveRangeControlBank(5000, (u) => ({ landingDownrangeKm: 1500 + 500 * u }));
    expect(s.targetReachable).toBe(false);
    expect(s.result.landingDownrangeKm).toBeCloseTo(2000, 3);
  });

  it('does not pretend to guide a capsule with no steering authority', () => {
    let runs = 0;
    const s = solveRangeControlBank(1000, (u) => {
      runs += 1;
      return { landingDownrangeKm: 900 + u };
    });
    expect(s).toMatchObject({ entryBankCos: 1, targetReachable: false });
    // the footprint's two edges, then the nominal entry flown once more
    expect(runs).toBe(3);
  });

  it('flies 2 + 1 + the bisection steps when it does guide (the compute budget pins this)', () => {
    let runs = 0;
    solveRangeControlBank(1750, (u) => {
      runs += 1;
      return { landingDownrangeKm: 1500 + 500 * u };
    });
    expect(runs).toBe(3 + RANGE_CONTROL.bisectionIters);
  });
});
