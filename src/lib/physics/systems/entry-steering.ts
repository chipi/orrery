/**
 * KERNEL SYSTEMS — re-entry lift-vector steering (bank-angle controller + lifting-entry sim).
 *
 * The "systems" layer (ADR-087): the guidance/control controllers that fly the physics. A lifting
 * capsule (Apollo, Orion, Soyuz) cannot throttle and cannot parachute at orbital speed — its ONE
 * control is BANK: by rolling, it points its lift vector up (raise the trajectory, shed less
 * energy, avoid over-g) or down (dig in, avoid skipping back out). The controller here holds a
 * target deceleration by commanding the vertical lift fraction cos(bank): lift UP when the g-load
 * runs high, lift DOWN when it runs low. Pure + black-box.
 *
 * The companion `simulateLiftingEntry` is a 2-DOF planar entry (altitude, speed, flight-path
 * angle) over a round planet with an exponential atmosphere, flown by the controller. Its payoff,
 * `liftCorridorWidthDeg`, is the honest teaching claim the ballistic `entry-corridor` formula sets
 * up: a ballistic capsule's survivable entry-angle band is a knife-edge, and LIFT + steering
 * WIDENS it — which is why crewed lunar returns fly lifting. THIS sim's simplified 2-DOF corridor
 * comes out ~2× wider at L/D≈0.3; the published lunar-return figure (and the /science
 * lifting-entry article + diagram) is 3–5×, the gap being entry-speed, g-limit and heating
 * constraints this teaching model doesn't carry. Don't "reconcile" the two by tuning either.
 */
import {
  MU_EARTH_M3_S2,
  R_EARTH_M,
  G0,
  SEA_LEVEL_DENSITY_KGM3,
  ATM_SCALE_HEIGHT_M,
} from '../ascent/ascent-physics-constants';

/**
 * COMPUTE BUDGET (H · #464) — these caps bound the MCP worst case. Once the
 * domain gate lifts, any authed client can call `entry-range-control`, whose
 * cost is `solveEntryBankForRange` (3 + ENTRY_BISECTION_ITERS sims) plus a
 * 26-point footprint sweep, each sim capped at ENTRY_SIM_MAX_STEPS integration
 * steps. Changing any of these changes that worst case, so a change here is a
 * deliberate edit pinned by `server/mcp/compute-budget.test.ts`. Values are
 * byte-identical to the literals they replaced.
 */
export const ENTRY_SIM_DT_S = 0.05;
export const ENTRY_SIM_MAX_T_S = 1400;
export const ENTRY_SIM_MAX_STEPS = ENTRY_SIM_MAX_T_S / ENTRY_SIM_DT_S; // 28_000
export const ENTRY_BISECTION_ITERS = 28;

/**
 * Bank controller: the commanded VERTICAL lift fraction cos(bank) ∈ [−1, +1]. +1 = full lift up
 * (bank 0°, pull out of the dive), −1 = full lift down (bank 180°, hold the capsule in). Drives
 * the drag deceleration toward the target: too much decel → lift up; too little → lift down.
 */
export function bankLiftFraction(opts: {
  dragDecelMs2: number;
  targetDecelMs2: number;
  gain: number;
}): number {
  return Math.max(-1, Math.min(1, opts.gain * (opts.dragDecelMs2 - opts.targetDecelMs2)));
}

export type EntryOutcome = 'captured' | 'skip' | 'ground' | 'timeout';

/** The live entry state a bank-command law reads to decide cos(bank) each step. */
export interface EntryStep {
  speedMs: number;
  altM: number;
  gammaRad: number; // flight-path angle (negative = descending)
  downrangeM: number; // ground distance flown since the entry interface
}

export interface EntrySample {
  altKm: number;
  speedKms: number;
  tS: number;
  downrangeKm: number;
  g: number;
  cosBank: number;
}

export interface LiftingEntryResult {
  outcome: EntryOutcome;
  peakG: number;
  /** Ground distance flown from the entry interface to capture/ground (m). */
  downrangeM: number;
  /**
   * About one sample a second over the whole entry, at most 300 (evenly thinned at the end), the
   * last at the end state. tS, downrangeKm, g (drag deceleration in g) and cosBank (the bank
   * command's lift fraction, 1 = lift up) are for the figure's strips.
   */
  trajectory: EntrySample[];
}

/** Entry interface: Apollo's 400,000 ft (NASA MSC Internal Note 70-FM-20, R3). */
export const ENTRY_ALT_M = 400_000 * 0.3048;
const CAPTURE_SPEED_MS = 400; // aerodynamic phase ends here (hand off to chutes)

/**
 * Fly a 2-DOF lifting entry (speed, altitude, flight-path angle) with a bank-steered lift vector,
 * integrating DOWNRANGE (#29 · ADR-088). `liftToDrag` = 0 is a ballistic capsule (bank irrelevant
 * with zero lift). `ballisticCoeff` = m/(Cd·A) (kg·m⁻²).
 *
 * The vertical lift fraction cos(bank) comes from `bankCommand` when supplied — e.g. a constant
 * for the range-vs-bank sweep `solveEntryBankForRange` bisects. Without it the default is the
 * decel-hold `bankLiftFraction` (holds `targetDecelG`) — the corridor-widening behaviour the Lab
 * entry-steering lesson teaches, left byte-identical.
 */
export function simulateLiftingEntry(opts: {
  entryVelocityMs: number;
  entryAngleDeg: number; // flight-path angle at the interface, below horizontal (positive number)
  liftToDrag: number;
  ballisticCoeff: number;
  targetDecelG: number;
  bankGain?: number;
  /** Overrides the decel-hold law: returns cos(bank) ∈ [−1, +1] for the live state. */
  bankCommand?: (step: EntryStep) => number;
}): LiftingEntryResult {
  const { entryVelocityMs, entryAngleDeg, liftToDrag, ballisticCoeff, targetDecelG } = opts;
  const bankGain = opts.bankGain ?? 0.02;
  const dt = ENTRY_SIM_DT_S;
  let h = ENTRY_ALT_M;
  let v = entryVelocityMs;
  let gamma = (-Math.abs(entryAngleDeg) * Math.PI) / 180;
  let downrange = 0;
  let peakG = 0;
  const sample = (tS: number, g: number, cosBank: number): EntrySample => ({
    altKm: Math.max(0, h) / 1000,
    speedKms: v / 1000,
    tS,
    downrangeKm: downrange / 1000,
    g,
    cosBank,
  });
  let trajectory: EntrySample[] = [sample(0, 0, 1)];
  let lastT = 0;
  let lastG = 0;
  let lastBank = 1;
  let step = 0;
  let outcome: EntryOutcome = 'timeout';
  for (let t = 0; t < ENTRY_SIM_MAX_T_S; t += dt) {
    const rho = SEA_LEVEL_DENSITY_KGM3 * Math.exp(-Math.max(0, h) / ATM_SCALE_HEIGHT_M);
    const aD = (0.5 * rho * v * v) / ballisticCoeff; // drag deceleration (m·s⁻²)
    const aL = liftToDrag * aD; // lift-acceleration magnitude
    const grav = MU_EARTH_M3_S2 / ((R_EARTH_M + h) * (R_EARTH_M + h));
    const cosBank = opts.bankCommand
      ? opts.bankCommand({ speedMs: v, altM: h, gammaRad: gamma, downrangeM: downrange })
      : bankLiftFraction({ dragDecelMs2: aD, targetDecelMs2: targetDecelG * G0, gain: bankGain });
    // flight-path-angle rate: lift's vertical component curves the path; gravity + centrifugal.
    const gammaDot = (aL * cosBank) / v + Math.cos(gamma) * (v / (R_EARTH_M + h) - grav / v);
    v += (-aD - grav * Math.sin(gamma)) * dt;
    gamma += gammaDot * dt;
    h += v * Math.sin(gamma) * dt;
    // Two teaching-grade simplifications, on the honesty ledger: `downrange` is the
    // path-projected horizontal distance (flat-track, not the great-circle ground arc),
    // and `peakG` counts drag only — sensed load is aD·√(1+(L/D)²), ~4% higher at L/D 0.3.
    downrange += v * Math.cos(gamma) * dt;
    peakG = Math.max(peakG, aD / G0);
    step += 1;
    lastT = t + dt;
    lastG = aD / G0;
    lastBank = cosBank;
    if (step % 20 === 0) trajectory.push(sample(lastT, lastG, lastBank));
    if (v < CAPTURE_SPEED_MS) {
      outcome = 'captured';
      break;
    }
    if (h > 150_000 && Math.sin(gamma) > 0) {
      outcome = 'skip';
      break;
    }
    if (h < 0) {
      outcome = 'ground';
      break;
    }
  }
  trajectory.push(sample(lastT, lastG, lastBank));
  if (trajectory.length > 300) {
    const n = trajectory.length;
    trajectory = Array.from({ length: 300 }, (_, i) => trajectory[Math.round((i * (n - 1)) / 299)]);
  }
  return { outcome, peakG, downrangeM: downrange, trajectory };
}

interface EntryDynamics {
  entryVelocityMs: number;
  entryAngleDeg: number;
  liftToDrag: number;
  ballisticCoeff: number;
}

/**
 * Range-control entry guidance (#29 · ADR-088) — the entry computer's real job: find the bank
 * angle that lands a lifting capsule at its target downrange (the Apollo/Orion/Soyuz "how far do
 * I fly to reach the recovery zone?" problem). Downrange is MONOTONE in the vertical lift fraction
 * cos(bank): full lift-up flies farthest (a long shallow skim), lift-down digs in short. So the
 * computer BISECTS constant bank against the target — a robust solve that needs no per-case tuning.
 *
 * Returns the solved cos(bank), the landing point it produces, its peak-g, and whether the target
 * was reachable (clamped to the footprint if not). Honest teaching-grade simplifications: a single
 * held bank (real guidance flies bank REVERSALS to also null crossrange — out of scope for this
 * planar, downrange-only model) solved by offline bisection (real guidance closes the loop live).
 * The architecture — range target → commanded bank — is faithful to how entry guidance works.
 */
export function solveEntryBankForRange(
  dyn: EntryDynamics,
  targetRangeM: number,
): { bankCos: number; landedRangeM: number; peakG: number; reachable: boolean } {
  const fly = (u: number): LiftingEntryResult =>
    simulateLiftingEntry({
      entryVelocityMs: dyn.entryVelocityMs,
      entryAngleDeg: dyn.entryAngleDeg,
      liftToDrag: dyn.liftToDrag,
      ballisticCoeff: dyn.ballisticCoeff,
      targetDecelG: 0,
      bankCommand: () => u,
    });
  // Footprint bounds: full lift-down = shortest, full lift-up = longest.
  const rShort = fly(-1).downrangeM;
  const rLong = fly(1).downrangeM;
  const reachable = targetRangeM >= rShort && targetRangeM <= rLong;
  const target = Math.max(rShort, Math.min(rLong, targetRangeM));
  let lo = -1;
  let hi = 1;
  let mid = 0;
  let result = fly(0);
  for (let i = 0; i < ENTRY_BISECTION_ITERS; i += 1) {
    mid = (lo + hi) / 2;
    result = fly(mid);
    if (result.downrangeM < target) lo = mid;
    else hi = mid;
  }
  return { bankCos: mid, landedRangeM: result.downrangeM, peakG: result.peakG, reachable };
}

/**
 * The survivable entry-angle corridor for a given lift-to-drag: the band of interface flight-path
 * angles that CAPTURE (don't skip out) at ≤ the g-limit. Sweeps 3°…9° at 0.25° steps. A wider band
 * is a more forgiving re-entry; ballistic (L/D=0) is a knife-edge, lift widens it.
 */
export function liftCorridor(opts: {
  entryVelocityMs: number;
  liftToDrag: number;
  ballisticCoeff: number;
  targetDecelG: number;
  gLimitG: number;
}): { shallowDeg: number | null; steepDeg: number | null; widthDeg: number } {
  let shallow: number | null = null;
  let steep: number | null = null;
  for (let a = 3; a <= 9.0001; a += 0.25) {
    const r = simulateLiftingEntry({
      entryVelocityMs: opts.entryVelocityMs,
      entryAngleDeg: a,
      liftToDrag: opts.liftToDrag,
      ballisticCoeff: opts.ballisticCoeff,
      targetDecelG: opts.targetDecelG,
    });
    if (r.outcome === 'captured' && r.peakG <= opts.gLimitG) {
      if (shallow === null) shallow = a; // shallowest survivable
      steep = a; // steepest survivable so far
    }
  }
  return {
    shallowDeg: shallow,
    steepDeg: steep,
    widthDeg: shallow !== null && steep !== null ? steep - shallow : 0,
  };
}
