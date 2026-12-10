/**
 * Decades of cruise in a film of minutes. At the /fly base rate of 7 days a second, Voyager 1's
 * 46 years past Saturn play for 40 minutes, almost all of it empty space. For the missions in
 * `PACED_CRUISE` the clock runs faster through a long gap between two of the mission's events, so
 * each gap plays for about `CRUISE_GAP_WALL_S` at the base rate, and eases back to the user's rate
 * near each event, where the flyby slow-motion and the captions take over. The user's speed still
 * scales the whole film.
 */

/** Missions whose long cruise gaps run fast (operator, 2026-12-03: Voyager 1's plan; Pioneer 10
 *  and Voyager 2 run on to a milestone past their last planet, and Galileo, Cassini and Juno
 *  through their years in orbit, and Rosetta through its 31 months asleep and two years at 67P,
 *  2026-12-10). */
export const PACED_CRUISE: ReadonlySet<string> = new Set([
  'cassini',
  'galileo',
  'juno',
  'pioneer-10',
  'rosetta',
  'voyager-1',
  'voyager-2',
]);

/** The base clock rate (days a second) the pacing is set against. */
export const CRUISE_BASE_DPS = 7;
/** Screen seconds a long gap plays for at the base rate. */
export const CRUISE_GAP_WALL_S = 30;
/** The fraction of a gap at each end over which the clock eases between the two rates. */
export const CRUISE_EASE_FRACTION = 0.05;

/**
 * The clock multiplier at `met` (days): 1 near an event and in short gaps; in a gap longer than
 * `CRUISE_BASE_DPS × CRUISE_GAP_WALL_S` days, up to the factor that plays it in about that time,
 * eased on a log scale so the speed-up reads as the film moving on, not a jump.
 */
export function cruisePace(met: number, eventMets: readonly number[]): number {
  let a = -Infinity;
  let b = Infinity;
  for (const e of eventMets) {
    if (e <= met && e > a) a = e;
    if (e > met && e < b) b = e;
  }
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  const gap = b - a;
  const top = gap / (CRUISE_BASE_DPS * CRUISE_GAP_WALL_S);
  if (top <= 1) return 1;
  const f = (met - a) / gap;
  const t = Math.min(1, f / CRUISE_EASE_FRACTION, (1 - f) / CRUISE_EASE_FRACTION);
  const s = t * t * (3 - 2 * t);
  return Math.exp(Math.log(top) * s);
}
