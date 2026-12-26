/**
 * Transfers that loop the Sun first (RFC-045, #680): which destinations have them, the families,
 * and how a family's time-of-flight axis is chosen. The kernel's `lambert` takes the family as
 * `{ revs, branch }`; the mission formula, the baked grids, /plan, /fly, the Lab and MCP all name
 * it `{ loops, branch }`.
 */

export type LoopBranch = 'lower' | 'higher';

export interface LoopFamily {
  /** Full loops round the Sun before the arrival: 0 is today's single-revolution transfer. */
  loops: 0 | 1 | 2;
  /** Which of the two N-loop transfers: the lower or the higher orbit (by semi-major axis). */
  branch: LoopBranch;
}

export const NO_LOOPS: LoopFamily = { loops: 0, branch: 'lower' };

/** Where loop transfers are flown or studied (RFC-045 decision 2): elsewhere a loop takes decades. */
export const LOOP_DESTINATIONS = ['mercury', 'venus', 'mars', 'bennu'] as const;

/** The families a loop destination's charts come in, besides the single-revolution one. */
export const LOOP_FAMILIES: readonly LoopFamily[] = [
  { loops: 1, branch: 'lower' },
  { loops: 1, branch: 'higher' },
  { loops: 2, branch: 'lower' },
  { loops: 2, branch: 'higher' },
];

export function hasLoops(dest: string): boolean {
  return (LOOP_DESTINATIONS as readonly string[]).includes(dest);
}

/** The family a destination flies: none where loops are not charted (every caller's one guard). */
export function familyFor(dest: string, f: LoopFamily): LoopFamily {
  return hasLoops(dest) ? f : NO_LOOPS;
}

/** Writes a family as URL or tool parameters, the inverse of `parseFamily`: `loops=1|2`, and
 *  `branch=higher` only when not the default; nothing for no loops. */
export function setFamilyParams(params: URLSearchParams, f: LoopFamily): void {
  if (f.loops === 0) return;
  params.set('loops', String(f.loops));
  if (f.branch === 'higher') params.set('branch', 'higher');
}

/** A family's file key: `1l`, `2h`; empty for no loops. */
export function familyKey(f: LoopFamily): string {
  return f.loops === 0 ? '' : `${f.loops}${f.branch === 'higher' ? 'h' : 'l'}`;
}

/** A family from URL or tool parameters (`loops`, `branch`); anything else is no loops. */
export function parseFamily(loops: unknown, branch: unknown): LoopFamily {
  const n = Number(loops);
  if (n !== 1 && n !== 2) return NO_LOOPS;
  return { loops: n, branch: branch === 'higher' ? 'higher' : 'lower' };
}

/** A family's time-of-flight axis: from its shortest transfer over the departure window to 1.5
 *  transfer-orbit periods beyond, in 10-day steps. One more period (decision 2's first wording)
 *  cut Venus' 1-loop chart at 460 d, its own cheapest cell and Magellan's 463 d. */
export function familyTofRange(shortestDays: number, transferPeriodDays: number): [number, number] {
  const lo = Math.floor(shortestDays / 10) * 10;
  return [lo, Math.ceil((lo + 1.5 * transferPeriodDays) / 10) * 10];
}
