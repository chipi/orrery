/**
 * Run the predictor-corrector (RFC-047) on a descent profile and return the bank schedule to bake.
 * Shared by `scripts/descent/bake-entry-schedules.ts` and the staleness test, so both run exactly
 * the same flights. Node only in practice: a bake flies hundreds of look-aheads.
 */
import { integrateDescent } from './descent-physics';
import { expandDescentProfile, type RawDescentProfile } from './descent-profile-registry';
import { CMC_ENTRY, FINAL_REFERENCE } from '../systems/apollo-entry-guidance';
import {
  predictBankSchedule,
  solveBankCos,
  type BankCommand,
  type PredictedFlight,
} from '../systems/entry-predictor';

/** Decimals kept on a baked cos(bank): the baked flight is re-flown to report its own landing. */
const COS_DECIMALS = 5;

export interface EntryScheduleBake {
  schedule: BankCommand[];
  flights: number;
  /** Where the baked (rounded, compressed) schedule lands, and its peak. */
  bakedKm: number;
  peakG: number;
  /** When the initial roll handed over to the predictor (s after entry). */
  initialRollEndS: number;
}

export function bakeEntrySchedule(raw: RawDescentProfile): EntryScheduleBake {
  if (raw.entryGuidance === 'predguid') return bakePredGuid(raw);
  // fly from the profile itself, never from a schedule already baked into it
  const profile = expandDescentProfile({ ...raw, entryBankSchedule: undefined });
  const fly = (schedule: BankCommand[]): PredictedFlight => {
    const s = integrateDescent(profile, {
      bankSchedule: schedule,
      stopAtChute: true,
      sampleDtS: 1e9,
    });
    const skip = s.events.find((e) => e.type === 'skip_out');
    return {
      landingDownrangeKm: s.landingDownrangeKm,
      entryEndS: s.states[s.states.length - 1].t,
      firstPulseEndS: skip ? skip.t : s.peakDecel.t + 60,
    };
  };
  // The initial roll, as the CMC's INITROLL (ADR-105 maps Orion's and Chang'e's to it): lift held
  // up until the drag passes KA = 0.2 g + 1.3 (VSQ − 1)³ g, VSQ = (V / VSAT)² (Comanche 055).
  const up = integrateDescent(profile, {
    bankSchedule: [{ tS: 0, cos: 1 }],
    stopAtChute: true,
    sampleDtS: 0.1,
  });
  const vsatMs = CMC_ENTRY.vsatFps * 0.3048;
  const ka = (vMs: number) => 0.2 + 1.3 * Math.max(0, (vMs / vsatMs) ** 2 - 1) ** 3;
  const initialRollEndS = up.states.find((x) => x.decelG > ka(x.velocityMs))?.t ?? 0;
  const r = predictBankSchedule(raw.targetDownrangeKm ?? 0, fly, initialRollEndS);
  const schedule: BankCommand[] = [];
  for (const c of r.schedule) {
    const cos = Number(c.cos.toFixed(COS_DECIMALS));
    if (schedule.length && schedule[schedule.length - 1].cos === cos) continue;
    schedule.push({ tS: Number(c.tS.toFixed(1)), cos });
  }
  const baked = integrateDescent(profile, { bankSchedule: schedule, sampleDtS: 1e9 });
  return {
    schedule,
    flights: r.flights,
    bakedKm: baked.landingDownrangeKm,
    peakG: baked.peakDecel.g,
    initialRollEndS,
  };
}

/**
 * Orion's PredGuid (AAS 24-174; ADR-113 amendment): the Apollo CMC's initial roll (limited to
 * `entryInitialRollDeg`), energy management (HUNTEST, constant drag) and final phase, with a
 * numeric predictor-corrector flying up control and the ballistic coast: each CMC cycle there it
 * flies the rest of the entry ahead at a constant bank and solves the bank that lands on target.
 * The roll commands of that flight, signed and with their phase, are the baked schedule.
 */
function bakePredGuid(raw: RawDescentProfile): EntryScheduleBake {
  const profile = expandDescentProfile({
    ...raw,
    entryGuidance: 'apollo-cmc',
    entryBankSchedule: undefined,
  });
  const target = raw.targetDownrangeKm ?? 0;
  const toSchedule = (log: { tS: number; rollDeg: number; mode: string }[]): BankCommand[] =>
    log.map((l) => ({
      tS: l.tS,
      cos: Math.cos((l.rollDeg * Math.PI) / 180),
      rollDeg: l.rollDeg,
      mode: l.mode,
    }));
  let flights = 0;
  let uPrev = 0.5;
  const predictor = (t: number, log: { tS: number; rollDeg: number; mode: string }[]) => {
    const past = toSchedule(log);
    // PredGuid's target (AAS 24-174): fly a constant bank to where the final phase takes over
    // and land there on the final phase's reference (range to go at that speed); a look-ahead
    // that never skips is judged by where it lands
    const at = (u: number) => {
      flights++;
      const s = integrateDescent(profile, {
        bankSchedule: [...past, { tS: t, cos: u }],
        sampleDtS: 1e9,
        stopAtFinalPhase: {
          afterS: t,
          exitFps2: CMC_ENTRY.q7fFps2,
          enterFps2: CMC_ENTRY.q7fKdminFps2,
        },
      });
      if (!s.stoppedAtFinalPhase) return s.landingDownrangeKm;
      const last = s.states[s.states.length - 1];
      return s.landingDownrangeKm + finalPhaseRangeNmi(last, raw.liftToDragRatio ?? 0) * 1.852;
    };
    const { u } = solveBankCos(at, (km) => km - target, uPrev);
    uPrev = u;
    return (Math.acos(Math.max(-1, Math.min(1, u))) * 180) / Math.PI;
  };
  const log: { tS: number; rollDeg: number; mode: string }[] = [];
  integrateDescent(profile, { cmcPredictor: predictor, cmcCommandLog: log, sampleDtS: 1e9 });
  const schedule: BankCommand[] = [];
  for (const c of toSchedule(log)) {
    const rollDeg = Number((c.rollDeg ?? 0).toFixed(3));
    const prev = schedule[schedule.length - 1];
    if (prev && prev.rollDeg === rollDeg && prev.mode === c.mode) continue;
    schedule.push({
      tS: Number(c.tS.toFixed(1)),
      cos: Number(Math.cos((rollDeg * Math.PI) / 180).toFixed(COS_DECIMALS)),
      rollDeg,
      mode: c.mode,
    });
  }
  const baked = integrateDescent(expandDescentProfile({ ...raw, entryBankSchedule: undefined }), {
    bankSchedule: schedule,
    sampleDtS: 1e9,
  });
  return {
    schedule,
    flights,
    bakedKm: baked.landingDownrangeKm,
    peakG: baked.peakDecel.g,
    initialRollEndS: 0,
  };
}

/**
 * The range (nmi) the CMC's final phase predicts it will fly from a state, as it steers (P67):
 * the reference range to go at that speed, corrected for the drag and the climb rate off the
 * reference, R = R_ref + dR/dD (D − D_ref) + dR/dṘ (Ṙ − Ṙ_ref), interpolated in `FINAL_REFERENCE`
 * (VREFER). The sensed drag includes the lift, as the PIPAs see it.
 */
function finalPhaseRangeNmi(
  st: { velocityMs: number; dragN: number; massKg: number; flightPathAngleDeg: number },
  liftToDrag: number,
): number {
  const vFps = st.velocityMs / 0.3048;
  const dFps2 = ((st.dragN / Math.max(1, st.massKg)) * Math.hypot(1, liftToDrag)) / 0.3048;
  const rdotFps = (-st.velocityMs * Math.sin((st.flightPathAngleDeg * Math.PI) / 180)) / 0.3048;
  const ref = FINAL_REFERENCE;
  const k = (key: 'rtogoNmi' | 'dRdD' | 'dRdRdot' | 'dRefFps2' | 'rdotRefFps') => {
    if (vFps <= ref[0].vFps) return ref[0][key];
    for (let i = 1; i < ref.length; i++) {
      if (vFps <= ref[i].vFps) {
        const f = (vFps - ref[i - 1].vFps) / (ref[i].vFps - ref[i - 1].vFps);
        return ref[i - 1][key] + f * (ref[i][key] - ref[i - 1][key]);
      }
    }
    return ref[ref.length - 1][key];
  };
  return (
    k('rtogoNmi') + k('dRdD') * (dFps2 - k('dRefFps2')) + k('dRdRdot') * (rdotFps - k('rdotRefFps'))
  );
}
