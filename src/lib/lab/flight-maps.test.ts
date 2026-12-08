import { describe, expect, it } from 'vitest';
import { getFlightMap } from './flight-maps';

const met = (goal: string, name: string): string =>
  getFlightMap(goal)!.events.find((e) => e.name === name)!.met;

describe('flight-map times carry their source', () => {
  it("reach-orbit: Apollo 11's ascent (NASA SP-4029)", () => {
    expect(met('reach-orbit', 'Max-Q')).toBe('T+01:23');
    expect(met('reach-orbit', 'Stage separation')).toBe('T+02:42');
    expect(met('reach-orbit', 'Second-stage cutoff')).toBe('T+09:08');
    expect(met('reach-orbit', 'Orbit insertion')).toBe('T+11:49');
  });

  it('apollo-round-trip: powered descent at GET 102:33, not DOI at 101:36 (70-FM-20)', () => {
    expect(met('apollo-round-trip', 'Powered descent')).toBe('T+102:33');
    expect(met('apollo-round-trip', 'Midcourse correction')).toBe('T+26:45');
  });

  it("leave-the-solar-system: Voyager 2's years from NASA's dates", () => {
    expect(met('leave-the-solar-system', 'Uranus flyby')).toBe('L+8.4 yr');
    expect(met('leave-the-solar-system', 'Interstellar')).toBe('L+41.3 yr');
  });

  it('every map names where its times come from, or has none', () => {
    for (const g of [
      'apollo-round-trip',
      'reach-orbit',
      'reach-the-moon',
      'leave-the-solar-system',
    ]) {
      expect(getFlightMap(g)!.honesty).toMatch(/Apollo 11|Voyager 2/);
    }
  });
});
