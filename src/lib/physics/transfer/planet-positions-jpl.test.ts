/**
 * /fly's and /plan's body positions (`destinationPos`, `earthPos`, the porkchop grids'
 * `bodyHelioXY`) against JPL Horizons: the planets come from JPL's Keplerian elements, Pluto and
 * the small bodies from their Horizons orbits, in 3D (y = height above the ecliptic).
 *
 * Reference vectors: JPL Horizons, heliocentric ecliptic J2000, AU, 00:00 TDB
 * (Earth 399, Mars 499, Mercury 199, Pluto 999). Sim day 0 = 2000-01-01 00:00.
 */
import { describe, expect, it } from 'vitest';
import { destinationPos, earthPos, orbitPath } from './mission-arc';
import { bodyHelioXY } from './helio-state';
import { DESTINATIONS, EARTH_ORBIT, type DestinationId } from './lambert-grid.constants';
import { dateToSimDay } from '../../sim-day';

const HORIZONS: Array<[string, string, [number, number, number]]> = [
  ['earth', '2000-01-01', [-0.168524648, 0.968783305, -0.00000412]],
  ['earth', '2026-12-04', [0.313435699, 0.934575979, -0.000057942]],
  ['mars', '2000-01-01', [1.390361066, -0.021009722, -0.034618014]],
  ['mars', '2026-12-04', [-0.708243994, 1.463168759, 0.048028564]],
  ['mercury', '2000-01-01', [-0.14072808, -0.443900958, -0.023345559]],
  ['mercury', '2026-12-04', [-0.393670619, -0.117424764, 0.026509494]],
  ['pluto', '2026-12-04', [20.135, -29.302, -2.688]],
];

const posOf = (id: string, day: number) =>
  id === 'earth' ? earthPos(day) : destinationPos(day, id as DestinationId);

describe('positions match JPL Horizons', () => {
  for (const [id, date, [x, y, z]] of HORIZONS) {
    it(`${id} on ${date}`, () => {
      const p = posOf(id, dateToSimDay(date)!);
      const r = Math.hypot(x, y, z);
      // x, z in the ecliptic plane; y the height above it.
      expect(Math.hypot(p.x - x, p.z - y, (p.y ?? 0) - z) / r).toBeLessThan(0.005);
    });
  }

  it('Mars and Pluto carry their height above the ecliptic', () => {
    expect(destinationPos(dateToSimDay('2026-12-04')!, 'mars').y).toBeCloseTo(0.048, 2);
    expect(destinationPos(dateToSimDay('2026-12-04')!, 'pluto').y).toBeCloseTo(-2.69, 1);
  });

  it("the porkchop grids' departure point is earthPos, in the plane", () => {
    const d = dateToSimDay('2026-12-04')!;
    const [gx, gy] = bodyHelioXY(d, EARTH_ORBIT);
    expect(gx).toBeCloseTo(earthPos(d).x, 12);
    expect(gy).toBeCloseTo(earthPos(d).z, 12);
  });

  it('every destination has a position', () => {
    for (const id of Object.keys(DESTINATIONS) as DestinationId[]) {
      const p = destinationPos(dateToSimDay('2026-12-04')!, id);
      expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
    }
  });
});

describe('orbitPath', () => {
  it('passes through the body near the day it is drawn for', () => {
    for (const id of ['mercury', 'mars', 'pluto', '67p', 'bennu'] as DestinationId[]) {
      const day = dateToSimDay('2026-12-04')!;
      const path = orbitPath(id, 2000, day);
      for (const d of [day - 20, day, day + 20]) {
        const b = destinationPos(d, id);
        const r = Math.hypot(b.x, b.z, b.y ?? 0);
        const miss = Math.min(
          ...path.map((q) => Math.hypot(q.x - b.x, q.z - b.z, (q.y ?? 0) - (b.y ?? 0))),
        );
        expect(miss / r, `${id} ${d}`).toBeLessThan(0.01);
      }
      expect(path.length).toBe(2001);
    }
  });
});
