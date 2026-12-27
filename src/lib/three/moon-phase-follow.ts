/**
 * The decorative moons' motion on /fly and /explore (ADR-112, owner's choice 2026-12-27): each
 * moon heads for where it really is on the sim date (`moonOrbitalLongitude`) but never moves
 * faster than a calm on-screen rate, so it sits on its true position when the clock is slow or
 * paused and drifts calmly, without strobing, when the clock is fast.
 */

/** Wall-clock seconds per orbital day at the calm cap: the fastest moon, Phobos (0.32 d), takes
 *  about 10 s a turn, and the moons keep their real relative speeds. */
export const MOON_SCENE_SECONDS_PER_DAY = 31.25;

/** A sim-date change bigger than this in one frame is a jump (a loop, a scrub, a date pick), not
 *  the clock running: the moons are put on their true positions at once. */
export const MOON_JUMP_DAYS = 30;

const TAU = 2 * Math.PI;
const norm = (a: number) => ((a % TAU) + TAU) % TAU;

/** The cap's largest step (rad) in `dtS` wall-clock seconds for a moon of `periodDays`. */
export function moonMaxStep(periodDays: number, dtS: number): number {
  return (TAU * Math.max(0, dtS)) / (periodDays * MOON_SCENE_SECONDS_PER_DAY);
}

/**
 * The moon's next on-screen angle (rad, 0–2π). It moves only in its orbit's sense (`sense`, +1
 * prograde), by at most `maxStep`, toward `target`; with no target (outside the table) it drifts
 * at the cap. `snap` puts it on the target at once.
 */
export function followMoonPhase(
  current: number | null,
  target: number | null,
  maxStep: number,
  sense: 1 | -1,
  snap = false,
): number {
  if (target === null) return norm((current ?? 0) + sense * maxStep);
  if (current === null || snap) return norm(target);
  const ahead = norm(sense * (target - current));
  return ahead <= maxStep ? norm(target) : norm(current + sense * maxStep);
}
