/**
 * KERNEL SYSTEMS — entry guidance: the capsule's range-control computer.
 *
 * The "systems" layer (ADR-087): the guidance/control controllers a real vehicle runs, separated
 * from the physics engines they steer. A lifting capsule cannot throttle its drag; it steers by
 * rolling its lift vector. This computer does two things (ADR-088):
 * - before the entry, it solves the constant bank whose vertical lift fraction cos(bank) lands
 *   the capsule at its target downrange (`solveRangeControlBank`);
 * - during the entry, a lunar return holds lift up until its first deceleration pulse is past,
 *   then flies that bank (`entryBankCos`); an orbital-speed entry banks from the start.
 *   The lunar returns no longer fly this: since ADR-104 they fly the Apollo CMC's own closed loop
 *   (`apollo-entry-guidance.ts`). The constant-bank solve stays for the orbital-speed guided
 *   entries and the Lab's range-control card; the hold remains for a lunar-speed profile without
 *   the `entryGuidance` flag.
 * Pure + black-box: the bank solve takes the descent integrator as a callback (`run`), so this
 * module never imports the engine, and the engine still decides where the capsule lands.
 * Extracted from `descent/descent-physics.ts` unchanged (byte-identical trajectories).
 */

/** Range-control tuning — one shared set, never per capsule. */
export const RANGE_CONTROL = {
  /** Above this entry speed (m/s) an Earth entry is a lunar return (~11 km/s), not a LEO one (~7.8). */
  lunarReturnEntryMs: 9_000,
  /** A footprint narrower than this (km) means the bank has no authority: don't pretend to guide. */
  steerableKm: 20,
  /** Bisection steps on cos(bank) (each one a full entry run). */
  bisectionIters: 28,
  /** A converged solve lands within this of its (clamped) target (km); more means the solve failed. */
  convergedKm: 50,
};

/** A lunar-return entry holds lift up through its first deceleration pulse. */
export function holdsLiftUpThroughPulse(entrySpeedMs: number): boolean {
  return entrySpeedMs > RANGE_CONTROL.lunarReturnEntryMs;
}

/** Which part of the entry computer is flying: the lift-up hold or the range-control bank. */
export type EntryGuidanceMode = 'lift-up' | 'range';

/** The lift-up hold is on: a lunar return whose first deceleration pulse is not yet past. */
export function entryLiftHeld(holdLiftUp: boolean, peakDecelG: number, curDecelG: number): boolean {
  const pulsePast = peakDecelG > 2 && curDecelG < peakDecelG * 0.9;
  return holdLiftUp && !pulsePast;
}

/**
 * The vertical lift fraction flown this step. A lunar-return entry holds lift up until its first
 * deceleration pulse is past, then flies the commanded bank (simplified from Apollo's, see the
 * header); an orbital-speed entry banks from the start.
 */
export function entryBankCos(
  holdLiftUp: boolean,
  peakDecelG: number,
  curDecelG: number,
  commandedBankCos: number,
): number {
  return entryLiftHeld(holdLiftUp, peakDecelG, curDecelG) ? 1 : commandedBankCos;
}

export interface RangeControlSolution<R> {
  /** The entry flown with the solved bank. */
  result: R;
  /** The solved vertical lift fraction cos(bank), −1 lift-down … +1 lift-up. */
  entryBankCos: number;
  /** The target lies inside the footprint and the solve landed on it. */
  targetReachable: boolean;
}

/**
 * Guided range-control entry (#29 · ADR-088). The entry computer's real job: solve the constant
 * bank angle that lands a lifting capsule at its target downrange, then fly that trajectory.
 * Downrange is monotone in the vertical lift fraction cos(bank) — full lift-up flies the farthest
 * (long shallow skim), lift-down digs in short — so a bisection converges without per-case tuning.
 * If the target sits outside the reachable footprint it clamps to the nearest edge and flags it.
 * `run(u)` flies the whole entry at cos(bank) = u.
 */
export function solveRangeControlBank<R extends { landingDownrangeKm: number }>(
  targetKm: number,
  run: (bankCos: number) => R,
): RangeControlSolution<R> {
  const rMinus = run(-1).landingDownrangeKm;
  const rPlus = run(1).landingDownrangeKm;
  const footLo = Math.min(rMinus, rPlus);
  const footHi = Math.max(rMinus, rPlus);
  // M4 guard — no steering authority. A profile that carries a target but has no
  // effective lift (liftToDragRatio absent/0, or a SUPER-CIRCULAR arrival where the γ/lift
  // integration is disabled — the Mars/lunar case, #29) has a ~zero-width footprint: bank does
  // nothing. Don't pretend to guide it — fly the nominal descent and flag targetReachable=false.
  if (footHi - footLo < RANGE_CONTROL.steerableKm) {
    return { result: run(1), entryBankCos: 1, targetReachable: false };
  }
  const increasing = rPlus >= rMinus;
  const reachable = targetKm >= footLo && targetKm <= footHi;
  const clamped = Math.max(footLo, Math.min(footHi, targetKm));
  let lo = -1;
  let hi = 1;
  let mid = 0;
  let res = run(0);
  for (let i = 0; i < RANGE_CONTROL.bisectionIters; i += 1) {
    mid = (lo + hi) / 2;
    res = run(mid);
    if (res.landingDownrangeKm < clamped === increasing) lo = mid;
    else hi = mid;
  }
  // M3 guard — residual check. The bisection ASSUMES range is monotone in cos(bank); if a future
  // profile breaks that mid-curve the solve returns a wrong bank with no other symptom. Only claim
  // the target was reached if we actually landed near it (a converged solve misses by ~0 km; a
  // monotonicity break misses by hundreds). 50 km is well above convergence + the ±30 km test band.
  const converged = Math.abs(res.landingDownrangeKm - clamped) <= RANGE_CONTROL.convergedKm;
  return { result: res, entryBankCos: mid, targetReachable: reachable && converged };
}
