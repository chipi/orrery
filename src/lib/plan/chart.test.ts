import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { c3ColourRange, c3Field, chartBody, chartTypeBoundary, needsHorizons } from './chart';
import { MISSION_KINDS, missionDv } from '$lib/physics/transfer/mission-dv';
import { loadHorizonsOrbitsFromDisk } from '$lib/physics/ephemeris/horizons-orbits-disk';
import type { PorkchopGrid } from '$types/porkchop-grid';

const grid = (dest: string): PorkchopGrid =>
  JSON.parse(readFileSync(`static/data/porkchop/earth-to-${dest}.json`, 'utf8'));

beforeAll(() => loadHorizonsOrbitsFromDisk());

describe('/plan chart computations (RFC-043 §6.1)', () => {
  it('an exact-date transfer on a cell’s own dates equals the baked cell', () => {
    for (const dest of ['mars', 'bennu', 'europa', 'moon'] as const) {
      const g = grid(dest);
      const [w, h] = g.steps;
      for (const [i, j] of [
        [17, 40],
        [80, 63],
      ]) {
        const dep =
          g.dep_range_days[0] + (i / (w - 1)) * (g.dep_range_days[1] - g.dep_range_days[0]);
        const tof =
          g.tof_range_days[0] + (j / (h - 1)) * (g.tof_range_days[1] - g.tof_range_days[0]);
        for (const k of MISSION_KINDS)
          expect(missionDv(dest, k, dep, tof).total, `${dest} ${k} ${i},${j}`).toBeCloseTo(
            g.grids[k]![j][i]!,
            3,
          );
      }
    }
  });

  it('gives NASA’s 2026 Type II launch energy at its dates', () => {
    // 2026-10-31 → 2027-08-19: NASA Glenn C3 9.144 km²/s², arrival v∞ 2.729 km/s.
    const t = missionDv('mars', 'ORBIT', 303, 292);
    expect(t.c3).toBeCloseTo(9.147, 2);
    expect(t.vInfArr).toBeCloseTo(2.729, 2);
  });

  it('the C3 field covers the grid, and Mars’ colour window is the handbook’s 8 to 50', () => {
    const f = c3Field('mars', grid('mars'))!;
    expect(f).toHaveLength(100);
    expect(f[0]).toHaveLength(112);
    const [lo, hi] = c3ColourRange(f);
    expect(lo).toBe(8);
    expect(hi).toBe(50);
  });

  it('moons ride their host’s axes; the Earth→Moon chart has no C3 field and no 180° line', () => {
    expect(chartBody('europa')?.id).toBe('jupiter');
    expect(chartBody('moon')).toBeNull();
    expect(c3Field('moon', grid('moon'))).toBeNull();
    expect(chartTypeBoundary('moon', grid('moon'))).toEqual([]);
    expect(chartTypeBoundary('mars', grid('mars')).length).toBeGreaterThan(0);
  });

  it('needs the Horizons orbits for Pluto and the small bodies only', () => {
    expect(needsHorizons('bennu')).toBe(true);
    expect(needsHorizons('pluto')).toBe(true);
    expect(needsHorizons('mars')).toBe(false);
    expect(needsHorizons('titan')).toBe(false);
    expect(needsHorizons('moon')).toBe(false);
  });
});
