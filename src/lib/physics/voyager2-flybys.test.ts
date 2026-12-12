import { describe, expect, it } from 'vitest';
import { VOYAGER2_FLYBYS } from './voyager2-flybys.data';
import { REGISTRY } from './registry';

describe("Voyager 2's flybys from JPL Horizons", () => {
  it('four encounters on NASA dates, each outside the sphere of influence before and after', () => {
    expect(VOYAGER2_FLYBYS.map((f) => [f.planet, f.encounter])).toEqual([
      ['jupiter', '1979-07-09'],
      ['saturn', '1981-08-26'],
      ['uranus', '1986-01-24'],
      ['neptune', '1989-08-25'],
    ]);
    for (const f of VOYAGER2_FLYBYS) {
      expect(f.beforeDate < f.encounter && f.encounter < f.afterDate).toBe(true);
    }
  });

  it('Jupiter, Saturn and Uranus sped it up; Neptune slowed it (the pass over the pole to Triton)', () => {
    const gain = Object.fromEntries(VOYAGER2_FLYBYS.map((f) => [f.planet, f.vOutKms - f.vInKms]));
    expect(gain.jupiter).toBeGreaterThan(8);
    expect(gain.saturn).toBeGreaterThan(0);
    expect(gain.uranus).toBeGreaterThan(0);
    expect(gain.neptune).toBeLessThan(0);
  });

  it('the tour and the verdict figures carry them', () => {
    for (const [id, inputs] of [
      ['assist-chain', { flybys: 4, departVInfKms: 8.8, periapsisRadii: 2 }],
      ['escape-verdict', { capacityKms: 8.5, flybys: 4, periapsisRadii: 2 }],
    ] as const) {
      const fig = REGISTRY.get(id)!.compute(inputs).figure as { voyager2?: unknown[] };
      expect(fig.voyager2).toHaveLength(4);
    }
  });
});

describe("Voyager 2's closest approaches (Horizons, planet-centred)", () => {
  it('each lies outside the planet and on the encounter day', () => {
    const R: Record<string, number> = {
      jupiter: 71492,
      saturn: 60268,
      uranus: 25559,
      neptune: 24764,
    };
    for (const f of VOYAGER2_FLYBYS) {
      expect(f.closestKm).toBeGreaterThan(R[f.planet]);
      expect(f.closestUtc.slice(0, 10)).toBe(f.encounter);
    }
  });

  it('Jupiter: about 721,000 km from the centre, about 650,000 km above the cloud tops', () => {
    const j = VOYAGER2_FLYBYS.find((f) => f.planet === 'jupiter')!;
    expect(j.closestKm).toBeGreaterThan(715_000);
    expect(j.closestKm).toBeLessThan(728_000);
  });
});
