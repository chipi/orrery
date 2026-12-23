import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { loadHorizonsOrbitsFromDisk } from '../ephemeris/horizons-orbits-disk';
import { LOOP_DESTINATIONS, LOOP_FAMILIES, familyKey } from './loops';
import { missionDv } from './mission-dv';
import { loopDepRange } from './lambert-grid';
import { DESTINATIONS } from './lambert-grid.constants';
import type { PlanDestinationId } from './lambert-grid.constants';

beforeAll(() => loadHorizonsOrbitsFromDisk());

/** Each baked loop family (RFC-045): its cheapest cell, re-solved by the mission formula at that
 *  cell's own dates, is the cell. */
describe('the baked loop grids', () => {
  for (const id of LOOP_DESTINATIONS)
    for (const family of LOOP_FAMILIES) {
      const path = `static/data/porkchop/earth-to-${id}-${familyKey(family)}.json`;
      it(`${id} ${familyKey(family)}`, () => {
        expect(existsSync(path), path).toBe(true);
        const g = JSON.parse(readFileSync(path, 'utf8'));
        expect(g.loops).toBe(family.loops);
        expect(g.branch).toBe(family.branch);
        const [w, h] = g.steps;
        const [d0, d1] = g.dep_range_days;
        const [t0, t1] = g.tof_range_days;
        const grid: (number | null)[][] = g.grids.ORBIT;
        let best = { v: Infinity, i: 0, j: 0 };
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++) {
            const v = grid[j][i];
            if (v != null && v < best.v) best = { v, i, j };
          }
        expect(Number.isFinite(best.v)).toBe(true);
        const dep = d0 + (best.i / (w - 1)) * (d1 - d0);
        const tof = t0 + (best.j / (h - 1)) * (t1 - t0);
        const m = missionDv(id as PlanDestinationId, 'ORBIT', dep, tof, family);
        expect(m.total).toBeCloseTo(best.v, 3);
      });
    }
});

describe('loopDepRange (the Lab loop chart, RFC-045)', () => {
  it('spans one synodic period round the window, never less than the window, at most 3 years', () => {
    const [m0, m1] = loopDepRange(DESTINATIONS.mars, [212, 396]);
    expect(m1 - m0).toBeGreaterThan(750); // Mars: 780 d
    expect(m0).toBe(0); // centred on the window, shifted at the grid's first day
    const [h0, h1] = loopDepRange(DESTINATIONS.mercury, [212, 396]);
    expect(h1 - h0).toBe(184); // Mercury's 116 d is shorter than the window
    const [b0, b1] = loopDepRange({ a: 1.126 }, [1000, 1200]);
    expect(b1 - b0).toBeLessThanOrEqual(1096);
  });
});
