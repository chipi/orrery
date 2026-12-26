/**
 * Multi-scale journey clock for the /fly launch act (RFC-034 §4 · epic
 * #412). The launch is ~600 s; the cruise is months. A single linear
 * clock makes the ascent invisible, so the scrubber is a PIECEWISE map:
 * the ascent act occupies a fixed fraction of the bar (seconds-dense),
 * the cruise occupies the rest (days-dense). One continuous drag from
 * pad to destination — RFC-034's core promise.
 *
 * Pure functions, no DOM: the render, the scrubber UI, and tests all
 * consume the same map.
 */

/** The time regimes on the journey timeline (RFC-034 §4 + §9). */
export type Phase = 'ascent' | 'cruise' | 'arrival' | 'descent';

/** Journey geometry: how long each act lasts + how the bar is split. */
export interface JourneyTimeline {
  /** Ascent duration, liftoff → orbit injection / handoff (seconds). */
  ascentDurationS: number;
  /** Cruise duration, injection → arrival (days). */
  cruiseDurationDays: number;
  /**
   * Fraction of the scrubber [0,1] the ascent act occupies. The 8-min
   * ascent is a rounding error in real time, so it gets a deliberate
   * slice of the bar to stay scrubbable. Default 0.15.
   */
  ascentScrubberFraction: number;
  /** Descent duration, entry interface → touchdown (seconds). 0 = no descent. */
  descentDurationS: number;
  /** Fraction of the scrubber [0,1] the descent act (the tail) occupies. The
   *  ~7-min EDL is dense in real time, so it gets a deliberate tail slice to
   *  stay scrubbable. 0 = the mission doesn't land (orbiter). Default 0. */
  descentScrubberFraction: number;
  /** Fraction of the scrubber the planet-centred arrival act occupies, between the cruise and the
   *  descent (RFC-044 step 6). 0 = no arrival act. */
  arrivalScrubberFraction: number;
  /** The arrival acts' cruise days, in order (RFC-044 decisions 16, 18): each plays from the
   *  sphere of influence to the end of its first orbit, the cruise band skips those days and the
   *  act's band (`arrivalScrubberFraction` wide) sits in the gap; an act that reaches the cruise's
   *  end is the tail band. Absent with a band: one act after the cruise. */
  arrivalActs?: { startDays: number; endDays: number }[];
  /** When set, the cruise band is even in log(1 + days / this), the pace an L2 cruise plays at
   *  (`l2PlayRateDaysPerS`), so the playhead crosses the band at one speed and the first days get
   *  their share instead of a sliver. Absent = linear in days. */
  cruisePaceDays?: number;
}

/** Share of the cruise band (0..1) at `days` into it: linear, or log-paced (`cruisePaceDays`). */
export function cruiseBandShare(days: number, tl: JourneyTimeline): number {
  const T = tl.cruiseDurationDays;
  if (T <= 0) return 1;
  const d = Math.min(T, Math.max(0, days));
  const P = tl.cruisePaceDays;
  return P && P > 0 ? Math.log1p(d / P) / Math.log1p(T / P) : d / T;
}

/** Inverse of {@link cruiseBandShare}: the cruise day at band share `f`. */
export function cruiseBandDays(f: number, tl: JourneyTimeline): number {
  const T = tl.cruiseDurationDays;
  const c = Math.min(1, Math.max(0, f));
  const P = tl.cruisePaceDays;
  return P && P > 0 ? P * Math.expm1(c * Math.log1p(T / P)) : c * T;
}

/** A resolved instant on the journey. */
export interface ClockPoint {
  phase: Phase;
  /** Seconds since liftoff (held at ascentDurationS through cruise + descent). */
  ascentT: number;
  /** Days since injection (0 at the seam, held at cruiseDurationDays in descent). */
  cruiseMetDays: number;
  /** Seconds since the entry interface (0/absent through ascent + cruise). Only
   *  the 'descent' phase carries a non-zero value. */
  descentT?: number;
  /** The arrival act's progress 0..1 (the 'arrival' phase only; its own warped clock). */
  arrivalU?: number;
  /** Which arrival act (the index into `arrivalActs`; Dawn has two). */
  arrivalAct?: number;
}

const DEFAULT_ASCENT_FRACTION = 0.15;

/** Build a timeline, clamping the act fractions to a sane range (ascent + descent < 1). */
export function makeTimeline(
  ascentDurationS: number,
  cruiseDurationDays: number,
  ascentScrubberFraction = DEFAULT_ASCENT_FRACTION,
  descentDurationS = 0,
  descentScrubberFraction = 0,
  cruisePaceDays?: number,
  opts: {
    arrivalScrubberFraction?: number;
    arrivalActs?: { startDays: number; endDays: number }[];
  } = {},
): JourneyTimeline {
  // A flight with no launch act (a /plan flight without a rocket) has no ascent slice.
  const fA = ascentDurationS > 0 ? Math.min(0.9, Math.max(0.01, ascentScrubberFraction)) : 0;
  // The descent tail can't overrun the cruise: cap so ascent + descent ≤ 0.95.
  const fD = descentDurationS > 0 ? Math.min(0.95 - fA, Math.max(0, descentScrubberFraction)) : 0;
  const acts = (opts.arrivalActs ?? []).filter((x) => x.startDays <= x.endDays);
  // Every act's band fits beside the ascent and descent slices.
  const fR = Math.min(
    (0.95 - fA - fD) / Math.max(1, acts.length),
    Math.max(0, opts.arrivalScrubberFraction ?? 0),
  );
  return {
    ascentDurationS: Math.max(0, ascentDurationS),
    cruiseDurationDays: Math.max(0, cruiseDurationDays),
    ascentScrubberFraction: fA,
    descentDurationS: Math.max(0, descentDurationS),
    descentScrubberFraction: Math.max(0, fD),
    arrivalScrubberFraction: Math.max(0, fR),
    ...(fR > 0 && acts.length ? { arrivalActs: acts } : {}),
    ...(cruisePaceDays && cruisePaceDays > 0 ? { cruisePaceDays } : {}),
  };
}

/** The bar's layout of the cruise and its arrival acts: each act's band start, the cruise days
 *  skipped before it, and the cruise band's width without the bands (`span`) over the days kept
 *  (`rest`). One act at the cruise's end is the tail band. */
function actLayout(tl: JourneyTimeline) {
  const fA = tl.ascentScrubberFraction;
  const fR = tl.arrivalScrubberFraction ?? 0;
  const T = tl.cruiseDurationDays;
  const descentStart = Math.max(fA, 1 - tl.descentScrubberFraction);
  const given = fR > 0 ? (tl.arrivalActs ?? [{ startDays: T, endDays: T }]) : [];
  const clipped = given.map((x) => {
    const s = Math.min(T, Math.max(0, x.startDays));
    return { s, e: Math.min(T, Math.max(s, x.endDays)) };
  });
  const skipped = clipped.reduce((n, x) => n + x.e - x.s, 0);
  const rest: JourneyTimeline = { ...tl, cruiseDurationDays: Math.max(0, T - skipped) };
  const span = Math.max(0, descentStart - fA - clipped.length * fR);
  let before = 0;
  const acts = clipped.map((x, k) => {
    const bStart = fA + cruiseBandShare(x.s - before, rest) * span + k * fR;
    const act = { ...x, before, bStart };
    before += x.e - x.s;
    return act;
  });
  return { fA, fR, T, descentStart, acts, skipped, rest, span };
}

/** Map a scrubber position u∈[0,1] to a resolved journey instant. */
export function scrubberToPoint(u: number, tl: JourneyTimeline): ClockPoint {
  const c = Math.min(1, Math.max(0, u));
  const fD = tl.descentScrubberFraction;
  const L = actLayout(tl);
  const at = { ascentT: tl.ascentDurationS, descentT: 0 };
  if (L.fA > 0 && c <= L.fA)
    return {
      phase: 'ascent',
      ascentT: (c / L.fA) * tl.ascentDurationS,
      cruiseMetDays: 0,
      descentT: 0,
    };
  if (fD > 0 && c > L.descentStart) {
    const f = (c - L.descentStart) / fD;
    return {
      phase: 'descent',
      ascentT: tl.ascentDurationS,
      cruiseMetDays: L.T,
      descentT: f * tl.descentDurationS,
    };
  }
  const cruiseAt = (k: number, before: number) => {
    const f = L.span > 0 ? (c - L.fA - k * L.fR) / L.span : 1;
    return { phase: 'cruise' as const, ...at, cruiseMetDays: cruiseBandDays(f, L.rest) + before };
  };
  for (const [k, a] of L.acts.entries()) {
    if (c < a.bStart) return cruiseAt(k, a.before);
    // The band's far edge is the cruise resuming, where a mid-film act hands back; a tail act
    // (nothing after it) keeps its edge.
    const tail = k === L.acts.length - 1 && a.e >= L.T;
    if (c < a.bStart + L.fR || tail)
      return {
        phase: 'arrival',
        ...at,
        cruiseMetDays: a.s,
        arrivalU: Math.min(1, (c - a.bStart) / L.fR),
        arrivalAct: k,
      };
  }
  return cruiseAt(L.acts.length, L.skipped);
}

/** Inverse of {@link scrubberToPoint}: a resolved instant back to u∈[0,1]. */
export function pointToScrubber(p: ClockPoint, tl: JourneyTimeline): number {
  const fD = tl.descentScrubberFraction;
  const L = actLayout(tl);
  if (p.phase === 'ascent') {
    const f = tl.ascentDurationS > 0 ? p.ascentT / tl.ascentDurationS : 1;
    return Math.min(L.fA, Math.max(0, f * L.fA));
  }
  if (p.phase === 'descent') {
    const f = tl.descentDurationS > 0 ? (p.descentT ?? 0) / tl.descentDurationS : 1;
    return Math.min(1, Math.max(L.descentStart, L.descentStart + f * fD));
  }
  if (p.phase === 'arrival') {
    const a = L.acts[Math.min(L.acts.length - 1, Math.max(0, p.arrivalAct ?? 0))];
    if (!a) return L.descentStart;
    return Math.min(L.descentStart, a.bStart + Math.max(0, Math.min(1, p.arrivalU ?? 0)) * L.fR);
  }
  const d = p.cruiseMetDays;
  let floor = L.fA;
  for (const [k, a] of L.acts.entries()) {
    if (d <= a.s)
      return Math.max(floor, L.fA + cruiseBandShare(d - a.before, L.rest) * L.span + k * L.fR);
    // A day inside an act's span (an event the act plays, JOI) sits across its band in order.
    if (d < a.e) return a.bStart + ((d - a.s) / (a.e - a.s)) * L.fR;
    floor = a.bStart + L.fR;
  }
  return Math.min(
    L.descentStart,
    Math.max(floor, L.fA + L.acts.length * L.fR + cruiseBandShare(d - L.skipped, L.rest) * L.span),
  );
}

/** The speed regime across the three acts. `descentSpeedMult` defaults to the
 *  ascent multiplier when omitted (both are real-time multiples). */
export interface SpeedRegime {
  ascentSpeedMult: number;
  cruiseDaysPerSec: number;
  descentSpeedMult?: number;
}

/**
 * Advance the clock by `wallDtS` wall-clock seconds under the active speed
 * regime, crossing the ascent→cruise and cruise→descent seams if a step
 * overruns an act. Ascent + descent advance in real seconds × their
 * multiplier; cruise advances in `cruiseDaysPerSec` days per wall-second. Time
 * left after a seam is applied under the next act's regime, so a fast
 * play-through stays continuous instead of stalling at a boundary.
 */
export function advanceClock(
  p: ClockPoint,
  wallDtS: number,
  regime: SpeedRegime,
  tl: JourneyTimeline,
): ClockPoint {
  if (wallDtS <= 0) return p;
  const descentMult = regime.descentSpeedMult ?? regime.ascentSpeedMult;
  const hasDescent = tl.descentScrubberFraction > 0 && tl.descentDurationS > 0;

  if (p.phase === 'ascent') {
    const nextT = p.ascentT + wallDtS * regime.ascentSpeedMult;
    if (nextT < tl.ascentDurationS) {
      return { phase: 'ascent', ascentT: nextT, cruiseMetDays: 0, descentT: 0 };
    }
    // Crossed the seam — spend the remainder at cruise speed.
    const overshootS = (nextT - tl.ascentDurationS) / Math.max(1e-9, regime.ascentSpeedMult);
    return {
      phase: 'cruise',
      ascentT: tl.ascentDurationS,
      cruiseMetDays: Math.min(tl.cruiseDurationDays, overshootS * regime.cruiseDaysPerSec),
      descentT: 0,
    };
  }

  if (p.phase === 'cruise') {
    const nextDays = p.cruiseMetDays + wallDtS * regime.cruiseDaysPerSec;
    if (!hasDescent || nextDays < tl.cruiseDurationDays) {
      return {
        phase: 'cruise',
        ascentT: tl.ascentDurationS,
        cruiseMetDays: Math.min(tl.cruiseDurationDays, nextDays),
        descentT: 0,
      };
    }
    // Crossed into descent — spend the remainder at descent speed.
    const overshootS = (nextDays - tl.cruiseDurationDays) / Math.max(1e-9, regime.cruiseDaysPerSec);
    return {
      phase: 'descent',
      ascentT: tl.ascentDurationS,
      cruiseMetDays: tl.cruiseDurationDays,
      descentT: Math.min(tl.descentDurationS, overshootS * descentMult),
    };
  }

  // Descent.
  const nextT = Math.min(tl.descentDurationS, (p.descentT ?? 0) + wallDtS * descentMult);
  return {
    phase: 'descent',
    ascentT: tl.ascentDurationS,
    cruiseMetDays: tl.cruiseDurationDays,
    descentT: nextT,
  };
}

// ─── Readouts ───────────────────────────────────────────────────────

/** Format an ascent time as `T+MM:SS` (or `T-MM:SS` for a pre-liftoff hold). */
export function formatAscentClock(ascentT: number): string {
  const sign = ascentT < 0 ? '-' : '+';
  const abs = Math.abs(ascentT);
  const mm = Math.floor(abs / 60);
  const ss = Math.floor(abs % 60);
  return `T${sign}${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** Format cruise elapsed days as `T+NNNd`. */
export function formatCruiseClock(cruiseMetDays: number): string {
  return `T+${Math.floor(cruiseMetDays)}d`;
}

/**
 * Absolute calendar date (YYYY-MM-DD, UTC) at a cruise offset from a
 * departure date. Returns null for an unparseable departure date.
 */
export function cruiseDate(departureDate: string, cruiseMetDays: number): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(departureDate);
  if (!m) return null;
  const [, y, mo, d] = m;
  const base = Date.UTC(Number(y), Number(mo) - 1, Number(d));
  if (Number.isNaN(base)) return null;
  const at = new Date(base + Math.floor(cruiseMetDays) * 86_400_000);
  return at.toISOString().slice(0, 10);
}

/** Format a descent time as `E+MM:SS` (from the entry interface). */
export function formatDescentClock(descentT: number): string {
  const abs = Math.max(0, descentT);
  const hh = Math.floor(abs / 3600);
  const mm = Math.floor((abs % 3600) / 60);
  const ss = Math.floor(abs % 60);
  const ms = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  // Hours only once a landed beat's real time is past one (Yutu rolled off 7 h after touchdown).
  return hh > 0 ? `E+${hh}:${ms}` : `E+${ms}`;
}

/** Phase-dispatched readout: `T+MM:SS` ascent, `T+NNNd` cruise, `E+MM:SS` descent. */
export function formatClock(p: ClockPoint): string {
  if (p.phase === 'ascent') return formatAscentClock(p.ascentT);
  if (p.phase === 'descent') return formatDescentClock(p.descentT ?? 0);
  return formatCruiseClock(p.cruiseMetDays);
}

// ─── Speed regimes ──────────────────────────────────────────────────

/** Real-time-multiple speed pills for the seconds-dense ascent window. */
export const ASCENT_SPEED_MULTIPLIERS = [1, 5, 20] as const;

/** Days-per-second speed pills for the days-dense cruise (matches /explore #351). */
export const CRUISE_DAYS_PER_SEC = [1, 10, 100] as const;

/** Real-time-multiple speed pills for the seconds-dense descent (EDL) window. */
export const DESCENT_SPEED_MULTIPLIERS = [1, 3, 10] as const;

/** The default speed regime — the gentlest pill of each act. (The `phase` arg
 *  is retained for API stability; the default regime is now phase-independent.) */
export function defaultRegimeFor(_phase: Phase): SpeedRegime {
  return {
    ascentSpeedMult: ASCENT_SPEED_MULTIPLIERS[0],
    cruiseDaysPerSec: CRUISE_DAYS_PER_SEC[0],
    descentSpeedMult: DESCENT_SPEED_MULTIPLIERS[0],
  };
}
