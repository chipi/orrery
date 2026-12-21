/**
 * The capture into a first orbit (RFC-044): the burn at periapsis and /plan's one rule for the
 * orbit. Its own module so /fly's arrival act reads it without the whole mission formula
 * (`mission-dv`, which re-exports both); one definition either way.
 */
import { EQUATORIAL_RADIUS_KM, sphereOfInfluenceKm, type ArrivalPlanet } from './planet-constants';

/** Capture at periapsis `rp` from `vInf` into an ellipse of apoapsis `ra` (km, km/s). */
export function captureBurn(vInf: number, mu: number, rp: number, ra: number): number {
  const a = (rp + ra) / 2;
  return Math.sqrt(vInf * vInf + (2 * mu) / rp) - Math.sqrt(mu * (2 / rp - 1 / a));
}

/** /plan's capture ellipse at a planet: periapsis 1.1 radii, apoapsis a third of the sphere of
 *  influence (km). */
export function planCaptureOrbit(id: ArrivalPlanet): { rp: number; ra: number } {
  return { rp: 1.1 * EQUATORIAL_RADIUS_KM[id], ra: sphereOfInfluenceKm(id) / 3 };
}
