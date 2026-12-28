/**
 * KERNEL SYSTEMS — ascent guidance: the launch vehicle's flight computer.
 *
 * The "systems" layer (ADR-087): the guidance/control controllers a real vehicle runs, separated
 * from the physics engines they steer. This is the whole ascent computer: the aero-safe pitch
 * table through the atmosphere, then the closed-loop insertion law above `GUIDANCE.handoverAltM`,
 * the lofted-boost steering for a low-TWR upper stage, the direct-insertion (Shuttle) steering to
 * the MECO state, the apogee-raise and circularising burns, and the latch onto PEG (`./peg`) for
 * a final stage too weak to hold altitude. `steerAscent` is one guidance step: vehicle state in,
 * thrust direction + engine on/off + the mode that produced them out. It owns the guidance memory
 * (`AscentGuidanceState`); the integrator owns the physics and still decides SECO and orbit with
 * its honest perigee gate. Extracted from `ascent/ascent-physics.ts` unchanged (byte-identical
 * trajectories); that module re-exports `GUIDANCE` and `pitchAngleRad` for back-compat.
 */
import { MU_EARTH_M3_S2, R_EARTH_M } from '../ascent/ascent-physics-constants';
import type { LaunchProfile } from '../ascent/ascent-physics';
import { PEG, pegSolve, pegPitchRad, timeToApoapsisS, type PegState } from './peg';
import { circularSpeed } from '../mechanics/orbits';

// ─── Closed-loop insertion guidance (RFC-034 §6 · #415 Track 1) ──────

/**
 * Closed-loop insertion guidance tuning. One shared set of gains flies every
 * adequately-powered serial vehicle to orbit — NOT tuned per vehicle.
 */
export const GUIDANCE = {
  /** Altitude (m) above which the pitch table hands over to guidance. */
  handoverAltM: 55_000,
  /** Blend band (m) over which table → guidance, so the command doesn't step. */
  blendM: 25_000,
  /** Default target circular-orbit altitude (m) for insertion. */
  targetAltM: 180_000,
  /** Altitude-error → vertical-accel gain (s⁻²). */
  kAlt: 5e-4,
  /** Vertical-speed → vertical-accel damping (s⁻¹). */
  kVy: 0.05,
  /** How far above / below local horizontal the guidance may point (rad). */
  maxClimbRad: 0.6,
  maxDiveRad: 0.25,
};

// ─── Pitch program ──────────────────────────────────────────────────

/**
 * Commanded flight-path angle (radians from local horizontal) at time
 * `t`, linearly interpolated over the profile's pitch-program knots and
 * clamped to the endpoints outside the knot range.
 */
export function pitchAngleRad(profile: Pick<LaunchProfile, 'pitchProgram'>, t: number): number {
  const knots = profile.pitchProgram;
  if (knots.length === 0) return Math.PI / 2; // straight up by default
  if (t <= knots[0][0]) return (knots[0][1] * Math.PI) / 180;
  const last = knots[knots.length - 1];
  if (t >= last[0]) return (last[1] * Math.PI) / 180;
  for (let i = 1; i < knots.length; i++) {
    const [t1, a1] = knots[i];
    if (t <= t1) {
      const [t0, a0] = knots[i - 1];
      const f = (t - t0) / (t1 - t0);
      return ((a0 + (a1 - a0) * f) * Math.PI) / 180;
    }
  }
  return (last[1] * Math.PI) / 180;
}

/**
 * The closed-loop insertion law, given the pitch table's command and the local gravity.
 *
 * Below `handoverAltM` the aero-safe pitch table drives the gravity turn.
 * Above it, closed-loop insertion in the 2-body dynamics: while the osculating
 * APOAPSIS is below target, burn PROGRADE to raise it; once apoapsis reaches
 * target, altitude-hold to circularise — command the vertical accel toward the
 * target altitude at zero vertical speed and solve for the pitch that delivers
 * it after the effective radial gravity (g − velHoriz²/r). Blends over
 * `blendM`; falls back to the table while coasting.
 */
export function closedLoopPitchRad(
  table: number,
  altM: number,
  velUpMs: number,
  velHorizMs: number,
  thrustAccelMs2: number,
  gravityMs2: number,
  targetAlt: number,
): number {
  if (altM <= GUIDANCE.handoverAltM || thrustAccelMs2 <= 1e-6) return table;

  const r = R_EARTH_M + altM;
  const energy = (velUpMs * velUpMs + velHorizMs * velHorizMs) / 2 - MU_EARTH_M3_S2 / r;
  let apoapsisAltM = Infinity;
  if (energy < 0) {
    const h = r * velHorizMs;
    const a = -MU_EARTH_M3_S2 / (2 * energy);
    const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (MU_EARTH_M3_S2 * MU_EARTH_M3_S2)));
    apoapsisAltM = a * (1 + e) - R_EARTH_M;
  }

  let guided: number;
  if (apoapsisAltM < targetAlt) {
    guided = Math.atan2(velUpMs, velHorizMs); // prograde — raise apoapsis
  } else {
    const aDes = GUIDANCE.kAlt * (targetAlt - altM) - GUIDANCE.kVy * velUpMs;
    const gDeficit = gravityMs2 - (velHorizMs * velHorizMs) / (R_EARTH_M + altM);
    const sinGamma = (aDes + gDeficit) / thrustAccelMs2;
    guided = Math.max(
      -GUIDANCE.maxDiveRad,
      Math.min(GUIDANCE.maxClimbRad, Math.asin(Math.max(-1, Math.min(1, sinGamma)))),
    );
  }
  const blend = Math.max(0, Math.min(1, (altM - GUIDANCE.handoverAltM) / GUIDANCE.blendM));
  return table * (1 - blend) + guided * blend;
}

// ─── The guidance step ──────────────────────────────────────────────

/**
 * Which law flew this step. `table` is the pitch program (below the handover, a stage flown on
 * its table, or guidance switched off); `closed-loop` the apoapsis-raise / altitude-hold law above
 * the handover (it blends in from the table over `blendM`); `lofted-boost` the time-to-apoapsis
 * steering of a lower stage under a weak upper stage; `meco-target` PEG steering a direct-insertion
 * core to its MECO state; `insertion-burn` the circularising burn at apogee; `apogee-raise` the
 * prograde burn past the orbit gate; `peg` / `peg-coast` the final stage on PEG, burning or
 * coasting to apoapsis.
 */
export type AscentGuidanceMode =
  | 'table'
  | 'closed-loop'
  | 'lofted-boost'
  | 'meco-target'
  | 'insertion-burn'
  | 'apogee-raise'
  | 'peg'
  | 'peg-coast';

/** The guidance computer's memory across steps. */
export interface AscentGuidanceState {
  /** PEG's solved coefficients and when they were solved (major cycle). */
  peg: PegState | null;
  pegSolveT: number;
  /** The final stage is coasting to apoapsis before its PEG relight. */
  coasting: boolean;
  /** Latched once the heuristic altitude-hold saturates (a too-weak final stage). */
  pegLatched: boolean;
  /** Perigee at PEG's last solve, to time the orbit gate. */
  pegGatePrev: { t: number; perigeeAltM: number } | null;
  /** Latched once the orbit gate is inside PEG's freeze band: hold the coefficients to cutoff. */
  pegGateFrozen: boolean;
  /** A lofted stage's circularising altitude, fixed when PEG takes over (m). */
  pegCircAltM: number | null;
}

export function newAscentGuidanceState(): AscentGuidanceState {
  return {
    peg: null,
    pegSolveT: -Infinity,
    coasting: false,
    pegLatched: false,
    pegGatePrev: null,
    pegGateFrozen: false,
    pegCircAltM: null,
  };
}

/** What the integrator knows at this step, as the guidance computer reads it. */
export interface AscentGuidanceInput {
  profile: LaunchProfile;
  /** Fly the pitch table the whole way (the Lab's guidance switch). */
  openLoop: boolean;
  t: number;
  altM: number;
  /** Distance from Earth's centre (m). */
  r: number;
  velUpMs: number;
  /** Signed downrange speed (m·s⁻¹). */
  horizSpeedMs: number;
  gravityMs2: number;
  massKg: number;
  /** Specific orbital energy (J·kg⁻¹) and the osculating apoapsis altitude (m). */
  energy: number;
  apoapsisAltM: number;
  /** The osculating perigee altitude (m); -Infinity on an unbound arc. */
  perigeeAltM: number;
  /** The perigee at which the integrator's orbit gate cuts the final stage (m), or null when the
   *  burn ends otherwise (an apogee raise, a direct insertion). */
  orbitGatePerigeeM: number | null;
  stageIndex: number;
  isFinalStage: boolean;
  /** Core and strap-on thrust if lit (N). */
  coreThrustLitN: number;
  boostThrustN: number;
  remainingPropKg: number;
  /** The active stage's exhaust velocity at this altitude (m·s⁻¹), read only when PEG needs it. */
  exhaustVelocityMs: () => number;
  /** The insertion target the integrator resolved for this step (m). */
  targetAltM: number;
  /** Past the orbit gate, burning on to the apogee target. */
  raisingApogee: boolean;
  /** Direct insertion: the MECO altitude and the state at it. */
  mecoAltM: number | null;
  mecoState: { vh: number; vr: number } | null;
  /** Direct insertion, OMS-2: the circularising altitude once set, the burn's flown time. */
  circulariseAtM: number | null;
  flownBurnT: number | undefined;
  insertionBurnLit: boolean;
  /** The last commanded pitch (rad), held through a coast. */
  lastPitchRad: number;
}

export interface AscentGuidanceCommand {
  pitchRad: number;
  engineOn: boolean;
  mode: AscentGuidanceMode;
  /** The circularising burn lights this step (the integrator records the beat). */
  lightsInsertionBurn: boolean;
}

/**
 * One guidance step. Below the handover the aero-safe pitch table drives the gravity
 * turn; above it, adequately-powered stages + all lower stages use the
 * closed-loop apoapsis-raise/altitude-hold heuristic. The FINAL stage above
 * the handover flies PEG (RFC-034 §5.1 · #416) — the only law that closes a
 * very-low-TWR upper stage — with a coast-to-apoapsis + relight for a stage
 * that can't circularise in one continuous burn. PEG only STEERS; the honest
 * perigee gate in the integrator still decides SECO + reachedOrbit.
 */
export function steerAscent(
  gs: AscentGuidanceState,
  s: AscentGuidanceInput,
): AscentGuidanceCommand {
  const { profile, t, r, energy, apoapsisAltM, targetAltM } = s;
  const alt = s.altM;
  const velUp = s.velUpMs;
  const horizSpeed = s.horizSpeedMs;
  const g = s.gravityMs2;
  const m = s.massKg;
  const coreThrustLit = s.coreThrustLitN;
  const boostThrust = s.boostThrustN;
  const remainingProp = s.remainingPropKg;
  const isFinalStage = s.isFinalStage;
  let pitch: number;
  let engineOn: boolean; // set by every guidance branch below
  let mode: AscentGuidanceMode;
  let lightsInsertionBurn = false;

  // The heuristic altitude-hold flies every ADEQUATELY-powered final stage to
  // orbit. It only fails for a very-low-TWR upper stage (Centaur ~0.3 TWR),
  // where holding altitude at apoapsis demands `sinγ > 1` — the stage saturates
  // and sinks. So: run the heuristic by default; the instant its circularise
  // command provably saturates, LATCH onto PEG for the rest of the stage (no
  // vehicle list, no chatter). PEG then flies the lofted low-TWR insertion.
  if (
    s.circulariseAtM == null &&
    !gs.pegLatched &&
    isFinalStage &&
    coreThrustLit > 0 &&
    alt > GUIDANCE.handoverAltM
  ) {
    if (profile.loftBoost) {
      // Lofted low-TWR upper stage: we know it's PEG's job — latch on ignition.
      gs.pegLatched = true;
    } else if (energy < 0 && apoapsisAltM >= targetAltM) {
      // Otherwise latch only when the heuristic altitude-hold provably saturates.
      const aDes = GUIDANCE.kAlt * (targetAltM - alt) - GUIDANCE.kVy * velUp;
      const gDeficit = g - (horizSpeed * horizSpeed) / r;
      if ((aDes + gDeficit) / (coreThrustLit / m) > 0.98) gs.pegLatched = true;
    }
  }

  if (s.openLoop) {
    // Guidance off: the pitch table all the way, every stage; nothing reads the state.
    pitch = pitchAngleRad(profile, t);
    engineOn = coreThrustLit > 0;
    mode = 'table';
  } else if (s.raisingApogee && isFinalStage && coreThrustLit > 0) {
    // Apogee raise: burn prograde (along the velocity) until the apogee reaches the target.
    pitch = Math.atan2(velUp, Math.abs(horizSpeed));
    engineOn = true;
    mode = 'apogee-raise';
  } else if (s.mecoState && !isFinalStage && coreThrustLit > 0 && alt > GUIDANCE.handoverAltM) {
    // Direct insertion: the core steers (PEG, linear tangent) to the MECO state. Blended in
    // from the pitch table like the heuristic so the command does not step.
    const ve = s.exhaustVelocityMs();
    const a = (coreThrustLit + boostThrust) / m;
    const mdot = coreThrustLit / ve;
    const maxBurnS = mdot > 0 ? remainingProp / mdot : 0;
    const frozen = gs.peg?.ok === true && gs.peg.tgo < PEG.freezeTgoS;
    if (!frozen && (t - gs.pegSolveT >= PEG.majorCycleS || !gs.peg?.ok)) {
      gs.peg = pegSolve(
        r,
        velUp,
        Math.abs(horizSpeed),
        a,
        ve,
        g,
        R_EARTH_M + s.mecoAltM!,
        s.mecoState.vh,
        maxBurnS,
        gs.peg,
        s.mecoState.vr,
      );
      gs.pegSolveT = t;
    }
    const guided = gs.peg?.ok
      ? pegPitchRad(gs.peg, t - gs.pegSolveT)
      : Math.atan2(velUp, Math.abs(horizSpeed));
    const table = pitchAngleRad(profile, t);
    const blend = Math.max(0, Math.min(1, (alt - GUIDANCE.handoverAltM) / GUIDANCE.blendM));
    pitch = table * (1 - blend) + guided * blend;
    engineOn = true;
    mode = 'meco-target';
  } else if (s.circulariseAtM != null && isFinalStage && coreThrustLit > 0) {
    // Direct insertion, OMS-2: coast to apoapsis, light half the burn before it (the burn is
    // the circularising Δv there over the stage's acceleration), burn prograde to circular.
    const vhAbs = Math.abs(horizSpeed);
    const rA = R_EARTH_M + s.circulariseAtM;
    const dvCirc = Math.max(0, circularSpeed(rA, MU_EARTH_M3_S2) - (r * vhAbs) / rA);
    const burnS = (dvCirc * m) / coreThrustLit;
    const lightNow =
      s.flownBurnT !== undefined
        ? t >= s.flownBurnT
        : timeToApoapsisS(r, velUp, vhAbs) <= burnS / 2 || velUp <= 0;
    lightsInsertionBurn = !s.insertionBurnLit && lightNow;
    pitch = Math.atan2(velUp, vhAbs);
    engineOn = s.insertionBurnLit || lightsInsertionBurn;
    mode = 'insertion-burn';
  } else if (gs.pegLatched && isFinalStage && coreThrustLit > 0) {
    const ve = s.exhaustVelocityMs();
    const a = coreThrustLit / m;
    const mdot = coreThrustLit / ve;
    const maxBurnS = mdot > 0 ? remainingProp / mdot : 0;
    // A lofted stage circularises at the altitude it lofted to (its apoapsis),
    // not the nominal low target it has already climbed past. Fixed when PEG takes over: read
    // every step it chased its own climb (PEG pitches up, the apoapsis rises, the target rises),
    // and a strong stage aimed above its loft ran away to 500-770 km and never made orbit.
    if (profile.loftBoost && gs.pegCircAltM == null)
      gs.pegCircAltM = Math.max(targetAltM, apoapsisAltM - 10_000);
    const circAltM = profile.loftBoost ? (gs.pegCircAltM ?? targetAltM) : targetAltM;
    const rT = R_EARTH_M + circAltM;
    const vhT = circularSpeed(rT, MU_EARTH_M3_S2);
    const vhAbs = Math.abs(horizSpeed);

    // Coast-to-apoapsis + relight: if apoapsis is at/above target but we're
    // still more than half the remaining burn away from it, coast so the burn
    // centres on apoapsis; relight when time-to-apoapsis drops to tgo/2.
    // A lofted-boost vehicle ignites its upper stage still climbing (apoapsis
    // ahead) and burns continuously — no coast (coasting toward apoapsis would
    // re-create the dead at-apoapsis state the loft exists to avoid).
    const tApo = timeToApoapsisS(r, velUp, vhAbs);
    const tgo = gs.peg?.ok ? gs.peg.tgo : maxBurnS;
    if (
      !profile.loftBoost &&
      !gs.coasting &&
      apoapsisAltM >= targetAltM &&
      tApo > tgo / 2 + PEG.coastGuardS
    ) {
      gs.coasting = true;
    } else if (gs.coasting && tApo <= tgo / 2) {
      gs.coasting = false;
    }

    if (gs.coasting) {
      engineOn = false;
      pitch = s.lastPitchRad; // hold attitude, engine dark
      mode = 'peg-coast';
    } else {
      // The orbit gate cuts the engine on a stable perigee, before PEG's own circularising
      // cutoff, so PEG's time-to-go never reaches the freeze band and it re-solved into the
      // last seconds, flipping between its pitch limits. Time the gate from the perigee's
      // rise since the last solve, and freeze there too.
      if (
        !gs.pegGateFrozen &&
        s.orbitGatePerigeeM != null &&
        Number.isFinite(s.perigeeAltM) &&
        gs.pegGatePrev &&
        t > gs.pegGatePrev.t
      ) {
        const rate = (s.perigeeAltM - gs.pegGatePrev.perigeeAltM) / (t - gs.pegGatePrev.t);
        if (rate > 0 && (s.orbitGatePerigeeM - s.perigeeAltM) / rate < PEG.gateFreezeS)
          gs.pegGateFrozen = true;
      }
      // Major cycle: re-solve unless inside the near-burnout freeze band (the
      // 2×2 goes singular as tgo → 0 — hold the last coefficients).
      const frozen = gs.peg?.ok === true && (gs.peg.tgo < PEG.freezeTgoS || gs.pegGateFrozen);
      if (!frozen && (t - gs.pegSolveT >= PEG.majorCycleS || !gs.peg?.ok)) {
        gs.peg = pegSolve(r, velUp, vhAbs, a, ve, g, rT, vhT, maxBurnS, gs.peg);
        gs.pegSolveT = t;
        if (Number.isFinite(s.perigeeAltM)) gs.pegGatePrev = { t, perigeeAltM: s.perigeeAltM };
      }
      pitch = gs.peg?.ok ? pegPitchRad(gs.peg, t - gs.pegSolveT) : Math.atan2(velUp, vhAbs);
      engineOn = true;
      mode = 'peg';
    }
  } else if (s.stageIndex >= 0 && s.stageIndex < (profile.pitchTableStages ?? 0)) {
    // A lower stage that flies its pitch table all the way (the published trajectory), not the
    // closed-loop raise / altitude-hold.
    pitch = pitchAngleRad(profile, t);
    engineOn = coreThrustLit > 0;
    mode = 'table';
  } else if (profile.loftBoost && !isFinalStage && alt > GUIDANCE.handoverAltM) {
    // Lofted boost (#416): fly near-prograde but steer the burnout GEOMETRY —
    // keep the time-to-apoapsis near a reference so the low-TWR upper stage
    // stages while still CLIMBING with apoapsis a useful runway ahead (not at
    // apoapsis, and not over-lofted so the core arcs over and descends). A
    // small feedback around prograde (±12°) keeps steering loss cosine-small.
    const tApo = timeToApoapsisS(r, velUp, Math.max(1, Math.abs(horizSpeed)));
    const prograde = Math.atan2(velUp, Math.max(1, Math.abs(horizSpeed)));
    const guided = Math.max(
      prograde - 0.21,
      Math.min(
        prograde + 0.21,
        prograde + PEG.loftTApoGainRadPerS * ((profile.loftTApoRefS ?? PEG.loftTApoRefS) - tApo),
      ),
    );
    const table = pitchAngleRad(profile, t);
    const blend = Math.max(0, Math.min(1, (alt - GUIDANCE.handoverAltM) / GUIDANCE.blendM));
    pitch = table * (1 - blend) + guided * blend;
    engineOn = coreThrustLit > 0;
    mode = 'lofted-boost';
  } else {
    // Table (low) / heuristic (raise + adequately-powered circularise).
    const thrustAccel = (coreThrustLit + boostThrust) / m;
    pitch = closedLoopPitchRad(
      pitchAngleRad(profile, t),
      alt,
      velUp,
      Math.abs(horizSpeed),
      thrustAccel,
      g,
      profile.targetOrbitAltM ?? GUIDANCE.targetAltM,
    );
    engineOn = coreThrustLit > 0;
    mode = alt <= GUIDANCE.handoverAltM || thrustAccel <= 1e-6 ? 'table' : 'closed-loop';
  }
  return { pitchRad: pitch, engineOn, mode, lightsInsertionBurn };
}
