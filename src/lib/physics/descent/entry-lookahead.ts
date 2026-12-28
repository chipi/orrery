/**
 * The look-ahead fan of a predictor-corrector entry (RFC-047, ADR-113), for the Lab: Chang'e 5's
 * or Artemis I's. The predictors run at build time (`entry-schedule-bake.ts`); the Lab flies the
 * baked schedule and, from one instant, three whole flights ahead at a constant bank: the chosen
 * one and one more lift up and one more lift down. Each is `integrateDescent` at its own step (a
 * coarser one misplaces Chang'e 5's landing by ~100 km), so a call is four flights, ~50-250 ms in
 * Node. Orion's predictor (PredGuid) flies only up control and the coast; the fan is offered there.
 */
import { integrateDescent, type DescentProfile } from './descent-physics';
import { expandDescentProfile, type RawDescentProfile } from './descent-profile-registry';
// Named imports: the bundler keeps only these keys, not the profile's long `provenance` text.
import {
  missionId,
  siteId,
  body,
  archetype,
  source_tier,
  landingSite,
  entryState,
  entryMassKg,
  entryCdA,
  liftToDragRatio,
  entryInclinationDeg,
  entrySpeedFrame,
  targetDownrangeKm,
  entryGuidance,
  entryComputerNames,
  survivableTouchdownMs,
  params,
  entryBankSchedule,
} from '$data/descent-profiles/change5-return.json';
import {
  missionId as a1MissionId,
  siteId as a1SiteId,
  body as a1Body,
  archetype as a1Archetype,
  source_tier as a1SourceTier,
  landingSite as a1LandingSite,
  entryState as a1EntryState,
  entryMassKg as a1EntryMassKg,
  entryCdA as a1EntryCdA,
  liftToDragRatio as a1LiftToDragRatio,
  entryInclinationDeg as a1EntryInclinationDeg,
  entrySpeedFrame as a1EntrySpeedFrame,
  targetDownrangeKm as a1TargetDownrangeKm,
  entryGuidance as a1EntryGuidance,
  entryInitialRollDeg as a1EntryInitialRollDeg,
  entryComputerNames as a1EntryComputerNames,
  params as a1Params,
  entryBankSchedule as a1EntryBankSchedule,
} from '$data/descent-profiles/artemis1-return.json';

/** The profile as the Lab flies it: static/data/descent-profiles/change5-return.json less `provenance` and `estimatedFields` (a test pins this). */
export const CHANGE5_RAW = {
  missionId,
  siteId,
  body,
  archetype,
  source_tier,
  landingSite,
  entryState,
  entryMassKg,
  entryCdA,
  liftToDragRatio,
  entryInclinationDeg,
  entrySpeedFrame,
  targetDownrangeKm,
  entryGuidance,
  entryComputerNames,
  survivableTouchdownMs,
  params,
  entryBankSchedule,
} as unknown as RawDescentProfile;

/** The profile as the Lab flies it: static/data/descent-profiles/artemis1-return.json less `provenance` and `estimatedFields` (a test pins this). */
export const ARTEMIS1_RAW = {
  missionId: a1MissionId,
  siteId: a1SiteId,
  body: a1Body,
  archetype: a1Archetype,
  source_tier: a1SourceTier,
  landingSite: a1LandingSite,
  entryState: a1EntryState,
  entryMassKg: a1EntryMassKg,
  entryCdA: a1EntryCdA,
  liftToDragRatio: a1LiftToDragRatio,
  entryInclinationDeg: a1EntryInclinationDeg,
  entrySpeedFrame: a1EntrySpeedFrame,
  targetDownrangeKm: a1TargetDownrangeKm,
  entryGuidance: a1EntryGuidance,
  entryInitialRollDeg: a1EntryInitialRollDeg,
  entryComputerNames: a1EntryComputerNames,
  params: a1Params,
  entryBankSchedule: a1EntryBankSchedule,
} as unknown as RawDescentProfile;

export type EntryFlightId = 'change5' | 'artemis1';
export const ENTRY_FLIGHTS: Record<EntryFlightId, RawDescentProfile> = {
  change5: CHANGE5_RAW,
  artemis1: ARTEMIS1_RAW,
};

/**
 * The instants the card offers (s after entry). Chang'e 5: from before the skip to the last
 * pulse. Artemis I: where PredGuid's predictor flies, from the first up-control command to the
 * first final-phase command; Apollo's own guidance flies before and after (AAS 24-174).
 */
export function lookaheadSpan(flight: EntryFlightId): { minS: number; maxS: number } {
  if (flight === 'change5') return { minS: 50, maxS: 600 };
  const sched = ARTEMIS1_RAW.entryBankSchedule ?? [];
  const first = (mode: string) => sched.find((c) => c.mode === mode)?.tS ?? 0;
  return { minS: first('upcontrol'), maxS: first('final') };
}

/** How far the two other look-aheads' banks sit from the chosen one (deg). */
export const FAN_SPREAD_DEG = 15;
/** Seconds between drawn samples. The integration step is the integrator's own. */
const SAMPLE_DT_S = 5;
/** Drawn paths stop past this many times the target range (the axis is clipped there). */
const KEEP_RANGE_X = 2;

export interface LookaheadPoint {
  tS: number;
  altKm: number;
  downrangeKm: number;
}
export type LookaheadRole = 'up' | 'chosen' | 'down';
export interface LookaheadFlight {
  /** Constant bank from the instant on (deg from lift-up; 0 = full lift up). */
  bankDeg: number;
  /** Where it lands (downrange of the chute deploy, km). */
  landedKm: number;
  trajectory: LookaheadPoint[];
}
export interface EntryLookahead {
  /** The instant flown from: the one asked for, held inside the flight's span. */
  instantS: number;
  /** The asked instant lay outside the span. */
  clamped: boolean;
  targetKm: number;
  /** The bank the baked schedule holds at the instant (deg). */
  bankDeg: number;
  baked: LookaheadFlight;
  fan: Record<LookaheadRole, LookaheadFlight>;
}

const profiles: Partial<Record<EntryFlightId, DescentProfile>> = {};
// The baked flight is the same at every instant (only its bank label changes): flown once per flight.
const bakedFlights: Partial<Record<EntryFlightId, LookaheadFlight>> = {};
const rad = (deg: number): number => (deg * Math.PI) / 180;
const r1 = (v: number): number => Math.round(v * 10) / 10;

type Command = { tS: number; cos: number; rollDeg?: number; mode?: string };

function fly(
  flight: EntryFlightId,
  schedule: Command[],
  bankDeg: number,
  from: number,
): LookaheadFlight {
  const raw = ENTRY_FLIGHTS[flight];
  const profile = (profiles[flight] ??= expandDescentProfile(raw));
  const s = integrateDescent(profile, {
    bankSchedule: schedule,
    stopAtChute: true,
    sampleDtS: SAMPLE_DT_S,
  });
  const target = raw.targetDownrangeKm ?? 0;
  const trajectory: LookaheadPoint[] = [];
  for (const st of s.states) {
    if (st.t < from) continue;
    trajectory.push({ tS: r1(st.t), altKm: r1(st.altKm), downrangeKm: r1(st.downrangeKm) });
    if (st.downrangeKm > target * KEEP_RANGE_X) break;
  }
  return { bankDeg, landedKm: s.landingDownrangeKm, trajectory };
}

/**
 * The baked flight and the three look-aheads from `instantS` (s after entry), clamped to the
 * flight's span. `bankDeg` is the magnitude; Orion's commands carry a sign (left or right of
 * the lift vector), which the held bank keeps.
 */
export function entryLookahead(flight: EntryFlightId, instantS: number): EntryLookahead {
  const raw = ENTRY_FLIGHTS[flight];
  const { minS, maxS } = lookaheadSpan(flight);
  const at = Math.min(maxS, Math.max(minS, instantS));
  const baked = (raw.entryBankSchedule ?? []) as Command[];
  const before = baked.filter((c) => c.tS < at);
  const held = [...baked].reverse().find((c) => c.tS <= at) ?? baked[0];
  const signed = held.rollDeg ?? (Math.acos(held.cos) * 180) / Math.PI;
  const bankDeg = Math.abs(signed);
  const sign = signed < 0 ? -1 : 1;
  const ahead = (deg: number): LookaheadFlight =>
    fly(
      flight,
      [
        ...before,
        {
          tS: at,
          cos: Math.cos(rad(deg)),
          ...(held.rollDeg != null ? { rollDeg: sign * deg, mode: held.mode } : {}),
        },
      ],
      deg,
      at,
    );
  return {
    instantS: at,
    clamped: at !== instantS,
    targetKm: raw.targetDownrangeKm ?? 0,
    bankDeg,
    baked: { ...(bakedFlights[flight] ??= fly(flight, baked, 0, 0)), bankDeg },
    fan: {
      up: ahead(Math.max(0, bankDeg - FAN_SPREAD_DEG)),
      chosen: ahead(bankDeg),
      down: ahead(Math.min(180, bankDeg + FAN_SPREAD_DEG)),
    },
  };
}

export const change5Lookahead = (instantS: number): EntryLookahead =>
  entryLookahead('change5', instantS);
