/**
 * The look-ahead fan of Chang'e 5's predictor-corrector entry (RFC-047), for the Lab. The
 * predictor itself runs at build time (`entry-schedule-bake.ts`); the Lab flies the baked
 * schedule and, from one instant, three whole flights ahead at a constant bank: the chosen one and
 * one more lift up and one more lift down. Each is `integrateDescent` at its own step (a coarser
 * one misplaces this entry's landing by ~100 km), so a call is four flights, ~50-250 ms in Node.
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
export interface Change5Lookahead {
  instantS: number;
  targetKm: number;
  /** The bank the baked schedule holds at the instant (deg). */
  bankDeg: number;
  baked: LookaheadFlight;
  fan: Record<LookaheadRole, LookaheadFlight>;
}

let profile: DescentProfile | undefined;
const rad = (deg: number): number => (deg * Math.PI) / 180;
const r1 = (v: number): number => Math.round(v * 10) / 10;

function fly(schedule: { tS: number; cos: number }[], bankDeg: number, from: number) {
  profile ??= expandDescentProfile(CHANGE5_RAW);
  const s = integrateDescent(profile, {
    bankSchedule: schedule,
    stopAtChute: true,
    sampleDtS: SAMPLE_DT_S,
  });
  const target = CHANGE5_RAW.targetDownrangeKm ?? 0;
  const trajectory: LookaheadPoint[] = [];
  for (const st of s.states) {
    if (st.t < from) continue;
    trajectory.push({ tS: r1(st.t), altKm: r1(st.altKm), downrangeKm: r1(st.downrangeKm) });
    if (st.downrangeKm > target * KEEP_RANGE_X) break;
  }
  return { bankDeg, landedKm: s.landingDownrangeKm, trajectory } satisfies LookaheadFlight;
}

/** The baked flight and the three look-aheads from `instantS` (s after entry). */
export function change5Lookahead(instantS: number): Change5Lookahead {
  const baked = CHANGE5_RAW.entryBankSchedule ?? [];
  const before = baked.filter((c) => c.tS < instantS);
  const held = [...baked].reverse().find((c) => c.tS <= instantS) ?? baked[0];
  const bankDeg = (Math.acos(held.cos) * 180) / Math.PI;
  const ahead = (deg: number): LookaheadFlight =>
    fly([...before, { tS: instantS, cos: Math.cos(rad(deg)) }], deg, instantS);
  return {
    instantS,
    targetKm: CHANGE5_RAW.targetDownrangeKm ?? 0,
    bankDeg,
    baked: fly(baked, bankDeg, 0),
    fan: {
      up: ahead(Math.max(0, bankDeg - FAN_SPREAD_DEG)),
      chosen: ahead(bankDeg),
      down: ahead(bankDeg + FAN_SPREAD_DEG),
    },
  };
}
