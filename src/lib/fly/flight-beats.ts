/**
 * Signature beats (ADR-101): the one real moment of a flight the film stops for. The camera takes
 * the beat's view, the clock eases down so a few minutes of the flight play over a few seconds of
 * screen, and the mission's own event (its label and note, already translated) is the caption.
 *
 * A beat is staged only where a source says what happened and when; `source` names it.
 */

import { FLYBY_SLOWMO_FROM_DAYS, FLYBY_SLOWMO_TO_DAYS } from '$lib/orbital/flyby-shot-schedule';

/** What the camera shows. `window_sunrise` (an Earth-orbit coast): from the capsule window, the
 *  craft's first orbital dawn breaking on the horizon ahead, with what the crew saw outside.
 *  `whole_earth` (a cislunar flight): from the craft, the whole Earth through the crew's lens.
 *  `caption` (an Earth-orbit coast): the coast's own shots hold; the clock slows and the caption
 *  tells the moment.
 *  `landed` (a landing): the caption plays over the hold on the landed craft.
 *  `liftoff` (a launch): the caption plays over the first `spanS` seconds off the pad.
 *  `craft_beam` (an Earth-orbit coast): close off the craft's beam, what it had out for the
 *  moment across the frame (Voskhod 2's airlock); the caption tells the moment.
 *  `flyby` (an interplanetary cruise): a gravity assist or orbit insertion; the flyby's own shots
 *  and slow passage hold, and the caption tells the moment over the passage. `spanS` and `wallS`
 *  are 0: the flyby slow-motion already sets the clock.
 *  `milestone` (an interplanetary cruise): a moment far from any body (Voyager 1's Pale Blue Dot);
 *  the cruise shot holds, the clock eases to `spanS` over `wallS`, and the caption tells it.
 *  `separation` (a launch): the spacecraft leaving its upper stage, seen from the stage's own
 *  camera; the launch holds `spanS` seconds past the separation at `metS` and the caption tells
 *  it (Webb, filmed by the Ariane 5's onboard camera).
 *  `craft_close` (an L2 cruise): close on the craft through a step of its own unfolding, on the
 *  step's real hours; a step with an event captions its end.
 *
 *  Every beat on /fly's own page is a clean frame: the HUD and the site nav clear while it plays
 *  (operator, 2026-12-04: "when we have a beat or hero zone, we change the mode and hide all we
 *  don't need").
 */
export type BeatView =
  | 'window_sunrise'
  | 'whole_earth'
  | 'caption'
  | 'landed'
  | 'liftoff'
  | 'craft_beam'
  | 'flyby'
  | 'milestone'
  | 'separation'
  | 'craft_close';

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
  /** A `milestone` that cuts, after `NARROW_ANGLE_CUT` of its span, to the craft's own camera
   *  looking back at Earth: its field of view (degrees). Voyager 1's narrow-angle camera took the
   *  Pale Blue Dot (plan of 2026-12-03: "cuts to the narrow-angle camera's view"). */
  narrowAngleFovDeg?: number;
  /** Flight seconds the beat spans, and the screen seconds they play over. */
  spanS: number;
  wallS: number;
  /** Index of the mission event this beat stages (its caption), in the mission's event list; -1
   *  for none. */
  event: number;
  /** The MET (days) the mission's event list logs the moment at, when it rounds it away from
   *  `metS` (Chang'e 3's landing at day 13, Yutu's roll-off at day 14): the caption is found there. */
  eventMetDays?: number;
  source: string;
}

export const FLIGHT_BEATS: Readonly<Record<string, readonly FlightBeat[]>> = {
  // Four beats of an eight-year cruise (runbook rule 3): the one Earth assist, the deep Venus pass
  // that set up Mercury, the first look at Mercury, and the capture. The other five flybys run fast.
  // Five moments of a 49-year flight (plan of 2026-12-03): Jupiter, Titan then Saturn, the Pale
  // Blue Dot, the heliopause, one light-day. Between them the cruise runs fast (cruise-pace.ts).
  'voyager-1': [
    {
      metS: 546.5035 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 1,
      source:
        'NASA/JPL (https://science.nasa.gov/mission/voyager/voyager-1/): Jupiter closest approach 1979-03-05, 348,890 km from the centre',
    },
    {
      metS: 1164.237 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 2,
      source:
        'NASA/JPL (https://science.nasa.gov/mission/voyager/voyager-1/): Titan 1980-11-12 05:41 UT at 6,490 km from the centre, 18 hours before Saturn',
    },
    {
      metS: 1164.99 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 3,
      source:
        'NASA/JPL (https://science.nasa.gov/mission/voyager/voyager-1/): Saturn closest approach 1980-11-12, 124,000 km above the cloud tops',
    },
    {
      metS: 4545 * 86_400,
      view: 'milestone',
      // PDS Rings Node (https://pds-rings.seti.org/voyager/iss/instrument.html): narrow-angle
      // camera, 1500 mm, field of view 0.42 degrees.
      narrowAngleFovDeg: 0.42,
      spanS: 40 * 86_400,
      wallS: 8,
      event: 4,
      source:
        'NASA PIA00452 (https://science.nasa.gov/photojournal/solar-system-portrait-earth-as-pale-blue-dot): 1990-02-14, about 6 billion km, 32 degrees above the ecliptic',
    },
    {
      metS: 12773 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 5,
      source:
        'NASA/JPL (https://www.jpl.nasa.gov/news/how-do-we-know-when-voyager-reaches-interstellar-space/): heliopause 2012-08-25 at about 121 AU',
    },
    {
      metS: 17971.428 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 6,
      source:
        'NASA (https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/): one light-day from Earth 2026-11-18 10:16 UTC',
    },
  ],
  bepicolombo: [
    {
      metS: 538 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 1,
      source:
        'ESA (https://www.esa.int/Science_Exploration/Space_Science/BepiColombo): Earth flyby 2020-04-10, closest approach 12,700 km',
    },
    {
      metS: 1025 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 3,
      source:
        'ESA; JAXA ISAS (https://cosmos.isas.jaxa.jp/bepicolombo-grazes-venus-in-a-second-swing-by-at-an-altitude-of-just-550-km/): second Venus flyby 2021-08-10 at 552 km',
    },
    {
      metS: 1077 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 4,
      source:
        'ESA (https://www.esa.int/Science_Exploration/Space_Science/BepiColombo): first Mercury flyby 2021-10-01, 23:34 UTC, 199 km',
    },
    {
      metS: 2954 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 10,
      source:
        'ESA, Latest updates: BepiColombo\'s arrival at Mercury (https://www.esa.int/Science_Exploration/Space_Science/BepiColombo/Latest_updates_BepiColombo_s_arrival_at_Mercury): "On 21 November, starting at 18:24 UTC, BepiColombo entered orbit around Mercury". Science review 2026-12-03',
    },
  ],
  'vostok-1': [
    {
      metS: 0,
      view: 'liftoff',
      spanS: 30,
      wallS: 0,
      event: 0,
      source:
        'Vostok 1 (Wikipedia; First Orbit, firstorbit.org): Gagarin\'s recorded cry at liftoff, 06:07 UTC on 12 April 1961, "Poyekhali!" (Let\'s go!). Science review 2026-12-03: no primary transcript found that carries the line (the Spacelog Vostok 1 log has only the countdown at 00:00:00); the onboard recording is the source, not an air-to-ground transcript',
    },
  ],
  'freedom-7': [
    {
      metS: 4 * 60 + 1,
      // Tower and capsule separation at 00:02:32 (Swenson, Grimwood and Alexander, This New Ocean,
      // NASA SP-4201, ch. 11), where the coast's clock starts.
      insertMetS: 2 * 60 + 32,
      view: 'caption',
      spanS: 90,
      wallS: 12,
      event: 1,
      source:
        'Freedom 7 air-to-ground transcript (Spacelog, mercury3.spacelog.org): 00:00:04:01 Shepard, "On the periscope. What a beautiful view"; 00:00:04:06 "Cloud cover over Florida. 3 to 4 tenths near the eastern coast. Obscures up to Hatteras"; 00:00:04:21 "I can see Okeechobee. Identify Andros Island. Identify the Reefs"',
    },
  ],
  'voskhod-2': [
    {
      metS: 3600 + 34 * 60 + 51,
      // Orbit insertion at Stage III separation, about 527 s after liftoff (Russian Space Web).
      insertMetS: 527,
      view: 'craft_beam',
      spanS: 180,
      wallS: 12,
      event: 2,
      source:
        'Russian Space Web, "Voskhod-2 launch": liftoff 10:00 Moscow Time (07:00 UTC) on 18 March 1965, orbit about 527 s later (137 x 498 km, about 65 deg); "Voskhod-2 EVA": Leonov 12 min 9 s outside, from about 11:30 Moscow Time (08:30 GMT). The exact 08:34:51 GMT (Wikipedia / FAI record) is not confirmed by a primary source (science review 2026-12-03)',
    },
  ],
  gemini8: [
    {
      metS: 6 * 3600 + 33 * 60 + 52,
      // SECO at 00:05:42; the Gemini's own forward burn stopped at 00:06:13 ("Burn stop", GT08_TEC
      // transcript p. 4), where the coast's clock starts.
      insertMetS: 6 * 60 + 13,
      view: 'caption',
      spanS: 180,
      wallS: 12,
      event: 1,
      source:
        'Gemini VIII voice transcription (NASA GT08_TEC, Wayback copy of jsc.nasa.gov): 06:32:21 Agena "about 2 feet out"; 06:33:52 Armstrong, "Flight, we are docked"',
    },
  ],
  'apollo-soyuz': [
    {
      metS: 159539,
      // Orbit insertion 9 min 56 s after liftoff (NASA SP-4029, Apollo 18-21 Earth orbit data).
      insertMetS: 596,
      view: 'caption',
      spanS: 180,
      wallS: 12,
      event: 1,
      source:
        'Russian Space Web, "Apollo and Soyuz dock in space"; NASA, "45 Years Ago: Historic Handshake in Space": docking 16:09:00 GMT on 17 July 1975, Apollo launched 19:50:01 GMT on 15 July (met derived)',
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
  apollo11: [
    {
      metS: 102 * 3600 + 45 * 60 + 58,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 3,
      source:
        'Apollo 11 Lunar Surface Journal, "The First Lunar Landing" (apollojournals.org/alsj/a11/a11.landing.html): contact light 102:45:40, engine stop, then Armstrong at 102:45:58, "Houston, Tranquility Base here. The Eagle has landed."',
    },
  ],
  // The landing, then Yutu down the ramp 7 h 24 min later: each a clean frame with its caption over
  // the landed act (board 12, approved 2026-12-04). Launch 2013-12-01 17:30 UTC.
  change3: [
    {
      metS: 12 * 86_400 + 19 * 3600 + 41 * 60 + 18,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 3,
      eventMetDays: 13,
      source:
        "Touchdown 13:11:18 GMT (Spaceflight Now, spaceflightnow.com/china/change3/131216rover); the 12-minute powered descent from 15 km and the hover at 100 m (Wikipedia, Chang'e 3; Planetary Society, 'Amazing Chang'e 3 descent'); launch 2013-12-01 17:30 UTC (Wikipedia; Planetary Society).",
    },
    {
      metS: 12 * 86_400 + 19 * 3600 + 41 * 60 + 18 + 26_622,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: -1,
      eventMetDays: 14,
      source:
        'Yutu on the surface at 20:35 UTC on 14 Dec 2013, 7 h 24 min after touchdown (Wikipedia, Yutu (rover); no primary source found).',
    },
  ],
  // The separation, filmed from the Ariane 5's upper stage, then the unfolding close on the craft:
  // each step slows the clock over its real hours and the steps with an event caption their end
  // (board 13, 2026-12-04). The clock and the L2 scene count from liftoff (insertMetS 0).
  jwst: [
    {
      metS: 1627,
      view: 'separation',
      spanS: 100,
      wallS: 0,
      event: 2,
      eventMetDays: 0.01875,
      source:
        'Arianespace VA256 kit (Webb separation +27:07); ESA, "Webb separation from the Ariane 5" (12:47:14 GMT; the solar array 69 s later, filmed by the upper stage camera)',
    },
    {
      metS: 277773,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 37575,
      wallS: 6,
      event: -1,
      source:
        'Sunshield pallets, forward 28 Dec 14:21 to 18:21 UTC, aft by 00:27 UTC 29 Dec: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 303623,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 0,
      eventMetDays: 3.5049,
      source:
        'Pallets down: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 361665,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 24866,
      wallS: 6,
      event: -1,
      source:
        'Tower extended 29 Dec 14:45 to 21:24 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 379042,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 0,
      eventMetDays: 4.3778,
      source:
        'Tower extended: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 550083,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 32841,
      wallS: 6,
      event: -1,
      source:
        'Mid-booms, port 31 Dec 18:30 to 21:49, starboard 23:31 to 03:13 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 572777,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 0,
      eventMetDays: 6.6201,
      source:
        'Mid-booms out: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 817165,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 95368,
      wallS: 8,
      event: -1,
      source:
        'Five layers tensioned 3 Jan 15:00 to 4 Jan 16:59 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 881544,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 0,
      eventMetDays: 10.1938,
      source:
        'Sunshield tensioned: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 960998,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 8467,
      wallS: 5,
      event: -1,
      source:
        'Secondary mirror 5 Jan 14:52 to 16:51 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 967443,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 0,
      eventMetDays: 11.2104,
      source:
        'Secondary mirror latched: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 1133724,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 21203,
      wallS: 5,
      event: -1,
      source:
        'Port mirror wing 7 Jan 13:36 to 19:11 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 1219620,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 17099,
      wallS: 6,
      event: -1,
      source:
        'Starboard mirror wing latched 8 Jan 18:17 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
    },
    {
      metS: 1231819,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 0,
      eventMetDays: 14.2479,
      source:
        'All major deployments done: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/wip/2026-12-03-fly-heroes-next/jwst-sources.md',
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

/** The `flyby` beat whose slow passage (flyby-shot-schedule.ts) holds mission day `metDays`, or
 *  null. */
export function flybyBeatAt(id: string, metDays: number): FlightBeat | null {
  // The nearest: Voyager 1's Titan and Saturn passes are 18 hours apart, inside one window.
  let best: FlightBeat | null = null;
  for (const b of flightBeats(id)) {
    if (b.view !== 'flyby') continue;
    const off = metDays - b.metS / 86_400;
    if (off < FLYBY_SLOWMO_FROM_DAYS || off > FLYBY_SLOWMO_TO_DAYS) continue;
    if (!best || Math.abs(off) < Math.abs(metDays - best.metS / 86_400)) best = b;
  }
  return best;
}

/** The beat /fly's own page plays at mission day `metDays` (a flyby's slow passage, a cislunar
 *  view, a cruise milestone), or null: while one plays, the page is a clean frame. */
export function frameBeatAt(id: string, metDays: number): FlightBeat | null {
  return (
    flybyBeatAt(id, metDays) ??
    beatAt(
      flightBeats(id).filter((b) => b.view === 'whole_earth' || b.view === 'milestone'),
      metDays * 86_400,
    )
  );
}

export function flightBeats(id: string): readonly FlightBeat[] {
  return FLIGHT_BEATS[id] ?? [];
}

/** The beat's span in flight seconds: a third before the moment, the rest after it. */
export function beatSpan(b: FlightBeat): { from: number; to: number } {
  return { from: b.metS - b.spanS / 3, to: b.metS + (b.spanS * 2) / 3 };
}

/** The share of a narrow-angle beat's span that plays from behind the craft before the cut: the
 *  moment itself (a third in) is in the camera's view. */
export const NARROW_ANGLE_CUT = 0.25;

/** The narrow-angle camera's field of view (degrees) at `metS`, or null outside its cut. */
export function narrowAngleAt(beats: readonly FlightBeat[], metS: number): number | null {
  for (const b of beats) {
    if (!b.narrowAngleFovDeg) continue;
    const { from, to } = beatSpan(b);
    if (metS >= from + NARROW_ANGLE_CUT * (to - from) && metS <= to) return b.narrowAngleFovDeg;
  }
  return null;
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

/** The days an L2 cruise holds close on its craft: from the first `craft_close` beat's start to
 *  the last one's end (counted from liftoff), or null for a flight without them. */
export function closeCraftDays(id: string): [number, number] | null {
  const spans = flightBeats(id)
    .filter((b) => b.view === 'craft_close')
    .map((b) => beatSpan(b));
  if (!spans.length) return null;
  return [
    Math.min(...spans.map((x) => x.from)) / 86_400,
    Math.max(...spans.map((x) => x.to)) / 86_400,
  ];
}

/** The coast beat (`insertMetS` set) whose span holds `coastDays` into the coast, or null. */
export function coastBeatAt(id: string, coastDays: number): FlightBeat | null {
  const beats = flightBeats(id).filter((b) => b.insertMetS != null);
  return beats.length ? beatAt(beats, (beats[0].insertMetS ?? 0) + coastDays * 86_400) : null;
}

/** The mission time a coast beat's title line shows: days and hours on an L2 cruise (its clock
 *  counts from liftoff), else hours, minutes and seconds from liftoff. */
export function coastBeatMet(insertMetS: number, coastDays: number, l2: boolean): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  if (l2) {
    const d = Math.floor(coastDays);
    return `${d} d ${p2(Math.floor((coastDays - d) * 24))} h`;
  }
  const s = Math.floor(insertMetS + coastDays * 86_400);
  return `${Math.floor(s / 3600)}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
}

/** The event a beat captions, or null: the one logged at `eventMetDays` when the beat names a
 *  day (/fly's list adds the planned burns, so an index into the mission file can miss), else its
 *  index. */
export function beatEventFor<E extends { met: number }>(
  b: FlightBeat,
  events: readonly E[],
): E | null {
  if (b.event < 0) return null;
  const d = b.eventMetDays;
  if (d == null) return events[b.event] ?? null;
  let best: E | null = null;
  for (const e of events)
    if (Math.abs(e.met - d) < 0.02 && (!best || Math.abs(e.met - d) < Math.abs(best.met - d)))
      best = e;
  return best;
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

/** The event that captions a beat at `metDays`: the beat's own, or a later one the beat has
 *  reached (Io erupting three days after Voyager 1's Jupiter pass, inside its flyby window). */
export function beatCaptionEvent<E extends { met: number }>(
  events: readonly E[],
  beatMetDays: number,
  metDays: number,
): E | null {
  let out: E | null = null;
  for (const e of events)
    if (e.met >= beatMetDays - 0.5 && e.met <= Math.max(metDays, beatMetDays + 0.5))
      if (!out || e.met > out.met) out = e;
  return out;
}
