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
