import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../ephemeris/planets';
import { lambertEndVelocities } from './helio-state';
import { lambert, propagateConic, solveLambertPrograde } from './lambert';

const MU_EARTH = 398600;
const close = (a: Vec3, b: Vec3, tol: number) => {
  expect(a.x).toBeCloseTo(b.x, tol);
  expect(a.y).toBeCloseTo(b.y, tol);
  expect(a.z).toBeCloseTo(b.z, tol);
};
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);

// A small seeded generator so the sweep is the same every run.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

describe('lambert (Izzo 2015)', () => {
  it('Curtis, Orbital Mechanics for Engineering Students, Example 5.2 (3D, one hour)', () => {
    const s = lambert(
      { x: 5000, y: 10000, z: 2100 },
      { x: -14600, y: 2500, z: 7000 },
      3600,
      MU_EARTH,
    )!;
    close(s.v1, { x: -5.9925, y: 1.9254, z: 3.2456 }, 3);
    close(s.v2, { x: -3.3125, y: -4.1966, z: -0.38529 }, 3);
  });

  it('Vallado, Fundamentals of Astrodynamics, Example 7-5 (short way, 76 minutes)', () => {
    const s = lambert(
      { x: 15945.34, y: 0, z: 0 },
      { x: 12214.83899, y: 10249.46731, z: 0 },
      76 * 60,
      398600.4418,
    )!;
    close(s.v1, { x: 2.058913, y: 2.915965, z: 0 }, 4);
    close(s.v2, { x: -3.451565, y: 0.910315, z: 0 }, 4);
  });

  it('every solution, propagated by the conic, lands on r2 with v2 with the same energy and angular momentum (ellipses, hyperbolas, long way, retrograde)', () => {
    const rand = rng(672);
    let solved = 0;
    let hyperbolic = 0;
    for (let n = 0; n < 400; n++) {
      const r = () => 0.5 + 3 * rand();
      const th1 = 2 * Math.PI * rand();
      const th2 = 2 * Math.PI * rand();
      const r1 = { x: r() * Math.cos(th1), y: r() * Math.sin(th1), z: 0.3 * (rand() - 0.5) };
      const r2 = { x: r() * Math.cos(th2), y: r() * Math.sin(th2), z: 0.3 * (rand() - 0.5) };
      const mu = 4 * Math.PI * Math.PI; // AU³/yr²
      const tof = 0.02 + 2 * rand();
      const retrograde = rand() < 0.2;
      const s = lambert(r1, r2, tof, mu, { retrograde });
      if (!s) continue;
      solved++;
      if (s.a < 0) hyperbolic++;
      const orbit = propagateConic(r1, s.v1, mu);
      expect(dist(orbit(tof), r2) / len(r2)).toBeLessThan(1e-9);
      // v2 is the same conic at r2: equal energy (vis-viva) and equal angular momentum.
      const energy = (v: Vec3, rr: Vec3) => (v.x ** 2 + v.y ** 2 + v.z ** 2) / 2 - mu / len(rr);
      expect(Math.abs(energy(s.v2, r2) / energy(s.v1, r1) - 1)).toBeLessThan(1e-9);
      const hv = (rr: Vec3, v: Vec3) => ({
        x: rr.y * v.z - rr.z * v.y,
        y: rr.z * v.x - rr.x * v.z,
        z: rr.x * v.y - rr.y * v.x,
      });
      expect(dist(hv(r1, s.v1), hv(r2, s.v2)) / len(hv(r1, s.v1))).toBeLessThan(1e-9);
      const hz = r1.x * s.v1.y - r1.y * s.v1.x;
      expect(retrograde ? hz < 0 : hz > 0).toBe(true);
    }
    expect(solved).toBeGreaterThan(390);
    expect(hyperbolic).toBeGreaterThan(20);
  });

  it('agrees with the flat solver on in-plane transfers it can solve', () => {
    const rand = rng(43);
    let compared = 0;
    for (let n = 0; n < 300; n++) {
      const th1 = 2 * Math.PI * rand();
      const th2 = 2 * Math.PI * rand();
      const r1: [number, number] = [Math.cos(th1), Math.sin(th1)];
      const r2: [number, number] = [1.52 * Math.cos(th2), 1.52 * Math.sin(th2)];
      const tof = 0.3 + 1.2 * rand();
      const mu = 4 * Math.PI * Math.PI;
      const old = solveLambertPrograde(r1, r2, tof, mu);
      if (!old) continue;
      const R1 = { x: r1[0], y: r1[1], z: 0 };
      const R2 = { x: r2[0], y: r2[1], z: 0 };
      const s = lambert(R1, R2, tof, mu)!;
      expect(s).not.toBeNull();
      const differs =
        Math.abs(len(s.v1) / old.v1 - 1) > 1e-7 || Math.abs(len(s.v2) / old.v2 - 1) > 1e-7;
      if (differs) {
        // Decision 2's exception: a larger deviation only where the new answer is shown better.
        const ov = lambertEndVelocities(r1, r2, old.p, mu)!;
        const missOld = dist(propagateConic(R1, { x: ov.v1[0], y: ov.v1[1], z: 0 }, mu)(tof), R2);
        const missNew = dist(propagateConic(R1, s.v1, mu)(tof), R2);
        expect(missNew).toBeLessThan(1e-9);
        expect(missNew).toBeLessThan(missOld);
      }
      compared++;
    }
    expect(compared).toBeGreaterThan(200);
  });

  it('exactly opposite endpoints: solved in the given pole’s plane, null without one', () => {
    const r1 = { x: 6678, y: 0, z: 0 };
    const r2 = { x: -384400, y: 0, z: 0 };
    expect(lambert(r1, r2, 5 * 86400, MU_EARTH)).toBeNull();
    const s = lambert(r1, r2, 5 * 86400, MU_EARTH, { pole: { x: 0, y: 0, z: 1 } })!;
    expect(s.v1.z).toBeCloseTo(0, 9);
    expect(s.v1.y).toBeGreaterThan(0);
    expect(dist(propagateConic(r1, s.v1, MU_EARTH)(5 * 86400), r2) / len(r2)).toBeLessThan(1e-9);
  });

  it('refuses degenerate input', () => {
    const r = { x: 1, y: 0, z: 0 };
    expect(lambert(r, { x: 2, y: 0, z: 0 }, 1, 1)).toBeNull();
    expect(lambert(r, { x: 0, y: 1, z: 0 }, 0, 1)).toBeNull();
    expect(lambert({ x: 0, y: 0, z: 0 }, r, 1, 1)).toBeNull();
  });
});
