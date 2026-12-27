/**
 * Run the predictor-corrector (RFC-047) on a descent profile and return the bank schedule to bake.
 * Shared by `scripts/descent/bake-entry-schedules.ts` and the staleness test, so both run exactly
 * the same flights. Node only in practice: a bake flies hundreds of look-aheads.
 */
import { integrateDescent } from './descent-physics';
import { expandDescentProfile, type RawDescentProfile } from './descent-profile-registry';
import { CMC_ENTRY } from '../systems/apollo-entry-guidance';
import {
  predictBankSchedule,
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
