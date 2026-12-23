import type { MissionEvent, TimePrecision } from '$types/mission';
import type { FlyAct } from '$lib/fly/flight-phase-controller';
import type { TrajectoryType } from '$lib/fly/trajectory-type';

/** Flights shorter than this many days print MET as `hhh:mm`; longer ones as `Dn hh:mm`. */
export const MET_DAY_STYLE_FROM_DAYS = 10;

/** How one mission prints its clocks: fixed per mission, so a clock never changes width mid-film. */
export type MetStyle = 'hours' | 'days';

export function metStyle(filmDays: number): MetStyle {
  return filmDays < MET_DAY_STYLE_FROM_DAYS ? 'hours' : 'days';
}

const pad = (n: number, w: number) => String(n).padStart(w, '0');

/** An elapsed span as the wall prints it: `075:07` or `D688 14:29`. The sign is dropped. */
export function formatClock(days: number, style: MetStyle): string {
  // The epsilon keeps a MET stored as 3.1597222 (75:50) from reading 75:49.
  const minutes = Math.floor(Math.abs(days) * 1440 + 1e-6);
  const h = Math.floor(minutes / 60);
  const mm = pad(minutes % 60, 2);
  if (style === 'hours') return `${pad(h, 3)}:${mm}`;
  return `D${Math.floor(h / 24)} ${pad(h % 24, 2)}:${mm}`;
}

export const formatTPlus = (days: number, style: MetStyle) => `T+${formatClock(days, style)}`;
/** The countdown to an event. U+2212, not a hyphen: the digits stay aligned with `T+`. */
export const formatTMinus = (days: number, style: MetStyle) => `T−${formatClock(days, style)}`;
/** An event's MET: T− before the launch (Gemini 6A's pad shutdown, ADR-107), T+ from it. */
export const formatMet = (days: number, style: MetStyle) =>
  days < 0 ? formatTMinus(days, style) : formatTPlus(days, style);

/** `1969-07-19 13:32`, always UTC. */
export function formatUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
}

/** An event's UTC instant: the launch instant plus its MET. Null without a launch instant: the
 *  wall prints "—", never `departure_date` + MET (a date alone carries no time of day). */
export function eventUtcMs(launchUtcMs: number | null, metDays: number): number | null {
  return launchUtcMs == null ? null : launchUtcMs + metDays * 86_400_000;
}

/**
 * Each row's UTC column (ADR-107, by precision): the date when the day changes from the row above
 * (always for a day-precision event, which prints the date alone); the time to the minute for
 * second and minute precision (the wall's clocks count minutes); `≈13:00` for hour precision; "—"
 * without a launch instant.
 */
export function wallRowUtc(
  events: readonly Pick<MissionEvent, 'met' | 'time_precision'>[],
  launchUtcMs: number | null,
): string[] {
  let prevDay = '';
  return events.map((e) => {
    const ms = eventUtcMs(launchUtcMs, e.met);
    if (ms == null) return '—';
    const s = formatUtc(ms);
    const day = s.slice(5, 10);
    const precision: TimePrecision = e.time_precision ?? 'minute';
    const shown = day === prevDay;
    prevDay = day;
    if (precision === 'day') return day;
    const time = precision === 'hour' ? `≈${s.slice(11, 13)}:00` : s.slice(11);
    return shown ? time : `${day} ${time}`;
  });
}

export type WallRowState = 'past' | 'next' | 'future' | 'after';

export interface WallRow {
  /** 1-based position in the MET-sorted merged list: the number the map and the bar's ticks print. */
  n: number;
  event: MissionEvent;
  state: WallRowState;
}

export interface WallState {
  rows: WallRow[];
  last: WallRow | null;
  /** The next event the film reaches; null when every reachable event has flown. */
  next: WallRow | null;
}

/** An event the film reaches: its MET is inside the film (Parker's later perihelia are not). */
export function reachable(e: MissionEvent, filmDays: number): boolean {
  return e.met <= filmDays;
}

/**
 * The wall's rows at `metDays`. `events` is the mission's one list (ADR-107, MET-sorted); its
 * index is the event's number. An event at the current MET counts as flown.
 */
export function wallState(
  events: readonly MissionEvent[],
  metDays: number,
  filmDays: number,
): WallState {
  let next: WallRow | null = null;
  let last: WallRow | null = null;
  const rows = events.map((event, i): WallRow => {
    const n = i + 1;
    if (!reachable(event, filmDays)) return { n, event, state: 'after' };
    if (event.met <= metDays) {
      last = { n, event, state: 'past' };
      return last;
    }
    if (!next) {
      next = { n, event, state: 'next' };
      return next;
    }
    return { n, event, state: 'future' };
  });
  return { rows, last, next };
}

/** The bar's tick text for the events that share one tick: "4 · LOI", or "5–6" when collapsed. */
export function tickLabel(numbers: readonly number[], label: string): string {
  if (numbers.length === 1) return `${numbers[0]} · ${label}`;
  return `${numbers[0]}–${numbers[numbers.length - 1]}`;
}

/** The wall shows over the cruise and the coast only; never over the opening, ascent, descent or
 *  recovery acts, nor over a cinematic beat, which owns the whole frame. */
export function wallVisible(act: FlyAct, inBeat: boolean): boolean {
  return (act === 'cruise' || act === 'coast') && !inBeat;
}

/** Events with `met <= nowMet`, most recent first. Does not mutate `events`. */
export function pastEvents(events: readonly MissionEvent[], nowMet: number): MissionEvent[] {
  return events
    .filter((e) => e.met <= nowMet)
    .slice()
    .reverse();
}

/** The Lab map that teaches this kind of flight, or null. */
export function labGoalFor(kind: TrajectoryType, dest: string | undefined): string | null {
  switch (kind) {
    case 'suborbital':
    case 'earth-orbit':
      return 'reach-orbit';
    case 'cislunar-free-return':
      return 'apollo-round-trip';
    case 'cislunar':
      return 'reach-the-moon';
    case 'helio-flyby':
      return 'leave-the-solar-system';
    case 'helio-hohmann':
    case 'helio-transfer':
    case 'helio-free-return':
      return dest?.toLowerCase() === 'mars' ? 'get-to-mars' : 'plan-a-mission';
    default:
      return null;
  }
}

/** The UTC day a beat card prints: the launch instant plus the MET (beats count from liftoff).
 *  Until the instant resolves, the departure date at midnight; none for a flight without a date. */
export function beatCardDate(
  depLabel: string | undefined,
  launchUtcMs: number | null,
  metDays: number,
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depLabel ?? '')) return '';
  const from = launchUtcMs ?? Date.parse(depLabel!);
  return new Date(from + metDays * 86_400_000).toISOString().slice(0, 10);
}
