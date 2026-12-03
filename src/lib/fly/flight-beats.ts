/**
 * Signature beats (ADR-101): the one real moment of a flight the film stops for. The camera takes
 * the beat's view, the clock eases down so a few minutes of the flight play over a few seconds of
 * screen, and the mission's own event (its label and note, already translated) is the caption.
 *
 * A beat is staged only where a source says what happened and when; `source` names it.
 */

/** What the camera shows. `window_sunrise` (an Earth-orbit coast): from the capsule window, the
 *  craft's first orbital dawn breaking on the horizon ahead, with what the crew saw outside.
 *  `whole_earth` (a cislunar flight): from the craft, the whole Earth through the crew's lens.
 *  `periscope` (an Earth-orbit coast): through the capsule's periscope, down at the ground the
 *  pilot named, the Earth turned to its real place under the craft (`ground`). */
export type BeatView = 'window_sunrise' | 'whole_earth' | 'periscope';

/** Where the craft was at the beat and what the view looks at, for a view tied to the map. */
export interface BeatGround {
  /** The ground under the craft and its heading (deg clockwise from north). */
  latDeg: number;
  lonDeg: number;
  headingDeg: number;
  altKm: number;
  /** The ground the view centres on. */
  lookLatDeg: number;
  lookLonDeg: number;
  /** The beat's instant (UTC ms), for the Sun. */
  utcMs: number;
}

/** Something seen outside in the beat's view. `fireflies`: Glenn's luminous particles. */
export type BeatSight = 'fireflies';

export interface FlightBeat {
  /** Mission elapsed seconds of the moment (from liftoff, as the source gives it). */
  metS: number;
  /** Mission elapsed seconds of orbit insertion, where an Earth-orbit coast's clock starts. */
  insertMetS?: number;
  /** The crew's lens (mm, on the Hasselblad's 56 mm frame) for a view through it. */
  lensMm?: number;
  /** A `whole_earth` view the source says was taken with the Sun behind the crew: a full Earth. */
  fullEarth?: boolean;
  view: BeatView;
  sight?: BeatSight;
  ground?: BeatGround;
  /** Flight seconds the beat spans, and the screen seconds they play over. */
  spanS: number;
  wallS: number;
  /** Index of the mission event this beat stages (its caption), in the mission's event list; -1
   *  for none. */
  event: number;
  source: string;
}

export const FLIGHT_BEATS: Readonly<Record<string, readonly FlightBeat[]>> = {
  'freedom-7': [
    {
      metS: 4 * 60 + 1,
      // Tower and capsule separation at 00:02:32 (Swenson, Grimwood and Alexander, This New Ocean,
      // NASA SP-4201, ch. 11), where the coast's clock starts.
      insertMetS: 2 * 60 + 32,
      view: 'periscope',
      spanS: 90,
      wallS: 12,
      event: 1,
      // On the range line from LC-5 (28.44 N, 80.57 W) to the splashdown (27.23 N, 75.88 W),
      // azimuth 106 deg: about 200 km down it at 00:04:01, near the 187 km apogee. The sources give
      // the two ends, not this point, so it is an estimate; the view looks back to Lake
      // Okeechobee, which Shepard named twenty seconds later.
      ground: {
        latDeg: 27.94,
        lonDeg: -78.61,
        headingDeg: 106,
        altKm: 185,
        lookLatDeg: 26.95,
        lookLonDeg: -80.8,
        utcMs: Date.UTC(1961, 4, 5, 14, 34, 13) + 241_000,
      },
      source:
        'Freedom 7 air-to-ground transcript (Spacelog, mercury3.spacelog.org): 00:00:04:01 Shepard, "On the periscope. What a beautiful view"; 00:00:04:06 "Cloud cover over Florida. 3 to 4 tenths near the eastern coast. Obscures up to Hatteras"; 00:00:04:21 "I can see Okeechobee. Identify Andros Island. Identify the Reefs"',
    },
  ],
  'friendship-7': [
    {
      metS: 1 * 3600 + 15 * 60 + 24,
      // Sustainer cut-off and insertion at 00:05:01 (NASA SP-6, Results of the First United States
      // Manned Orbital Space Flight, 1962).
      insertMetS: 5 * 60 + 1,
      view: 'window_sunrise',
      sight: 'fireflies',
      spanS: 240,
      wallS: 10,
      event: 2,
      source:
        'Friendship 7 air-to-ground transcript (Spacelog, mercury6.spacelog.org), 01:15:24 GET, at his first orbital sunrise: "I am in a big mass of some very small particles, that are brilliantly lit up like they\'re luminescent. I never saw anything like it." Later: "They\'re very slow; they\'re not going away from me more than maybe 3 or 4 miles per hour."',
    },
  ],
  apollo17: [
    {
      metS: 5 * 3600 + 6 * 60 + 24,
      view: 'whole_earth',
      lensMm: 80,
      fullEarth: true,
      spanS: 240,
      wallS: 9,
      event: -1,
      source:
        'Apollo 17 Flight Journal, day 1 (apollojournals.org): the Blue Marble frames AS17-148-22725 to 22728 (22727 the definitive one), taken with an 80 mm Hasselblad lens about 29,400 km out, lie between the transcript lines at 005:06:24 and 005:08:38 GET; the exposure itself is not timed. The Earth is full (Cernan, 005:21:27: "as 100 per cent full Earth as we\'ll ever see"), so the Sun stood behind the crew',
    },
  ],
};

/** A Hasselblad lens's field across the 56 mm frame (deg). */
export function lensFovDeg(mm: number): number {
  return (2 * Math.atan(28 / mm) * 180) / Math.PI;
}

/** The beat of a `view` whose span holds mission time `metS`, or null. */
export function beatInView(id: string, view: BeatView, metS: number): FlightBeat | null {
  return beatAt(
    flightBeats(id).filter((b) => b.view === view),
    metS,
  );
}

export function flightBeats(id: string): readonly FlightBeat[] {
  return FLIGHT_BEATS[id] ?? [];
}

/** The beat's span in flight seconds: a third before the moment, the rest after it. */
export function beatSpan(b: FlightBeat): { from: number; to: number } {
  return { from: b.metS - b.spanS / 3, to: b.metS + (b.spanS * 2) / 3 };
}

/** The beat whose span holds `metS`, or null. */
export function beatAt(beats: readonly FlightBeat[], metS: number): FlightBeat | null {
  for (const b of beats) {
    const { from, to } = beatSpan(b);
    if (metS >= from && metS <= to) return b;
  }
  return null;
}

/**
 * The clock rate at `x` for a window [from, to] that must play over `wallS` screen seconds: the
 * given rate away from it, the window's rate inside it, eased between over `ramp` (in the same
 * units as `x`) on a log scale, so the slow-down reads as the film leaning in, not a stop. A rate
 * already slower than the window's is kept.
 */
export function easeRateToWindow(
  x: number,
  from: number,
  to: number,
  wallS: number,
  ramp: number,
  rate: number,
): number {
  const slow = Math.min(rate, (to - from) / wallS);
  let t: number;
  if (x >= from && x <= to) t = 1;
  else if (x < from) t = 1 - (from - x) / ramp;
  else t = 1 - (x - to) / ramp;
  t = Math.max(0, Math.min(1, t));
  const s = t * t * (3 - 2 * t);
  return Math.exp(Math.log(rate) + (Math.log(slow) - Math.log(rate)) * s);
}

/** The coast clock rate (flight seconds per screen second) with every beat's slow-down applied;
 *  the ramp either side is four beat spans, so a coast playing at hundreds of times real time
 *  leans in over a couple of seconds, not a jolt. */
export function beatRate(beats: readonly FlightBeat[], metS: number, rate: number): number {
  let r = rate;
  for (const b of beats) {
    const { from, to } = beatSpan(b);
    r = Math.min(r, easeRateToWindow(metS, from, to, b.wallS, b.spanS * 4, rate));
  }
  return r;
}

/** The mission time one frame of `dtS` screen seconds later, at the beat-eased rate. A step never
 *  carries the clock over a beat's start: at hundreds of times real time one frame can be longer
 *  than the whole ease-in, and the beat would be skipped. */
export function beatStep(
  beats: readonly FlightBeat[],
  metS: number,
  rate: number,
  dtS: number,
): number {
  let next = metS + dtS * beatRate(beats, metS, rate);
  for (const b of beats) next = stopAtWindow(metS, next, beatSpan(b).from, 0.5);
  return next;
}

/** A clock step from `x` to `next` that would cross a window's start `from` stops on it. Within
 *  `tol` short counts as there: the clock round-trips through days and lands a hair under
 *  `from`, and stopping it again would hold it there. */
export function stopAtWindow(x: number, next: number, from: number, tol: number): number {
  return x < from - tol && next > from ? from : next;
}

/** A beat as fractions of a coast of `coastS` seconds that starts at orbit insertion. */
export function beatCoastFractions(
  b: FlightBeat,
  coastS: number,
): { fromF: number; atF: number; toF: number } {
  const { from, to } = beatSpan(b);
  const f = (met: number) => (met - (b.insertMetS ?? 0)) / coastS;
  return { fromF: f(from), atF: f(b.metS), toF: f(to) };
}
