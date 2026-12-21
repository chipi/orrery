/**
 * The planets' gravity, size and reach, for pricing an arrival (RFC-044): the capture burn at
 * periapsis, the descent from orbit, the generic capture ellipse's apoapsis. One table for the
 * mission-cost formula and the moon trips (their hosts). Ceres, Vesta and Psyche are in it too
 * (RFC-044 decision 20): their gravity takes 0.15–0.47 km/s off a capture; Bennu's does not.
 *
 * GM (km³/s²): the planet alone, not the system (JPL DE440, NAIF gm_de440.tpc, read 2026-12-21;
 * the asteroids from its BODY2000001/04/16 entries).
 * Equatorial radius (km): IAU WGCCRE 2015 (Archinal et al. 2018, NAIF pck00011.tpc, read 2026-12-21;
 * the asteroids' longest axis). The sphere of influence is Laplace's a·(m/M☉)^(2/5), with a the planet's
 * semi-major axis from JPL's elements (`semiMajorAxisAu`), or from Horizons (`HORIZONS_A_AU`).
 */
import { semiMajorAxisAu, type PlanetId } from '../ephemeris/planets';
import { AU_TO_KM, MU_SUN_KM3_S2 } from '../util/constants';

export type ArrivalPlanet =
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'ceres'
  | 'vesta'
  | 'psyche';

export const GM_KM3_S2: Record<ArrivalPlanet, number> = {
  mercury: 22_031.8685514,
  venus: 324_858.592,
  mars: 42_828.3736207,
  jupiter: 126_686_531.9003704,
  saturn: 37_931_206.2343617,
  uranus: 5_793_951.2565272,
  neptune: 6_835_103.1454623,
  pluto: 869.6138178,
  ceres: 62.6288886,
  vesta: 17.2882329,
  psyche: 1.5896582,
};

export const EQUATORIAL_RADIUS_KM: Record<ArrivalPlanet, number> = {
  mercury: 2440.53,
  venus: 6051.8,
  mars: 3396.19,
  jupiter: 71_492,
  saturn: 60_268,
  uranus: 25_559,
  neptune: 24_764,
  pluto: 1188.3,
  ceres: 487.3,
  vesta: 289,
  psyche: 139.5,
};

/** Semi-major axes (AU) of the bodies off JPL's planet elements: the mean of the JPL Horizons
 *  osculating snapshots for 2023–2029 in static/data/small-body-orbits.json (Pluto 39.18, 39.14,
 *  39.83, 39.55; the others vary by under 0.1 %). The sphere of influence moves 0.4 % per 1 % of a. */
const HORIZONS_A_AU: Partial<Record<ArrivalPlanet, number>> = {
  pluto: 39.43,
  ceres: 2.7665,
  vesta: 2.3613,
  psyche: 2.9224,
};

/** Laplace's sphere of influence (km). */
export function sphereOfInfluenceKm(id: ArrivalPlanet): number {
  const aAu = HORIZONS_A_AU[id] ?? semiMajorAxisAu(id as PlanetId);
  return aAu * AU_TO_KM * (GM_KM3_S2[id] / MU_SUN_KM3_S2) ** 0.4;
}

export function isArrivalPlanet(id: string): id is ArrivalPlanet {
  return id in GM_KM3_S2;
}
