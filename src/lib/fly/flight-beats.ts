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
/** `over_pole`: a look-back from above the Sun's pole, on a lens wide enough to hold the inner
 *  planets circling below (Ulysses' polar passes). */
/** `balloon`: beside Vega 1's balloon in Venus' clouds, the cloud deck streaming past below,
 *  from the night side into day (fly-balloon-view.ts). */
/** The moons and planets an in-orbit beat shows (fly-moon-pass-view.ts). */
export type PassMoon = 'io' | 'europa' | 'ganymede' | 'enceladus' | 'titan' | 'phoebe';
/** A small body a craft stays beside (Rosetta at 67P, Dawn at Vesta and Ceres, Hayabusa2 at
 *  Ryugu): drawn alone, with no planet behind it. */
export type PassSmallBody = '67p' | 'vesta' | 'ceres' | 'ryugu';
export type PassPlanet = 'jupiter' | 'saturn';

/** `moon_pass` and `plunge`: an in-orbit beat in its own scene (fly-moon-pass-view.ts): a moon
 *  passed close, or the planet itself (no `moon`), or the craft falling into the planet's clouds. */
export type BeatSight =
  'fireflies' | 'over_pole' | 'comet_tail' | 'balloon' | 'moon_pass' | 'plunge';

/** The lens (degrees) of an `over_pole` look-back: from about 2.4 AU, Earth's orbit spans about 45
 *  degrees. */
export const OVER_POLE_FOV_DEG = 64;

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
  /** A `flyby` beat whose source puts closest approach over the body's lit side: its hero frame
   *  shows the full disc (flyby-shots `daySide`). */
  daySide?: boolean;
  /** Fragments striking the destination planet during the beat (Shoemaker-Levy 9): their
   *  fireballs and scars are drawn on it (fly-impact-flashes.ts). */
  impacts?: number;
  /** The craft model's named part released at the beat's moment (Galileo's 'probe', Cassini's
   *  'huygens'): gone from the craft from then on, drifting off through the beat
   *  (fly-part-release.ts). */
  releases?: string;
  /** A `comet_tail` beat's comet: its track in static/data/fly-trajectories/<comet>.json, its ion
   *  tail drawn from it (comet-ion-tail.ts) and the shot taken side-on to the tail. */
  comet?: string;
  /** A `moon_pass` or `plunge` beat's planet, and the moon a `moon_pass` passes (none: the planet). */
  planet?: PassPlanet;
  moon?: PassMoon | PassSmallBody;
  /** A `milestone` that cuts, after `NARROW_ANGLE_CUT` of its span, to the craft's own camera
   *  looking back at Earth: its field of view (degrees). Voyager 1's narrow-angle camera took the
   *  Pale Blue Dot (plan of 2026-12-03: "cuts to the narrow-angle camera's view"). */
  narrowAngleFovDeg?: number;
  /** Flight seconds the beat spans, and the screen seconds they play over. */
  spanS: number;
  wallS: number;
  /** Id of the mission event this beat stages (its caption, ADR-107); null for none. */
  event: string | null;
  /** The MET (days) the mission's event list logs the moment at, when it rounds it away from
   *  `metS` (Chang'e 3's landing at day 13, Yutu's roll-off at day 14). */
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
      event: 'flyby-1',
      source:
        'NASA/JPL (https://science.nasa.gov/mission/voyager/voyager-1/): Jupiter closest approach 1979-03-05, 348,890 km from the centre',
    },
    {
      metS: 1164.237 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      source:
        'NASA/JPL (https://science.nasa.gov/mission/voyager/voyager-1/): Titan 1980-11-12 05:41 UT at 6,490 km from the centre, 18 hours before Saturn',
    },
    {
      metS: 1164.99 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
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
      event: 'milestone-1',
      source:
        'NASA PIA00452 (https://science.nasa.gov/photojournal/solar-system-portrait-earth-as-pale-blue-dot): 1990-02-14, about 6 billion km, 32 degrees above the ecliptic',
    },
    {
      metS: 12773 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'milestone-2',
      source:
        'NASA/JPL (https://www.jpl.nasa.gov/news/how-do-we-know-when-voyager-reaches-interstellar-space/): heliopause 2012-08-25 at about 121 AU',
    },
    {
      metS: 17971.428 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'milestone-3',
      source:
        'NASA (https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/): one light-day from Earth 2026-11-18 10:16 UTC',
    },
  ],
  // The iconic missions (plan of 2026-12-07, boards 14-17): every first a mission made is a beat;
  // a day-only moment holds noon UTC of its day.
  'pioneer-10': [
    {
      metS: 134.4243 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'milestone-1',
      source:
        'NASA (https://science.nasa.gov/mission/pioneer-10/): "July 15, 1972: Spacecraft entered the asteroid belt"; the first spacecraft through it',
    },
    {
      metS: 641.0256 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby',
      source:
        'NASA (https://science.nasa.gov/mission/pioneer-10/): Jupiter closest approach 02:26 UT Dec. 4, 1973, the first flyby of Jupiter',
    },
    {
      metS: 4119.4243 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'milestone-2',
      source:
        'NASA release 83-91 (https://ntrs.nasa.gov/api/citations/19830017473/downloads/19830017473.pdf): Neptune\'s orbit crossed 1983-06-13, predicted "approximately 5:00 a.m. PDT"; science.nasa.gov: "the first human-made object to go beyond Neptune"',
    },
  ],
  'pioneer-11': [
    {
      metS: 606.1326 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      source:
        "NASA (https://science.nasa.gov/mission/pioneer-11/): Jupiter closest approach 1974-12-03 05:22 UT, the first images of Jupiter's polar regions",
    },
    {
      metS: 2339.5972 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      eventMetDays: 2339,
      source:
        'NASA (https://science.nasa.gov/mission/pioneer-11/): Saturn closest approach 1979-09-01 16:31 UT, the first flyby of Saturn',
    },
  ],
  // Jupiter and Saturn run fast: Voyager 1 was there first.
  'voyager-2': [
    {
      metS: 3079.1453 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
      source:
        'NASA (https://science.nasa.gov/mission/voyager/voyager-2/): Uranus 17:59 UT Jan. 24, 1986; "the only spacecraft to visit Uranus and Neptune"',
    },
    {
      metS: 4387.5599 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-4',
      eventMetDays: 4387.5599,
      source:
        'NASA (https://science.nasa.gov/mission/voyager/voyager-2/): Neptune closest approach 1989-08-25 03:56 UT, about 2,980 miles over the cloud tops',
    },
    {
      metS: 4387.7682 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-5',
      eventMetDays: 4387.7682,
      source:
        'NASA (https://www.nasa.gov/feature/30-years-ago-voyager-2-explores-neptune): Triton "about five hours later" than Neptune, about 25,000 miles away; no clock time published',
    },
    {
      metS: 15051.896 * 86_400,
      view: 'milestone',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'milestone',
      source:
        'NASA/JPL (https://www.caltech.edu/about/news/jpl-news-nasas-voyager-2-probe-enters-interstellar-space-84606): heliopause crossed on November 5, 2018',
    },
  ],
  // The polar passes are captioned by the mission file's pass events; the beat holds the day of
  // maximum latitude, 80.2 degrees.
  ulysses: [
    {
      metS: 490.0102 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby',
      source:
        'ESA (https://www.cosmos.esa.int/web/ulysses/jupiter-flyby): "Closest approach to the planet occurred at 12:02 UT on 8 February, 1992"',
    },
    {
      metS: 1438.0088 * 86_400,
      view: 'milestone',
      sight: 'over_pole',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'phasing-1',
      eventMetDays: 1359,
      source:
        'ESA (https://www.cosmos.esa.int/web/ulysses/south-polar-pass): "80.2 degrees south of the solar equator, on 13 September 1994"',
    },
    {
      metS: 1759.0088 * 86_400,
      view: 'milestone',
      sight: 'over_pole',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'phasing-2',
      eventMetDays: 1758,
      source:
        'ESA release 29-1995 (https://sci.esa.int/web/ulysses/-/36863-pr-29-1995-ulysses-s-first-north-polar-pass): "maximum latitude of 80.2 degrees north of the Sun\'s equator on 31 July 1995"',
    },
    {
      metS: 2034.0088 * 86_400,
      view: 'milestone',
      sight: 'comet_tail',
      comet: 'hyakutake',
      spanS: 40 * 86_400,
      wallS: 8,
      event: 'milestone',
      source:
        'ESA (https://www.esa.int/Newsroom/Press_Releases/Ulysses_feels_the_brush_of_a_comet_s_tail): "on 1 May 1996, Ulysses flew through the tail of comet Hyakutake", the longest comet tail ever recorded',
    },
  ],
  // Batch 2 (boards 18-21, approved 2026-12-10). MET from each launch as Deep Space Chronicle gives
  // it; the mission files log the days rounded, so each beat names its event's day.
  'venera-13': [
    {
      metS: 121.912 * 86_400,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 'edl-or-oi',
      eventMetDays: 122,
      source:
        'NASA SP-2002-4524, Deep Space Chronicle (NASA History): launch 1981-10-30 06:04 UTC, touchdown 1982-03-01 03:57:21 UTC, 127 minutes on the surface against a planned 32, the first colour pictures of the surface; NASA NSSDCA image captions.',
    },
  ],
  // The balloon from entry to its last signal, 46.5 hours over 8 screen seconds, then Halley.
  'vega-1': [
    {
      // The span runs from the balloon's entry (177.6973) to its last signal (179.636), the moment a
      // third in: beatSpan puts a third of the span before it.
      metS: (177.6973 + (179.636 - 177.6973) / 3) * 86_400,
      view: 'milestone',
      sight: 'balloon',
      spanS: (179.636 - 177.6973) * 86_400,
      wallS: 8,
      event: 'flyby-1',
      eventMetDays: 178,
      source:
        "NASA TM-88516 (the Vega team): the first balloon in another planet's atmosphere, 46.5 hours and about 11,600 km; PDS Vega 1 balloon catalogue (entry 1985-06-11 02:06:10 and last signal 06-13 00:38 Earth-received, less the 5.7-minute light time from Horizons; the terminator crossed 1985-06-12 12:20 UT); NASA SP-2002-4524, Deep Space Chronicle (NASA History).",
    },
    {
      metS: 445.9192 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      eventMetDays: 446,
      source:
        'NASA SP-2002-4524, Deep Space Chronicle (NASA History): Halley closest approach 1986-03-06 07:20:06 UTC at 8,889 km, more than 500 pictures; Nature 321, 259 (1986).',
    },
  ],
  'vega-2': [
    {
      metS: 175.7409 * 86_400,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      eventMetDays: 176,
      source:
        'NASA SP-2002-4524, Deep Space Chronicle (NASA History): launch 1984-12-21 09:13:52 UTC, touchdown in Aphrodite Terra 1985-06-15 03:00:50 UTC, 57 minutes on the surface; NASA TM-88516 (Surkov et al.): an anorthosite-troctolite rock, the first sample of the highlands.',
    },
  ],
  giotto: [
    {
      metS: 254.5276 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      eventMetDays: 255,
      source:
        'NASA NSSDCA (1985-056A); ESA: Halley closest approach 1986-03-14 00:03:02 UTC at 596 km, the first close images of a comet nucleus; a dust impact set the craft spinning seconds before.',
    },
    {
      metS: 1826.0255 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      eventMetDays: 1826,
      source:
        'ESA Giotto overview; NTRS 19910068135: the Earth gravity assist on 1990-07-02 (day only; the beat is set at noon), 22,730 km above the cloud tops, the first deep-space craft to return to Earth for one.',
    },
    {
      metS: 2565.1713 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
      eventMetDays: 2565,
      source:
        'ESA (sci.esa.int): Grigg-Skjellerup 1992-07-10 15:30 UTC at 100-200 km, "the closest ever cometary flyby", the first craft at two comets; NASA SP-2002-4524, Deep Space Chronicle (NASA History).',
    },
  ],
  // Batch 3 (boards 22-25, 2026-12-10). Times at the craft from the PDS and NSSDCA records, the
  // Cassini Tour Events Summary (NASA PDS, reconstructed), ESA and NASA; where only a time as
  // received on Earth is published, the source says so. In-orbit moments play in their own scene
  // (fly-moon-pass-view.ts).
  galileo: [
    {
      metS: 741.2382 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
      eventMetDays: 741,
      source:
        'NASA PDS Galileo mission catalogue: Gaspra closest approach 1991-10-29T22:36:59; Galileo End of Mission press kit (JPL, 2003): "the first spacecraft ever to encounter an asteroid", 1,601 km.',
    },
    {
      metS: 1409.9868 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-5',
      eventMetDays: 1410,
      source:
        'NASA PDS Galileo mission catalogue: Ida closest approach 1993-08-28T16:35:00; Galileo End of Mission press kit: Dactyl, "the first asteroid known to have a natural satellite".',
    },
    {
      // 16 to 22 July 1994, the moment a third in.
      metS: (1731.2958 + 2) * 86_400,
      view: 'milestone',
      spanS: 6 * 86_400,
      wallS: 8,
      event: 'milestone-1',
      eventMetDays: 1731.2958,
      impacts: 21,
      planet: 'jupiter',
      source:
        'Galileo End of Mission press kit: "the only observation platform with a direct view of the comet\'s impact area on Jupiter\'s far side"; the impacts ran 16-22 July 1994. Fragments: NASA SVS 3636, "at least 21 discernable fragments"; JPL (2014): Galileo saw "fireballs that erupted from Jupiter\'s southern hemisphere".',
    },
    {
      metS: 2093.5507 * 86_400,
      view: 'milestone',
      spanS: 86_400,
      wallS: 6,
      event: 'arrival',
      eventMetDays: 2094,
      releases: 'probe',
      source:
        'Galileo Jupiter Arrival press kit (JPL): "Probe release July 12, 1995 11:07 p.m. PDT", 06:07 UTC on 13 July as received on Earth.',
    },
    {
      metS: 2241.0361 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      moon: 'io',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-6',
      eventMetDays: 2241.0361,
      source:
        'NSSDCA Galileo arrival timeline (time at the craft, EST): "12:46 p.m. Orbiter flyby of Io", 17:46 UTC; the press kit gives 897 km.',
    },
    {
      // The probe's descent ends with the signal lost under its parachute (galileo.json).
      metS: 2241.2158 * 86_400 + 3691,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 'edl-or-oi',
      eventMetDays: 2242,
      source:
        'NSSDCA Galileo arrival timeline: "5:04 p.m. Probe entry and data relay" (EST at the craft), 22:04 UTC; entry 22:04:43.8 UT in the descent profile (PDS).',
    },
    {
      metS: 2241.3146 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'edl-or-oi',
      eventMetDays: 2242,
      source:
        'NSSDCA Galileo arrival timeline: "7:27 p.m. Ignition of Galileo main engine (49 minute duration) to insert into Jovian orbit", 00:27 UTC on 1995-12-08; End of Mission press kit: the first spacecraft to orbit an outer planet.',
    },
    {
      metS: 2443.566 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      moon: 'ganymede',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-7',
      eventMetDays: 2443.566,
      source:
        'NSSDCA Galileo G1 timeline: "06:29 Ganymede closest approach" (UTC at the craft), 835 km altitude; JPL release 1996-07-10: Ganymede "possesses its own magnetosphere".',
    },
    {
      metS: 2682.0062 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      moon: 'europa',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-8',
      eventMetDays: 2682.0062,
      source:
        'NSSDCA Galileo E6 timeline: 1997-02-20 17:03 UTC, about 587 km; JPL release, April 1997: Europa "had, and may still have, a very thin ice crust covering either liquid water or slush".',
    },
    {
      metS: 5086.0854 * 86_400,
      view: 'milestone',
      sight: 'plunge',
      planet: 'jupiter',
      spanS: 3 * 3600,
      wallS: 7,
      event: 'milestone-2',
      eventMetDays: 5086.0854,
      source:
        'JPL end-of-mission release (2003-09-21): "disintegrated in the planet\'s dense atmosphere at 11:57 a.m. Pacific Daylight Time" (18:57 UTC at the craft); press kit: 48.2 km/s.',
    },
  ],
  cassini: [
    {
      metS: 2431.4514 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'saturn',
      moon: 'phoebe',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-5',
      eventMetDays: 2431.4514,
      source:
        'Cassini Tour Events Summary, 180628RU reconstructed (NASA PDS): "PHOEBE 2004-163T19:33 ... 2068.1 km flyby".',
    },
    {
      metS: 2450.6868 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'edl-or-oi',
      eventMetDays: 2451,
      source:
        'ESA (sci.esa.int, approach and arrival): "Saturn Orbit Insertion burn start" 01:12 UTC on 2004-07-01, a 96-minute burn after the ring-plane crossing at 00:47 (the plan; time at the craft).',
    },
    {
      metS: 2627.7201 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'saturn',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'milestone-1',
      eventMetDays: 2627.7201,
      releases: 'huygens',
      source:
        'ESA (Huygens probe separation): "On 25 December 2004 at 02:00 UTC the Spin/Eject Device (SED) separated Huygens from Cassini".',
    },
    {
      metS: 2648.1217 * 86_400,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 'milestone-2',
      eventMetDays: 2648.1217,
      source:
        'ESA (Titan surface landing): "the first probe to land on an object in the outer Solar System", descent 2 h 27 min 50 s; touchdown 11:38:11 UTC in the huygens.json profile.',
    },
    {
      metS: 2829.4667 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'saturn',
      moon: 'enceladus',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-6',
      eventMetDays: 2829.4667,
      source:
        'Cassini Tour Events Summary: "ENCELADUS 2005-195T19:55 ... 166.3 km flyby"; NASA: "a huge cloud of water vapor over the area -- and relatively warm fractures in the crust".',
    },
    {
      metS: 3201.6542 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'saturn',
      moon: 'titan',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-7',
      eventMetDays: 3201.6542,
      source:
        'Cassini Tour Events Summary: "T16 TITAN 2006-203T00:25 ... 949.9 km flyby"; NASA: lakes "as small as 0.6 miles (1 kilometer) wide".',
    },
    {
      metS: 7133.0139 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'saturn',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-8',
      eventMetDays: 7133.0139,
      source:
        'Cassini Tour Events Summary: "Periapse 2017-116T09:03 ... R = 1.047 Rs"; NASA: 22 dives between Saturn and its rings, "a feat never before attempted by any spacecraft".',
    },
    {
      metS: 7271.4312 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'saturn',
      moon: 'titan',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-9',
      eventMetDays: 7271.4312,
      source:
        'Cassini Tour Events Summary: "TITAN 2017-254T19:04 ... 119732.7 km flyby"; End of Mission press kit: the final, distant Titan flyby, "the goodbye kiss".',
    },
    {
      metS: 7275.0757 * 86_400,
      view: 'milestone',
      sight: 'plunge',
      planet: 'saturn',
      spanS: 3 * 3600,
      wallS: 7,
      event: 'milestone-3',
      eventMetDays: 7275.0757,
      source:
        'Cassini Tour Events Summary: "END OF MISSION 2017-258T10:32 ... Loss of S band carrier" (time at the craft); NASA: the signal was received at Earth at 7:55 a.m. EDT.',
    },
  ],
  juno: [
    {
      metS: 1795.4535 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'edl-or-oi',
      eventMetDays: 1796,
      source:
        'NASA release 16-071: the 35-minute burn "began on time at 8:18 p.m. PDT", 03:18 UTC on 2016-07-05 as received on Earth; NSSDCA: a 53.5-day polar orbit.',
    },
    {
      metS: 1848.8507 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-2',
      eventMetDays: 1848.8507,
      source:
        'NASA photojournal PIA21034: closest approach on 2016-08-27 at 12:50 UTC (JPL\'s 13:44 UTC is 54 minutes of light time later); JPL: the first pass with "its entire suite of science instruments activated", 4,200 km.',
    },
    {
      metS: 3594.0215 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      moon: 'ganymede',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-3',
      eventMetDays: 3594.0215,
      source:
        'EGU24-10142 (Greathouse et al.): "Ganymede during PJ34 at 16:56 UTC on 7 June 2021"; NASA: 1,038 km, the closest since Galileo in May 2000.',
    },
    {
      metS: 4072.716 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      moon: 'europa',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-4',
      eventMetDays: 4072.716,
      source:
        'NASA: "On Thursday, Sept. 29, at 2:36 a.m. PDT" (09:36 UTC, probably as received on Earth); JPL after the flyby: 352 km.',
    },
    {
      metS: 4565.058 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      planet: 'jupiter',
      moon: 'io',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'flyby-5',
      eventMetDays: 4565.058,
      source:
        'SwRI abstract: Io "scheduled to occur at 17:48:35 UTC on 3 Feb. 2024", about 1,500 km; NASA: the closest any spacecraft had come to Io in over 20 years (with the pass of 30 December 2023, which has no published time).',
    },
  ],
  juice: [
    {
      metS: 493.3757 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      eventMetDays: 493,
      source:
        'ESA Science Programme: "The closest approach to the Moon was at 23:15 CEST on 19 August" (21:15 UTC), 750 km; the first lunar-Earth flyby.',
    },
    {
      metS: 494.4042 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      eventMetDays: 493,
      source:
        'ESA Science Programme: Earth "just over 24 hours later at 23:56 CEST on 20 August" (21:56 UTC), 6,840 km.',
    },
    {
      metS: 869.7181 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      eventMetDays: 870,
      source:
        'ESA operations: "Juice will pass its closest point to Venus at 07:28 CEST on Sunday, 31 August" (05:28 UTC); "Juice\'s Venus flyby was a success!".',
    },
    {
      metS: 934.4903 * 86_400,
      view: 'milestone',
      sight: 'comet_tail',
      comet: '3i-atlas',
      spanS: 6 * 86_400,
      wallS: 8,
      event: 'milestone',
      eventMetDays: 934.4903,
      source:
        'ESA operations: observations from 2 to 25 November 2025; "The closest approach was on 4 November at about 0.4 AU (roughly 60 million km)" (day only).',
    },
  ],
  // Batch 4 (2026-12-10). MET from launch: Rosetta 2004-03-02 07:17 UT (ESA), New Horizons
  // 2006-01-19 19:00 UTC (NASA), Dawn 2007-09-27 11:34 UTC (JPL), Hayabusa2 2014-12-03 04:22:04
  // UTC (JAXA). Where a source gives only a time received on Earth, the source says so.
  rosetta: [
    {
      metS: 367.6196 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      eventMetDays: 367,
      source:
        'ESA press release: "at 22:09:14 GMT, Rosetta passed above the Pacific Ocean just west of Mexico at an altitude of 1954.74 km" (2005-03-04).',
    },
    {
      metS: 1089.7758 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      eventMetDays: 1090,
      source:
        'ESA (sci.esa.int, Rosetta Mars swing-by): closest approach "at approximately 01:54 UT", 250 km; ESOC\'s timeline gives 02:57 CET at the craft, three minutes later (unresolved).',
    },
    {
      metS: 1351.5697 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
      eventMetDays: 1351,
      source:
        'ESA Rosetta status report: "The time of closest approach was 20:57:22.964 UTC on 13 November", 5294.852 km.',
    },
    {
      metS: 1648.4729 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-4',
      eventMetDays: 1648,
      source:
        'ESA Rosetta status report no. 104: "flyby on the evening of 5 September 2008 at 18:38 UTC", 800.7 km.',
    },
    {
      metS: 2082.0199 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-5',
      eventMetDays: 2082,
      daySide: true,
      source:
        'NSSDCA (ESA release 2009-11-13): "at exactly 08:45:40 CET ... at an altitude of 2481 km". Day side: ESA (sci.esa.int 45841) "flying over a point just off the south coast of the Indonesian island of Java, at about 109°E and 8°S" at 07:45:40 UTC; the Sun then over about 60°E, 15:17 local solar time.',
    },
    {
      metS: 2321.3527 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-6',
      eventMetDays: 2321,
      source:
        'ESA Rosetta status report no. 141: "at 15:44:57 UTC, Rosetta successfully flew past asteroid (21) Lutetia at a distance of 3160 km".',
    },
    {
      metS: 2654.2889 * 86_400,
      view: 'milestone',
      spanS: 86_400,
      wallS: 5,
      event: 'milestone-1',
      eventMetDays: 2654.2889,
      source:
        'ESA operations: hibernation, 2011-06-08; loss of radio contact at 14:13 UT, "as expected" (ground or craft time not stated).',
    },
    {
      metS: 3611.459 * 86_400,
      view: 'milestone',
      spanS: 86_400,
      wallS: 5,
      event: 'milestone-2',
      eventMetDays: 3611.459,
      source:
        'ESA press release: the wake-up signal was "received by both NASA\'s Goldstone and Canberra ground stations at 18:18 GMT" (time received on Earth).',
    },
    {
      metS: 3809.0715 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: '67p',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'edl-or-oi',
      eventMetDays: 3809,
      source:
        'ESA operations: the last rendezvous burn started 09:00 GMT at the craft on 2014-08-06, Rosetta 100 km from the comet.',
    },
    {
      metS: (3907.3451 - 192 / 86_400) * 86_400 + 2137,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 'milestone-3',
      eventMetDays: 3907.3451,
      source:
        'ESA, "Three touchdowns for Rosetta\'s lander": "touched the surface at 15:34, 17:25 and 17:32 GMT (comet time...)".',
    },
    {
      metS: 4180.7819 * 86_400,
      view: 'milestone',
      sight: 'comet_tail',
      comet: '67p',
      spanS: 6 * 86_400,
      wallS: 8,
      event: 'milestone-4',
      eventMetDays: 4180.7819,
      source:
        'ESA, "Rosetta\'s big day in the Sun": "The exact moment of perihelion occurred at 02:03 GMT ... within 186 million km of the Sun".',
    },
    {
      metS: 4595.1407 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: '67p',
      spanS: 3 * 3600,
      wallS: 7,
      event: 'milestone-5',
      eventMetDays: 4595.1407,
      source:
        'ESA Rosetta blog (2016-12-15): last measurement at the comet 10:39:34 UT; "11:19:37 UT in ESA\'s mission control, Rosetta\'s signal flat-lin[ed]".',
    },
  ],
  'new-horizons': [
    {
      metS: 404.4465 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      eventMetDays: 405,
      source:
        'NASA release 07-055: "New Horizons came within 1.4 million miles of Jupiter at 12:43 a.m. EST" (2007-02-28).',
    },
    {
      metS: 3140.2944 * 86_400,
      view: 'milestone',
      spanS: 86_400,
      wallS: 5,
      event: 'milestone',
      eventMetDays: 3140.2944,
      source:
        "JHUAPL release 2014-08-25: New Horizons crossed Neptune's orbit at 10:04 p.m. EDT on 25 August (02:04 UTC on the 26th).",
    },
    {
      metS: 3462.7014 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-2',
      eventMetDays: 3463,
      source:
        'NASA APOD 2015-07-14: "the time of closest approach being at 11:50 UT (7:50 am EDT)", about 12,500 km.',
    },
    {
      metS: 4729.4396 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
      eventMetDays: 4730,
      source:
        'NASA: closest approach to Arrokoth at 12:33 a.m. EST on 2019-01-01 (05:33 UTC), about 3,500 km.',
    },
  ],
  dawn: [
    {
      metS: 509.5375 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby',
      eventMetDays: 510,
      source:
        'Rayman (Planetary Society, Dawn journal): "reaching that lowest altitude at 4:27:58 pm PST on February 17" (00:27:58 UTC on the 18th), 542 km.',
    },
    {
      metS: 1387.7264 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'arrival-1',
      eventMetDays: 1388,
      source:
        'JPL Dawn journal: "Around 10:00 pm PDT on July 15 ... the protoplanet\'s gravity could take hold of it"; JPL: "the precise time this milestone occurred is unknown".',
    },
    {
      metS: 1804.7861 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'vesta',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'tli-or-tmi',
      eventMetDays: 1805,
      source:
        'JPL release: "Dawn departed from Vesta at about 11:26 p.m. PDT on Sept. 4 (2:26 a.m. EDT on Sept. 5)".',
    },
    {
      metS: 2717.0451 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ceres',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'edl-or-oi',
      eventMetDays: 2717.0451,
      source:
        'JPL release: captured by Ceres at 4:39 a.m. PST on 2015-03-06 (12:39 UTC), about 61,000 km; the first craft to orbit a dwarf planet.',
    },
  ],
  hayabusa2: [
    {
      metS: 365.2403 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby',
      eventMetDays: 365,
      source:
        'JAXA release 2015-12-03: closest to Earth "at 7:08 p.m. (JST) ... at an altitude of about 3,090 km" (10:08 UTC).',
    },
    {
      metS: 1301.8423 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ryugu',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'arrival',
      eventMetDays: 1302,
      source:
        'JAXA release 2018-06-27: "The confirmation of the Hayabusa2 rendezvous made at 9:35 a.m. (JST)" (00:35 UTC), 20 km from Ryugu.',
    },
    {
      metS: 1387.9888 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ryugu',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'milestone-1',
      eventMetDays: 1387.9888,
      source:
        'JAXA (hayabusa2.jaxa.jp, 2018-09-22): MINERVA-II1 released 13:06 JST (04:06 UTC) on 2018-09-21; "the world\'s first rover ... to land on the surface of an asteroid".',
    },
    {
      metS: 1399.8995 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ryugu',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'milestone-2',
      eventMetDays: 1399.8995,
      source:
        'DLR, MASCOT operational sequence: "At an altitude of 51 metres above Ryugu, a bolt released ... ejected MASCOT", 01:57:21 UTC on 2018-10-03.',
    },
    {
      metS: 1541.75 * 86_400 + 1322,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: 'descent-start',
      eventMetDays: 1541.75,
      source:
        'JAXA press material 2019-03-05: touchdown "February 22, 2019, 07:29:10 ... JST onboard time" (22:29:10 UTC on the 21st).',
    },
    {
      metS: 1583.8986 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ryugu',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'milestone-3',
      eventMetDays: 1583.8986,
      source:
        'JAXA (hayabusa2.jaxa.jp): the Small Carry-on Impactor separated at 10:56 JST onboard (01:56 UTC) on 2019-04-05.',
    },
    {
      metS: 1680.8638 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ryugu',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'milestone-4',
      eventMetDays: 1680.8638,
      source:
        'JAXA release 2019-07-11: "touchdown occurred at 10:06 JST at the onboard time" (01:06 UTC), 60 cm from the target centre.',
    },
    {
      metS: 1805.8631 * 86_400,
      view: 'milestone',
      sight: 'moon_pass',
      moon: 'ryugu',
      spanS: 6 * 3600,
      wallS: 6,
      event: 'tli-or-tmi',
      eventMetDays: 1806,
      source:
        'JAXA release 2019-11-13: departure "on November 13, 2019 at 10:05 JST (onboard time)" (01:05 UTC).',
    },
  ],
  bepicolombo: [
    {
      metS: 538 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-1',
      source:
        'ESA (https://www.esa.int/Science_Exploration/Space_Science/BepiColombo): Earth flyby 2020-04-10, closest approach 12,700 km',
    },
    {
      metS: 1025 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-3',
      source:
        'ESA; JAXA ISAS (https://cosmos.isas.jaxa.jp/bepicolombo-grazes-venus-in-a-second-swing-by-at-an-altitude-of-just-550-km/): second Venus flyby 2021-08-10 at 552 km',
    },
    {
      metS: 1077 * 86_400,
      view: 'flyby',
      spanS: 0,
      wallS: 0,
      event: 'flyby-4',
      source:
        'ESA (https://www.esa.int/Science_Exploration/Space_Science/BepiColombo): first Mercury flyby 2021-10-01, 23:34 UTC, 199 km',
    },
    // No beat at the orbit insertion: it is the film's last day, where the closing fade would
    // black it out; the arrival's own capture-burn shot shows the craft at Mercury.
  ],
  'vostok-1': [
    {
      metS: 0,
      view: 'liftoff',
      spanS: 30,
      wallS: 0,
      event: 'launch',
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
      event: 'periscope',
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
      event: 'eva',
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
      event: 'first-docking',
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
      event: 'docking',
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
      event: 'fireflies',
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
      event: 'touchdown',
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
      event: 'edl-or-oi',
      eventMetDays: 13,
      source:
        "Touchdown 13:11:18 GMT (Spaceflight Now, spaceflightnow.com/china/change3/131216rover); the 12-minute powered descent from 15 km and the hover at 100 m (Wikipedia, Chang'e 3; Planetary Society, 'Amazing Chang'e 3 descent'); launch 2013-12-01 17:30 UTC (Wikipedia; Planetary Society).",
    },
    {
      metS: 12 * 86_400 + 19 * 3600 + 41 * 60 + 18 + 26_622,
      view: 'landed',
      spanS: 0,
      wallS: 0,
      event: null,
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
      event: 'separation',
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
      event: null,
      source:
        'Sunshield pallets, forward 28 Dec 14:21 to 18:21 UTC, aft by 00:27 UTC 29 Dec: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 303623,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 'phasing-2',
      eventMetDays: 3.5049,
      source:
        'Pallets down: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 361665,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 24866,
      wallS: 6,
      event: null,
      source:
        'Tower extended 29 Dec 14:45 to 21:24 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 379042,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 'phasing-3',
      eventMetDays: 4.3778,
      source:
        'Tower extended: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 550083,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 32841,
      wallS: 6,
      event: null,
      source:
        'Mid-booms, port 31 Dec 18:30 to 21:49, starboard 23:31 to 03:13 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 572777,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 'phasing-4',
      eventMetDays: 6.6201,
      source:
        'Mid-booms out: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 817165,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 95368,
      wallS: 8,
      event: null,
      source:
        'Five layers tensioned 3 Jan 15:00 to 4 Jan 16:59 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 881544,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 'phasing-5',
      eventMetDays: 10.1938,
      source:
        'Sunshield tensioned: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 960998,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 8467,
      wallS: 5,
      event: null,
      source:
        'Secondary mirror 5 Jan 14:52 to 16:51 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 967443,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 'phasing-6',
      eventMetDays: 11.2104,
      source:
        'Secondary mirror latched: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 1133724,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 21203,
      wallS: 5,
      event: null,
      source:
        'Port mirror wing 7 Jan 13:36 to 19:11 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 1219620,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 17099,
      wallS: 6,
      event: null,
      source:
        'Starboard mirror wing latched 8 Jan 18:17 UTC: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
    },
    {
      metS: 1231819,
      insertMetS: 0,
      view: 'craft_close',
      spanS: 2400,
      wallS: 5,
      event: 'phasing-7',
      eventMetDays: 14.2479,
      source:
        'All major deployments done: NASA Webb blog of the day (science.nasa.gov/blogs/webb/); times in docs/research/sources/2026-12-03-jwst-sources.md',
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
      event: null,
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
    const w = beatWindow(b);
    if (metDays * 86_400 < w.fromS || metDays * 86_400 > w.toS) continue;
    if (!best || Math.abs(metDays - b.metS / 86_400) < Math.abs(metDays - best.metS / 86_400))
      best = b;
  }
  return best;
}

/** The beat /fly's own page plays at mission day `metDays` (a flyby's slow passage, a cislunar
 *  view, a cruise milestone), or null: while one plays, the page is a clean frame. */
export function frameBeatAt(id: string, metDays: number): FlightBeat | null {
  // A milestone holds its moment for hours or days; a flyby's slow passage spans 24 days, and
  // would hide Galileo's Io pass, seven hours before orbit insertion.
  return (
    beatAt(
      flightBeats(id).filter((b) => b.view === 'whole_earth' || b.view === 'milestone'),
      metDays * 86_400,
    ) ?? flybyBeatAt(id, metDays)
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

/** The act a beat plays in. */
export type BeatAct = 'ascent' | 'coast' | 'cruise' | 'descent';

/** Where and when a beat plays, in mission seconds: its act, and the window the film slows into
 *  (a flyby's slow passage, else `beatSpan`). A `landed` beat's moment is the descent's
 *  touchdown, which only the loaded descent knows: its window here is the mission file's. */
export function beatWindow(b: FlightBeat): {
  act: BeatAct;
  fromS: number;
  atS: number;
  toS: number;
} {
  if (b.view === 'flyby')
    return {
      act: 'cruise',
      fromS: b.metS + FLYBY_SLOWMO_FROM_DAYS * 86_400,
      atS: b.metS,
      toS: b.metS + FLYBY_SLOWMO_TO_DAYS * 86_400,
    };
  const { from, to } = beatSpan(b);
  const act: BeatAct =
    b.view === 'liftoff' || b.view === 'separation'
      ? 'ascent'
      : b.view === 'landed'
        ? 'descent'
        : b.insertMetS != null
          ? 'coast'
          : 'cruise';
  return { act, fromS: from, atS: b.metS, toS: to };
}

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

/** The event a beat captions, or null: the one with its id, else (a list built by hand, without
 *  ids) the one logged at `eventMetDays`. */
export function beatEventFor<E extends { met: number; id?: string }>(
  b: FlightBeat,
  events: readonly E[],
): E | null {
  if (b.event == null) return null;
  const own = events.find((e) => e.id === b.event);
  if (own) return own;
  const d = b.eventMetDays;
  if (d == null) return null;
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
