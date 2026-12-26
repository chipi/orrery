import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ESCAPE_CURVES, canLift, curveEnd, liftAt } from './escape-curves';

const row = (key: string) => ESCAPE_CURVES.find((c) => c.key === key)!;

describe('escape curves (RFC-044)', () => {
  it('interpolates in log space, on or under the published points', () => {
    // The chord sits under the curve: SLS at C3 25 is the table's 18.00 t less the 0.4 t adapter.
    expect(liftAt(row('sls-block-1'), 25)!.kg).toBeCloseTo(17600, 0);
    expect(liftAt(row('falcon-heavy'), 25)!.kg).toBeCloseTo(9100, 0);
    // Between points: Falcon Heavy at C3 9.15 lies between 13,600 (5) and 12,350 (10).
    const fh = liftAt(row('falcon-heavy'), 9.15)!;
    expect(fh.bound).toBe('exact');
    expect(fh.kg).toBeGreaterThan(12350);
    expect(fh.kg).toBeLessThan(13600);
  });

  it('puts every row on the separated-spacecraft basis: SLS loses its 0.4 t adapter', () => {
    expect(liftAt(row('sls-block-1'), 75)!.kg).toBeCloseTo(7620 - 400, 6);
  });

  it('nothing past a curve’s end; at least the first point below its start', () => {
    expect(liftAt(row('soyuz-fregat'), 25.5)).toBeNull();
    expect(curveEnd(row('falcon-heavy'))).toBe(100);
    expect(liftAt(row('falcon-heavy'), 107.41)).toBeNull();
    // The Earth→Moon chart's C3 is about −2: Soyuz's curve starts at 0.
    expect(liftAt(row('soyuz-fregat'), -2)).toEqual({ kg: 2180, bound: 'atLeast' });
    // SLS and Falcon Heavy publish down to −2, H-IIA to −20.
    expect(liftAt(row('sls-block-1'), -1.93)!.bound).toBe('exact');
    expect(liftAt(row('h-iia-202'), -1.93)!.bound).toBe('exact');
  });

  it('a single flown point is a lower bound at or below its C3 only (Atlas V 541, MSL)', () => {
    expect(liftAt(row('atlas-v-541'), 9.15)).toEqual({ kg: 3893, bound: 'atLeast' });
    expect(liftAt(row('atlas-v-541'), 10.79)).toBeNull();
    expect(canLift(row('atlas-v-541'), 9.15, 2180)).toBe('can');
    // Above the flown mass the point says nothing either way.
    expect(canLift(row('atlas-v-541'), 9.15, 4500)).toBe('unknown');
  });

  it('Ariane 6: the tightest published case at or above the C3', () => {
    expect(liftAt(row('ariane-64'), -2.1)).toEqual({ kg: 8600, bound: 'atLeast' });
    expect(liftAt(row('ariane-64'), 0)).toEqual({ kg: 6900, bound: 'atLeast' });
    expect(liftAt(row('ariane-64'), 9.15)).toBeNull();
  });

  it('the boards’ verdicts: Mars Orbit, MRO 2,180 kg at C3 9.15; Jupiter, Juno 3,625 kg at 75.68', () => {
    const at = (c3: number, kg: number) =>
      Object.fromEntries(ESCAPE_CURVES.map((c) => [c.key, canLift(c, c3, kg)]));
    expect(at(9.15, 2180)).toMatchObject({
      'long-march-3b': 'can',
      'falcon-heavy-reused': 'can',
      'falcon-heavy': 'can',
      'sls-block-1': 'can',
      'atlas-v-541': 'can',
      'h-iia-202': 'cannot',
      'soyuz-fregat': 'cannot',
      'ariane-64': 'unknown',
    });
    expect(at(75.68, 3625)).toMatchObject({
      'sls-block-1': 'can',
      'falcon-heavy': 'cannot',
      'falcon-heavy-reused': 'unknown',
      'long-march-3b': 'unknown',
    });
    expect(liftAt(row('sls-block-1'), 75.68)!.kg).toBeCloseTo(7130, -1);
  });

  it('every row names a fleet rocket, a source, and points in ascending C3', () => {
    const fleet = JSON.parse(readFileSync('static/data/rockets.json', 'utf8'));
    const ids = new Set(
      (Array.isArray(fleet) ? fleet : fleet.rockets).map((r: { id: string }) => r.id),
    );
    const keys = new Set<string>();
    for (const c of ESCAPE_CURVES) {
      expect(ids.has(c.rocketId), c.rocketId).toBe(true);
      expect(keys.has(c.key)).toBe(false);
      keys.add(c.key);
      expect(c.source.length).toBeGreaterThan(20);
      for (let i = 1; i < c.points.length; i++)
        expect(c.points[i][0]).toBeGreaterThan(c.points[i - 1][0]);
    }
  });
});
