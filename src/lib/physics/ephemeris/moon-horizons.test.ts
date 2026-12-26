import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import {
  MOON_EPOCH_JD,
  MOON_LAST_JD,
  MOON_SEGMENT_DAYS,
  moonDecadeFor,
  moonSegmentOf,
  moonState,
  registerMoonDecade,
  type MoonDecadeFile,
} from './moon-horizons';

const DIR = 'static/data/ephemeris';
const files = readdirSync(DIR)
  .filter((f) => /^moon-\d{4}\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as MoonDecadeFile);

// JPL Horizons, 301 @ 500@399, VECTORS, ecliptic of J2000, ICRF, UT (fetched 2026-12-24 by the bake's
// check step): JD, position km, velocity km/s.
const HORIZONS: [number, number[], number[]][] = [
  [
    2_415_020.5,
    [24462.87028081091, -367509.1885663017, 7042.378406579839],
    [1.060166267752983, 0.1177764697008753, 0.09490542525303419],
  ],
  [
    2_438_764.75,
    [196251.9716880321, -354389.4269508646, -21659.84296063991],
    [0.8411289683603737, 0.4841526714251415, -0.07171510421728403],
  ],
  [
    2_460_684.75,
    [245551.9980664982, 276480.6779639946, 24401.33316518538],
    [-0.7875449155434201, 0.7045867211311696, 0.06222761417094244],
  ],
  [
    2_486_252.75,
    [344420.2857324825, -118847.3681629142, -32109.4831570186],
    [0.3618076642950047, 1.00987210527087, -0.02833888412528696],
  ],
];

describe('the Moon from JPL Horizons (RFC-046 step 1)', () => {
  beforeAll(() => files.forEach(registerMoonDecade));

  it('covers 1900–2100 in 20 decade files, every segment once', () => {
    expect(files.map((f) => f.decade).sort()).toEqual(
      Array.from({ length: 20 }, (_, k) => 1900 + 10 * k),
    );
    const seen = files
      .flatMap((f) => f.segments.map((_, j) => f.first_segment + j))
      .sort((a, b) => a - b);
    const n = Math.ceil((MOON_LAST_JD - MOON_EPOCH_JD) / MOON_SEGMENT_DAYS);
    expect(seen).toEqual(Array.from({ length: n }, (_, i) => i));
  });

  it('matches Horizons’ own states within 1 km and 1 m/s, from 1900 to 2095', () => {
    for (const [jd, p, v] of HORIZONS) {
      const s = moonState(jd)!;
      expect(Math.hypot(s.pos.x - p[0], s.pos.y - p[1], s.pos.z - p[2]), `${jd}`).toBeLessThan(1);
      expect(Math.hypot(s.vel.x - v[0], s.vel.y - v[1], s.vel.z - v[2]), `${jd}`).toBeLessThan(
        1e-3,
      );
    }
  });

  it('is continuous across segment and decade edges', () => {
    for (const edge of [100, 228, 229, 2000, 4000]) {
      const jd = MOON_EPOCH_JD + edge * MOON_SEGMENT_DAYS;
      const a = moonState(jd - 1e-7)!;
      const b = moonState(jd)!;
      expect(Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z)).toBeLessThan(1);
      expect(Math.hypot(a.vel.x - b.vel.x, a.vel.y - b.vel.y, a.vel.z - b.vel.z)).toBeLessThan(
        1e-3,
      );
    }
  });

  it('has a velocity that is its position’s rate of change', () => {
    const jd = 2_461_500.3;
    const h = 1 / 1440;
    const a = moonState(jd - h)!.pos;
    const b = moonState(jd + h)!.pos;
    const v = moonState(jd)!.vel;
    const dt = 2 * h * 86_400;
    expect(Math.abs((b.x - a.x) / dt - v.x)).toBeLessThan(1e-4);
    expect(Math.abs((b.y - a.y) / dt - v.y)).toBeLessThan(1e-4);
  });

  it('has no Moon outside 1900–2100, never one computed another way', () => {
    expect(moonState(MOON_EPOCH_JD - 1)).toBeNull();
    expect(moonState(MOON_LAST_JD)).toBeNull();
    expect(moonSegmentOf(MOON_LAST_JD)).toBe(-1);
    expect(moonDecadeFor(2_461_041.5)).toBe(2020); // 2026-01-01
    expect(moonDecadeFor(MOON_LAST_JD - 0.5)).toBe(2090);
  });
});
