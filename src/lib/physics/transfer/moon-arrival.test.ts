import { describe, expect, it } from 'vitest';
import { bestMoonArrival, nodeBoundVRel } from './moon-arrival';

const MU_NEPTUNE = 6_835_100;
const A_TRITON = 354_760;
const MU_JUPITER = 126_686_534;
const A_EUROPA = 671_100;
const R_JUPITER = 71_492;

const dir = (deg: number) => ({
  x: Math.cos((deg * Math.PI) / 180),
  y: 0,
  z: Math.sin((deg * Math.PI) / 180),
});

describe('arriving at a moon in 3D (#681)', () => {
  it('the closed form reproduces the Triton study (Brisby & Lyne 2023): entry 4.01 and 7.23 km/s at 0° and 60°', () => {
    // Neptune arrival v∞ 5.44 km/s; entry interface 1029 km above Triton (radius 1353.4 km).
    const vs = Math.sqrt(5.44 ** 2 + (2 * MU_NEPTUNE) / A_TRITON);
    const vm = Math.sqrt(MU_NEPTUNE / A_TRITON);
    const entry = (deg: number) =>
      Math.sqrt(nodeBoundVRel(vs, vm, (deg * Math.PI) / 180) ** 2 + (2 * 1427.6) / (1353.4 + 1029));
    expect(entry(0)).toBeCloseTo(4.01, 1);
    expect(entry(60)).toBeCloseTo(7.23, 1);
  });

  it('in the moon’s plane, the best arrival is the tangential meeting: |v_s − v_m|', () => {
    const vinf = 5.6;
    const vs = Math.sqrt(vinf ** 2 + (2 * MU_JUPITER) / A_EUROPA);
    const vm = Math.sqrt(MU_JUPITER / A_EUROPA);
    const r = bestMoonArrival(
      { x: vinf, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      MU_JUPITER,
      A_EUROPA,
      R_JUPITER,
    );
    expect(r.outOfPlaneDeg).toBeCloseTo(0, 6);
    expect(r.vRel).toBeCloseTo(vs - vm, 3);
  });

  it('a retrograde moon in the same plane costs the same (the timing picks the crossing)', () => {
    const pro = bestMoonArrival(
      { x: 5.6, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      MU_JUPITER,
      A_EUROPA,
      R_JUPITER,
    );
    const retro = bestMoonArrival(
      { x: 5.6, y: 0, z: 0 },
      { x: 0, y: 0, z: -1 },
      MU_JUPITER,
      A_EUROPA,
      R_JUPITER,
    );
    expect(retro.vRel).toBeCloseTo(pro.vRel, 3);
  });

  it('out of the plane it costs more, and never less than the closed-form floor', () => {
    let last = 0;
    for (const beta of [0, 5, 15, 30, 60, 85]) {
      const r = bestMoonArrival(
        { x: 5.6 * dir(beta).x, y: 0, z: 5.6 * dir(beta).z },
        { x: 0, y: 0, z: 1 },
        MU_JUPITER,
        A_EUROPA,
        R_JUPITER,
      );
      expect(r.outOfPlaneDeg).toBeCloseTo(beta, 6);
      expect(r.vRel).toBeGreaterThanOrEqual(r.floor - 1e-6);
      expect(r.vRel).toBeGreaterThanOrEqual(last - 1e-6);
      last = r.vRel;
    }
  });
});
