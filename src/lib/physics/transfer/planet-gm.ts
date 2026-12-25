/**
 * The planets' and dwarf planets' gravitational parameters (km³/s², JPL) and equatorial radii (km):
 * a leaf (no imports), so a dossier that needs a body's surface gravity does not pull in the
 * ephemeris that planet-constants.ts brings (the route budget). planet-constants re-exports them.
 */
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
