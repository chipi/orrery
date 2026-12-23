import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../ephemeris/planets';
import { lambert, propagateConic } from './lambert';
import { bodyPosition, bodyVelocity } from '../ephemeris/bodies';
import { MU_SUN_AU3_D2 } from '../util/constants';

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

  // RFC-043 §9.2: a 120-day Earth → Ceres transfer starts on the parabola (x ≈ 1), where the
  // Householder derivatives divide by zero; the solver returned null for 119-121 days.
  it('converges on a transfer that starts on the parabola', () => {
    const r1 = { x: 0.8498645091016598, y: -0.5491726552336894, z: 3.692008854358541e-5 };
    const r2 = { x: 2.7907493282982916, y: -0.900762740320999, z: -0.5425362758851336 };
    const mu = (4 * Math.PI ** 2) / 365.25 ** 2; // AU³/day²
    for (const tof of [119, 120, 121]) {
      const s = lambert(r1, r2, tof, mu)!;
      expect(s, `${tof} d`).not.toBeNull();
      expect(dist(propagateConic(r1, s.v1, mu)(tof), r2) / len(r2)).toBeLessThan(1e-9);
    }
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

describe('propagateConic far out on a hyperbola', () => {
  it("reaches Jupiter's sphere of influence, 80 days from periapsis, on both sides", () => {
    // v∞ 5.708 km/s, periapsis 1.1 Jupiter radii: the first guess used to overflow the Stumpff
    // functions here and return ~6e28 km.
    const mu = 126686531.9;
    const rp = 1.1 * 71492;
    const vInf = 5.708;
    const vp = Math.sqrt(vInf ** 2 + (2 * mu) / rp);
    const f = propagateConic({ x: rp, y: 0, z: 0 }, { x: 0, y: vp, z: 0 }, mu);
    const t = 79.6 * 86400;
    const r = (tt: number) => len(f(tt));
    expect(r(t)).toBeGreaterThan(4.8e7);
    expect(r(t)).toBeLessThan(4.85e7);
    expect(r(-t)).toBeCloseTo(r(t), 0);
    // vis-viva holds at the far point
    const a = f(t + 1);
    const b = f(t - 1);
    const v = len({ x: (a.x - b.x) / 2, y: (a.y - b.y) / 2, z: (a.z - b.z) / 2 });
    expect(v).toBeCloseTo(Math.sqrt(vInf ** 2 + (2 * mu) / r(t)), 4);
  });
});

describe('lambert with loops (#680)', () => {
  const MU = 1.32712440018e11;
  const AU = 1.495978707e8;
  const DAY = 86400;
  // Earth at 1 AU and a body at 0.72 AU (Venus-like), 100° apart, 460 days: long enough to loop once.
  const r1 = { x: AU, y: 0, z: 0 };
  const ang = (100 * Math.PI) / 180;
  const r2 = { x: 0.723 * AU * Math.cos(ang), y: 0.723 * AU * Math.sin(ang), z: 0 };
  const tof = 460 * DAY;
  const period = (a: number) => 2 * Math.PI * Math.sqrt((a * a * a) / MU);

  it('each orbit, propagated by the conic, lands on r2 after looping once first', () => {
    for (const orbit of ['lower', 'higher'] as const) {
      const s = lambert(r1, r2, tof, MU, { revs: 1, branch: orbit })!;
      expect(s, orbit).not.toBeNull();
      const at = propagateConic(r1, s.v1, MU)(tof);
      expect(dist(at, r2) / len(r2), orbit).toBeLessThan(1e-8);
      // a full loop and part of another fit in the flight time
      expect(period(s.a), orbit).toBeLessThan(tof);
      expect(period(s.a) * 2, orbit).toBeGreaterThan(tof);
    }
  });

  it('the lower orbit has the smaller semi-major axis, and the two differ', () => {
    const lo = lambert(r1, r2, tof, MU, { revs: 1, branch: 'lower' })!;
    const hi = lambert(r1, r2, tof, MU, { revs: 1, branch: 'higher' })!;
    expect(lo.a).toBeLessThan(hi.a);
    expect(dist(lo.v1, hi.v1)).toBeGreaterThan(0.1);
  });

  it('no loop transfer when the flight is shorter than one loop allows; none with two loops in 460 days', () => {
    expect(lambert(r1, r2, 120 * DAY, MU, { revs: 1 })).toBeNull();
    expect(lambert(r1, r2, tof, MU, { revs: 2 })).toBeNull();
  });

  it('revs 0 is the single-revolution solution, unchanged', () => {
    const a = lambert(r1, r2, 120 * DAY, MU)!;
    const b = lambert(r1, r2, 120 * DAY, MU, { revs: 0 })!;
    expect(b.v1).toEqual(a.v1);
  });

  it('Magellan (launched 4 May 1989, Type IV, at Venus 10 August 1990; NASA PDS): one loop on the lower orbit is an ordinary Venus launch, none is out of reach', () => {
    const day = (iso: string) => (Date.parse(iso) - Date.UTC(2000, 0, 1)) / 864e5;
    const d0 = day('1989-05-04T18:47:00Z');
    const d1 = day('1990-08-10T17:00:00Z');
    const r1 = bodyPosition('earth', d0);
    const r2 = bodyPosition('venus', d1);
    const ve = bodyVelocity('earth', d0);
    const vv = bodyVelocity('venus', d1);
    const KMS = 1.495978707e8 / 86400;
    const c3 = (revs: number, orbit: 'lower' | 'higher') => {
      const s = lambert(r1, r2, d1 - d0, MU_SUN_AU3_D2, { revs, branch: orbit })!;
      return {
        c3: (dist(s.v1, ve) * KMS) ** 2,
        arr: dist(s.v2, vv) * KMS,
      };
    };
    const none = c3(0, 'lower');
    const lower = c3(1, 'lower');
    expect(none.c3).toBeGreaterThan(100);
    expect(lower.c3).toBeGreaterThan(5);
    expect(lower.c3).toBeLessThan(10);
    expect(lower.arr).toBeLessThan(none.arr / 2);
    expect(c3(1, 'higher').c3).toBeGreaterThan(lower.c3);
  });
});

describe('lambert multi-revolution properties (RFC-045, seeded sweep)', () => {
  // Canonical units (µ = 1, r1 = 1): 30 geometries × 1 and 2 loops × prograde and retrograde,
  // flight times scanned upward in 0.2 steps from below each family's shortest transfer.
  it('above the shortest transfer both orbits exist, land on r2, lower below higher, a continuous', () => {
    const rand = rng(680);
    let families = 0;
    for (let g = 0; g < 30; g++) {
      const rho = 0.4 + 2.1 * rand();
      const th = (10 + 340 * rand()) * (Math.PI / 180);
      const r1 = { x: 1, y: 0, z: 0 };
      const r2 = { x: rho * Math.cos(th), y: rho * Math.sin(th), z: 0.2 * rho * (rand() - 0.5) };
      for (const revs of [1, 2])
        for (const retrograde of [false, true]) {
          let seen = false;
          let prev: { lo: number; hi: number } | null = null;
          for (let T = 0.5; T < 45; T += 0.2) {
            const lo = lambert(r1, r2, T, 1, { revs, branch: 'lower', retrograde });
            const hi = lambert(r1, r2, T, 1, { revs, branch: 'higher', retrograde });
            if (!seen) {
              expect(hi === null, `g${g} N${revs} T${T.toFixed(1)}`).toBe(lo === null);
              if (!lo) continue;
              seen = true;
              families += 1;
            }
            // once they exist, they exist for every longer flight
            expect(lo && hi, `g${g} N${revs} T${T.toFixed(1)}`).toBeTruthy();
            for (const s of [lo!, hi!])
              expect(dist(propagateConic(r1, s.v1, 1)(T), r2)).toBeLessThan(1e-6);
            expect(lo!.a).toBeLessThanOrEqual(hi!.a * (1 + 1e-9));
            if (prev) {
              expect(Math.abs(lo!.a / prev.lo - 1)).toBeLessThan(0.2);
              expect(Math.abs(hi!.a / prev.hi - 1)).toBeLessThan(0.2);
            }
            prev = { lo: lo!.a, hi: hi!.a };
          }
        }
    }
    expect(families).toBe(120);
  });
});
