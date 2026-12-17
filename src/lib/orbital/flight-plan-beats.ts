import type { AscentSummary, PartRecovery } from '$lib/physics/ascent/ascent-physics';
import type { DescentSummary } from '$lib/physics/descent/descent-physics';
import { injectionBurnLabel, type InjectionBurnParams } from '$lib/physics/transfer/injection-burn';
import { INJECTION_COAST_S, buildAscentBeats, injectionSepT, secoTimeS } from './ascent-hud';
import { buildDescentBeats } from './descent-hud';
import { terminalStartTime, unwarpDescentTime } from './descent-timewarp';

/**
 * The flight plan, one source for the launch HUD's FLIGHT PLAN list and the marker row on
 * /fly's play bar (UXD-042), so the two cannot disagree. Labels are the English codes the
 * HUD modules use as identifiers; every renderer passes them through `hudLabel`.
 */
export interface PlanBeat {
  label: string;
  t: number;
  /** A cinematic-clock beat after SECO: it has a position, not a real mission time. */
  untimed?: boolean;
  /** The time is "about N minutes" or borrowed from a sibling flight (a landing whose
   *  `timeClass` is not 'sourced'): the row prints it with a leading "~". */
  approx?: boolean;
}

/**
 * Liftoff, the ascent beats, then the parking orbit, injection burn and spacecraft
 * separation when the mission leaves orbit (`injection` set); without one, a separation
 * `separationDelayS` after SECO when the vehicle publishes that delay (backlog F1).
 */
export function buildPlanBeats(
  summary: AscentSummary,
  injection: Pick<InjectionBurnParams, 'burnType'> | null,
  separationDelayS = 0,
  /** The flight's booster landings (`landingsFor`): BOOSTER LANDING or TOWER CATCH at touchdown,
   *  in time order with the rest (0.9.11 F2). */
  landings: (Pick<PartRecovery, 'outcome' | 'timeClass'> & { touchdownS: number })[] = [],
  /** Parts the flight lost on the way up (launch-shed-events.ts). */
  shed: readonly { label: string; t: number }[] = [],
  /** A direct ascent's upper-stage cutoff (upperStageBurnEndFor): the model's SECO is where it
   *  reaches orbit, not where the real stage cut off, so SECO moves to this time. */
  burnEndT?: number,
): PlanBeat[] {
  const duration = summary.totalDurationS;
  const ascent = buildAscentBeats(summary);
  const beats =
    burnEndT === undefined
      ? ascent
      : [
          ...ascent.filter((b) => b.label !== 'SECO' && b.label !== 'ORBIT'),
          { label: 'SECO', t: burnEndT },
        ];
  const plan: PlanBeat[] = [
    { label: 'LIFTOFF', t: 0 },
    // ORBIT and SECO land on the same second: the cutoff is the beat.
    ...beats.filter(
      (b) =>
        !(b.label === 'ORBIT' && beats.some((x) => x.label === 'SECO' && Math.abs(x.t - b.t) < 2)),
    ),
    ...(injection
      ? [
          { label: 'PARKING ORBIT', t: duration, untimed: true },
          {
            label: injectionBurnLabel(injection.burnType),
            t: duration + INJECTION_COAST_S,
            untimed: true,
          },
          { label: 'SPACECRAFT SEP', t: injectionSepT(duration), untimed: true },
        ]
      : separationDelayS > 0
        ? [{ label: 'SPACECRAFT SEP', t: secoTimeS(summary) + separationDelayS }]
        : []),
  ];
  const landingBeats = landings.map((l) => ({
    label:
      l.outcome === 'caught'
        ? 'TOWER CATCH'
        : l.outcome === 'lost'
          ? 'CENTRE CORE LOST'
          : 'BOOSTER LANDING',
    t: l.touchdownS,
    ...(l.timeClass === 'approx' || l.timeClass === 'typical' ? { approx: true } : {}),
  }));
  return [...plan, ...landingBeats, ...shed.map((x) => ({ label: x.label, t: x.t }))].sort(
    (a, b) => a.t - b.t,
  );
}

/**
 * The plan without the beats the flight has its own sourced event for: one launcher profile
 * serves every flight of its vehicle (the Shuttle's is STS-68's, OMS-2 at T+35), so a flight's
 * sourced event (STS-1's OMS-2 at T+44) is its time and the profile's beat is dropped. A beat is
 * the event's when its label, as an id, is the event's id. LIFTOFF is the clock's zero and stays.
 */
export function withoutOwnBeats<B extends { label: string }>(
  beats: B[],
  events: readonly { id?: string; source?: string }[],
): B[] {
  const own = new Set(events.filter((e) => e.id && e.source).map((e) => e.id));
  if (own.size === 0) return beats;
  const asId = (label: string) => label.toLowerCase().replace(/\s+/g, '-');
  return beats.filter((b) => b.label === 'LIFTOFF' || !own.has(asId(b.label)));
}

/**
 * The descent beats in the bar's own clock. The descent scene warps its sample clock so the
 * terminal EDL stays reachable (descent-timewarp), so a beat's trajectory time is unwarped to
 * where the scrubber (and the scene's clock readout) puts it.
 */
export function descentPlanBeats(summary: DescentSummary): Array<{ label: string; t: number }> {
  const dur = summary.totalDurationS;
  const tB = terminalStartTime(summary.states, dur, summary.events);
  return buildDescentBeats(summary).map((b) => ({
    label: b.label,
    t: unwarpDescentTime(b.t, dur, tB),
  }));
}
