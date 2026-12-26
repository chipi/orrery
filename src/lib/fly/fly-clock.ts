import { pointToScrubber, scrubberToPoint, type JourneyTimeline } from '$lib/orbital/ascent-clock';
import {
  terminalStartTime,
  unwarpDescentTime,
  warpDescentTime,
} from '$lib/orbital/descent-timewarp';
import { buildActivityClock } from './activity-clock';
import { biasJumpToIconicMoment, type FlightEventLite } from '$lib/orbital/jump-to-met-bias';
import { CINEMATIC_TIMINGS, type CinematicBeatState } from '$lib/fly-cinematic-beats';
import type { AscentSummary } from '$lib/physics/ascent/ascent-physics';
import type { DescentSummary } from '$lib/physics/descent/descent-physics';

/**
 * `/fly` master clock + scrubber helpers (RFC-034 §4 · §11 · §12), lifted out of
 * routes/fly/+page.svelte. Plain functions over plain data — the page keeps the
 * `$state`/`$derived` and passes values in; `jumpToMet` takes an explicit
 * context (getters/setters for the page's reassigned state).
 */

/** The capture-burn window straddling arrival, days (the orbit-insertion beat). */
export const OI_WINDOW_DAYS = 5;
/** The same window on a few-day cislunar flight (lunar orbit insertion), where five days
 *  would light the burn for half the trip. */
export const OI_WINDOW_DAYS_CISLUNAR = 1;

/**
 * Orbit-insertion callout window (callers gate on the mission being an orbiter):
 * outside the launch/descent acts, from `windowDays` before arrival to a day after.
 */
export function isOrbitInsertionBeatActive(args: {
  showLaunch: boolean;
  showDescent: boolean;
  simDay: number;
  arrDay: number;
  windowDays?: number;
}): boolean {
  return (
    !args.showLaunch &&
    !args.showDescent &&
    args.simDay >= args.arrDay - (args.windowDays ?? OI_WINDOW_DAYS) &&
    args.simDay <= args.arrDay + 1
  );
}

/** Burn firing — the last half of the window into arrival (the retro burn). The burn
 *  ends at capture: from arrival on the spacecraft is in orbit, not still burning. */
export function isOrbitInsertionFiring(args: {
  simDay: number;
  arrDay: number;
  windowDays?: number;
}): boolean {
  return (
    args.simDay >= args.arrDay - (args.windowDays ?? OI_WINDOW_DAYS) / 2 &&
    args.simDay < args.arrDay
  );
}

/** Where the orbit-insertion beat stands: closing in, burning, or captured into orbit. */
export function orbitInsertionStage(args: {
  simDay: number;
  arrDay: number;
  windowDays?: number;
}): 'approach' | 'burn' | 'captured' {
  if (args.simDay >= args.arrDay) return 'captured';
  return isOrbitInsertionFiring(args) ? 'burn' : 'approach';
}

/**
 * Compressive coast-band width (RFC-034 §13): shrink the ascent fraction with
 * log(coast hours) so the coast band widens with real duration (~0.71 for one
 * orbit → ~0.80 for months), bounded so the launch stays scrubbable.
 * Interplanetary missions keep the default 0.15.
 */
export function coastAscentFraction(earthCoast: boolean, coastDurationDays: number): number {
  return earthCoast
    ? Math.max(0.1, Math.min(0.2, 0.2 - 0.03 * Math.log10(Math.max(1, coastDurationDays * 24))))
    : 0.15;
}

/**
 * Raw-scrubber times of the ascent separation beats (staging, fairing, spacecraft
 * separation) — already in the launch clock's base. The play-clock eases into slow-mo at
 * each. The spacecraft separates at SECO, or at `payloadSepT` (the injection burn's end)
 * when it rides the upper stage through injection.
 */
export function launchSeparationTimes(
  summary: AscentSummary | null,
  payloadSepT?: number,
  payloadInBay = false,
): number[] {
  if (!summary) return [];
  const times = summary.events
    .filter((e) => e.type === 'staging' || e.type === 'fairing_jettison')
    .map((e) => e.t);
  if (payloadInBay) return times;
  const seco = summary.events.find((e) => e.type === 'seco')?.t;
  const sep = payloadSepT ?? seco;
  return sep != null ? [...times, sep] : times;
}

export const DESCENT_SEP_BEATS = new Set([
  'entry_flip',
  'parachute_deploy',
  'heatshield_sep',
  'backshell_sep',
  'skycrane_lower',
  'skycrane_flyaway',
  'retro_ignition',
  'airbag_deploy',
  'bridle_lower',
  'bridle_cut',
  'touchdown',
  'petals_open',
  'leg_deploy',
  'terrain_nav',
  'hover',
  'arrays_open',
  'capsule_inverted',
]);

/**
 * Descent separation beats in raw-scrubber time. Event times are in *trajectory*
 * time, so they are unwarped to align with where the sep actually renders (the
 * descent scene warps its sample clock — descent-timewarp.ts).
 */
export function descentSeparationTimes(summary: DescentSummary | null): number[] {
  if (!summary) return [];
  const dur = summary.totalDurationS;
  const tB = terminalStartTime(summary.states, dur, summary.events);
  return summary.events
    .filter((e) => DESCENT_SEP_BEATS.has(e.type))
    .map((e) => unwarpDescentTime(e.t, dur, tB));
}

/** A play clock: advances its act's clock by `wallDt` real seconds at the user's speed (F8). */
export interface PlayClock {
  advance(t: number, wallDt: number, speed: number): number;
  /** The act's band of the master bar laid out by watching time at the default pill (F8 phase 2,
   *  W6 2026-11-25), so the playhead moves evenly while the clock runs fast and slow. */
  layout: ScrubLayout;
}

/** A monotone map between an act's clock and its position on the bar, in wall seconds. */
export interface ScrubLayout {
  /** Wall seconds the whole act takes at the default pill. */
  total: number;
  toBar(t: number): number;
  fromBar(w: number): number;
}

const LAYOUT_SAMPLES = 2000;

/** Tabulate `wall(0, t)` over [0, dur] and interpolate both ways. */
export function wallTimeLayout(dur: number, wall: (a: number, b: number) => number): ScrubLayout {
  const n = LAYOUT_SAMPLES;
  const ts = new Float64Array(n + 1);
  const ws = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) {
    ts[i] = (dur * i) / n;
    ws[i] = ws[i - 1] + Math.max(0, wall(ts[i - 1], ts[i]));
  }
  const total = ws[n];
  if (!(dur > 0) || !(total > 0)) return { total: dur, toBar: (t) => t, fromBar: (w) => w };
  const interp = (xs: Float64Array, ys: Float64Array, x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n]) return ys[n];
    let lo = 0;
    let hi = n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const seg = xs[hi] - xs[lo];
    return ys[lo] + (seg > 0 ? ((ys[hi] - ys[lo]) * (x - xs[lo])) / seg : 0);
  };
  return { total, toBar: (t) => interp(ts, ws, t), fromBar: (w) => interp(ws, ts, w) };
}

/** The launch pill the bar's ascent band is laid out at (ASCENT_SPEED_MULTIPLIERS' default). */
const DEFAULT_LAUNCH_SPEED = 5;

/** The launch act's activity clock over mission time (`launchT`): the liftoff and the first
 *  stage at the pill speed, the upper-stage burns and coasts up to 30× that, the separations
 *  in slow motion. */
export function launchPlayClock(
  summary: AscentSummary | null,
  sepTimes: readonly number[],
  durationS?: number,
  /** A liftoff beat (flight-beats.ts): the first seconds off the pad play at 1×. */
  realTimeUntilS = 0,
): PlayClock | null {
  if (!summary || summary.states.length < 2) return null;
  const c = buildActivityClock(
    summary.states.map((st) => ({ t: st.t, altM: st.altKm * 1000, speedMs: st.speedKms * 1000 })),
    sepTimes,
  );
  const dur = durationS ?? summary.states[summary.states.length - 1].t;
  const R = realTimeUntilS;
  return {
    advance: (t, dt, sp) => {
      if (t < 0 || t >= R) return c.advance(t, dt, sp);
      const end = t + dt;
      return end <= R ? end : c.advance(R, end - R, sp);
    },
    layout: wallTimeLayout(dur, (a, b) => {
      const lo = Math.max(a, 0);
      const hi = Math.min(b, R);
      if (hi <= lo) return c.wallSeconds(a, b, DEFAULT_LAUNCH_SPEED);
      return (
        c.wallSeconds(a, b, DEFAULT_LAUNCH_SPEED) -
        c.wallSeconds(lo, hi, DEFAULT_LAUNCH_SPEED) +
        (hi - lo)
      );
    }),
  };
}

/** An Earth entry at the default descent pill (3×) plays in at most this many real seconds: the
 *  operator kept the old fixed-length entry (2026-11-25), the activity clock alone runs 60–140 s. */
export const EARTH_ENTRY_PLAY_CAP_S = 35;
const DEFAULT_DESCENT_SPEED = 3;

/** The descent act's activity clock. It runs on trajectory time and returns raw descent time
 *  (`descentT`, descent-timewarp.ts); its `layout` places that on the bar by watching time. An Earth entry is sped up evenly to fit `EARTH_ENTRY_PLAY_CAP_S`. */
export function descentPlayClock(summary: DescentSummary | null): PlayClock | null {
  if (!summary || summary.states.length < 2) return null;
  const dur = summary.totalDurationS;
  const tB = terminalStartTime(summary.states, dur, summary.events);
  const c = buildActivityClock(
    summary.states.map((st) => ({
      t: st.t,
      altM: st.altM,
      speedMs: st.velocityMs,
      loadG: st.decelG,
    })),
    summary.events.filter((e) => DESCENT_SEP_BEATS.has(e.type)).map((e) => e.t),
  );
  const wall = c.wallSeconds(
    warpDescentTime(0, dur, tB),
    warpDescentTime(dur, dur, tB),
    DEFAULT_DESCENT_SPEED,
  );
  const k = summary.body === 'earth' ? Math.max(1, wall / EARTH_ENTRY_PLAY_CAP_S) : 1;
  return {
    advance: (raw, dt, sp) =>
      Math.min(
        dur,
        unwarpDescentTime(c.advance(warpDescentTime(raw, dur, tB), dt, sp * k), dur, tB),
      ),
    layout: wallTimeLayout(dur, (a, b) =>
      c.wallSeconds(
        warpDescentTime(a, dur, tB),
        warpDescentTime(b, dur, tB),
        DEFAULT_DESCENT_SPEED * k,
      ),
    ),
  };
}

/** Where the live phase sits, as the inputs `masterScrubFraction` needs. */
export interface MasterScrubInputs {
  timeline: JourneyTimeline;
  live: 'ascent' | 'descent' | 'coast' | 'cruise' | 'arrival';
  /** The arrival act's progress 0..1 (live 'arrival'). */
  arrivalU?: number;
  /** Which arrival act is playing (Dawn has two). */
  arrivalAct?: number;
  launchT: number;
  descentT: number;
  /** Real ascent duration (the scrubber's ascent slice), seconds. */
  launchDurationS: number;
  /** Cruise duration, days: on-orbit time for an Earth-coast flight, else the transfer arc. */
  cruiseDays: number;
  coastMetDays: number;
  simDay: number;
  depDay: number;
}

/** The unified scrubber fraction ∈ [0,1] for the live phase. */
export function masterScrubFraction(i: MasterScrubInputs): number {
  switch (i.live) {
    case 'ascent':
      return pointToScrubber(
        { phase: 'ascent', ascentT: Math.max(0, i.launchT), cruiseMetDays: 0 },
        i.timeline,
      );
    case 'descent':
      return pointToScrubber(
        {
          phase: 'descent',
          ascentT: i.launchDurationS,
          cruiseMetDays: i.cruiseDays,
          descentT: Math.max(0, i.descentT),
        },
        i.timeline,
      );
    case 'arrival':
      return pointToScrubber(
        {
          phase: 'arrival',
          ascentT: i.launchDurationS,
          cruiseMetDays: i.cruiseDays,
          arrivalU: i.arrivalU ?? 0,
          arrivalAct: i.arrivalAct ?? 0,
        },
        i.timeline,
      );
    case 'coast':
      return pointToScrubber(
        { phase: 'cruise', ascentT: i.launchDurationS, cruiseMetDays: i.coastMetDays },
        i.timeline,
      );
    case 'cruise':
      return pointToScrubber(
        {
          phase: 'cruise',
          ascentT: i.launchDurationS,
          cruiseMetDays: Math.max(0, i.simDay - i.depDay),
        },
        i.timeline,
      );
  }
}

/**
 * A cruise MET (days) → its % position on the ACTIVE bar. On the unified bar
 * the cruise occupies `[seam, 1]`; on the cruise-only bar it is `[0, 1]`.
 */
export function cruiseTickPercent(metDays: number, arcTotalDays: number, seam: number): number {
  const frac = arcTotalDays > 0 ? metDays / arcTotalDays : 0;
  return Math.max(0, Math.min(100, (seam + (1 - seam) * frac) * 100));
}

/** What a scrub of the unified bar to fraction `u` should write back. */
export type MasterScrubTarget =
  | { phase: 'ascent'; launchT: number }
  | { phase: 'descent'; descentT: number }
  | { phase: 'arrival'; arrivalU: number; act: number }
  | { phase: 'coast'; coastMetDays: number }
  | { phase: 'cruise'; cruiseMetDays: number };

/**
 * Resolve a unified-bar scrub. The cruise band of a Tier-1 Earth-orbit flight
 * is the orbit-coast act, hence the `earthCoast` fork.
 */
export function masterScrubTarget(
  u: number,
  timeline: JourneyTimeline,
  earthCoast: boolean,
): MasterScrubTarget {
  const pt = scrubberToPoint(u, timeline);
  if (pt.phase === 'ascent') return { phase: 'ascent', launchT: pt.ascentT };
  if (pt.phase === 'descent') return { phase: 'descent', descentT: pt.descentT ?? 0 };
  if (pt.phase === 'arrival')
    return { phase: 'arrival', arrivalU: pt.arrivalU ?? 0, act: pt.arrivalAct ?? 0 };
  if (earthCoast) return { phase: 'coast', coastMetDays: pt.cruiseMetDays };
  return { phase: 'cruise', cruiseMetDays: pt.cruiseMetDays };
}

/** A jump/drag that crosses more than a mission year triggers the cinematic cut. */
export function isCinematicCutJump(previousSimDay: number, nextSimDay: number): boolean {
  return Math.abs(nextSimDay - previousSimDay) > CINEMATIC_TIMINGS.CUT_THRESHOLD_DAYS;
}

/**
 * The page state `jumpToMet` reads and writes. Getters/setters rather than
 * values because the page reassigns these `$state`s and module-level lets.
 */
export interface JumpToMetContext {
  getSimDay: () => number;
  setSimDay: (day: number) => void;
  getIsPlaying: () => boolean;
  setIsPlaying: (playing: boolean) => void;
  /** Mission departure day and the authored flight events (for the iconic-moment bias). */
  getMissionDepDay: () => number;
  getMissionFlightEvents: () => ReadonlyArray<FlightEventLite> | null | undefined;
  /** Wall-clock ms until which the camera converges fast on its sub-phase target. */
  setCamSnapUntil: (ms: number) => void;
  setLaunchDwellUntil: (ms: number) => void;
  getOpeningDurationMs: () => number;
  /** Re-arm the cinematic opening (opening clock, `enterOpening`, overlay opacities to 0). */
  restartOpening: () => void;
  cine: CinematicBeatState;
  /** Sensory cue fired on every jump. */
  cueSelect: () => void;
  now: () => number;
}

/**
 * #107 Step 6g — click-event-to-jump scrubber. Snaps `simDay` to (mission
 * depart day + the event's MET) and pauses the sim so the moment can be
 * examined. No animation, even outside reduced-motion.
 */
export function jumpToMet(ctx: JumpToMetContext, metDays: number): void {
  if (!Number.isFinite(metDays) || metDays < 0) return;
  ctx.cueSelect();
  const previousSimDay = ctx.getSimDay();
  // Bias the target onto the iconic-shot hold window when the jump lands on a
  // flyby / EDL event (see $lib/orbital/jump-to-met-bias).
  const landMet = biasJumpToIconicMoment(metDays, ctx.getMissionFlightEvents());
  ctx.setSimDay(ctx.getMissionDepDay() + landMet);
  if (ctx.getIsPlaying()) ctx.setIsPlaying(false);
  ctx.setCamSnapUntil(ctx.now() + 700);
  // Re-jumping to the same flyby would normally fail to re-arm peakHold because
  // the arming guard (peakHoldArmedForFlybyMet !== currentFrameFlybyMet) treats
  // the prior arm as still valid though peakHoldUntil has long expired. Clearing
  // the arm flag lets the next animate frame re-detect the window and re-fire
  // the freeze, so every timeline click yields the iconic hold.
  ctx.cine.peakHoldArmedForFlybyMet = null;
  ctx.cine.peakHoldUntil = 0;
  // A cruise hold or afterglow still running belongs to the moment left behind: it froze the sim
  // and hid the HUD at the event jumped to (review F11, Lucy at Eurybates).
  ctx.cine.cruiseHoldUntil = 0;
  ctx.cine.afterglowUntil = 0;
  // Jumping back to MET 0 (Launch) replays the cinematic opening (#86) and the
  // W3.3 pre-launch dwell; non-zero jumps want the snap the camSnapUntil
  // window already provides.
  if (metDays === 0) {
    ctx.restartOpening();
    // Hold sim until the opening fade-out completes + 300 ms settle so the
    // first animate frame doesn't fire under visible opening text.
    ctx.setLaunchDwellUntil(ctx.now() + ctx.getOpeningDurationMs() + 300);
    // W3.7 — re-arm the cruise hold so it fires again on the mission replay.
    ctx.cine.cruiseHoldFired = false;
  }
  // W3.6 — deliberate cut when the jump crosses > 1 mission year; the
  // fade-to-black overlay handles the visual cut.
  if (isCinematicCutJump(previousSimDay, ctx.getSimDay())) {
    ctx.cine.cutStartedAt = ctx.now();
  }
}
