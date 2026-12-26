import { describe, expect, it } from 'vitest';
import { computePlanApply } from '$lib/fly-mission-apply';
import { trajectoryType } from './trajectory-type';

const ONE_LOWER = { loops: 1, branch: 'lower' } as const;
const DEFAULTS = { dvFallback: 4 };

/** The angle the arc sweeps round the Sun, unwrapped (rad). */
function swept(pts: { x: number; z: number }[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    let d = Math.atan2(pts[i].z, pts[i].x) - Math.atan2(pts[i - 1].z, pts[i - 1].x);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    total += d;
  }
  return Math.abs(total);
}

describe('a /plan flight that loops the Sun (RFC-045 step 4)', () => {
  // Venus' cheapest 1-loop window on /plan's chart: 2029, 460 days.
  const loop = computePlanApply('venus', 'ORBIT', 1210, 460, DEFAULTS, { family: ONE_LOWER });
  const direct = computePlanApply('venus', 'ORBIT', 1210, 460, DEFAULTS);

  it('flies the loop: its arc goes more than once round the Sun, the direct one less', () => {
    expect(swept(loop.outPts)).toBeGreaterThan(2 * Math.PI);
    expect(swept(direct.outPts)).toBeLessThan(2 * Math.PI);
    // sampled per loop: twice the points of a direct arc
    expect(loop.outPts.length).toBe(2 * direct.outPts.length - 1);
  });

  it('arrives at the loop solution’s speed, and names its family for the HUD', () => {
    expect(loop.missionMeta.loopFamily).toEqual(ONE_LOWER);
    expect(direct.missionMeta.loopFamily).toBeUndefined();
    expect(loop.missionMeta.arrival!.input.vInf).toBeLessThan(
      direct.missionMeta.arrival!.input.vInf / 2,
    );
    expect(loop.appliedId).toBe('plan-venus-ORBIT-1l');
  });

  it('is a heliocentric transfer, not a Hohmann', () => {
    const base = {
      earthCoast: null,
      dest: 'VENUS',
      isMoonMission: false,
      isFreeReturn: false,
      activeDestination: 'venus',
    };
    expect(trajectoryType({ ...base, loops: 1 })).toBe('helio-transfer');
    expect(trajectoryType(base)).toBe('helio-hohmann');
  });
});

describe('a family where loops are not charted flies none (the one guard)', () => {
  it('Jupiter and a moon trip ignore loops=1', () => {
    const fam = { family: { loops: 1, branch: 'lower' } } as const;
    const j = computePlanApply('jupiter', 'FLYBY', 1092, 1100, { dvFallback: 4 }, fam);
    expect(j.missionMeta.loopFamily).toBeUndefined();
    expect(j.appliedId).toBe('plan-jupiter-FLYBY');
    const p = computePlanApply(
      'mars',
      'ORBIT',
      303,
      250,
      { dvFallback: 4 },
      { ...fam, targetMoon: 'phobos' },
    );
    expect(p.missionMeta.loopFamily).toBeUndefined();
  });
});
