import { describe, expect, it } from 'vitest';
import {
  altitudeAt,
  lensFactor,
  lensMap,
  lensUnmap,
  logStep,
  periodParts,
  scaleToFit,
  timeTicks,
  transferAt,
} from './orbit-scene';
import { eccentricAnomaly } from '$lib/physics/ephemeris/kepler';

describe('orbit-scene', () => {
  it('fits geostationary in a 150 px radius: Earth is 15% of it', () => {
    const s = scaleToFit(42164, 150);
    expect(6378 * s).toBeCloseTo(22.7, 1);
  });

  it('a lens names a factor a reader can say, never below 2', () => {
    const s = scaleToFit(42164, 150);
    // showing 1,000 km across a 90 px lens needs about x25 -> x20
    expect(lensFactor(1000, 90, s)).toBe(20);
    expect(lensFactor(40000, 90, s)).toBeNull();
    expect(lensFactor(0, 90, s)).toBeNull();
  });

  it('the lens maps its focus to its centre and keeps up as up (screen y down)', () => {
    const m = lensMap({ x: 0, y: 6500 }, { x: 100, y: 100 }, 0.01, 10);
    expect(m({ x: 0, y: 6500 })).toEqual({ x: 100, y: 100 });
    expect(m({ x: 0, y: 6600 }).y).toBeCloseTo(90, 9);
  });

  it('a rotated lens draws its focus direction straight up, and unmaps back', () => {
    const up = Math.PI / 4;
    const f = { x: Math.cos(up) * 6800, y: Math.sin(up) * 6800 };
    const m = lensMap(f, { x: 50, y: 50 }, 0.01, 20, up);
    const higher = m({ x: Math.cos(up) * 6900, y: Math.sin(up) * 6900 });
    expect(higher.x).toBeCloseTo(50, 9);
    expect(higher.y).toBeCloseTo(30, 9); // 100 km x 0.01 x 20 = 20 px up
    const back = lensUnmap(f, { x: 50, y: 50 }, 0.01, 20, up)(higher);
    expect(Math.hypot(back.x, back.y)).toBeCloseTo(6900, 6);
  });

  it('altitude steps are 5%, Shift ten of them, clamped to the field', () => {
    expect(logStep(1000, 1, false, 100, 50000)).toBeCloseTo(1050, 9);
    expect(logStep(1000, -1, true, 100, 50000)).toBeCloseTo(1000 / 1.05 ** 10, 9);
    expect(logStep(49000, 1, true, 100, 50000)).toBe(50000);
    expect(logStep(101, -1, false, 100, 50000)).toBe(100);
  });

  it('a pointer distance reads back as an altitude', () => {
    expect(altitudeAt(70, 0.01, 6378)).toBeCloseTo(622, 9);
  });

  it('periods read in minutes under three hours, in hours above', () => {
    expect(periodParts(95.6)).toEqual({ value: 95.6, unit: 'min' });
    expect(periodParts(720)).toEqual({ value: 12, unit: 'h' });
  });
});

describe('transfer geometry', () => {
  const MU_SUN = 1.32712440018e11;
  const AU = 149597870.7;
  it("Kepler's equation round-trips", () => {
    for (const e of [0, 0.2, 0.7, 0.95])
      for (const M of [0.1, 1, 2.5, 3.1]) {
        const E = eccentricAnomaly(M, e);
        expect(E - e * Math.sin(E)).toBeCloseTo(M, 10);
      }
  });

  it('a Hohmann flight starts at the departure orbit and ends at the target half a period on', () => {
    const r1 = AU;
    const r2 = 1.524 * AU;
    const a = (r1 + r2) / 2;
    const half = Math.PI * Math.sqrt(a ** 3 / MU_SUN);
    expect(transferAt(0, r1, r2, MU_SUN).rKm).toBeCloseTo(r1, -1);
    const end = transferAt(half, r1, r2, MU_SUN);
    expect(end.rKm).toBeCloseTo(r2, -1);
    expect(Math.abs(end.nu)).toBeCloseTo(Math.PI, 6);
    // Earth to Mars leaves at about 32.7 km/s heliocentric (proposals v2 §2.6)
    expect(transferAt(0, r1, r2, MU_SUN).speedKms).toBeCloseTo(32.7, 1);
  });

  it('an inward flight starts at apoapsis', () => {
    const start = transferAt(0, 1.524 * AU, AU, MU_SUN);
    expect(start.rKm).toBeCloseTo(1.524 * AU, -1);
  });

  it('ticks: hours for a 5-hour climb, 30 days for a 259-day cruise', () => {
    expect(timeTicks(5.3 * 3600)).toMatchObject({ unit: 'h', stepS: 3600 });
    expect(timeTicks(259 * 86400)).toMatchObject({ unit: 'd', stepS: 30 * 86400 });
    expect(timeTicks(5 * 86400)).toMatchObject({ unit: 'd', stepS: 86400 });
  });
});
