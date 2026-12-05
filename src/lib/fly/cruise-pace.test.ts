import { describe, expect, it } from 'vitest';
import { CRUISE_BASE_DPS, CRUISE_GAP_WALL_S, cruisePace } from './cruise-pace';

/** Screen seconds a gap plays for at the base rate, stepping the clock as the frame runner does. */
function wallSeconds(from: number, to: number, events: number[]): number {
  let met = from;
  let s = 0;
  const dt = 1 / 60;
  while (met < to) {
    met += dt * CRUISE_BASE_DPS * cruisePace(met, events);
    s += dt;
  }
  return s;
}

describe('cruise pacing', () => {
  // Voyager 1: Saturn, the Pale Blue Dot, the heliopause, one light-day.
  const v1 = [0, 546.5035, 1164.237, 1164.99, 4545, 12773, 17971.428];

  it('a 22-year gap (Pale Blue Dot to the heliopause) plays in about a minute, not 20', () => {
    const s = wallSeconds(4545, 12773, v1);
    expect(s).toBeGreaterThan(CRUISE_GAP_WALL_S);
    expect(s).toBeLessThan(2.5 * CRUISE_GAP_WALL_S);
    expect((12773 - 4545) / CRUISE_BASE_DPS).toBeGreaterThan(1000);
  });

  it('runs at the user rate at an event and in a gap short enough to play as it is', () => {
    expect(cruisePace(4545, v1)).toBe(1);
    expect(cruisePace(1164.6, v1)).toBe(1);
    expect(cruisePace(100, [0, 150])).toBe(1);
  });

  it('runs at the user rate before the first event and after the last', () => {
    expect(cruisePace(18_000, v1)).toBe(1);
    expect(cruisePace(-1, v1)).toBe(1);
  });

  it('is fastest mid-gap and eases in from each end', () => {
    const mid = cruisePace(8659, v1);
    expect(mid).toBeCloseTo((12773 - 4545) / (CRUISE_BASE_DPS * CRUISE_GAP_WALL_S), 6);
    expect(cruisePace(4600, v1)).toBeGreaterThan(1);
    expect(cruisePace(4600, v1)).toBeLessThan(cruisePace(5000, v1));
    expect(cruisePace(12700, v1)).toBeLessThan(cruisePace(12000, v1));
  });
});
