/**
 * W8 groundwork G1: the landed hold. The descent clock stops at touchdown, so the director's
 * landed shots (the slow orbit, later the shadow and the surface still) never played: the page
 * cut to the surface or the landed card at once. The hold keeps the camera running on the
 * landed craft for `holdS` real seconds first. Real seconds, not scene seconds: at ×10 a
 * scaled hold would be gone before it reads.
 */

/** Long enough for the landed orbit to read; a mission that ended in a loss gets none (ADR-101). */
export const LANDED_HOLD_S = 12;

export interface LandedHoldInput {
  /** Raw descent time and its end. */
  t: number;
  duration: number;
  /** Real seconds since the last frame. */
  dt: number;
  playing: boolean;
  holdS: number;
}

/** The next hold time and whether the hold is over. Scrubbing back before touchdown resets it. */
export function advanceLandedHold(
  holdT: number,
  { t, duration, dt, playing, holdS }: LandedHoldInput,
): { holdT: number; over: boolean } {
  if (t < duration) return { holdT: 0, over: false };
  const next = playing ? holdT + dt : holdT;
  return { holdT: next, over: next >= holdS };
}
