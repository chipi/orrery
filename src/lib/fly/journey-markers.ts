import { pointToScrubber, type JourneyTimeline } from '$lib/orbital/ascent-clock';

/**
 * The marker row on /fly's play bar (UXD-042): one row for the whole journey. Ascent beats
 * sit in the ascent slice, cruise milestones and flight-director stages in the cruise band,
 * descent beats in the descent tail. Pure: positions come from the same clock map the bar
 * scrubs with (`pointToScrubber`), so a marker sits exactly where a click on it lands.
 */

export type JourneyMarkerKind = 'ascent' | 'milestone' | 'stage' | 'descent';

/** Where a click on a marker seeks to. `t` is bar seconds; `actT`, when given, is the beat's
 *  exact time on the act's own clock (the bar's watching-time layout does not round-trip exactly,
 *  so a seek through the bar alone can land just before the beat). */
export type JourneySeek =
  | { phase: 'ascent'; t: number; actT?: number }
  | { phase: 'cruise'; metDays: number }
  | { phase: 'descent'; t: number; actT?: number };

export interface JourneyMarker {
  id: string;
  kind: JourneyMarkerKind;
  /** Position on the bar, 0..100. */
  pct: number;
  label: string;
  seek: JourneySeek;
  /** Optional one-line description (an authored milestone's). */
  description?: string;
  /** Markers collapsed into this one by {@link declutterMarkers}. */
  more?: number;
}

export interface JourneyMarkerInput {
  /** The master timeline once a launch act is loaded; null on the cruise-only bar. */
  timeline: JourneyTimeline | null;
  arcTotalDays: number;
  /** Ascent beats, `t` in ascent bar seconds, `actT` the act's own time. Ignored without a timeline. */
  ascentBeats: Array<{ label: string; t: number; actT?: number }>;
  /** Descent beats, `t` in raw scrubber (warped-clock) seconds. Ignored without a descent tail. */
  descentBeats: Array<{ label: string; t: number; actT?: number }>;
  milestones: Array<{ id: string; label: string; metDays: number; description?: string }>;
  stages: Array<{ id: string; label: string; metDays: number }>;
}

/** Ticks closer than this many pixels collapse into the first. */
export const MARKER_MIN_GAP_PX = 10;

const RANK: Record<JourneyMarkerKind, number> = { ascent: 0, descent: 1, milestone: 2, stage: 3 };

export function journeyMarkers(i: JourneyMarkerInput): JourneyMarker[] {
  const tl = i.timeline;
  const cruiseFrac = (metDays: number) =>
    i.arcTotalDays > 0 ? Math.min(1, Math.max(0, metDays / i.arcTotalDays)) : 0;
  const cruisePct = (metDays: number): number =>
    tl
      ? pointToScrubber(
          {
            phase: 'cruise',
            ascentT: tl.ascentDurationS,
            cruiseMetDays: cruiseFrac(metDays) * tl.cruiseDurationDays,
          },
          tl,
        ) * 100
      : cruiseFrac(metDays) * 100;

  const out: JourneyMarker[] = [];
  if (tl) {
    i.ascentBeats.forEach((b, k) =>
      out.push({
        id: `ascent-${k}`,
        kind: 'ascent',
        pct: pointToScrubber({ phase: 'ascent', ascentT: b.t, cruiseMetDays: 0 }, tl) * 100,
        label: b.label,
        seek: { phase: 'ascent', t: b.t, actT: b.actT },
      }),
    );
    if (tl.descentScrubberFraction > 0 && tl.descentDurationS > 0) {
      i.descentBeats.forEach((b, k) =>
        out.push({
          id: `descent-${k}`,
          kind: 'descent',
          pct:
            pointToScrubber(
              {
                phase: 'descent',
                ascentT: tl.ascentDurationS,
                cruiseMetDays: tl.cruiseDurationDays,
                descentT: b.t,
              },
              tl,
            ) * 100,
          label: b.label,
          seek: { phase: 'descent', t: b.t, actT: b.actT },
        }),
      );
    }
  }
  for (const m of i.milestones)
    out.push({
      id: m.id,
      kind: 'milestone',
      pct: cruisePct(m.metDays),
      label: m.label,
      seek: { phase: 'cruise', metDays: m.metDays },
      ...(m.description ? { description: m.description } : {}),
    });
  for (const s of i.stages)
    out.push({
      id: s.id,
      kind: 'stage',
      pct: cruisePct(s.metDays),
      label: s.label,
      seek: { phase: 'cruise', metDays: s.metDays },
    });
  return out.sort((a, b) => a.pct - b.pct || RANK[a.kind] - RANK[b.kind]);
}

/**
 * Collapse markers closer than `minGapPx` on a bar `widthPx` wide into the first of each
 * cluster, which carries the count of the others in `more`. The ascent slice is about 32 px on
 * a phone, where six beats cannot all show; a click on the kept marker seeks to the first.
 * An unmeasured bar (`widthPx` 0) is left as is.
 */
export function declutterMarkers(
  markers: JourneyMarker[],
  widthPx: number,
  minGapPx = MARKER_MIN_GAP_PX,
): JourneyMarker[] {
  if (widthPx <= 0) return markers;
  const out: JourneyMarker[] = [];
  for (const m of markers) {
    const head = out[out.length - 1];
    if (head && ((m.pct - head.pct) / 100) * widthPx < minGapPx) {
      head.more = (head.more ?? 0) + 1;
    } else {
      out.push({ ...m });
    }
  }
  return out;
}

/** Where an event (ADR-107's one list) sits on the bar, 0..100. `coast`: an Earth-orbit flight,
 *  whose cruise band is its time on orbit, from the orbit insertion (`insertDays` after launch) on;
 *  an event before the insertion sits in the ascent slice (`ascentBar` maps act seconds to bar
 *  seconds), one after the coast at its end. Without a coast the event sits in the cruise band as
 *  the milestones did. A pre-launch event (negative MET) sits at the bar's start. */
export function eventPct(
  metDays: number,
  i: {
    timeline: JourneyTimeline | null;
    arcTotalDays: number;
    coast?: { insertDays: number; coastDays: number };
    ascentBar?: (actS: number) => number;
  },
): number {
  const tl = i.timeline;
  if (metDays <= 0) return 0;
  if (tl && i.coast) {
    if (metDays <= i.coast.insertDays) {
      const t = (i.ascentBar ?? ((s: number) => s))(metDays * 86_400);
      return (
        pointToScrubber(
          { phase: 'ascent', ascentT: Math.min(t, tl.ascentDurationS), cruiseMetDays: 0 },
          tl,
        ) * 100
      );
    }
    const inCoast = Math.min(i.coast.coastDays, metDays - i.coast.insertDays);
    const frac = i.coast.coastDays > 0 ? inCoast / i.coast.coastDays : 0;
    return (
      pointToScrubber(
        {
          phase: 'cruise',
          ascentT: tl.ascentDurationS,
          cruiseMetDays: frac * tl.cruiseDurationDays,
        },
        tl,
      ) * 100
    );
  }
  const frac = i.arcTotalDays > 0 ? Math.min(1, metDays / i.arcTotalDays) : 0;
  return tl
    ? pointToScrubber(
        {
          phase: 'cruise',
          ascentT: tl.ascentDurationS,
          cruiseMetDays: frac * tl.cruiseDurationDays,
        },
        tl,
      ) * 100
    : frac * 100;
}

/** One numbered pip on the bar: the events (the wall's numbers) that sit too close to part. */
export interface EventPip<E> {
  key: string;
  pct: number;
  /** "4", or "5–7" for a group: the numbers the CAPCOM wall prints. */
  label: string;
  events: Array<E & { n: number }>;
  past: boolean;
  next: boolean;
  /** Every event in it is a note (an editorial moment /fly does not stage): drawn hollow. */
  note: boolean;
}

/** Pips closer than this many pixels share one pip and a range; a range needs about this room
 *  for its number, so neighbouring numbers never touch. */
export const EVENT_PIP_GAP_PX = 20;

/**
 * The bar's numbered event pips (operator 2026-12-16, round 6 option A): one per event of the
 * wall's list, numbered as the wall numbers it, grouped where they sit closer than `minGapPx`.
 * `pctOf` places an event; `nowMet` and `nextN` set the flown and NEXT states. An unmeasured bar
 * (`widthPx` 0) groups nothing.
 */
export function eventPips<E extends { met: number; kind?: string; id?: string }>(
  events: readonly E[],
  pctOf: (metDays: number) => number,
  widthPx: number,
  nowMet: number,
  nextN: number | null,
  minGapPx = EVENT_PIP_GAP_PX,
): Array<EventPip<E>> {
  const groups: Array<{ pct: number; events: Array<E & { n: number }> }> = [];
  events.forEach((e, k) => {
    const pct = pctOf(e.met);
    const head = groups[groups.length - 1];
    const gapPx = head ? ((pct - head.pct) / 100) * widthPx : Infinity;
    const roomPx = head ? Math.max(minGapPx, labelWidthPx(head.events.length > 1)) : 0;
    if (head && widthPx > 0 && gapPx < roomPx) head.events.push({ ...e, n: k + 1 });
    else groups.push({ pct, events: [{ ...e, n: k + 1 }] });
  });
  return groups.map((g) => {
    const first = g.events[0];
    const last = g.events[g.events.length - 1];
    return {
      key: `pip-${first.n}`,
      pct: g.pct,
      label: g.events.length === 1 ? `${first.n}` : `${first.n}–${last.n}`,
      events: g.events,
      past: last.met <= nowMet,
      next: nextN != null && g.events.some((e) => e.n === nextN),
      note: g.events.every((e) => e.kind === 'note'),
    };
  });
}

/** The room a pip's number takes: a range ("10–12") is wider than a single number. */
function labelWidthPx(range: boolean): number {
  return range ? 30 : EVENT_PIP_GAP_PX;
}

/** The last note the film passed between two frames' METs (`prev` excluded, `now` included),
 *  numbered as the wall numbers it, or null. A backward step passes nothing. */
export function notePassed<E extends { met: number; kind?: string }>(
  events: readonly E[],
  prev: number,
  now: number,
): (E & { n: number }) | null {
  if (now <= prev) return null;
  for (let k = events.length - 1; k >= 0; k--) {
    const e = events[k];
    if (e.kind === 'note' && e.met > prev && e.met <= now) return { ...e, n: k + 1 };
  }
  return null;
}
