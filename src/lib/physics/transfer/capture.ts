/**
 * The capture into a first orbit (RFC-044): the burn at periapsis and /plan's one rule for the
 * orbit; and an atmospheric arrival's entry interface and the fastest entry flown there. Its own module so /fly's arrival act reads it without the whole mission formula
 * (`mission-dv`, which re-exports both); one definition either way.
 */
import { EQUATORIAL_RADIUS_KM, sphereOfInfluenceKm, type ArrivalPlanet } from './planet-constants';
import { visViva } from '../mechanics/orbits';

/** Capture at periapsis `rp` from `vInf` into an ellipse of apoapsis `ra` (km, km/s). */
export function captureBurn(vInf: number, mu: number, rp: number, ra: number): number {
  const a = (rp + ra) / 2;
  return Math.sqrt(vInf * vInf + (2 * mu) / rp) - visViva(rp, a, mu);
}

/** /plan's capture ellipse at a planet: periapsis 1.1 radii, apoapsis a third of the sphere of
 *  influence (km). */
export function planCaptureOrbit(id: ArrivalPlanet): { rp: number; ra: number } {
  return { rp: 1.1 * EQUATORIAL_RADIUS_KM[id], ra: sphereOfInfluenceKm(id) / 3 };
}

/** The fastest atmospheric entry flown at each body (km/s, inertial, at its entry interface): a
 *  no landing has entered faster, so /plan offers no landing that would (RFC-044 Q18).
 *  Mars: Pathfinder 7.264 km/s at radius 3522.2 km (Braun et al., AIAA 97-3663, NTRS 19980030782).
 *  Venus: Venera 8 (1972), about 11.6 km/s, above the Pioneer Venus probes' 11.54 at 200 km (A.
 *  Girija, Planetary Entry Probe Dataset, arXiv 2308.07005, Fig. 6; the Soviet figures carry about
 *  ±0.1 km/s; the science review, 2026-12-21). Titan: Huygens, about
 *  6 km/s at the 1270 km interface (ESA, Huygens descent timeline). */
export const ENTRY_CEILING_KMS: Record<string, number> = { mars: 7.264, venus: 11.6, titan: 6 };
/** Entry interface radius (km), where each ceiling was measured. */
export const ENTRY_RADIUS_KM: Record<string, number> = {
  mars: 3522.2,
  venus: 6051.8 + 200,
  titan: 2574.7 + 1270,
};
