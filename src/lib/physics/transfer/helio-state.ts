/**
 * Heliocentric state of a body, and the velocity vectors at both ends of a Lambert transfer —
 * shared by the porkchop grids (planets and moons).
 *
 * Positions come from JPL (`ephemeris/bodies.ts`: the planets' Keplerian elements, Horizons
 * orbits for Pluto and the small bodies), projected onto the ecliptic: the grids solve Lambert
 * in the plane (3D solver: issue #672). AU; velocities AU/yr (the grids' units, µ = MU_SUN).
 */
import { bodyPosition, bodyVelocity } from '../ephemeris/bodies';

export interface HelioBody {
  /** 'earth' or a destination id. */
  id: string;
}

/** Position (AU) on `day` (days from 2000-01-01), in the ecliptic plane. */
export function bodyHelioXY(day: number, body: HelioBody): [number, number] {
  const p = bodyPosition(body.id, day);
  return [p.x, p.y];
}

/** Velocity (AU/yr) on `day`, in the ecliptic plane. */
export function bodyHelioVelXY(day: number, body: HelioBody): [number, number] {
  const v = bodyVelocity(body.id, day);
  return [v.x * 365.25, v.y * 365.25];
}

/** Velocity vectors at r1 and r2 of the prograde conic with semi-latus rectum p through them
 *  (Lagrange f/g coefficients; the transfer angle is taken counter-clockwise, 0–2π). Null when
 *  the two points are (anti)parallel and g vanishes. */
export function lambertEndVelocities(
  r1: [number, number],
  r2: [number, number],
  p: number,
  mu: number,
): { v1: [number, number]; v2: [number, number] } | null {
  const r1m = Math.hypot(r1[0], r1[1]);
  const r2m = Math.hypot(r2[0], r2[1]);
  let dth = Math.atan2(r1[0] * r2[1] - r1[1] * r2[0], r1[0] * r2[0] + r1[1] * r2[1]);
  if (dth < 0) dth += 2 * Math.PI;
  const c = Math.cos(dth);
  const g = (r1m * r2m * Math.sin(dth)) / Math.sqrt(mu * p);
  if (!isFinite(g) || Math.abs(g) < 1e-9) return null;
  const f = 1 - (r2m / p) * (1 - c);
  const gdot = 1 - (r1m / p) * (1 - c);
  return {
    v1: [(r2[0] - f * r1[0]) / g, (r2[1] - f * r1[1]) / g],
    v2: [(gdot * r2[0] - r1[0]) / g, (gdot * r2[1] - r1[1]) / g],
  };
}
