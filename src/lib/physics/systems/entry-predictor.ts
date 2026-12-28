/**
 * Numerical predictor-corrector entry guidance (RFC-047), the kind Orion (PredGuid), Chang'e 5 and
 * Shenzhou from SZ-12 fly: every guidance cycle it flies the rest of the entry ahead in its model at
 * a constant bank and picks the cos(bank) whose predicted landing meets the target, then holds that
 * bank until the next cycle. It runs at build time (`scripts/descent/bake-entry-schedules.ts`); the
 * bank schedule it commanded is baked into the profile, which the browser flies once.
 *
 * Pure: `fly(schedule)` flies the whole entry with a commanded cos(bank) against time (the schedule so
 * far, then the candidate held to the end) and returns where it lands. The integrator is
 * deterministic, so a look-ahead from instant t is that whole flight, the same as a restart at t.
 */

/** The predictor's settings (RFC-047 §2, the advisor's review): cycles every 2 s through the first
 *  pulse and every 10 s after; a landing within 2 km of the target is on it. */
export const PREDICTOR = {
  fastCycleS: 2,
  slowCycleS: 10,
  convergedKm: 2,
  maxIters: 40,
} as const;

export interface BankCommand {
  /** Seconds after entry from which this command holds. */
  tS: number;
  /** The commanded vertical lift fraction, cos(bank): +1 lift-up … −1 lift-down. */
  cos: number;
  /** The signed roll (deg) when the command came from a guidance that reverses its bank (a baked
   *  PredGuid flight): the replay then rolls through the reversals as the guidance did. */
  rollDeg?: number;
  /** The guidance phase that issued it (the CMC's names), for the HUD. */
  mode?: string;
}

export interface PredictedFlight {
  landingDownrangeKm: number;
  /** When the entry phase ends (the chute), s after entry. */
  entryEndS: number;
  /** When the first deceleration pulse is over (its skip-out, or a minute past its peak). */
  firstPulseEndS: number;
}

export interface PredictorResult {
  schedule: BankCommand[];
  /** The last cycle's predicted landing, and whether it met the target. */
  predictedKm: number;
  targetReachable: boolean;
  /** Look-ahead flights flown in all. */
  flights: number;
}

/**
 * The bank schedule a predictor-corrector commands on its way to `targetKm`. Each cycle tries the
 * previous answer first (a deterministic flight seldom needs another), then brackets the target on
 * cos(bank) ∈ [−1, 1] and closes it by the Illinois method: a skip entry's range is a cliff in
 * cos(bank), on which an open secant bounces. A target outside the reachable band takes the nearer
 * edge.
 */
export function predictBankSchedule(
  targetKm: number,
  fly: (schedule: BankCommand[]) => PredictedFlight,
  /** The initial roll: lift held up until this time (s after entry), the first cycle then. */
  initialRollEndS = 0,
): PredictorResult {
  const schedule: BankCommand[] = initialRollEndS > 0 ? [{ tS: 0, cos: 1 }] : [];
  let flights = 0;
  let uPrev = 1;
  let last: PredictedFlight | undefined;
  let t = initialRollEndS;
  for (;;) {
    const at = (u: number): PredictedFlight => {
      flights++;
      return fly([...schedule, { tS: t, cos: u }]);
    };
    const { u, best } = solveBankCos(at, (f) => f.landingDownrangeKm - targetKm, uPrev);
    schedule.push({ tS: t, cos: u });
    uPrev = u;
    last = best;
    const cycle = t < best.firstPulseEndS ? PREDICTOR.fastCycleS : PREDICTOR.slowCycleS;
    t += cycle;
    if (t >= best.entryEndS) break;
  }
  if (!last) throw new Error('predictor: no cycle flown');
  return {
    schedule,
    predictedKm: last.landingDownrangeKm,
    targetReachable: Math.abs(last.landingDownrangeKm - targetKm) <= PREDICTOR.convergedKm,
    flights,
  };
}

/**
 * One cycle's solve: the cos(bank) whose flight `at(u)` lands on target (`err` ≈ 0 within
 * PREDICTOR.convergedKm). The previous answer first; then a bracket on [−1, 1] closed by the
 * Illinois method (a skip entry's range is a cliff in cos(bank), on which an open secant bounces);
 * a target out of reach takes the nearer edge. Shared by the Chang'e predictor and PredGuid's up
 * control (`descent/entry-schedule-bake.ts`).
 */
export function solveBankCos<F>(
  at: (u: number) => F,
  err: (f: F) => number,
  uPrev: number,
): { u: number; best: F } {
  let best = at(uPrev);
  let u = uPrev;
  if (Math.abs(err(best)) <= PREDICTOR.convergedKm) return { u, best };
  const lo = at(-1);
  const hi = at(1);
  const eLo = err(lo);
  const eHi = err(hi);
  if (Math.sign(eLo) === Math.sign(eHi))
    return Math.abs(eLo) < Math.abs(eHi) ? { u: -1, best: lo } : { u: 1, best: hi };
  let a = -1;
  let fa = eLo;
  let b = 1;
  let fb = eHi;
  const ePrev = err(best);
  if (Math.sign(ePrev) === Math.sign(fa)) [a, fa] = [uPrev, ePrev];
  else [b, fb] = [uPrev, ePrev];
  let side = 0;
  for (let i = 0; i < PREDICTOR.maxIters; i++) {
    const c = (a * fb - b * fa) / (fb - fa);
    const fc = at(c);
    const ec = err(fc);
    [u, best] = [c, fc];
    if (Math.abs(ec) <= PREDICTOR.convergedKm) break;
    if (Math.sign(ec) === Math.sign(fb)) {
      [b, fb] = [c, ec];
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      [a, fa] = [c, ec];
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return { u, best };
}
