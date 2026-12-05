import { describe, expect, it } from 'vitest';
import {
  HALO_ARRIVAL_ANGLE,
  HALO_SCHEMATIC_KM,
  MOON_ORBIT_KM,
  haloPoint,
  l2PathShare,
  L2_PLAY_S,
  l2PlayRateDaysPerS,
  lastBurnIndex,
  LISSAJOUS_LOOPS,
  orbitLoop,
  transferControlPoints,
} from './l2-transfer';
import { getEarthOrbitCoast } from './earth-orbit-registry';
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';

describe('L2 transfer view (W14, Roman)', () => {
  const roman = getEarthOrbitCoast('roman')!;

  it('Roman is an L2 cruise of 100 days to 1.5 million km, insertion still planned', () => {
    expect(roman.l2).toBeDefined();
    expect(roman.l2!.distanceKm).toBe(1_500_000);
    expect(roman.coastDurationS / 86400).toBe(100);
    expect(roman.l2!.insertionPlanned).toBe(true);
    expect(Date.parse(roman.l2!.launchUtc)).toBe(Date.UTC(2026, 7, 30, 11, 26));
    expect(roman.revolutions).toBe(0);
  });

  it('the first correction burn falls on 31 Aug 16:02 UTC, 1.19 days after the 11:26 UTC launch', () => {
    const days = (Date.UTC(2026, 7, 31, 16, 2) - Date.UTC(2026, 7, 30, 11, 26)) / 86_400_000;
    expect(roman.l2!.burnsDays[0]).toBeCloseTo(days, 2);
  });

  it('Roman launched two days after the full Moon of 28 Aug 2026: the Moon lay on the L2 side', () => {
    const age = moonPhase(new Date(roman.l2!.launchUtc)).ageDeg;
    expect(age).toBeGreaterThan(190);
    expect(age).toBeLessThan(215);
  });

  it('the schematic halo is larger than the Moon orbit, as NASA describes it', () => {
    expect(Math.min(HALO_SCHEMATIC_KM.y, HALO_SCHEMATIC_KM.z)).toBeGreaterThan(MOON_ORBIT_KM);
  });

  it('the path starts outside the Earth and ends on the halo at L2 distance', () => {
    const pts = transferControlPoints(1_500_000);
    expect(Math.hypot(...pts[0]!)).toBeGreaterThan(6371);
    expect(pts.at(-1)).toEqual(haloPoint(HALO_ARRIVAL_ANGLE, 1_500_000));
    expect(pts.at(-1)![0]).toBe(1_500_000);
  });

  it('the path share runs 0 to 1, fast near the Earth', () => {
    expect(l2PathShare(0, 100)).toBe(0);
    expect(l2PathShare(100, 100)).toBeCloseTo(1, 12);
    expect(l2PathShare(200, 100)).toBeCloseTo(1, 12);
    expect(l2PathShare(-1, 100)).toBe(0);
    expect(l2PathShare(2, 100)).toBeGreaterThan(0.2);
    expect(l2PathShare(2, 100)).toBeLessThan(0.35);
    expect(l2PathShare(5, 0)).toBe(1);
  });

  it('a halo closes on itself; a Lissajous orbit weaves and does not, and both start where the path joins', () => {
    const size = { y: 300_000, z: 150_000 };
    const halo = orbitLoop('halo', 1_500_000, size, 64);
    const liss = orbitLoop('lissajous', 1_500_000, size, 64);
    const join = transferControlPoints(1_500_000, size).at(-1)!;
    expect(halo[0]).toEqual(join);
    for (let k = 0; k < 3; k++) expect(liss[0]![k]).toBeCloseTo(join[k]!, 6);
    for (let k = 0; k < 3; k++) expect(halo.at(-1)![k]).toBeCloseTo(halo[0]![k]!, 6);
    expect(liss.length).toBe(64 * LISSAJOUS_LOOPS + 1);
    expect(Math.abs(liss[64]![1] - liss[0]![1])).toBeGreaterThan(1000);
    for (const p of liss) {
      expect(Math.abs(p[1])).toBeLessThanOrEqual(size.z + 1e-6);
      expect(Math.abs(p[2])).toBeLessThanOrEqual(size.y + 1e-6);
    }
  });

  it('points are in scene axes: out of the ecliptic (z) is up, Y; across the Sun–Earth line (y) is Z', () => {
    // JWST: about 800,000 km across in the ecliptic, 520,000 km out of it. The scene and the
    // thumbnail draw Y as up, so the loop must be 520,000 km tall and 800,000 km wide.
    const size = { y: 800_000, z: 520_000 };
    const halo = orbitLoop('halo', 1_500_000, size, 360);
    const up = Math.max(...halo.map((p) => Math.abs(p[1])));
    const across = Math.max(...halo.map((p) => Math.abs(p[2])));
    expect(up).toBeCloseTo(520_000, -3);
    expect(across).toBeCloseTo(800_000, -3);
  });

  it('lastBurnIndex names the latest burn already made', () => {
    expect(lastBurnIndex([1.19], 0.5)).toBe(-1);
    expect(lastBurnIndex([1.19], 1.19)).toBe(0);
    expect(lastBurnIndex([1.19, 20], 30)).toBe(1);
  });

  it('the play clock covers the 100 days in L2_PLAY_S, with the first day about a fifth of it', () => {
    let d = 0;
    let t = 0;
    let firstDayS = 0;
    const dt = 1 / 120;
    while (d < 100 && t < 120) {
      d = Math.min(100, d + dt * l2PlayRateDaysPerS(d, 100));
      t += dt;
      if (d < 1) firstDayS = t;
    }
    expect(t).toBeCloseTo(L2_PLAY_S, 0);
    expect(firstDayS / L2_PLAY_S).toBeGreaterThan(0.15);
    expect(firstDayS / L2_PLAY_S).toBeLessThan(0.3);
    expect(l2PlayRateDaysPerS(-5, 100)).toBe(l2PlayRateDaysPerS(0, 100));
  });
});
