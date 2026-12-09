import { describe, expect, it } from 'vitest';
import { solveFreeReturn } from './free-return';
import { REFERENCE_CASES } from '../reference-cases';
import { cislunarTransfer } from '../registry/transfer';

const apollo = REFERENCE_CASES.apollo11.values;
const TARGETS = {
  parkingRadiusKm: 6578,
  moonDistanceKm: 384_400,
  periluneAltKm: 250,
  entryInterfaceAltKm: apollo.entryInterfaceAlt.value,
  entryAngleDeg: apollo.entryAngle.value,
};

describe('the circumlunar free return (three-body, flown)', () => {
  const s = solveFreeReturn(TARGETS);

  it('meets both targets: the perilune height and the entry angle at the entry interface', () => {
    expect(s.ok).toBe(true);
    expect(Math.abs(s.periluneAltKm - 250)).toBeLessThan(1);
    expect(Math.abs(s.entryAngleDeg - apollo.entryAngle.value)).toBeLessThan(0.02);
  });

  it('the integration keeps the Jacobi constant (drift under 1e-6 km²/s²)', () => {
    expect(s.jacobiDrift).toBeLessThan(1e-6);
  });

  it('a fast coast: measured 2.90 days out, 5.79 to the entry interface, Δv 3.157 km/s', () => {
    // the same order as Apollo 11's flown coast (3.04 d, R5) and TLI (3.18 km/s, R3), which
    // started from a lower parking orbit and was not a pure free return
    expect(s.periluneDays).toBeCloseTo(2.9, 1);
    expect(s.entryDays).toBeCloseTo(5.79, 1);
    expect(s.injectionDvKms).toBeCloseTo(3.157, 2);
  });

  it('turning with the Moon, the path crosses the Earth–Moon line: the figure of eight', () => {
    let crossings = 0;
    for (let i = 1; i < s.rotating.length; i += 1)
      if (Math.sign(s.rotating[i][1]) !== Math.sign(s.rotating[i - 1][1])) crossings += 1;
    expect(crossings).toBeGreaterThanOrEqual(2);
    // and it goes round the far side: past the Moon's distance
    expect(Math.max(...s.rotating.map((p) => p[0]))).toBeGreaterThan(TARGETS.moonDistanceKm);
  });

  it('solves across the Moon distance range (perigee to apogee)', () => {
    for (const d of [363_000, 405_000]) {
      const r = solveFreeReturn({ ...TARGETS, moonDistanceKm: d });
      expect(r.ok).toBe(true);
      expect(Math.abs(r.periluneAltKm - 250)).toBeLessThan(1);
    }
  });
});

describe('the reach-the-Moon card, trajectory = free-return', () => {
  it('the default stays the minimum-energy coast', () => {
    const r = cislunarTransfer.compute({ trajectory: 'min-energy' });
    expect(r.figure?.kind).toBe('cislunar-eci');
  });

  it('draws the free return, the Moon at perilune on −x, and reports its Δv and days', () => {
    const r = cislunarTransfer.compute({ trajectory: 'free-return' });
    expect(r.status.ok).toBe(true);
    const f = r.figure as Extract<NonNullable<typeof r.figure>, { kind: 'free-return' }>;
    expect(f.kind).toBe('free-return');
    expect(r.values.tliKms.value).toBeCloseTo(f.injectionDvKms, 9);
    expect(r.values.tofDays.value).toBeCloseTo(f.periluneDays, 9);
    // the perilune sample sits by the Moon at (−d, 0)
    const i = Math.round(f.periluneDays * 48);
    const [x, y] = f.inertial[i];
    expect(Math.hypot(x + f.moonDistanceKm, y)).toBeLessThan(40_000);
    // the path ends at the entry interface (its last sample is the step past it, ~6 km deeper)
    const [ex, ey] = f.inertial[f.inertial.length - 1];
    expect(Math.abs(Math.hypot(ex, ey) - f.earthRadiusKm - f.entryInterfaceAltKm)).toBeLessThan(10);
  });
});
