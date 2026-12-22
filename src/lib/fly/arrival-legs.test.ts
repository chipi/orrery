import { describe, expect, it } from 'vitest';
import { arrivalLegs, legAt, HOST_LEG_SHARE } from './arrival-legs';
import { planArrivalSpec } from './arrival-spec';
import { missionDv } from '$lib/physics/transfer/mission-dv';

describe('arrivalLegs (RFC-044 step 6c)', () => {
  it('a planet is one leg over the whole act', () => {
    const legs = arrivalLegs(planArrivalSpec('mars', 'ORBIT', 303, 292)!);
    expect(legs).toHaveLength(1);
    expect(legAt(legs, 0.5).index).toBe(0);
  });

  it("Europa: Jupiter's leg, then Europa's, whose burn is the one /plan prices", () => {
    const legs = arrivalLegs(planArrivalSpec('jupiter', 'ORBIT', 1092, 1000, 'europa')!);
    expect(legs.map((l) => l.body)).toEqual(['jupiter', 'europa']);
    const priced = missionDv('europa', 'ORBIT', 1092, 1000).burns.find(
      (b) => b.kind === 'moon-insertion',
    )!.dv;
    expect(legs[1].path.dv).toBeCloseTo(priced, 9);
    expect(legs[0].meets?.id).toBe('europa');
    expect(legAt(legs, HOST_LEG_SHARE - 0.01).index).toBe(0);
    expect(legAt(legs, HOST_LEG_SHARE + 0.01).index).toBe(1);
    // the act's clock runs on across the cut
    expect(legAt(legs, HOST_LEG_SHARE + 0.01).sinceStartS).toBeGreaterThan(
      legAt(legs, HOST_LEG_SHARE - 0.01).sinceStartS,
    );
  });
});
