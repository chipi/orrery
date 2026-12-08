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
    expect(met('leave-the-solar-system', 'Interstellar')).toBe('L+41.2 yr');
  });

  it("the grand tour's flyby speeds are Voyager 2's from JPL Horizons; Neptune slowed it", () => {
    const phys = (name: string): string =>
      getFlightMap('leave-the-solar-system')!.events.find((e) => e.name === name)!.physics;
    expect(phys('Jupiter flyby')).toMatch(/^10\.4 → 19\.4 km\/s/);
    expect(phys('Neptune flyby')).toMatch(/^18\.9 → 16\.7 km\/s · slowed$/);
  });

  it('the plan-a-mission verdict states the Sun-frame margin, not the old Δv sum', () => {
    const verdict = getFlightMap('plan-a-mission')!.events.at(-1)!;
    expect(verdict.physics).toContain('√(2µ/r)');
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

describe('the reach-the-moon map', () => {
  it("states Apollo 11's flown lunar orbit (SP-4029: 66.1 × 54.5 n mi), not a rounded circle", () => {
    const m = getFlightMap('reach-the-moon')!;
    const orbit = m.events.find((e) => e.name === 'Lunar orbit')!;
    expect(orbit.physics).toBe(
      `orbit ${Math.round(54.5 * 1.852)} × ${Math.round(66.1 * 1.852)} km altitude`,
    );
    expect(m.honesty).toContain('SP-4029');
  });
});
