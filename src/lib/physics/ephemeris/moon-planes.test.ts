import { describe, expect, it } from 'vitest';
import { hasMoonPlane, moonOrbitPole } from './moon-planes';

const J2000 = 2451545.0;
const JD_2027 = 2461406.5; // 2027-01-01
/** Angle (deg) between a unit vector and the ecliptic north pole. */
const fromEclipticNorth = (v: { z: number }) => (Math.acos(v.z) * 180) / Math.PI;
const angle = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  (Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))) * 180) / Math.PI;

describe('moon orbital planes (#681)', () => {
  it('covers the nine moons /plan flies to', () => {
    for (const id of [
      'phobos',
      'deimos',
      'io',
      'europa',
      'ganymede',
      'callisto',
      'titan',
      'enceladus',
      'triton',
    ])
      expect(hasMoonPlane(id)).toBe(true);
    expect(hasMoonPlane('moon')).toBe(false);
  });

  it('each moon orbits close to its host’s equator: tilted from the ecliptic by about the host’s axial tilt', () => {
    // Host obliquity to its own orbit (deg) and orbit inclination to the ecliptic: Mars 25.2 / 1.85,
    // Jupiter 3.1 / 1.3, Saturn 26.7 / 2.5. The pole lies within their sum of the ecliptic pole.
    const within: Record<string, [number, number]> = {
      phobos: [22, 28],
      deimos: [22, 29],
      io: [1.5, 4.5],
      europa: [1.5, 4.5],
      ganymede: [1.5, 4.5],
      callisto: [1.5, 4.5],
      titan: [24, 30],
      enceladus: [24, 30],
    };
    for (const [id, [lo, hi]] of Object.entries(within)) {
      const a = fromEclipticNorth(moonOrbitPole(id, JD_2027));
      expect(a, id).toBeGreaterThan(lo);
      expect(a, id).toBeLessThan(hi);
    }
  });

  it('Triton orbits backwards: its pole points about 157° from Neptune’s', () => {
    // Neptune's pole (IAU 2015) at J2000, its periodic term included (N = 357.85°).
    const N = (357.85 * Math.PI) / 180;
    const ra = ((299.36 + 0.7 * Math.sin(N)) * Math.PI) / 180;
    const dec = ((43.46 - 0.51 * Math.cos(N)) * Math.PI) / 180;
    const eps = (23.4392911 * Math.PI) / 180;
    const eq = {
      x: Math.cos(dec) * Math.cos(ra),
      y: Math.cos(dec) * Math.sin(ra),
      z: Math.sin(dec),
    };
    const neptune = {
      x: eq.x,
      y: eq.y * Math.cos(eps) + eq.z * Math.sin(eps),
      z: -eq.y * Math.sin(eps) + eq.z * Math.cos(eps),
    };
    expect(angle(moonOrbitPole('triton', J2000), neptune)).toBeCloseTo(157.3, 0);
  });

  it('Phobos’s node turns fast (2.3 yr) and its pole circles the Laplace pole by its 1.1° tilt', () => {
    const a = moonOrbitPole('phobos', J2000);
    const b = moonOrbitPole('phobos', J2000 + 1.15 * 365.25);
    expect(angle(a, b)).toBeGreaterThan(1.9); // half a turn apart: about twice the tilt
    expect(angle(a, b)).toBeLessThan(2.3);
  });
});
