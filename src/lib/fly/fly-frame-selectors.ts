import type { FlightTimelineEvent } from '$types/mission';

/**
 * Pure per-frame selection helpers for the /fly heliocentric HUD overlays
 * (RFC-036 WS-B/B4).
 *
 * The `onFrame` body in `src/routes/fly/+page.svelte` projects a handful of HUD
 * marker overlays each frame. The Three.js screen projection already lives in
 * extracted helpers (`helioAuToScreenPx` / `eciKmToScreenPx`); what remained inline
 * was the *selection + gating brains* — which milestones are visible this frame,
 * and how far each Flight-Director stage's leg has progressed. Those are pure
 * `(inputs) → result` functions with the trickiest branching in the block, so they
 * move here where they can be unit-tested (the frame body keeps only the projection
 * glue that assigns the result to `$state`). Byte-identical to the inline logic.
 */

/** The 3-state visibility a milestone chip renders in. */
export type MilestoneState = 'past' | 'active' | 'future';

/** A milestone the ship should render this frame, with its visibility state. */
export interface PickedMilestone {
  evt: FlightTimelineEvent;
  state: MilestoneState;
}

/** Tunables for {@link pickVisibleMilestones} — the ±day windows that bound the
 *  "active" state around the current MET. */
export interface MilestoneWindow {
  /** Days BEFORE a milestone's MET at which it starts showing as "active". */
  approachDays: number;
  /** Days AFTER a milestone's MET past which it drops from "active" to "past". */
  departDays: number;
}

/**
 * Pick the milestones to render this frame — always at most three: the most recent
 * one behind us (`past`), every one currently inside its ±window (`active`), and the
 * first one ahead (`future`). Mirrors the inline heliocentric milestone logic 1:1:
 * events are filtered to labelled+timed, sorted by MET, then classified by
 * `delta = currentMet - met_days` against the approach/depart windows. "Always show
 * where we came from + where we are + where we're going", not the whole roster
 * (which would clutter grand-tour missions).
 */
export function pickVisibleMilestones(
  events: readonly FlightTimelineEvent[],
  currentMet: number,
  window: MilestoneWindow,
): PickedMilestone[] {
  const labeled = events
    .filter((e) => e.label && e.met_days != null)
    .sort((a, b) => (a.met_days ?? 0) - (b.met_days ?? 0));
  let latestPast: FlightTimelineEvent | null = null;
  let nextFuture: FlightTimelineEvent | null = null;
  const actives: FlightTimelineEvent[] = [];
  for (const evt of labeled) {
    const delta = currentMet - (evt.met_days ?? 0);
    if (delta > window.departDays) {
      latestPast = evt; // overwrite — keep the MOST RECENT past
    } else if (delta >= -window.approachDays) {
      actives.push(evt);
    } else if (!nextFuture) {
      nextFuture = evt; // first future encountered
    }
  }
  const picked: PickedMilestone[] = [];
  if (latestPast) picked.push({ evt: latestPast, state: 'past' });
  for (const a of actives) picked.push({ evt: a, state: 'active' });
  if (nextFuture) picked.push({ evt: nextFuture, state: 'future' });
  return picked;
}

/** The phase of the spacecraft along its transfer arc — the subset the leg-progress
 *  gate reads (other phases collapse to the `default` branch). */
export type SpacecraftArcPhase = 'pre-launch' | 'outbound' | 'return' | (string & {});

/** Leg-relative progress (0 → 1 across each leg's own arc). */
export interface LegProgress {
  outboundT: number;
  returnT: number;
}

/**
 * Leg-relative progress for the Flight-Director stage reveal gate. Normalising over
 * each leg's OWN arc (rather than the whole round-trip) keeps stage thresholds
 * intuitive on both one-way and round-trip missions — an outbound-arrival threshold
 * at 0.95 fires at outbound arrival, not ~95% of the round-trip. `sc.progress` runs
 * 0→1 across the whole mission (0→0.5 outbound, 0.5→1 return), so each leg doubles
 * its half-range. Byte-identical to the inline `outboundT` / `returnT` expressions.
 */
export function fdLegProgress(phase: SpacecraftArcPhase, progress: number): LegProgress {
  const outboundT = phase === 'pre-launch' ? 0 : phase === 'outbound' ? progress * 2 : 1;
  const returnT =
    phase === 'pre-launch' || phase === 'outbound'
      ? 0
      : phase === 'return'
        ? (progress - 0.5) * 2
        : progress < 1
          ? 0 // at the target, the return leg not begun
          : 1;
  return { outboundT, returnT };
}

export type FdPhaseId =
  | 'injection'
  | 'separation'
  | 'cruise'
  | 'approach'
  | 'arrival'
  | 'cruise-return'
  | 'approach-earth'
  | 'arrival-earth';

const ARRIVAL_STAGE_IDS = new Set(['approach', 'arrival']);

/** A Sun mission's path ends where its record ends (a perihelion, the Roadster's last measured
 *  day), not at a body, so it has no APPROACH or ARRIVAL beat. */
export function fdStagesFor<T extends { id: string }>(stages: T[], hasArrival: boolean): T[] {
  return hasArrival ? stages : stages.filter((s) => !ARRIVAL_STAGE_IDS.has(s.id));
}

/** The Flight Director phase at a point on the path; thresholds match FD_STAGES' arcThreshold. */
export function fdPhaseId(
  phase: SpacecraftArcPhase,
  progress: number,
  isRoundTrip: boolean,
  hasArrival: boolean,
): FdPhaseId {
  const { outboundT, returnT } = fdLegProgress(phase, progress);
  if (phase === 'outbound' || phase === 'pre-launch' || !isRoundTrip) {
    if (outboundT < 0.005) return 'injection';
    if (outboundT < 0.025) return 'separation';
    if (!hasArrival || outboundT < 0.8) return 'cruise';
    return outboundT < 0.95 ? 'approach' : 'arrival';
  }
  // At the target before the return leg (spacecraftPos's stay, progress 0.5): still the arrival.
  if (phase === 'arrived') return progress < 1 ? 'arrival' : 'arrival-earth';
  return returnT < 0.8 ? 'cruise-return' : returnT < 0.95 ? 'approach-earth' : 'arrival-earth';
}

/** The HUD phase pill's state: a path with no arrival body never reads ARRIVED. A landing's crew
 *  is at the Moon until TEI (`metDays` before `teiMetDays`): the free-return arc turns home at the
 *  flyby, which read RETURN through Apollo 11's and 17's surface stays. */
export function flyPhaseKey(
  phase: SpacecraftArcPhase,
  hasArrival: boolean,
  stay?: { metDays: number; teiMetDays: number },
  launched = false,
): SpacecraftArcPhase {
  if (phase === 'pre-launch' && launched) return 'outbound';
  if (phase === 'arrived' && !hasArrival) return 'outbound';
  if (phase === 'return' && stay && stay.metDays < stay.teiMetDays) return 'arrived';
  return phase;
}
