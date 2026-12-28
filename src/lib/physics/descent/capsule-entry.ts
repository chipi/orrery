/**
 * A capsule's entry flown by the descent kernel (`integrateDescent`), the same integrator and the
 * same range-control computer /fly flies its Earth capsules with (ADR-088 Phase 0d: the Lab's own
 * entry simulator and decel-hold controller are retired). The Lab's entry cards read three things
 * from it: one entry at a held bank, the survivable entry-angle corridor, and the bank that lands
 * on a target range.
 *
 * Every run stops with the entry (chute deploy at the archetype's altitude, or the first
 * skip-out), so only the ballistic coefficient m/(Cd·A) matters, not the mass. Peak g is the drag
 * deceleration over the entry, the parachutes' opening load not included.
 */
import { integrateDescent, type DescentProfile, type DescentSummary } from './descent-physics';
import { expandDescentProfile } from './descent-profile-registry';
import { holdsLiftUpThroughPulse, RANGE_CONTROL } from '../systems/entry-guidance';
import { REFERENCE_CASES } from '../reference-cases';

/** Entry interface: Apollo's 400,000 ft (NASA MSC Internal Note 70-FM-20, R3). */
export const ENTRY_ALT_M = 400_000 * 0.3048;

/**
 * COMPUTE BUDGET (H · #464): these caps bound the MCP worst case. `entry-range-control` runs the
 * kernel's guided solve (2 + its 28 bisection runs) plus a 26-point footprint sweep, each run at
 * most ENTRY_SIM_MAX_STEPS steps. A change here is a deliberate edit pinned by
 * `server/mcp/compute-budget.test.ts`.
 */
export const ENTRY_SIM_DT_S = 0.05;
export const ENTRY_SIM_MAX_T_S = 1400;
export const ENTRY_SIM_MAX_STEPS = ENTRY_SIM_MAX_T_S / ENTRY_SIM_DT_S; // 28_000
/** The kernel's range-control bisection count (`integrateGuidedDescent`), for the budget pin. */
export const ENTRY_BISECTION_ITERS = RANGE_CONTROL.bisectionIters;

/**
 * The Apollo command module's ballistic coefficient (kg/m²) as /fly's Apollo 11 entry flies it:
 * the entry mass from the mission report (5,486 kg) over the drag area, Cd·A = 15.0 m²: the
 * Apollo 4 flight-derived hypersonic drag coefficient, about 1.25, on the 129.35 ft² (12.02 m²)
 * reference area (NASA TN D-5399, R55). It was an estimated 17.7 m² before 0.9.16. The one capsule
 * the Lab's entry cards fly (it was 400 in two of them).
 */
export const APOLLO_CM_BALLISTIC_COEFF = 5486 / 15.0;

// Only the ballistic coefficient reaches the entry; the mass is a placeholder the ratio fixes.
const MASS_KG = 1000;

export interface CapsuleEntry {
  entryVelocityMs: number;
  /** Below the local horizontal at the interface (deg, positive). */
  entryAngleDeg: number;
  liftToDrag: number;
  /** m/(Cd·A), kg·m⁻². */
  ballisticCoeff: number;
  /** Where (default Earth): a body with a sourced entry interface (CORRIDOR_BODIES). */
  body?: CorridorBody;
}

/**
 * The bodies a capsule entry can be flown into for its corridor (audit C8): each with a mission's
 * entry interface (Earth, Apollo's 400,000 ft, R3; Venus, the Pioneer Venus probes' 200 km, R31;
 * Jupiter, the Galileo probe's 450 km above the 1-bar level, R32; Mars, MSL's 125 km, R56; Titan,
 * Huygens's 1,270 km, R57), and the height below which the
 * entry no longer skips (Earth's: the capsule's chute handoff; the others: where the atmosphere is
 * dense enough to capture, 60 km above the reference level, the Lab card's floor).
 */
export type CorridorBody = 'earth' | 'venus' | 'jupiter' | 'mars' | 'titan';
export const CORRIDOR_BODIES: Record<
  CorridorBody,
  { interfaceAltM: number; capturedBelowKm: number }
> = {
  earth: { interfaceAltM: ENTRY_ALT_M, capturedBelowKm: 10 },
  venus: {
    interfaceAltM: REFERENCE_CASES.pioneerVenus.values.entryInterfaceAlt.value * 1000,
    capturedBelowKm: 60,
  },
  jupiter: {
    interfaceAltM: REFERENCE_CASES.galileoProbe.values.entryInterfaceAlt.value * 1000,
    capturedBelowKm: 60,
  },
  // Mars and Titan (0.9.16, owner's choice): captured below their mission's own parachute height,
  // Curiosity's ~11.9 km (R56) and Huygens's 157 km (R58); 60 km fits neither thin Mars nor
  // Titan's extended air.
  mars: {
    interfaceAltM: REFERENCE_CASES.curiosity.values.entryInterfaceAlt.value * 1000,
    capturedBelowKm: REFERENCE_CASES.curiosity.values.chuteDeployAlt.value,
  },
  titan: {
    interfaceAltM: REFERENCE_CASES.huygens.values.entryInterfaceAlt.value * 1000,
    capturedBelowKm: REFERENCE_CASES.huygens.values.pilotChuteAlt.value,
  },
};

export interface EntrySample {
  altKm: number;
  speedKms: number;
  tS: number;
  downrangeKm: number;
  g: number;
  cosBank: number;
}

export interface EntryRun {
  outcome: 'captured' | 'skip';
  peakG: number;
  /** Ground distance from the entry interface to the end of the entry (m). */
  downrangeM: number;
  /** About one sample a second, at most 300, the last at the end state. */
  trajectory: EntrySample[];
}

function profileOf(
  e: CapsuleEntry,
  targetDownrangeKm?: number,
  entryGuidance?: 'apollo-cmc',
): DescentProfile {
  const body = e.body ?? 'earth';
  if (body !== 'earth') {
    // the hypersonic entry alone, to the height below which it is captured
    const b = CORRIDOR_BODIES[body];
    return {
      siteId: 'lab',
      missionId: 'lab',
      body,
      landingSite: { lat: 0, lon: 0 },
      entryState: {
        altitudeM: b.interfaceAltM,
        velocityMs: e.entryVelocityMs,
        flightPathAngleDeg: e.entryAngleDeg,
      },
      entryMassKg: MASS_KG,
      entryCdA: MASS_KG / e.ballisticCoeff,
      liftToDragRatio: e.liftToDrag,
      dynamicGamma: true,
      phases: [
        {
          kind: 'ballistic_entry',
          endTrigger: { type: 'altitude_m', value: b.capturedBelowKm * 1000 - 1 },
        },
      ],
      source_tier: 'generic',
    };
  }
  return expandDescentProfile({
    missionId: 'lab',
    siteId: 'lab',
    body: 'earth',
    landingSite: { lat: 0, lon: 0 },
    entryState: {
      altitudeM: ENTRY_ALT_M,
      velocityMs: e.entryVelocityMs,
      flightPathAngleDeg: e.entryAngleDeg,
    },
    entryMassKg: MASS_KG,
    entryCdA: MASS_KG / e.ballisticCoeff,
    liftToDragRatio: e.liftToDrag,
    targetDownrangeKm,
    entryGuidance,
    // the flight-path angle evolves for a lift-free capsule too, so a shallow one can skip
    dynamicGamma: true,
    archetype: 'EARTH_CAPSULE_REENTRY',
    source_tier: 'generic',
  });
}

const RUN_OPTS = {
  dtS: ENTRY_SIM_DT_S,
  maxTS: ENTRY_SIM_MAX_T_S,
  liftFreeLoft: true,
  stopAtEntryEnd: true,
} as const;

// The entry ends at chute deploy (Earth: the archetype's 8 km) or at its body's capture height; a
// run still above CORRIDOR_BODIES' height at its end never came down: it skimmed off without
// dipping below it, a skip all the same.

function toRun(s: DescentSummary, cosBank: number, body: CorridorBody = 'earth'): EntryRun {
  const end = s.states[s.states.length - 1];
  const skipped =
    s.events.some((ev) => ev.type === 'skip_out') ||
    end.altKm > CORRIDOR_BODIES[body].capturedBelowKm;
  let trajectory = s.states.map((st) => ({
    altKm: Math.max(0, st.altKm),
    speedKms: st.velocityMs / 1000,
    tS: st.t,
    downrangeKm: st.downrangeKm,
    g: st.decelG,
    cosBank,
  }));
  if (trajectory.length > 300) {
    const n = trajectory.length;
    trajectory = Array.from({ length: 300 }, (_, i) => trajectory[Math.round((i * (n - 1)) / 299)]);
  }
  return {
    outcome: skipped ? 'skip' : 'captured',
    peakG: s.entryPeakDecel.g,
    downrangeM: s.landingDownrangeKm * 1000,
    trajectory,
  };
}

/** One entry at a held bank: cos(bank) = +1 full lift up, −1 full lift down. */
export function flyEntry(e: CapsuleEntry, bankCos = 1, sampleDtS = 1): EntryRun {
  return toRun(
    integrateDescent(profileOf(e), { ...RUN_OPTS, sampleDtS, entryBankCos: bankCos }),
    bankCos,
    e.body,
  );
}

/**
 * The survivable entry-angle corridor: from the shallowest angle that does not skip out, flown
 * lift-down (the capsule holds itself in), to the steepest whose peak g stays within the limit,
 * flown lift-up (it pulls out of the dive). A lift-free capsule has one attitude for both edges.
 * Both edges are bisected on the angle to 0.01° over 1°–89°; null when no angle survives.
 */
type Corridor = { shallowDeg: number | null; steepDeg: number | null; widthDeg: number };
// The corridor does not depend on the entry angle, so the Lab card re-renders on an angle drag
// without flying ~30 entries again; a handful of entries covers one card's other inputs.
const corridorCache = new Map<string, Corridor>();
const CORRIDOR_CACHE_MAX = 16;

export function entryCorridor(opts: {
  entryVelocityMs: number;
  liftToDrag: number;
  ballisticCoeff: number;
  gLimitG: number;
  body?: CorridorBody;
}): Corridor {
  const key = [
    opts.entryVelocityMs,
    opts.liftToDrag,
    opts.ballisticCoeff,
    opts.gLimitG,
    opts.body ?? 'earth',
  ].join('|');
  const hit = corridorCache.get(key);
  if (hit) return hit;
  const c = flyCorridor(opts);
  if (corridorCache.size >= CORRIDOR_CACHE_MAX)
    corridorCache.delete(corridorCache.keys().next().value!);
  corridorCache.set(key, c);
  return c;
}

function flyCorridor(opts: Parameters<typeof entryCorridor>[0]): Corridor {
  const run = (a: number, u: number): EntryRun =>
    toRun(
      integrateDescent(profileOf({ ...opts, entryAngleDeg: a }), {
        ...RUN_OPTS,
        sampleDtS: 1e6,
        entryBankCos: u,
      }),
      u,
      opts.body,
    );
  // 1°–89°: a steep probe entry (Venus at 65°) needs the whole range; 14 halvings keep the
  // 0.01° the old 1°–15° range had
  const bisect = (ok: (a: number) => boolean, okHigh: boolean): number | null => {
    let lo = 1;
    let hi = 89;
    const okLo = ok(lo);
    if (okLo === ok(hi)) return okLo ? (okHigh ? lo : hi) : null;
    for (let i = 0; i < 14; i += 1) {
      const mid = (lo + hi) / 2;
      if (ok(mid) === okHigh) hi = mid;
      else lo = mid;
    }
    return okHigh ? hi : lo;
  };
  // steeper than the shallow edge captures; shallower than the steep edge stays within the g limit
  const shallow = bisect((a) => run(a, -1).outcome === 'captured', true);
  const steep = bisect((a) => run(a, 1).peakG <= opts.gLimitG, false);
  const widthDeg = shallow !== null && steep !== null ? Math.max(0, steep - shallow) : 0;
  return { shallowDeg: shallow, steepDeg: steep, widthDeg };
}

/**
 * Range control: the bank that lands on the target range, solved by the kernel's guided entry
 * (`integrateGuidedDescent`, the computer /fly's capsules fly), clamped to the footprint if the
 * target is out of reach.
 */
export function solveEntryBankForRange(
  e: CapsuleEntry,
  targetRangeM: number,
): { bankCos: number; landedRangeM: number; peakG: number; reachable: boolean } {
  const s = integrateDescent(profileOf(e, targetRangeM / 1000), { ...RUN_OPTS, sampleDtS: 1e6 });
  return {
    bankCos: s.guidance?.entryBankCos ?? 1,
    landedRangeM: s.landingDownrangeKm * 1000,
    peakG: s.entryPeakDecel.g,
    reachable: s.guidance?.targetReachable ?? false,
  };
}

export interface ComputerRun extends EntryRun {
  /** Landed range minus the target range (km); meaningless after a skip-out. */
  missKm: number;
}

/**
 * Fixed bank against closed loop (ADR-104): the bank planned for the nominal entry, flown as is
 * into an entry that came in off-nominal, beside the Apollo CMC flying the same off-nominal entry
 * and steering as it goes. Both runs fly the kernel to chute deploy; the fixed bank keeps the
 * kernel's lift-up hold through the first pulse, as /fly's range control does.
 *
 * Unlike the other cards these runs fly to the ground: a lunar return lofts between its two pulses,
 * and the Lab's stop at the first skip-out would cut most of the nominal bank solve's runs short.
 */
export function compareEntryComputers(
  nominal: CapsuleEntry,
  targetRangeM: number,
  error: { angleDeg: number; liftToDragPct: number },
  /** The nominal entry's planned bank, when the caller already has it (the solve is 28 flights). */
  plannedBankCos?: number,
): { bankDeg: number; fixed: ComputerRun; closedLoop: ComputerRun } {
  const flown: CapsuleEntry = {
    ...nominal,
    entryAngleDeg: nominal.entryAngleDeg + error.angleDeg,
    liftToDrag: nominal.liftToDrag * (1 + error.liftToDragPct / 100),
  };
  const targetKm = targetRangeM / 1000;
  const opts = { dtS: ENTRY_SIM_DT_S, maxTS: ENTRY_SIM_MAX_T_S, liftFreeLoft: true, sampleDtS: 1 };
  const plan = {
    bankCos:
      plannedBankCos ??
      integrateDescent(profileOf(nominal, targetKm), { ...opts, sampleDtS: 1e6 }).guidance
        ?.entryBankCos ??
      1,
  };
  const hold = holdsLiftUpThroughPulse(nominal.entryVelocityMs);
  const withMiss = (r: EntryRun): ComputerRun => ({ ...r, missKm: r.downrangeM / 1000 - targetKm });
  const fixed = toRun(
    integrateDescent(profileOf(flown), {
      ...opts,
      entryBankCos: plan.bankCos,
      holdLiftUpThroughPulse: hold,
    }),
    plan.bankCos,
  );
  const cmc = integrateDescent(profileOf(flown, targetKm, 'apollo-cmc'), opts);
  const closedLoop = toRun(cmc, 1);
  // the closed loop's bank changes as it flies: carry the roll it commanded at each sample
  const rolls = cmc.states.filter((st) => st.entryRollDeg !== undefined);
  for (const p of closedLoop.trajectory) {
    const st = rolls.findLast((x) => x.t <= p.tS);
    if (st?.entryRollDeg !== undefined) p.cosBank = Math.cos((st.entryRollDeg * Math.PI) / 180);
  }
  return {
    bankDeg: (Math.acos(Math.max(-1, Math.min(1, plan.bankCos))) * 180) / Math.PI,
    fixed: withMiss(fixed),
    closedLoop: withMiss(closedLoop),
  };
}
