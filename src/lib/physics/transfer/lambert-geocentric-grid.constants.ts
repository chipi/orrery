/**
 * Geocentric (Earth-centred) constants + Moon-ephemeris adapters for the
 * Earth→Moon porkchop (ADR-085). The heliocentric porkchop lives in
 * `lambert-grid.constants.ts`; this is its geocentric sibling — same
 * μ-parameterized `lambert`, different central body.
 *
 * Units here are **km, seconds, km/s** (the heliocentric path is AU/yr).
 * Both paths keep their units isolated inside their own `computeDv*` and
 * emit km/s into the grid.
 */

import { MoonNotLoaded, geocentricMoon } from '../ephemeris/moon';
import { moonState } from '../ephemeris/moon-horizons';
import { eclipticToEquatorialVec, precessEclipticJ2000ToDate } from '../ephemeris/horizontal';
import type { Vec3 } from '../ephemeris/planets';
import { AU_TO_KM, MU_EARTH_KM3_S2, MU_MOON_KM3_S2 } from '../util/constants';
import { circularSpeed } from '../mechanics/orbits';

export { AU_TO_KM };
/** Earth and Moon gravitational parameters, km³/s²: the kernel's shared constants. */
export const MU_EARTH = MU_EARTH_KM3_S2;
export const MU_MOON = MU_MOON_KM3_S2;

// The LEO parking orbit (R_LEO, V_LEO_CIRC) is defined with the launch sites, a module with no Moon
// in it, so the data loaders that import the sites do not pull the Moon into every route.
export { R_LEO, V_LEO_CIRC } from './moon-launch-sites';
/** Low-lunar-orbit radius, km (≈ 100 km altitude above R☾ 1737 km). */
export const R_LLO = 1837;

/** Circular speed in the low-lunar orbit, km/s (≈ 1.634). */
export const V_LLO_CIRC = circularSpeed(R_LLO, MU_MOON);

/**
 * Julian Day at grid epoch (depDay = 0) = **2026-01-01 00:00 UTC**.
 *
 * This MUST match the display epoch `porkchop.ts#dayToDate` uses (`epochYear
 * 2026`) — the Moon moves ~13°/day, so an epoch offset would put the porkchop's
 * perigee-distance structure out of phase with the departure dates the UI
 * renders (ADR-085 D5; caught in the /plan integration review). JD for the
 * Gregorian calendar date 2026-01-01 00:00 UT.
 */
export const EPOCH_JD = 2_461_041.5;

/** The Moon in the ecliptic of date, projected flat (km): the cislunar card's figure plane. A view
 *  of the one Moon (`geocentricMoon`), not a model. */
export function moonEclipticXYKm(jd: number): [number, number] {
  const { pos } = geocentricMoon(jd);
  return [pos.x * AU_TO_KM, pos.y * AU_TO_KM];
}

/**
 * The Moon at Julian Day `jd` (UT) in Earth's equatorial frame of date, km and km/s: the one Moon
 * (JPL Horizons, RFC-046), its J2000 ecliptic state turned to the ecliptic of date (precession in
 * longitude) and then to the equator of date (mean obliquity). Parking orbits are inclined to
 * Earth's equator, so the Earth→Moon cell is reckoned there.
 */
export function moonEquatorialKm(jd: number): { pos: Vec3; vel: Vec3 } {
  const s = moonState(jd);
  if (!s) throw new MoonNotLoaded(jd);
  const turn = (v: Vec3) => eclipticToEquatorialVec(precessEclipticJ2000ToDate(v, jd), jd);
  return { pos: turn(s.pos), vel: turn(s.vel) };
}
