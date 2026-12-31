import { describe, expect, it } from 'vitest';
import { solveFreeReturn } from './free-return';
import { REFERENCE_CASES } from '../reference-cases';
import { cislunarTransfer } from '../registry/transfer';
import { EPOCH_JD } from './lambert-geocentric-grid.constants';

const apollo = REFERENCE_CASES.apollo11.values;
const TARGETS = {
  parkingRadiusKm: 6578,
  injectionJd: EPOCH_JD,
  periluneAltKm: 250,
  entryInterfaceAltKm: apollo.entryInterfaceAlt.value,
  entryAngleDeg: apollo.entryAngle.value,
};

describe('the circumlunar free return, flown in 3D against the Moon model', () => {
  const s = solveFreeReturn(TARGETS);

  it('meets both targets: the perilune height and the entry angle at the entry interface', () => {
    expect(s.ok).toBe(true);
    expect(Math.abs(s.periluneAltKm - 250)).toBeLessThan(1);
    expect(Math.abs(s.entryAngleDeg - apollo.entryAngle.value)).toBeLessThan(0.02);
  });

  it('the integration converges: re-flown at half the step, both targets move almost nothing', () => {
    expect(s.halfStepPeriluneKm).toBeLessThan(0.5);
    expect(s.halfStepEntryDeg).toBeLessThan(0.01);
  });

  it('on 2026-01-01 the Moon is near perigee: measured 2.63 d out, 5.37 d home, Δv 3.155 km/s', () => {
    // the same order as Apollo 11's flown coast (3.04 d, R5) and TLI (3.18 km/s, R3), which
    // started from a lower parking orbit and was not a pure free return
    expect(s.moonDistanceKm).toBeGreaterThan(356_000);
    expect(s.moonDistanceKm).toBeLessThan(370_000);
    expect(s.periluneDays).toBeCloseTo(2.63, 1);
    expect(s.entryDays).toBeCloseTo(5.37, 1);
    expect(s.injectionDvKms).toBeCloseTo(3.155, 2);
  });

  it('the inclined Moon and the Sun take the flight out of its parking plane (measured 2,135 km)', () => {
    expect(s.maxOutOfPlaneKm).toBeGreaterThan(10);
    expect(s.maxOutOfPlaneKm).toBeLessThan(3000);
  });

  it('turning with the Moon, the path crosses the Earth–Moon line: the figure of eight', () => {
    let crossings = 0;
    for (let i = 1; i < s.rotating.length; i += 1)
      if (Math.sign(s.rotating[i][1]) !== Math.sign(s.rotating[i - 1][1])) crossings += 1;
    expect(crossings).toBeGreaterThanOrEqual(2);
    // and it goes round the far side: past the Moon's distance
    expect(Math.max(...s.rotating.map((p) => p[0]))).toBeGreaterThan(s.moonDistanceKm);
  });

  // one solve a test: three in one test ran 1.3 s alone and passed 5 s under the full parallel run
  it.each([7, 14, 21])('solves through the month: %i days on', (d) => {
    const r = solveFreeReturn({ ...TARGETS, injectionJd: EPOCH_JD + d });
    expect(r.ok).toBe(true);
    expect(Math.abs(r.periluneAltKm - 250)).toBeLessThan(1);
  });

  it("the Sun's pull moves the injection by under a metre a second (measured 0.48 m/s)", () => {
    const o = solveFreeReturn({ ...TARGETS, sun: false });
    const d = Math.abs(s.injectionDvKms - o.injectionDvKms) * 1000;
    expect(d).toBeGreaterThan(0.05);
    expect(d).toBeLessThan(1);
  });
});

describe('from a parking orbit inclined as Apollo 11 flew from Kennedy (32.521°, R34)', () => {
  const K = { ...TARGETS, parkingInclinationDeg: apollo.parkingInclination.value };

  // one solve a test (~0.6 s each): four in one test ran 2.3 s alone, near the 5 s default under load.
  // 2026-12-28: the 4 d case ran 1.2 s alone and 5.2 s at machine load 39 (the pre-push hook): 20 s.
  it.each([0, 4, 23, 27])(
    'solves on 2026-01-01 + %i d, a day an arc-aimed plane missed, at the asked inclination',
    (d) => {
      const r = solveFreeReturn({ ...K, injectionJd: EPOCH_JD + d });
      expect(r.ok).toBe(true);
      expect(Math.abs(r.periluneAltKm - 250)).toBeLessThan(1);
      expect(r.parkingToEquatorDeg).toBeCloseTo(32.521, 6);
    },
    20_000,
  );

  // 2026-12-28: 1.4 s alone, 5.2 s at machine load 39 (the pre-push hook), past the 5 s default: 20 s.
  it("Apollo 11's own flight: its date, parking orbit and desired pericynthion", () => {
    const r = cislunarTransfer.compute({
      trajectory: 'free-return-apollo11',
      departIso: '2026-01-01',
    });
    expect(r.status.ok).toBe(true);
    const f = r.figure as Extract<NonNullable<typeof r.figure>, { kind: 'free-return' }>;
    expect(f.apollo11Flight).toBe(true);
    expect(f.injectionIso.slice(0, 16)).toBe('1969-07-16T16:22');
    expect(Math.abs(f.periluneAltKm - 60 * 1.852)).toBeLessThan(1);
    expect(f.parkingInclinationDeg).toBe(32.521);
    // measured 2.93 d to perilune, the plane aimed at the flown coast (0.55 s, was 3.0 s with the 2.7 d aim first); Apollo 11 flew 3.04 d from TLI cutoff to LOI ignition (R5)
    expect(f.periluneDays).toBeGreaterThan(2.85);
    expect(f.periluneDays).toBeLessThan(3.1);
  }, 20_000);
});

describe('the reach-the-Moon card, trajectory = free-return', () => {
  it('the default stays the minimum-energy coast', () => {
    const r = cislunarTransfer.compute({ trajectory: 'min-energy', departIso: '2026-01-01' });
    expect(r.figure?.kind).toBe('cislunar-eci');
  });

  it('draws the free return, the Moon at perilune on −x, and reports its Δv and days', () => {
    const r = cislunarTransfer.compute({ trajectory: 'free-return', departIso: '2026-01-01' });
    expect(r.status.ok).toBe(true);
    const f = r.figure as Extract<NonNullable<typeof r.figure>, { kind: 'free-return' }>;
    expect(f.kind).toBe('free-return');
    expect(f.injectionIso).toBe('2026-01-01T00:00:00.000Z');
    expect(r.values.tliKms.value).toBeCloseTo(f.injectionDvKms, 9);
    expect(r.values.tofDays.value).toBeCloseTo(f.periluneDays, 9);
    // the Moon's path ends at perilune on −x, and the craft's perilune sample sits by it
    const [mx, my] = f.moonPath[f.moonPath.length - 1];
    expect(mx).toBeLessThan(0);
    expect(Math.abs(my)).toBeLessThan(1);
    const i = Math.round(f.periluneDays * 48);
    const [x, y] = f.inertial[i];
    expect(Math.hypot(x - mx, y - my)).toBeLessThan(40_000);
    // the path ends at the entry interface (its last sample is the step past it, a few km deeper)
    const [ex, ey] = f.inertial[f.inertial.length - 1];
    expect(Math.abs(Math.hypot(ex, ey) - f.earthRadiusKm - f.entryInterfaceAltKm)).toBeLessThan(10);
  });
});
