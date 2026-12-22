/**
 * Physical constants for the Earth→(giant-moon) multi-leg transfer model
 * (ADR-086). A mission to a planetary moon is a patched-conic chain:
 *
 *   1. Heliocentric Earth → host planet (the existing porkchop leg, µ_Sun).
 *   2. Arrive at the host with a hyperbolic v∞, fall down the host's gravity
 *      well to the moon's orbital radius, and insert into a low moon orbit
 *      (µ_host then µ_moon).
 *
 * The moon's orbital radius is NOT hard-coded — it is derived from its sidereal
 * period (the value the 3D scene already ships in `explore-scene.ts`) via
 * Kepler's third law with the host µ, so there is a single source of truth for
 * "where the moon is" and this table can't silently drift from the renderer.
 * (Spike check: every derived radius matches the JPL value to ≤0.05%.)
 *
 * µ values (km³/s²): hosts from the planet table (JPL DE440); moons' µ and mean radii (km) from JPL
 * SSD's planetary satellite physical parameters (ssd.jpl.nasa.gov/sats/phys_par; µ from the
 * satellite ephemerides MAR097, JUP365, SAT441, NEP097). Low-orbit altitude: 100 km above the mean
 * radius.
 */
import { EQUATORIAL_RADIUS_KM, GM_KM3_S2 } from './planet-constants';

export type HostId = 'mars' | 'jupiter' | 'saturn' | 'neptune';

/** Host-planet gravitational parameters (km³/s²): the planet table (`planet-constants.ts`). */
export const MU_HOST: Record<HostId, number> = {
  mars: GM_KM3_S2.mars,
  jupiter: GM_KM3_S2.jupiter,
  saturn: GM_KM3_S2.saturn,
  neptune: GM_KM3_S2.neptune,
};

/** Host equatorial radii (km), the planet table: the lowest periapsis an approach to a moon can use
 *  (#681). */
export const R_HOST: Record<HostId, number> = {
  mars: EQUATORIAL_RADIUS_KM.mars,
  jupiter: EQUATORIAL_RADIUS_KM.jupiter,
  saturn: EQUATORIAL_RADIUS_KM.saturn,
  neptune: EQUATORIAL_RADIUS_KM.neptune,
};

export interface MoonParams {
  /** Moon id (matches the /plan destination + explore-scene satellite id). */
  id: string;
  /** Host planet — selects µ_host and the heliocentric leg's destination grid. */
  host: HostId;
  /** Sidereal period around the host (days). Source of truth = explore-scene.ts. */
  periodDays: number;
  /** Moon gravitational parameter (km³/s²). */
  muMoon: number;
  /** Moon mean radius (km) — the low-orbit insertion radius is this + 100 km. */
  radiusKm: number;
}

/**
 * The nine moons #308 covers: Jupiter's Galileans, Saturn's Titan + Enceladus,
 * Neptune's Triton, and Mars' Phobos + Deimos. Periods mirror `explore-scene.ts`
 * (Triton's is |retrograde period|). µ + radii: JPL SSD, above.
 */
export const MOONS: MoonParams[] = [
  { id: 'phobos', host: 'mars', periodDays: 0.3189, muMoon: 7.087e-4, radiusKm: 11.08 },
  { id: 'deimos', host: 'mars', periodDays: 1.263, muMoon: 9.62e-5, radiusKm: 6.2 },
  { id: 'io', host: 'jupiter', periodDays: 1.769, muMoon: 5959.9, radiusKm: 1821.5 },
  { id: 'europa', host: 'jupiter', periodDays: 3.551, muMoon: 3202.7, radiusKm: 1560.8 },
  { id: 'ganymede', host: 'jupiter', periodDays: 7.155, muMoon: 9887.8, radiusKm: 2631.2 },
  { id: 'callisto', host: 'jupiter', periodDays: 16.689, muMoon: 7179.3, radiusKm: 2410.3 },
  { id: 'titan', host: 'saturn', periodDays: 15.945, muMoon: 8978.1, radiusKm: 2574.7 },
  { id: 'enceladus', host: 'saturn', periodDays: 1.37, muMoon: 7.21, radiusKm: 252.1 },
  { id: 'triton', host: 'neptune', periodDays: 5.877, muMoon: 1428.5, radiusKm: 1352.6 },
];

/** Low circular moon-orbit radius (km) — mean radius + 100 km. */
export function lowOrbitRadiusKm(m: MoonParams): number {
  return m.radiusKm + 100;
}

/**
 * Moon's orbital semi-major axis around its host (km), from Kepler's third law:
 * a³ = µ_host · T² / (4π²). Single source of truth = the sidereal period.
 */
export function moonOrbitRadiusKm(m: MoonParams): number {
  const tSec = m.periodDays * 86_400;
  return Math.cbrt((MU_HOST[m.host] * tSec * tSec) / (4 * Math.PI * Math.PI));
}
