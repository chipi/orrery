// Kept out of docking-profile.ts: the frame runner is in /fly's own bundle, the profiles load on demand.

/** True when a frame of the playing coast carries its clock across the docking's day: a scrub
 *  past it sets the clock without a frame crossing it, so the docking is skipped. */
export function coastDockDue(prevDays: number, nextDays: number, atDays: number | null): boolean {
  return atDays != null && prevDays < atDays && nextDays >= atDays;
}
