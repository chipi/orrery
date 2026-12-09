/**
 * The Lab's capsule entry on the descent kernel (ADR-088 Phase 0d). Guards the range-vs-bank
 * monotonicity the range control relies on, the kernel's guided solve, the corridor edges and the
 * opt-in lift-free skip that /fly does not use.
 */
import { describe, it, expect } from 'vitest';
import { flyEntry, entryCorridor, solveEntryBankForRange, ENTRY_ALT_M } from './capsule-entry';
import { integrateDescent } from './descent-physics';
import { expandDescentProfile } from './descent-profile-registry';
import { MU_EARTH_M3_S2, R_EARTH_M } from '../util/constants';

const V_LEO = Math.sqrt(MU_EARTH_M3_S2 / (R_EARTH_M + ENTRY_ALT_M));
const LEO = { entryVelocityMs: V_LEO, entryAngleDeg: 1.5, liftToDrag: 0.3, ballisticCoeff: 400 };
const LUNAR = 11_032; // Apollo 11's entry speed (R3), m/s

describe('flyEntry', () => {
  it('lands farther with lift up and pulls more g with lift down', () => {
    const down = flyEntry(LEO, -1);
    const up = flyEntry(LEO, 1);
    expect(down.outcome).toBe('captured');
    expect(up.outcome).toBe('captured');
    expect(up.downrangeM).toBeGreaterThan(down.downrangeM);
    expect(down.peakG).toBeGreaterThan(up.peakG);
  });

  it('a lunar return too shallow skips out, lifting or not', () => {
    expect(flyEntry({ ...LEO, entryVelocityMs: LUNAR, entryAngleDeg: 4 }, -1).outcome).toBe('skip');
    expect(
      flyEntry({ ...LEO, entryVelocityMs: LUNAR, entryAngleDeg: 4, liftToDrag: 0 }, 1).outcome,
    ).toBe('skip');
  });
});

describe('the kernel option behind it', () => {
  it('without liftFreeLoft a lift-free capsule keeps the γ floor (/fly unchanged)', () => {
    const p = expandDescentProfile({
      missionId: 'lab',
      siteId: 'lab',
      body: 'earth',
      landingSite: { lat: 0, lon: 0 },
      entryState: { altitudeM: ENTRY_ALT_M, velocityMs: LUNAR, flightPathAngleDeg: 4 },
      entryMassKg: 1000,
      entryCdA: 2.5,
      liftToDragRatio: 0,
      dynamicGamma: true,
      archetype: 'EARTH_CAPSULE_REENTRY',
      source_tier: 'generic',
    });
    const floored = integrateDescent(p, { dtS: 0.05 });
    expect(floored.events.some((e) => e.type === 'skip_out')).toBe(false);
    expect(floored.events.some((e) => e.type === 'touchdown')).toBe(true);
  });
});

describe('entryCorridor', () => {
  it('lift widens the corridor; no lift is a knife-edge', () => {
    const base = { entryVelocityMs: LUNAR, ballisticCoeff: 400, gLimitG: 12 };
    const ball = entryCorridor({ ...base, liftToDrag: 0 });
    const lift = entryCorridor({ ...base, liftToDrag: 0.3 });
    expect(ball.widthDeg).toBeGreaterThan(0);
    expect(lift.widthDeg).toBeGreaterThan(ball.widthDeg * 3);
    expect(lift.shallowDeg!).toBeLessThan(ball.shallowDeg!);
    expect(lift.steepDeg!).toBeGreaterThan(ball.steepDeg!);
  });
});

describe('solveEntryBankForRange (the kernel guided entry)', () => {
  it('lands within a few km of a reachable target', () => {
    for (const target of [2600, 3000, 3600, 4200]) {
      const s = solveEntryBankForRange(LEO, target * 1000);
      expect(s.reachable).toBe(true);
      expect(Math.abs(s.landedRangeM / 1000 - target)).toBeLessThan(15);
      expect(s.bankCos).toBeGreaterThanOrEqual(-1);
      expect(s.bankCos).toBeLessThanOrEqual(1);
    }
  });

  it('clamps an out-of-footprint target and says so', () => {
    const s = solveEntryBankForRange(LEO, 9000 * 1000);
    expect(s.reachable).toBe(false);
  });
});
