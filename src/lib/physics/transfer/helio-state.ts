/**
 * Heliocentric state of a body for the porkchop grids (planets and moons), in the grids' units:
 * AU and AU/yr (µ = MU_SUN). Positions come from JPL (`ephemeris/bodies.ts`: the planets' Keplerian
 * elements, Horizons orbits for Pluto and the small bodies), in 3D since RFC-043 (#672).
 */
import type { Vec3 } from '../ephemeris/planets';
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

/** Position (AU) on `day` (days from 2000-01-01), heliocentric ecliptic J2000, in 3D. */
export function bodyHelio(day: number, body: HelioBody): Vec3 {
  return bodyPosition(body.id, day);
}

/** Velocity (AU/yr) on `day`, in 3D. */
export function bodyHelioVel(day: number, body: HelioBody): Vec3 {
  const v = bodyVelocity(body.id, day);
  return { x: v.x * 365.25, y: v.y * 365.25, z: v.z * 365.25 };
}
