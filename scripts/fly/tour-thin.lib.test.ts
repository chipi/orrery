import { describe, expect, it } from 'vitest';
import { hermite, hermiteMiss, type TourState } from './tour-thin.lib';

/** A circular orbit, states every 30 min: the Hermite curve through two states holds it closely. */
function circle(n: number, rKm = 100_000, periodS = 86_400): TourState[] {
  const w = (2 * Math.PI) / periodS;
  return Array.from({ length: n }, (_, i) => {
    const t = i * 1800;
    return {
      jd: 2457000 + t / 86_400,
      p: [rKm * Math.cos(w * t), rKm * Math.sin(w * t), 0],
      v: [-rKm * w * Math.sin(w * t), rKm * w * Math.cos(w * t), 0],
    };
  });
}

describe('the tour thinning (RFC-044 step 6g)', () => {
  it('the Hermite curve meets its end states', () => {
    const s = circle(3);
    expect(hermite(s[0], s[2], 0)).toEqual(s[0].p);
    expect(hermite(s[0], s[2], 1).map(Math.round)).toEqual(s[2].p.map(Math.round));
  });

  it('a short arc stays within 0.1 %; an eighth of a turn does not', () => {
    const s = circle(13);
    expect(hermiteMiss(s, 0, 2)).toBeLessThan(0.001);
    expect(hermiteMiss(s, 0, 12)).toBeGreaterThan(0.001);
  });
});
