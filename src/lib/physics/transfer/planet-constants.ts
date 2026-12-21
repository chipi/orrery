/**
 * The planets' gravity, size and reach, for pricing an arrival (RFC-044): the capture burn at
 * periapsis, the descent from orbit, the generic capture ellipse's apoapsis. One table for the
 * mission-cost formula and the moon trips (their hosts).
 *
 * GM (km³/s²): the planet alone, not the system (JPL DE440, NAIF gm_de440.tpc, read 2026-12-21).
 * Equatorial radius (km): IAU WGCCRE 2015 (Archinal et al. 2018, NAIF pck00011.tpc, read 2026-12-21). The sphere of influence is Laplace's a·(m/M☉)^(2/5), with a the planet's
 * semi-major axis from JPL's elements (`semiMajorAxisAu`); Pluto's a from its Horizons orbit.
 */
import { semiMajorAxisAu, type PlanetId } from '../ephemeris/planets';

export type ArrivalPlanet =
  'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto';

export const GM_KM3_S2: Record<ArrivalPlanet, number> = {
  mercury: 22_031.8685514,
  venus: 324_858.592,
  mars: 42_828.3736207,
  jupiter: 126_686_531.9003704,
  saturn: 37_931_206.2343617,
  uranus: 5_793_951.2565272,
  neptune: 6_835_103.1454623,
  pluto: 869.6138178,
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
};

/** The Sun's GM (km³/s²), JPL DE440. */
export const GM_SUN_KM3_S2 = 132_712_440_041.27942;
const AU_KM = 149_597_870.7;
/** Pluto's semi-major axis (AU): the mean of the JPL Horizons osculating snapshots for 2023–2029 in
 *  static/data/small-body-orbits.json (39.18, 39.14, 39.83, 39.55); the sphere of influence moves
 *  0.4 % per 1 % of a. */
const PLUTO_A_AU = 39.43;

/** Laplace's sphere of influence (km). */
export function sphereOfInfluenceKm(id: ArrivalPlanet): number {
  const aAu = id === 'pluto' ? PLUTO_A_AU : semiMajorAxisAu(id as PlanetId);
  return aAu * AU_KM * (GM_KM3_S2[id] / GM_SUN_KM3_S2) ** 0.4;
}

export function isArrivalPlanet(id: string): id is ArrivalPlanet {
  return id in GM_KM3_S2;
}
