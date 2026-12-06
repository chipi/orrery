/**
 * Keplerian two-body orbital mechanics.
 * Constants from IAU. See CLAUDE.md §physics and TA.md §contracts/orbital-constants.
 */

/** Heliocentric gravitational parameter, AU³/yr². */
export const MU_SUN = 4 * Math.PI ** 2;

/** km per AU (IAU 2012). */
export const AU_TO_KM = 149597870.7;

/** Light-minutes per AU. */
export const AU_TO_LMIN = 8.317;

/** km/s per AU/yr. */
export const AUPYR_TO_KMS = 4.7404;

// Vis-viva lived here as an AU/yr-locked helper, but it was test-only dead code —
// the learning kernel uses the general `mechanics/orbits.visVivaKms` (µ passed in),
// and the /fly sim computes its own inline in `transfer/mission-arc.ts`. Removed to
// leave one canonical vis-viva per consumer (M2 MINOR-1). See orbits.ts head note.
