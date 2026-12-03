/**
 * ADR-101: every mission its own film. The facts a /fly director may use to make a mission look
 * like itself: the film look of its era, the eyes it really had (a crew, the cameras it carried),
 * at most one signature moment it is remembered for, and its tone. Era and crew come from the
 * catalogue; eyes beyond the crew, signatures and losses are curated below, each with its source.
 * A shot plays only where its facts hold (`signatureFactsHold`, checked for every mission by
 * mission-direction.test.ts).
 */

import type { CoverId, OpeningId } from '$lib/orbital/ascent-director';

/** The film look of a flight's time: 16 mm film, video, or today's clean long-lens coverage. */
export type Era = 'film16' | 'video' | 'digital';

/** A view a director may use because it was really there. */
export type Eye =
  | 'crew' // a human on board: eye-height views, windows
  | 'descent_cam' // a camera looking down during the landing
  | 'leg_cam' // a camera on or beside a landing leg
  | 'deck_cam' // a camera on the lander's deck looking out
  | 'arm_cam' // a camera on a robotic arm (rover selfies)
  | 'tracking_cam'; // long-lens ground or ship cameras following the vehicle

/** The W8 shots a mission may own as its signature moment. */
export type Signature =
  | 'shadow' // shot 4: the lander known by its shadow, Earth above
  | 'skycrane_over' // shot 12: the sky crane from above
  | 'tower_catch' // shot 1: the booster caught by the tower, full frame
  | 'twin_landing' // shot 2: two side boosters landing together
  | 'rover_still' // shot 15: LM, flag and rover, a surface still
  | 'rover_selfie' // shot 11: the rover from its own arm
  | 'leg_cam' // shot 5: the last metres seen down a leg
  | 'tower_up' // shot 14: up the umbilical tower before liftoff
  | 'csm_window' // shot 9: the LM seen from the command module
  | 'earthrise'; // Earth rising over the lunar horizon, through the crew's long lens

export type Tone = 'triumph' | 'routine' | 'loss';

export interface CatalogueEntry {
  id: string;
  year: number;
  crewed: boolean;
}

interface Curated {
  eyes?: Eye[];
  signature?: Signature;
  tone?: Tone;
  /** When the signature moment happened (mission elapsed days), for a moment that is one instant. */
  atMetDays?: number;
  /** Where the curated facts come from. */
  source: string;
}

export interface MissionDirection {
  id: string;
  era: Era;
  eyes: Eye[];
  signature: Signature | null;
  tone: Tone;
  /** Sources of the curated fields; empty when everything is derived. */
  sources: string[];
}

/**
 * The era rule: 16 mm film to 1985 (Vostok, Gemini, Apollo, Luna and Viking were filmed on it),
 * video to 2009, then today's digital coverage.
 */
export function eraOf(year: number): Era {
  if (year <= 1985) return 'film16';
  if (year <= 2009) return 'video';
  return 'digital';
}

export const CURATED: Readonly<Record<string, Curated>> = {
  'blue-ghost-m1': {
    eyes: ['deck_cam'],
    signature: 'shadow',
    tone: 'triumph',
    source:
      'NASA, "Blue Ghost Lands on Moon" (2 Mar 2025): the lander’s shadow on Mare Crisium, Earth above, from its top-deck wide-lens camera',
  },
  perseverance: {
    eyes: ['descent_cam', 'arm_cam'],
    signature: 'skycrane_over',
    tone: 'triumph',
    source:
      'NASA/JPL, Mars 2020 EDL camera footage (22 Feb 2021): the descent stage’s down-look camera on the rover below its bridles; WATSON selfies',
  },
  curiosity: {
    eyes: ['descent_cam', 'arm_cam'],
    signature: 'rover_selfie',
    source:
      'NASA/JPL: MARDI descent imager (2012); MAHLI arm-camera selfies, e.g. "Curiosity’s Dusty Selfie" (2018)',
  },
  'im-1': {
    eyes: ['leg_cam'],
    signature: 'leg_cam',
    source:
      'Intuitive Machines, IM-1 images released 28 Feb 2024: an ultra-wide (fisheye) onboard camera on the lander’s side, a landing leg and the regolith in the last 30 m',
  },
  'starship-flight-5': {
    eyes: ['tracking_cam'],
    signature: 'tower_catch',
    tone: 'triumph',
    source:
      'SpaceX, Starship Flight 5 (13 Oct 2024): Super Heavy booster caught by the launch tower arms',
  },
  'falcon-heavy-demo': {
    eyes: ['tracking_cam'],
    signature: 'twin_landing',
    tone: 'triumph',
    source:
      'SpaceX, Falcon Heavy demo (6 Feb 2018): both side boosters landed together at LZ-1 and LZ-2',
  },
  apollo8: {
    signature: 'earthrise',
    atMetDays: 75.819 / 24,
    tone: 'triumph',
    source:
      'NASA Apollo 8 Flight Journal, day 4, fourth lunar orbit: Anders sees Earth coming up at 075:49:07 GET and takes AS08-14-2383 on a Hasselblad with a 250 mm lens',
  },
  apollo11: {
    signature: 'tower_up',
    tone: 'triumph',
    source:
      'NASA, Apollo 11 launch film (16 Jul 1969): the tower-mounted cameras up the umbilical tower and swing arms',
  },
  apollo15: {
    signature: 'rover_still',
    source:
      'NASA, AS15-88-11866: Irwin salutes by the flag, the LM Falcon and the Lunar Roving Vehicle below Hadley Delta (photo by Scott)',
  },
  apollo17: {
    signature: 'csm_window',
    source:
      'NASA, Apollo 17 rendezvous photos (14 Dec 1972): the LM ascent stage over the Moon, seen from the CSM',
  },
  beresheet: {
    tone: 'loss',
    source:
      'SpaceIL, 11 Apr 2019: engine failure in the final descent; crashed in Mare Serenitatis',
  },
  'hakuto-r-m1': {
    tone: 'loss',
    source: 'ispace, 26 Apr 2023: altitude estimate error; ran out of propellant and crashed',
  },
  'ispace-m2': {
    tone: 'loss',
    source:
      'ispace, 6 Jun 2025: Resilience’s laser rangefinder failed; hard landing in Mare Frigoris',
  },
  schiaparelli: {
    tone: 'loss',
    source: 'ESA, ExoMars 2016 (19 Oct 2016): early parachute release; struck the surface',
  },
  chandrayaan2: {
    tone: 'loss',
    source: 'ISRO, Chandrayaan-2 (6 Sep 2019): the Vikram lander’s hard landing',
  },
  'apollo-1': {
    tone: 'loss',
    source: 'NASA, Apollo 1 (27 Jan 1967): cabin fire in a pad test; the crew died',
  },
};

export function missionDirection(entry: CatalogueEntry): MissionDirection {
  const c = CURATED[entry.id];
  const eyes = new Set<Eye>(entry.crewed ? ['crew'] : []);
  for (const e of c?.eyes ?? []) eyes.add(e);
  return {
    id: entry.id,
    era: eraOf(entry.year),
    eyes: [...eyes],
    signature: c?.signature ?? null,
    tone: c?.tone ?? 'routine',
    sources: c ? [c.source] : [],
  };
}

/** The facts each signature needs, as read from the data the scenes already load. */
export interface SignatureFacts {
  /** The descent archetype, when the mission lands (descent-profiles/<id>.json). */
  descentArchetype?: string;
  descentBody?: string;
  /** Booster recoveries from the launch profile (site and outcome per part). */
  recoveries?: { part: string; site: string; outcome: string }[];
  /** The launch profile's vehicle file, e.g. "saturn-v". */
  launchVehicle?: string;
  /** The mission has a way-home (return) profile. */
  hasReturnProfile?: boolean;
  /** Mission elapsed days in lunar orbit (lunar orbit insertion to trans-Earth injection). */
  lunarOrbit?: { fromMet: number; toMet: number };
  /** The Sun's height over the site at touchdown (deg), where the touchdown time is known. */
  sunElevationDeg?: number;
}

/** The shadow shot needs a low sun: a long shadow, and the horizon and Earth in the same frame. */
export const SHADOW_SUN_MAX_DEG = 15;

/** Whether a mission's signature can be shown truthfully. */
export function signatureFactsHold(d: MissionDirection, f: SignatureFacts): boolean {
  switch (d.signature) {
    case null:
      return true;
    case 'shadow':
      return (
        f.descentBody === 'moon' &&
        f.descentArchetype === 'LUNAR_POWERED' &&
        f.sunElevationDeg != null &&
        f.sunElevationDeg > 0 &&
        f.sunElevationDeg < SHADOW_SUN_MAX_DEG
      );
    case 'skycrane_over':
      return f.descentArchetype === 'MARS_SKYCRANE' && d.eyes.includes('descent_cam');
    case 'rover_selfie':
      return f.descentBody === 'mars' && d.eyes.includes('arm_cam');
    case 'leg_cam':
      return f.descentBody != null && d.eyes.includes('leg_cam');
    case 'tower_catch':
      return (f.recoveries ?? []).some((r) => r.site === 'tower' && r.outcome === 'caught');
    case 'twin_landing':
      return (f.recoveries ?? []).some((r) => r.part === 'strapOns' && r.outcome === 'landed');
    case 'tower_up':
      return f.launchVehicle === 'saturn-v';
    case 'rover_still':
      return f.descentBody === 'moon' && d.eyes.includes('crew');
    case 'csm_window':
      return f.hasReturnProfile === true && d.eyes.includes('crew');
    case 'earthrise': {
      const at = CURATED[d.id]?.atMetDays;
      return (
        d.eyes.includes('crew') &&
        at != null &&
        f.lunarOrbit != null &&
        at > f.lunarOrbit.fromMet &&
        at < f.lunarOrbit.toMet
      );
    }
  }
}

/**
 * ADR-101's variety rule for launch openings: the seeded opening, except where it would repeat the
 * opening (and signature) of the mission before it in its rocket family, in catalogue order. Kept
 * free of repeats by mission-direction.test.ts, which replays every family; never pad_dusk (a
 * daylight launch turns it into pad_wide).
 */
export const OPENING_VARIETY: Readonly<Record<string, OpeningId>> = {
  mars3: 'tower_clear', // proton-k
  dawn: 'tower_clear', // delta-ii
  mangalyaan: 'tower_clear', // pslv
  schiaparelli: 'overhead_drop', // proton-k
  tianwen1: 'tower_clear', // long-march-5
  slim: 'tower_clear', // h-iia
  artemis3: 'overhead_drop', // sls-block-1
  artemis5: 'tower_clear', // sls-block-1
  'starship-mars-crew': 'pad_wide', // starship
  'vega-2': 'pad_wide', // proton-k
  ulysses: 'tower_clear', // space-shuttle-stack
  apollo10: 'pad_wide', // saturn-v
  'vostok-3': 'pad_wide', // vostok-k
  'voskhod-1': 'pad_wide', // voskhod-11a57
  'skylab-1': 'pad_wide', // saturn-v
  'skylab-2': 'tower_clear', // saturn-ib
  'skylab-4': 'pad_wide', // saturn-ib
  inspiration4: 'tower_clear', // falcon-9
  mariner10: 'tower_clear', // atlas-centaur
  'osiris-rex': 'tower_clear', // atlas-v
  dart: 'pad_wide', // falcon-9
  gemini8: 'pad_wide', // titan-ii-glv
  'soyuz-11': 'tower_clear', // soyuz
  'soyuz-t-13': 'overhead_drop', // soyuz
  'sts-1': 'tower_clear', // space-shuttle-stack
  'compton-gro': 'tower_clear', // space-shuttle-stack
  mro: 'pad_wide', // atlas-v
  jwst: 'pad_wide', // ariane-5
  euclid: 'pad_wide', // falcon-9
};

/**
 * The low cloud a launch really had, in place of the seeded cover, where the weather record says.
 * The deck is low cloud only; high cirrus is not drawn. Source: NWS Melbourne, "Apollo Launch
 * Weather Conditions" (weather.gov/smg/apollo).
 */
export const LAUNCH_COVER: Readonly<Record<string, CoverId>> = {
  apollo8: 'clear', // "Cld: SCTxxx(Ci) Vis: 10SM": scattered cirrus, no low cloud
};

/** The low cloud of a mission's launch from its weather record, if one is curated. */
export function missionLaunchCover(id: string): CoverId | undefined {
  return LAUNCH_COVER[id];
}

/** The opening a mission's launch must use for variety, if any. */
export function missionOpening(id: string): OpeningId | undefined {
  return OPENING_VARIETY[id];
}

/** A mission's curated signature by id alone (null when it has none). */
export function missionSignature(id: string): Signature | null {
  return CURATED[id]?.signature ?? null;
}

/** When a mission's signature moment happened (mission elapsed days), if it is one instant. */
export function missionSignatureMet(id: string): number | null {
  return CURATED[id]?.atMetDays ?? null;
}

/** A mission's tone by id alone (the curated losses and triumphs; everything else routine). */
export function missionTone(id: string): Tone {
  return CURATED[id]?.tone ?? 'routine';
}
