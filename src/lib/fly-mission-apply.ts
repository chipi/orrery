import { SIM_DAY_EPOCH_MS } from '$lib/orbital/cislunar/cislunar-sun';
import { planMoonLaunchWindow } from '$lib/orbital/cislunar/plan-moon-launch';
import { geoTransferDv } from '$lib/physics/transfer/lambert-geocentric';
import {
  DEFAULT_MOON_SITE,
  MOON_SITES,
  type MoonSiteId,
} from '$lib/physics/transfer/moon-launch-sites';
import { NO_LOOPS, familyFor, familyKey, type LoopFamily } from '$lib/physics/transfer/loops';
import {
  destinationPos,
  earthPos,
  marsPos,
  returnArc,
  type MissionTimeline,
  type Vec2,
  lambertArc,
} from '$lib/physics/transfer/mission-arc';
import {
  planArrivalEvents,
  planArrivalSpec,
  poweredLander,
  type ArrivalSpec,
  type ReferenceLander,
} from '$lib/fly/arrival-spec';
import {
  HELIO_GRID_EPOCH_SIM_DAY,
  type DestinationId,
  type MoonMissionDestId,
} from '$lib/physics/transfer/lambert-grid.constants';
import { moonFlightName } from '$lib/plan/flight-destination';
import { catalogArrivalSpecs } from '$lib/fly/catalog-arrivals';
import { ARC_STEPS, moonHelioPos, moonHelioArc, buildArcs } from '$lib/fly-moon-arc';
import { MoonNotLoaded } from '$lib/physics/ephemeris/moon';
import { SIM_DAY_0_JD } from '$lib/physics/util/constants';
import {
  buildSplineFromTrajectoryWaypoints,
  parseWaypointDateToMet,
  type TrajectoryWaypoint,
} from '$lib/trajectory-spline';
import {
  buildCislunarTrajectory,
  equatorialOfDateToScene,
  moonEciPos,
  parkingEndPoint,
  type CislunarTrajectory,
} from '$lib/orbital/cislunar/cislunar-geometry';
import {
  buildInterplanetaryTrajectory,
  type InterplanetaryTrajectory,
} from '$lib/interplanetary-geometry';
import { parseDeltaV } from '$lib/physics/util/parse-delta-v';
import { beatSpan, flightBeats } from '$lib/fly/flight-beats';
import { FLYBY_SLOWMO_TO_DAYS } from '$lib/orbital/flyby-shot-schedule';
import { dateToSimDay } from '$lib/sim-day';

/** /plan's grid day 0 (2026-01-01) on the scene clock. */
import { mergeFlightEvents } from '$lib/mission-event-merge';
import { flightHasParams } from '$lib/data/flight-record';
import { missionDestToHeliocentricDestinationId } from '$lib/mission-dest';
import type {
  Destination,
  FlightDataQuality,
  FlightParams,
  Mission,
  MissionEvent,
} from '$types/mission';
import type { LocalizedScenario } from '$types/scenario';

/**
 * Pure mission → /fly state transition. Extracted from
 * src/routes/fly/+page.svelte applyMissionAsLoaded during W9 (#279).
 *
 * Separation of concern:
 *   - Math layer (this module): given a Mission + sensible defaults,
 *     derive every value that drives the /fly scene — timeline,
 *     destination, trajectory arcs, cislunar / interplanetary
 *     trajectory objects, sim-speed cadence, merged events,
 *     LoadedMission DTO.
 *   - UX layer (component): writes the result to $state, calls
 *     analytics, calls the Three.js ref callbacks in the right
 *     order.
 *
 * Nothing here touches Svelte $state, Three.js, or the DOM —
 * everything is plain functions over plain data. Unit tests exercise
 * the timeline + arc derivation directly without mounting a scene.
 */

/**
 * Subset of the LoadedMission shape that lives in /fly +page.svelte.
 * Re-exported here so the component can import the type from the
 * same module that produces it.
 */
export interface LoadedMission {
  /** Mission id from the raw Mission record. Surfaced by /fly's #86
   *  opening sequence to load mission gallery + fleet entries. */
  id?: string;
  name: string;
  vehicle: string;
  /** Destination enum from the raw record — drives the injection burn type
   *  (TLI/TMI/INJECTION) + other destination-keyed logic. */
  dest?: Destination;
  payload: string;
  dv_total: number;
  /** Δv already spent, km/s — only where a source states it (authored scenarios). Null for
   *  missions and /plan picks: no per-mission ledger exists, and the old 94%-of-total stand-in
   *  showed an invented margin (and a permanent CRITICAL below 5 km/s total). */
  dv_used: number | null;
  dep_label: string;
  arr_label: string;
  /** Days from departure to `arr_label`, the HUD's ETA. The film can run past it (Cassini to its
   *  Grand Finale, a Moon flight to splashdown), so it is not the timeline's length. Absent for an
   *  authored scenario: the ETA falls back to the film's end. */
  arrival_days?: number;
  timeline: MissionTimeline;
  isFromData: boolean;
  /** Real flight params from the mission JSON (ADR-027). Optional;
   *  surfaces in the FLIGHT PARAMS HUD group when present. */
  flight?: FlightParams;
  flight_data_quality?: FlightDataQuality;
  /** Editorial blurb (per ADR-017). Used by #86 cinematic opening as
   *  the mission's story-paragraph context. */
  description?: string;
  /** Short agency string (e.g. "NASA / ESA / ASI"). Compound
   *  agencies are split by `resolveAgencyCompound`. */
  agency?: string;
  /** Full agency name (e.g. "NASA/ESA/ASI" for Cassini). Used by #86
   *  opening as the title-card subtitle. */
  agency_full?: string;
  /** ∆v as the original string from the data file (e.g. "1.88 km/s")
   *  — distinct from the parsed `dv_total` number for cases where the
   *  string carries units / annotations the canonical number drops. */
  delta_v_label?: string;
  /** True when outPts is a spline sampled evenly in mission time (a trajectory file): the
   *  ship's motion along it is a real speed. False for the transfer ellipse, sampled evenly
   *  in angle, whose speed comes from vis-viva. */
  arcTimed?: boolean;
  /** The /fly window ends at a perihelion, not at a body (Parker, Solar Orbiter): the camera
   *  frames the craft by the Sun, and activeDestination's Mars is only a stand-in. */
  sunTarget?: boolean;
  /** A /plan flight's liftoff (ms since 1970, UTC): its launch window (RFC-046 decision 12), for
   *  the clock's UTC readout; a mission's comes from its launch entry. */
  planLaunchUtcMs?: number;
  /** The mission record has neither a `flight` block nor a `flight_data_quality`: the mission
   *  panel offers no Fly chip, and a typed URL must not play a launch either (the launcher
   *  falls back to a generic profile for any vehicle string, so STS-51-L would reach orbit). */
  noFlight?: boolean;
  /** Transit days from the raw mission index — used by #86 opening
   *  to surface "TRANSIT · 6.7 years" without recomputing. */
  transit_days?: number;
  /** Cross-links to fleet entries (Phase 3 backfill). Surfaced by
   *  #86 opening as labeled chips. */
  fleet_refs?: Array<{ id: string; role: 'launcher' | 'spacecraft' | 'payload' | 'launch-site' }>;
  /** A /plan flight to a planetary moon (ADR-086): the arc is the HOST planet's
   *  (`activeDestination`), and this names the moon the flight is going to. The moon is
   *  drawn from it. */
  targetMoon?: MoonMissionDestId;
  /** The planet-centred arrival act's numbers (RFC-044 step 6), when the flight has one. */
  arrival?: ArrivalSpec;
  /** A /plan flight that loops the Sun first (RFC-045): its family, for the HUD. */
  loopFamily?: LoopFamily;
  /** A film's later arrival acts, in order (Dawn: Ceres after Vesta; decision 18). */
  laterArrivals?: ArrivalSpec[];
  /** A /plan Moon landing: the catalog lander whose descent it flies (Chandrayaan-3, decision 5).
   *  The Moon has no arrival act: the cislunar scene is its arrival. */
  lunarLander?: ReferenceLander;
}

/** The catalog lander a /plan landing flies, at a planet or moon (its arrival act) or the Moon. */
export function planLander(
  m: Pick<LoadedMission, 'arrival' | 'lunarLander'>,
): ReferenceLander | undefined {
  return m.arrival?.lander ?? m.lunarLander;
}

export interface MissionApplyDefaults {
  /** Fallback when m.departure_date is missing / unparseable. */
  depFallback: number;
  /** Fallback when m.delta_v doesn't parse and m.flight.totals is absent. */
  dvFallback: number;
  /** Fallback for the LAUNCH label when m.departure_date is missing. */
  depLabelFallback: string;
  /** Fallback for the ARRIVAL label when m.arrival_date is missing. */
  arrLabelFallback: string;
}

export interface MissionApplyResult {
  timeline: MissionTimeline;
  /** Always false for mission-driven flows; free-return arcs come
   *  from scenarios. Surfaced so the component can assign it the
   *  same way as scenario / plan results. */
  isFreeReturn: false;
  isMoonMission: boolean;
  activeDestination: DestinationId;
  /** True for SAMPLE RETURN + CREWED mission types; drives the
   *  doubled arr_day and the return-arc construction. */
  isReturnTrip: boolean;
  outPts: Vec2[];
  retPts: Vec2[];
  cislunarTrajectory: CislunarTrajectory | null;
  interplanetaryTrajectory: InterplanetaryTrajectory | null;
  missionMeta: LoadedMission;
  /** Default sim-speed — slower on Moon missions so 0.6-day lunar
   *  phases get enough playback time for the camera-auto-zoom to
   *  read cleanly. */
  simSpeed: number;
  /** Editorial overlay events fused with structural flight events. */
  missionEvents: MissionEvent[];
}

/** Derive the mission timeline from m.departure_date + m.transit_days.
 *  For one-way landings flyby_day == arr_day (no idle gap on scrub). Round trips
 *  (`round_trip` in the record — the translated `type` once decided this, so German or
 *  Japanese readers got one-way Apollos) end at the mission's own Earth return when it records
 *  one after the arrival (Hayabusa2 2,194 days, not twice its 1,302 out; Artemis I 25.45, not
 *  2 x 9; Apollo 17 12.6, not 2 x 4: a Moon round trip used to stop at 2 x transit, so its last
 *  days could not be played, plan A12), else at dep + 2*transit. An Earth-orbit record's
 *  transit_days is already the whole flight. */
function computeTimeline(
  m: Mission,
  depFallback: number,
): { timeline: MissionTimeline; isReturnTrip: boolean } {
  const totalT = flyPathDays(m) || 250;
  const depDay = dateToSimDay(m.departure_date) ?? depFallback;
  const isReturnTrip = m.round_trip === true;
  const flybyOffset = totalT;
  const recorded =
    m.dest === 'EARTH' || m.dest === 'L2' || m.dest === 'L1'
      ? undefined
      : m.flight?.events?.find((e) => e.type === 'earth_return')?.met_days;
  const earthReturn = recorded != null && recorded > flybyOffset ? recorded : undefined;
  const arrOffset = isReturnTrip ? (earthReturn ?? totalT * 2) : totalT;
  return {
    timeline: {
      dep_day: depDay,
      flyby_day: depDay + flybyOffset,
      arr_day: depDay + arrOffset,
    },
    isReturnTrip,
  };
}

/** The sim day the landing act (descent) starts. A round trip's `arr_day` is its Earth return, so a
 *  surface descent (Moon, Mars, asteroid; any `descentBody` but Earth) on one starts at the
 *  recorded `descent_start`, else at the arrival (`flyby_day`); an Earth-return capsule, and a
 *  one-way lander (flyby_day == arr_day), land at `arr_day`. The return arc stays intact. */
/** A probe's entry day for a mission whose film runs on past it (MET days, at the craft):
 *  Galileo's probe at 22:04:44 UTC on 1995-12-07 (NSSDCA arrival timeline; the galileo.json
 *  profile), Huygens at Titan's entry interface about 09:05:50 UTC on 2005-01-14 (huygens.json). */
const PROBE_ENTRY_MET: Readonly<Record<string, number>> = {
  galileo: 2241.2158,
  cassini: 2648.0155,
  // Hayabusa2's first touchdown on Ryugu, mid-stay: its descent_start (hayabusa2.json).
  hayabusa2: 1541.75,
  // Philae's first touchdown at 15:34 GMT comet time on 2014-11-12 (ESA, "Three touchdowns for
  // Rosetta's lander"), less the 192 s the modelled descent from 100 m takes (rosetta.json).
  rosetta: 3907.3451 - 192 / 86_400,
};

/** The day of an orbiter's capture burn: the film's end, unless the film runs on past it in orbit
 *  (Galileo, Cassini, Juno), when it is the burn's own beat. */
export function orbitInsertionDay(
  m: Pick<Mission, 'flight'> & Partial<Pick<Mission, 'id'>>,
  timeline: MissionTimeline,
): number {
  if (!FLY_PATH_TO_LAST_FLYBY.has(m.id ?? '')) return timeline.arr_day;
  const events = m.flight?.events ?? [];
  const oi = events.find((e) => e.type === 'edl_or_oi');
  if (!oi) return timeline.arr_day;
  const beat = flightBeats(m.id ?? '').find((b) => b.view === 'flyby' && b.event === oi.id);
  return timeline.dep_day + (beat ? beat.metS / 86_400 : oi.met_days);
}

/** True when the mission's probe lands inside a film that runs on past it. */
export function landsMidFilm(id: string | undefined): boolean {
  return id != null && id in PROBE_ENTRY_MET;
}

export function landingDay(
  m: Pick<Mission, 'flight'> & Partial<Pick<Mission, 'id'>>,
  timeline: MissionTimeline,
  descentBody: string | null | undefined,
): number {
  if (descentBody == null || descentBody === 'earth') return timeline.arr_day;
  const probe = PROBE_ENTRY_MET[m.id ?? ''];
  if (probe != null) return Math.min(timeline.dep_day + probe, timeline.arr_day);
  if (timeline.arr_day <= timeline.flyby_day) return timeline.arr_day;
  const met = m.flight?.events?.find((e) => e.type === 'descent_start')?.met_days;
  const day = met != null && met > 0 ? timeline.dep_day + met : timeline.flyby_day;
  return Math.min(day, timeline.arr_day);
}

/** Cislunar outbound + (round-trip) return arcs in heliocentric AU.
 *  Renders the trip as Earth+Moon riding Earth's orbital motion so
 *  the heliocentric scale matches Mars missions. */
function buildCislunarArcs(
  timeline: MissionTimeline,
  isReturnTrip: boolean,
): { outPts: Vec2[]; retPts: Vec2[] } {
  const earthAtDep = earthPos(timeline.dep_day);
  // the flight's dates were loaded before the apply (ensureMoonForFlight)
  const moonAtFlyby = moonHelioPos(timeline.flyby_day);
  if (!moonAtFlyby) throw new MoonNotLoaded(SIM_DAY_0_JD + timeline.flyby_day);
  const outPts = moonHelioArc(
    timeline.dep_day,
    timeline.flyby_day,
    earthAtDep,
    moonAtFlyby,
    ARC_STEPS,
  );
  const earthAtReturnArr = earthPos(timeline.arr_day);
  const retPts = isReturnTrip
    ? moonHelioArc(timeline.flyby_day, timeline.arr_day, moonAtFlyby, earthAtReturnArr, ARC_STEPS)
    : [];
  return { outPts, retPts };
}

/** Heliocentric outbound + (sample-return) return arcs. */
function buildHelioArcs(
  timeline: MissionTimeline,
  destination: DestinationId,
  isReturnTrip: boolean,
  arrivalVInfKms: number | null,
): { outPts: Vec2[]; retPts: Vec2[] } {
  const arcs = buildArcs(timeline, false, destination, arrivalVInfKms);
  if (!isReturnTrip) return { outPts: arcs.out, retPts: arcs.ret };
  const earthRet = earthPos(timeline.arr_day);
  const from = arcs.out[arcs.out.length - 1];
  const retPts =
    lambertArc(from, earthRet, timeline.flyby_day, timeline.arr_day, ARC_STEPS) ??
    returnArc(from, earthRet, ARC_STEPS);
  return { outPts: arcs.out, retPts };
}

/** Build the LoadedMission DTO. Prefers the structured
 *  `flight.totals.total_dv_km_s` when present (ADR-027 backward-
 *  compat shim); falls back to parseDeltaV(). */
function buildMissionMeta(
  m: Mission,
  timeline: MissionTimeline,
  defaults: MissionApplyDefaults,
): LoadedMission {
  const dvTotal = parseDeltaV(m.delta_v, defaults.dvFallback);
  const dvTotalCanonical = m.flight?.totals?.total_dv_km_s ?? dvTotal;
  return {
    id: m.id,
    name: m.name ?? m.id,
    vehicle: m.vehicle ?? '—',
    dest: m.dest,
    payload: m.payload ?? '—',
    dv_total: dvTotalCanonical,
    dv_used: null,
    dep_label: m.departure_date ?? defaults.depLabelFallback,
    arr_label: m.arrival_date ?? defaults.arrLabelFallback,
    ...(m.transit_days != null ? { arrival_days: m.transit_days } : {}),
    timeline,
    isFromData: true,
    flight: m.flight,
    flight_data_quality: m.flight_data_quality,
    noFlight: !flightHasParams(m.flight) && m.flight_data_quality == null,
    description: m.description,
    agency: m.agency,
    agency_full: m.agency_full,
    delta_v_label: m.delta_v,
    transit_days: m.transit_days,
    fleet_refs: m.fleet_refs,
  };
}

/** A sample return's stay at its target (decision 8, operator 2026-12-01). From the arrival to
 *  its recorded departure (a `tli_or_tmi` after the arrival: OSIRIS-REx leaving Bennu on day
 *  1705) the craft rides the target, and the return leg runs from there to the Earth return;
 *  before, the return started at the arrival and the badge read RETURN for the whole stay. A
 *  return not yet flown or recorded (MMX: an arrival, no departure, no Earth return) stays to the
 *  end with no return leg drawn. Null when the record names neither. */
export function stayAtTarget(
  m: Pick<Mission, 'flight'>,
  timeline: MissionTimeline,
  dest: DestinationId,
): { ret_day: number; stay: Vec2[]; retPts: Vec2[] } | null {
  const events = m.flight?.events ?? [];
  const transit = timeline.flyby_day - timeline.dep_day;
  const leaves = events.find((e) => e.type === 'tli_or_tmi' && e.met_days > transit)?.met_days;
  let retDay: number;
  let drawReturn: boolean;
  if (leaves != null && timeline.dep_day + leaves < timeline.arr_day) {
    retDay = timeline.dep_day + leaves;
    drawReturn = true;
  } else if (
    !events.some((e) => e.type === 'earth_return') &&
    events.some((e) => e.type === 'arrival' || e.type === 'edl_or_oi')
  ) {
    retDay = timeline.arr_day;
    drawReturn = false;
  } else return null;
  const at = (d: number) => (dest === 'mars' ? marsPos(d) : destinationPos(d, dest));
  const n = Math.max(2, Math.min(400, Math.ceil(retDay - timeline.flyby_day) + 1));
  const stay = Array.from({ length: n }, (_, i) =>
    at(timeline.flyby_day + ((retDay - timeline.flyby_day) * i) / (n - 1)),
  );
  const home = earthPos(timeline.arr_day);
  const retPts = drawReturn
    ? (lambertArc(stay[n - 1], home, retDay, timeline.arr_day, ARC_STEPS) ??
      returnArc(stay[n - 1], home, ARC_STEPS))
    : [];
  return { ret_day: retDay, stay, retPts };
}

/** The body /fly ends at for missions whose dest has none: the comets and asteroids (without
 *  it the generic COMET / ASTEROID dest fell back to Mars, and Giotto, Rosetta, Hayabusa2 and
 *  NEAR flew to Mars) and Ulysses, whose /fly window ends at its Jupiter flyby before the
 *  polar passes. */
const FLY_TARGET: Record<string, DestinationId> = {
  giotto: 'halley',
  rosetta: '67p',
  hayabusa2: 'ryugu',
  'near-shoemaker': 'eros',
  ulysses: 'jupiter',
};

/** Flyby missions whose /fly path runs on past the target to the record's last flyby: Giotto
 *  was a flyby probe, and Halley (1986) was the first of its three encounters, then Earth (1990)
 *  and Grigg-Skjellerup (1992), operator 2026-12-01. Ending the path at Halley left the craft
 *  parked there, reading ARRIVED, with two encounters still ahead. The same holds for New
 *  Horizons (Pluto 2015, then Arrokoth 2019) and Vega 1 and 2 (Venus 1985, then Halley 1986),
 *  operator 2026-12-02. Voyager 1 runs on past Saturn to its last milestone, one light-day from
 *  Earth in 2026 (operator 2026-12-03). Galileo, Cassini and Juno run on past orbit insertion
 *  through their years in orbit to their last beat (operator, 2026-12-10), and Rosetta at 67P
 *  through Philae's landing to its own descent onto the comet in 2016. */
/** Farthest a labelled waypoint is snapped onto its body: past the planets' element error
 *  (~0.03 AU at Saturn) a measured pass is kept where it was flown. */
const SNAP_MAX_AU = 0.03;

/** A probe an orbiter released before its insertion, whose descent act follows the arrival act.
 *  Galileo's entered Jupiter before JOI (decision 17). Spacecraft names, the same in every
 *  language. */
const RELEASED_AT_ARRIVAL: Readonly<Record<string, { name: string; enteredBeforeBurn?: boolean }>> =
  {
    'mars-express': { name: 'Beagle 2' },
    galileo: { name: 'Galileo Probe', enteredBeforeBurn: true },
  };

const FLY_PATH_TO_LAST_FLYBY = new Set([
  'cassini',
  'dawn',
  'galileo',
  'giotto',
  'juno',
  'new-horizons',
  'pioneer-10',
  'pioneer-11',
  'rosetta',
  'ulysses',
  'vega-1',
  'vega-2',
  'voyager-1',
  'voyager-2',
]);

/** Sun missions whose film runs to their last event, a perihelion (operator plan, 2026-12-16):
 *  Parker to its 22nd (2024-12-24), Solar Orbiter to its first polar imaging (2026-02-18). Their
 *  JPL Horizons paths run on to those dates (scripts/fly/horizons-fly-paths.ts RUN_ON_TO). */
const FLY_PATH_TO_LAST_EVENT = new Set(['parker-solar-probe', 'solar-orbiter']);

/** The MET /fly's outbound path ends at: transit_days, the last event for the Sun missions above,
 *  or the last flyby or milestone for the missions above them. A beat (flight-beats.ts) holds the end past it, so the closing fade does not
 *  cut its shot: a flyby's slow passage (Pioneer 11 at Saturn), a milestone's span (Voyager 2 at
 *  the heliopause). */
export function flyPathDays(m: Pick<Mission, 'id' | 'transit_days' | 'flight'>): number {
  const transit = m.transit_days ?? 0;
  if (FLY_PATH_TO_LAST_EVENT.has(m.id))
    return Math.max(transit, ...(m.flight?.events ?? []).map((e) => e.met_days ?? 0));
  if (!FLY_PATH_TO_LAST_FLYBY.has(m.id)) return transit;
  const flybys = (m.flight?.events ?? [])
    .filter((e) => (e.type === 'flyby' || e.type === 'milestone') && e.met_days != null)
    .map((e) => e.met_days!);
  const beatEnds = flightBeats(m.id)
    .filter((b) => b.view === 'flyby' || b.view === 'milestone')
    .map((b) =>
      b.view === 'flyby' ? b.metS / 86_400 + FLYBY_SLOWMO_TO_DAYS : beatSpan(b).to / 86_400,
    );
  return Math.max(transit, ...flybys, ...beatEnds);
}

/** The heliocentric body /fly flies a mission to, or null when /fly has no body for it
 *  (Parker and Solar Orbiter fly to perihelia, not to a body): the scene then keeps Mars as
 *  a stand-in, and the HUD must not report a distance to it. */
export function flyDestinationOf(m: Pick<Mission, 'id' | 'dest'>): DestinationId | null {
  return missionDestToHeliocentricDestinationId(m.dest) ?? FLY_TARGET[m.id] ?? null;
}

/** The body the HUD's FROM TARGET measures to at `met`. Past the target on a path that runs on
 *  (flyPathDays) it is the last flyby's body, so Vega at Halley does not read 206 million km
 *  from Venus; Giotto keeps Halley, as /fly has no ephemeris for Grigg-Skjellerup. */
export function flyHudTargetAt(
  m: Pick<Mission, 'id' | 'dest'> & Partial<Pick<Mission, 'transit_days' | 'flight'>>,
  met: number,
): DestinationId | null {
  const dest = flyDestinationOf(m);
  if (!FLY_PATH_TO_LAST_FLYBY.has(m.id) || met <= (m.transit_days ?? 0)) return dest;
  const last = (m.flight?.events ?? [])
    .filter((e) => e.type === 'flyby' && e.met_days != null)
    .sort((a, b) => b.met_days! - a.met_days!)[0];
  const label = last?.label_en ?? last?.label;
  return (label ? labelToPlanetId(label) : null) ?? dest;
}

/** The bodies a mission flies past (its `flyby` events), in MET order and once each, for the 2D
 *  view: Voyager 2 draws Jupiter, Saturn, Uranus and Neptune, not Neptune alone (B1). */
export function flybyBodyIds(m: Pick<Mission, 'flight'>): DestinationId[] {
  const ids: DestinationId[] = [];
  const flybys = (m.flight?.events ?? [])
    .filter((e) => e.type === 'flyby' && e.met_days != null)
    .sort((a, b) => a.met_days! - b.met_days!);
  for (const e of flybys) {
    const id = labelToPlanetId(e.label_en ?? e.label ?? '');
    // Earth is the 2D origin, always drawn: an Earth flyby (Cassini, Galileo) is not another body.
    if (id && (id as string) !== 'earth' && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * The full transition. Pass in the Mission + default fallbacks; get
 * back every value the component needs to write to $state.
 */

/** Optional shape passed alongside the Mission when /fly has loaded
 *  the matching /static/data/trajectories/<id>.json. When supplied,
 *  computeMissionApply uses a Catmull-Rom spline through the labeled
 *  waypoints instead of the single Keplerian half-ellipse — gives
 *  grand-tour missions (Cassini's VVEJGA, Voyager's planetary tour,
 *  etc.) a trajectory that actually passes through each flyby planet. */
export interface TrajectoryOverride {
  waypoints: TrajectoryWaypoint[];
}

export function computeMissionApply(
  m: Mission,
  defaults: MissionApplyDefaults,
  trajectoryOverride?: TrajectoryOverride,
): MissionApplyResult {
  const computed = computeTimeline(m, defaults.depFallback);
  let timeline = computed.timeline;
  const isReturnTrip = computed.isReturnTrip;
  // EARTH (Earth-orbit missions: Apollo 7/9, Mercury/Gemini/Skylab, Shuttle
  // LEO sorties, ISS expeditions) reuses the cislunar / Earth-centric view
  // since there is no heliocentric trajectory to draw — Apollo 7 + 9 ride
  // this branch with /fly's cislunar parametric fallback.
  const isMoonMission =
    m.dest === 'MOON' || m.dest === 'EARTH' || m.dest === 'L2' || m.dest === 'L1';
  const activeDestination = flyDestinationOf(m) ?? ('mars' as DestinationId);

  let cislunarTrajectory: CislunarTrajectory | null = null;
  let interplanetaryTrajectory: InterplanetaryTrajectory | null = null;
  let outPts: Vec2[];
  let retPts: Vec2[];
  let arcTimed = false;

  if (isMoonMission) {
    cislunarTrajectory = buildCislunarTrajectory(m.flight?.cislunar_profile, {
      dep_day_sim: timeline.dep_day,
      transit_days: m.transit_days ?? 0,
      is_return_trip: isReturnTrip,
    });
    ({ outPts, retPts } = buildCislunarArcs(timeline, isReturnTrip));
  } else {
    const interplanetaryReturnType = m.flight?.interplanetary_profile?.return?.type;
    const isInterplanetaryReturnTrip =
      !!interplanetaryReturnType && interplanetaryReturnType !== 'none';
    if (m.flight?.events && m.flight.events.length > 0) {
      interplanetaryTrajectory = buildInterplanetaryTrajectory(m.flight?.interplanetary_profile, {
        dep_day_sim: timeline.dep_day,
        transit_days: m.transit_days ?? 0,
        is_return_trip: isInterplanetaryReturnTrip,
        arrival_vinf_kms: m.flight?.arrival?.v_infinity_km_s ?? null,
      });
    }
    const vInfKms = m.flight?.arrival?.v_infinity_km_s ?? null;
    // Spline branch — replace LABELED waypoints (Launch, Venus #1,
    // Earth, Jupiter, Saturn etc.) with the actual heliocentric
    // position of the matched planet at that MET, so the trajectory
    // anchors land ON the real planet positions. The spacecraft glyph
    // + milestone diamond + planet mesh then all coincide at flyby
    // moments — acceptance criteria from the iterative debug session.
    // CRUISE waypoints (the unlabeled in-between control points) stay
    // raw from /explore for shape — their large y values give the
    // trajectory its 3D climb between the ecliptic-anchored flybys.
    let splineOut: Vec2[] | null = null;
    if (trajectoryOverride && trajectoryOverride.waypoints.length >= 2 && m.departure_date) {
      const remap = (wp: TrajectoryWaypoint): TrajectoryWaypoint => {
        const planet = wp.label ? labelToPlanetId(wp.label) : null;
        if (!planet) return wp; // cruise waypoint — use /explore data raw
        const met = parseWaypointDateToMet(wp.date, m.departure_date!);
        if (isNaN(met)) return wp;
        const realPos =
          planet === ('earth' as DestinationId)
            ? earthPos(timeline.dep_day + met)
            : destinationPos(timeline.dep_day + met, planet);
        // Spline goes CLOSE TO the planet on a flyby, not THROUGH it.
        // Launch + final-arrival anchors stay at the planet centre
        // (ship starts on Earth, ends on Saturn). Intermediate flybys
        // get a small +y offset so the trajectory tube + ship glyph
        // pass just above the planet's mesh — matches what the
        // reference NASA mission-art compositions show (Cassini-Venus,
        // Galileo-Jupiter etc. — close pass, not coincident).
        // Magnitude: 1.5 × planet visual radius (in scene units →
        // AU via SCALE_3D=80). Direction: +y (above ecliptic) — a
        // fixed convention that reads naturally regardless of where
        // the planet sits on its orbit.
        const label = wp.label ?? '';
        const isLaunch = /^launch/i.test(label);
        const isFinalArrival = /insertion|orbit insertion|arrival|edl|edl_or_oi/i.test(label);
        const isIntermediateFlyby = !isLaunch && !isFinalArrival;
        // Planet visual radii (mirror of DEST_STYLE in fly-helio-scene)
        // — kept here so the math layer doesn't import Three.js.
        const FLYBY_RADIUS_AU: Record<string, number> = {
          mercury: 1.0 / 80,
          venus: 2.5 / 80,
          earth: 2.6 / 80,
          mars: 1.9 / 80,
          jupiter: 5.5 / 80,
          saturn: 4.8 / 80,
          uranus: 3.4 / 80,
          neptune: 3.4 / 80,
          pluto: 0.9 / 80,
          arrokoth: 0.5 / 80,
          ceres: 0.6 / 80,
          vesta: 0.45 / 80,
          psyche: 0.4 / 80,
          bennu: 0.3 / 80,
          halley: 0.35 / 80,
          '67p': 0.3 / 80,
          // #341 Batch 5 small bodies — mirror of DEST_STYLE sizes.
          itokawa: 0.35 / 80,
          didymos: 0.4 / 80,
          dimorphos: 0.25 / 80,
          donaldjohanson: 0.3 / 80,
          eurybates: 0.45 / 80,
          polymele: 0.35 / 80,
          leucus: 0.4 / 80,
          orus: 0.4 / 80,
          patroclus: 0.55 / 80,
          menoetius: 0.5 / 80,
          ryugu: 0.35 / 80,
          eros: 0.45 / 80,
        };
        // The +y offset lifts the trajectory above the planet's pole
        // so the line and the ship glyph at the flyby moment skim
        // CLOSE BY the planet, not through its interior. Bumped 0.4×
        // → 1.3× — the prior 0.4× was inside the planet's render
        // sphere (radius = 1.0 scene unit × planet_radius), which
        // depth-tested the ship glyph as occluded by the planet at
        // the iconic-moment freeze. 1.3× puts the line cleanly above
        // the planet's pole (130 % of radius), so the ship reads as
        // foreground silhouette against the planet's lit disc at
        // peak, never inside or behind it.
        // A measured pass farther out than the planets' element error (Cassini at Jupiter,
        // 0.065 AU) is drawn where it was flown, not pulled onto the body.
        const missAu = Math.hypot(
          wp.x - realPos.x,
          (wp.y ?? 0) - (realPos.y ?? 0),
          (wp.z ?? 0) - realPos.z,
        );
        if (missAu > SNAP_MAX_AU) return wp;
        const offsetY = isIntermediateFlyby ? 1.3 * (FLYBY_RADIUS_AU[planet] ?? 0.03) : 0;
        return {
          date: wp.date,
          label: wp.label,
          x: realPos.x,
          y: (realPos.y ?? 0) + offsetY,
          z: realPos.z,
        };
      };
      const snapped = trajectoryOverride.waypoints.map((wp) => remap(wp));
      // A measured path (JPL Horizons) has a point every day near each event, and the body sits
      // up to ~0.03 AU from the craft's measured flyby point (the planets' approximate elements;
      // a real pass at a few million km). Moving the event point alone would kink the path:
      // its offset fades out over the neighbouring SNAP_BLEND_DAYS instead.
      const SNAP_BLEND_DAYS = 15;
      const shifts = trajectoryOverride.waypoints.flatMap((wp, i) => {
        const to = snapped[i]!;
        if (to === wp) return [];
        const met = parseWaypointDateToMet(wp.date, m.departure_date!);
        return isNaN(met)
          ? []
          : [
              {
                met,
                dx: to.x - wp.x,
                dy: (to.y ?? 0) - (wp.y ?? 0),
                dz: (to.z ?? 0) - (wp.z ?? 0),
              },
            ];
      });
      const remapped = snapped.map((wp, i) => {
        if (wp !== trajectoryOverride.waypoints[i] || !shifts.length) return wp;
        const met = parseWaypointDateToMet(wp.date, m.departure_date!);
        let { x, y = 0, z = 0 } = wp;
        for (const s of shifts) {
          const w = 1 - Math.abs(met - s.met) / SNAP_BLEND_DAYS;
          if (!(w > 0)) continue;
          x += s.dx * w;
          y += s.dy * w;
          z += s.dz * w;
        }
        return { ...wp, x, y, z };
      });
      // Drop any post-arrival waypoints (Cassini's Grand Finale at MET
      // 7269 is in the trajectory file but the mission arc proper ends
      // at SOI MET 2451). Without this clamp, the spline spans MET 0
      // → 7269 while spacecraftPos's t parameter maps 0..1 over MET
      // 0..2451 (arr_day - dep_day), so outPts[39] (where the ship
      // looks up its position at t≈0.08) is at spline-MET ~568 not
      // MET 193 — every planet anchor drifts further outboard than
      // it should. flyPathDays (transit_days, or the last flyby) is where the path ends.
      const arrMet = flyPathDays(m);
      const inMission = remapped.filter((wp) => {
        const met = parseWaypointDateToMet(wp.date, m.departure_date!);
        return !isNaN(met) && met <= arrMet + 1;
      });
      // Sample density: 500 points across the mission so the linear
      // lerpPoint between adjacent samples doesn't miss the planet
      // anchors. With 97 samples (the Keplerian-arc default), a 2451-
      // day Cassini mission has samples 25 days apart — Venus at
      // MET 193 falls between samples at 178 and 204, and the lerp
      // overshoots/undershoots Venus's actual position. 500 samples
      // = 4.9 days/sample, so the lerp lands within a few fractions
      // of an AU of every waypoint. A dense path gets 2 samples per waypoint (up to 2400):
      // BepiColombo's and MESSENGER's 88-day Mercury loops at 500 samples were ~25°-a-step
      // polygons. A path that runs on past its target (Giotto) gets four samples a day where the
      // cap allows: the target is then mid-path, not the exact end point, and at 3.9 days a
      // sample the lerp put the ship 0.004 AU (640,000 km) off Halley, passed at 596 km and
      // moving 0.024 AU a day at perihelion; at one a day Vega 1 was still 0.0047 AU off it.
      const pathPts = inMission.length >= 2 ? inMission : remapped;
      const metOf = (wp: TrajectoryWaypoint) => parseWaypointDateToMet(wp.date, m.departure_date!);
      const spanDays =
        arrMet > (m.transit_days ?? 0)
          ? Math.ceil(metOf(pathPts[pathPts.length - 1]) - metOf(pathPts[0])) || 0
          : 0;
      const samples = buildSplineFromTrajectoryWaypoints(
        pathPts,
        m.departure_date,
        Math.min(2400, Math.max(500, 2 * pathPts.length, 4 * spanDays + 1)),
      );
      if (samples && samples.length >= 2) {
        splineOut = samples.map((p) => ({ x: p.x, y: p.y, z: p.z }));
      }
    }
    if (splineOut) {
      outPts = splineOut;
      arcTimed = true;
      retPts = []; // spline missions end at their target; no return flights (scope rule 2026-11-02)
    } else {
      ({ outPts, retPts } = buildHelioArcs(timeline, activeDestination, isReturnTrip, vInfKms));
    }
    const stayed = isReturnTrip ? stayAtTarget(m, timeline, activeDestination) : null;
    if (stayed) {
      timeline = { ...timeline, ret_day: stayed.ret_day, stay: stayed.stay };
      retPts = stayed.retPts;
    }
  }

  // A catalog orbiter flies the arrival act from Horizons' conics (6e); a film that flies on after
  // its first orbit gets it mid-film (decision 16); a probe released before arrival (Beagle 2)
  // descends after it.
  const acts = isReturnTrip
    ? []
    : catalogArrivalSpecs(
        m.id,
        m.flight?.arrival?.orbit_insertion_dv_km_s ?? undefined,
        RELEASED_AT_ARRIVAL[m.id],
      );
  const arrival = acts[0];
  return {
    timeline,
    isFreeReturn: false,
    isMoonMission,
    activeDestination,
    isReturnTrip,
    outPts,
    retPts,
    cislunarTrajectory,
    interplanetaryTrajectory,
    missionMeta: {
      ...buildMissionMeta(m, timeline, defaults),
      arcTimed,
      sunTarget: !isMoonMission && flyDestinationOf(m) === null,
      ...(arrival ? { arrival } : {}),
      ...(acts.length > 1 ? { laterArrivals: acts.slice(1) } : {}),
    },
    // Moon missions are 4-12 days vs Mars's 200+. Default 0.4 ×
    // gives a typical lunar phase ~1.5–2 s of playback so the
    // camera auto-zoom has time to read. Mars + outer-system stick
    // with the 7 d/s baseline.
    simSpeed: isMoonMission ? 0.4 : 7,
    missionEvents: mergeFlightEvents(m.events, m.flight?.events),
  };
}

/** Parse a /explore waypoint label like "Venus #1 — gravity assist"
 *  or "Saturn orbit insertion" to a /fly DestinationId. Returns null
 *  when no planet name appears (e.g. unlabeled cruise waypoints). */
export function labelToPlanetId(label: string): DestinationId | null {
  const lower = label.toLowerCase();
  const planets: DestinationId[] = [
    'mercury',
    'venus',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    // Pluto + Arrokoth — needed so NH's trajectory.json waypoints at
    // those labels get remapped onto destinationPos() so the ship
    // glyph coincides with the destinationMesh (both use the same
    // heliocentric lookup). Without this, the trajectory waypoint
    // stays at the raw (x, y, z) from /explore — which can be 20+ AU
    // away from where the destinationMesh thinks the body is, and the
    // iconic flyby composition ends up framing empty space.
    'pluto',
    'arrokoth',
    // Asteroid destinations — Dawn (Vesta + Ceres), Psyche (Psyche),
    // OSIRIS-REx (Bennu). Same remap rationale: route the trajectory
    // waypoint through destinationPos() so the ship glyph coincides
    // with the destinationMesh at the iconic moment.
    'ceres',
    'vesta',
    'psyche',
    'bennu',
    // Comet nuclei — Giotto/Halley + Rosetta/67P. Same remap rationale:
    // route trajectory waypoints through destinationPos() so the ship
    // glyph coincides with the comet mesh at the iconic moment.
    'halley',
    '67p',
    // #341 Batch 5 small bodies — DART/Dimorphos, Lucy multi-Trojan,
    // Hayabusa/Itokawa. Same remap rationale.
    'itokawa',
    'dimorphos',
    'didymos',
    'donaldjohanson',
    'eurybates',
    'polymele',
    'leucus',
    'orus',
    'patroclus',
    'menoetius',
    'ryugu',
  ];
  for (const p of planets) {
    if (lower.includes(p)) return p;
  }
  // Whole word: "aerosol" or "zeros" must not resolve to Eros.
  if (/\beros\b/.test(lower)) return 'eros' as DestinationId;
  // Churyumov synonym → 67P
  if (lower.includes('churyumov')) return '67p' as DestinationId;
  if (lower.includes('earth') || lower.includes('launch')) return 'earth' as DestinationId;
  return null;
}

/** Result of applying a LocalizedScenario (e.g. ORRERY DEMO free-
 *  return) to the /fly scene. Narrower than MissionApplyResult: all
 *  scenarios are heliocentric, Mars-bound, free-return; cislunar /
 *  interplanetary trajectories don't apply. */
export interface ScenarioApplyResult {
  timeline: MissionTimeline;
  /** Always true — scenarios are free-return demos. */
  isFreeReturn: true;
  /** Always false — scenarios never run cislunar. */
  isMoonMission: false;
  /** Always 'mars' — current scenario corpus is Mars-bound. */
  activeDestination: DestinationId;
  outPts: Vec2[];
  retPts: Vec2[];
  /** Always null — heliocentric flow. */
  cislunarTrajectory: null;
  /** Always null — synthesised scenarios don't ship structural events. */
  interplanetaryTrajectory: null;
  missionMeta: LoadedMission;
  missionEvents: MissionEvent[];
}

/**
 * Pure scenario → /fly state transition. Used for the default ORRERY
 * DEMO bootstrap and any future free-return teaching scenarios.
 */
export function computeScenarioApply(s: LocalizedScenario): ScenarioApplyResult {
  const timeline: MissionTimeline = {
    dep_day: s.dep_day,
    flyby_day: s.flyby_day,
    arr_day: s.arr_day,
  };
  const activeDestination: DestinationId = 'mars';
  const arcs = buildArcs(timeline, true);
  return {
    timeline,
    isFreeReturn: true,
    isMoonMission: false,
    activeDestination,
    outPts: arcs.out,
    retPts: arcs.ret,
    cislunarTrajectory: null,
    interplanetaryTrajectory: null,
    missionMeta: {
      name: s.name,
      vehicle: s.vehicle,
      payload: s.payload,
      dv_total: s.dv_total_km_s,
      dv_used: s.dv_used_km_s,
      dep_label: s.dep_label,
      arr_label: s.arr_label,
      timeline,
      isFromData: true,
    },
    missionEvents: s.events,
  };
}

/**
 * Closest-approach moment as a fraction of total transit time for
 * LANDING (one-way) plan selections. 0.95 is a teaching simplification
 * — actual closest-approach varies per Lambert solution but isn't
 * returned by the pre-computed porkchop grid. Documented here so a
 * future improvement (real closest-approach from the solver) has a
 * single knob.
 */
export const FLYBY_OFFSET_FRACTION = 0.95;

export type PlanSelectionType = 'ORBIT' | 'LANDING' | 'FLYBY';

/** /plan's `?type=`: orbit, landing or flyby; anything else is an orbit, /plan's default (RFC-044).
 *  An orbit flies one way like a landing; its arrival act is RFC-044 step 6. */
export function planTypeFromParam(param: string | null): PlanSelectionType {
  const t = (param ?? '').toUpperCase();
  return t === 'LANDING' || t === 'FLYBY' ? t : 'ORBIT';
}

export interface PlanApplyDefaults {
  /** Fallback dv (km/s) — used as dv_total (dv_used stays null) since
   *  the porkchop grid doesn't return per-mission delta-v. */
  dvFallback: number;
}

/** What /plan hands /fly beyond the arc: the chosen rocket, its payload line, the mission's
 *  destination enum and, for a planetary moon, the moon (UXD-042). All optional: a /fly URL
 *  without `rocket=` still flies, as before. */
export interface PlanFlightExtras {
  vehicle?: string;
  payload?: string;
  fleet_refs?: LoadedMission['fleet_refs'];
  dest?: Destination;
  targetMoon?: MoonMissionDestId;
  /** Loops round the Sun first (RFC-045): the plan's family, none by default. */
  family?: LoopFamily;
  /** The Moon's launch site (RFC-046): the plan's, Kennedy by default. */
  site?: MoonSiteId;
}

export interface PlanApplyResult {
  timeline: MissionTimeline;
  /** FLYBY = free-return; LANDING and ORBIT = one-way. */
  isFreeReturn: boolean;
  /** Always false — /plan flow is heliocentric only. */
  isMoonMission: false;
  activeDestination: DestinationId;
  outPts: Vec2[];
  retPts: Vec2[];
  /** Always null. */
  cislunarTrajectory: null;
  /** Always null — synthesised plan paths don't carry structural events. */
  interplanetaryTrajectory: null;
  missionMeta: LoadedMission;
  /** Always [] — no editorial events. */
  missionEvents: MissionEvent[];
  /** Test-hook signal for the URL-load gate; matches the prior
   *  `plan-<dest>-<type>` shape exactly. */
  appliedId: string;
}

/**
 * Pure /plan selection → /fly state. Used when /fly receives
 * `?dest=...&type=...&dep=N&tof=N` (no `?mission=`), per ADR-026
 * §FLY-button experience.
 *
 * - FLYBY = free-return: outbound terminates at depDay + tof (the
 *   porkchop's TOF is time-to-target); return leg sweeps back to a
 *   synthesised arr_day = dep + 2·tof (approximation — the
 *   porkchop solves outbound only). returnArc geometry adjusts to
 *   whatever Earth position arr_day picks out.
 * - LANDING and ORBIT = one-way: flyby_day at FLYBY_OFFSET_FRACTION·tof for
 *   the visual waypoint, arr_day = dep + tof for the arrival.
 */
export function computePlanApply(
  dest: DestinationId,
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
  defaults: PlanApplyDefaults,
  extras: PlanFlightExtras = {},
): PlanApplyResult {
  const isFlyby = type === 'FLYBY';
  // A flight with an arrival act knows its real arrival: the cruise arc runs to it (RFC-044 step 6).
  // A moon trip, or a destination without loop charts, flies no loops (RFC-045 decision 2).
  const family = extras.targetMoon ? NO_LOOPS : familyFor(dest, extras.family ?? NO_LOOPS);
  const arrival = planArrivalSpec(dest, type, depDay, tofDays, extras.targetMoon, family);
  // A flyby with an arrival act ends leaving the planet's sphere (decision 6): no return leg, which
  // nothing in the plan priced. Other flybys keep the free return until their act lands.
  const freeReturn = isFlyby && !arrival;
  const flybyOffset = isFlyby || arrival ? tofDays : Math.floor(tofDays * FLYBY_OFFSET_FRACTION);
  const arrOffset = freeReturn ? tofDays * 2 : tofDays;
  const timeline: MissionTimeline = {
    dep_day: depDay,
    flyby_day: depDay + flybyOffset,
    arr_day: depDay + arrOffset,
  };
  const arcs = buildArcs(timeline, freeReturn, dest, null, family);
  const destLabel = dest.charAt(0).toUpperCase() + dest.slice(1);
  return {
    timeline,
    isFreeReturn: freeReturn,
    isMoonMission: false,
    activeDestination: dest,
    outPts: arcs.out,
    retPts: arcs.ret,
    cislunarTrajectory: null,
    interplanetaryTrajectory: null,
    missionMeta: {
      name: extras.targetMoon
        ? moonFlightName(extras.targetMoon, type)
        : `EARTH → ${destLabel.toUpperCase()} · ${type}`,
      vehicle: extras.vehicle ?? '—',
      payload: extras.payload ?? '—',
      ...(extras.dest ? { dest: extras.dest } : {}),
      ...(extras.fleet_refs ? { fleet_refs: extras.fleet_refs } : {}),
      ...(extras.targetMoon ? { targetMoon: extras.targetMoon } : {}),
      ...(arrival ? { arrival } : {}),
      ...(family.loops > 0 ? { loopFamily: family } : {}),
      dv_total: defaults.dvFallback,
      dv_used: null,
      dep_label: `Day ${depDay}`,
      arr_label: `Day ${depDay + arrOffset}`,
      arrival_days: arrOffset,
      timeline,
      isFromData: true,
    },
    missionEvents: arrival ? planArrivalEvents(arrival, tofDays) : [],
    appliedId: `plan-${extras.targetMoon ?? dest}-${type}${family.loops > 0 ? `-${familyKey(family)}` : ''}`,
  };
}

/**
 * Cislunar variant of {@link PlanApplyResult}. The heliocentric result locks
 * `isMoonMission: false` / `cislunarTrajectory: null`; the Moon path (ADR-085)
 * is the mirror — a cislunar trajectory, no heliocentric arcs of its own.
 */
export interface MoonPlanApplyResult {
  timeline: MissionTimeline;
  isFreeReturn: boolean;
  isMoonMission: true;
  activeDestination: DestinationId;
  outPts: Vec2[];
  retPts: Vec2[];
  cislunarTrajectory: CislunarTrajectory;
  interplanetaryTrajectory: null;
  missionMeta: LoadedMission;
  missionEvents: MissionEvent[];
  appliedId: string;
}

/**
 * Pure /plan → /fly state for the geocentric Moon (ADR-085 · #308). Used when
 * /fly receives `?dest=moon&dep=N&tof=N` — the trip planned on /plan's
 * Earth→Moon porkchop becomes the cislunar trip /fly flies, so the two routes
 * stay consistent. The porkchop TOF is the translunar transit; a default parametric cislunar
 * trajectory is built from dep + tof (no per-mission `cislunar_profile`: a synthesised teaching
 * flight). ORBIT goes into /plan's 100 km orbit (R_LLO); LANDING then descends as Chandrayaan-3's
 * own film does ('orbit_and_land'); FLYBY is the free return TLI alone gives (Apollo 13's path):
 * the pass at the TOF, then back to Earth, the flight twice as long.
 */
export function computePlanApplyMoon(
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
  defaults: PlanApplyDefaults,
  extras: PlanFlightExtras = {},
): MoonPlanApplyResult {
  const landing = type === 'LANDING';
  const freeReturn = type === 'FLYBY';
  // /plan's days count from its grid's 2026-01-01; the scene clock (sim days) from 2000-01-01, and
  // the Moon it draws is the real one on that date (RFC-046): the flight runs on the scene clock.
  const simDep = depDay + HELIO_GRID_EPOCH_SIM_DAY;
  // An orbit arrives at the END of the transit (tliEndMET = transit_days); a flyby's pass is put
  // there too (events.arrival), not mid-transit, since the TOF is time-to-Moon.
  // The site's planes, as the chart's cell solved them (RFC-046 decision 12): the parking orbit in
  // the site's plane, 200 km up like the cell's, the coast in the transfer's.
  const site = MOON_SITES[extras.site ?? DEFAULT_MOON_SITE];
  const cell = geoTransferDv(depDay, tofDays, site);
  const arrivalDay = simDep + tofDays;
  const parkingAltKm = 200;
  const parkingPole =
    cell.feasible && cell.parkingPole
      ? equatorialOfDateToScene(cell.parkingPole, arrivalDay)
      : null;
  // The launch window (decision 12): liftoff when the site lies under the parking plane, the TLI
  // a turn or more later; the flight's clock starts at liftoff, the arrival the cell's.
  const window =
    parkingPole &&
    planMoonLaunchWindow(
      site,
      parkingPole,
      parkingEndPoint(parkingPole, moonEciPos(arrivalDay), parkingAltKm),
      simDep,
      arrivalDay,
      parkingAltKm,
    );
  const planes =
    parkingPole && cell.transferPole && cell.tliPosKm && cell.tliVelKms && cell.tofS
      ? {
          parkingPole,
          transferPole: equatorialOfDateToScene(cell.transferPole, arrivalDay),
          ...(window ? { sweepRad: window.sweepRad } : {}),
          // the costed Lambert transfer, drawn as it was solved (equator of date -> scene is a
          // rotation, so the conic is the same)
          coast: {
            r1: equatorialOfDateToScene(cell.tliPosKm, arrivalDay),
            v1: equatorialOfDateToScene(cell.tliVelKms, arrivalDay),
            tofS: cell.tofS,
          },
        }
      : undefined;
  const launchDay = window ? window.launchDay : simDep;
  const timeline: MissionTimeline = {
    dep_day: launchDay,
    flyby_day: arrivalDay,
    arr_day: simDep + (freeReturn ? 2 * tofDays : tofDays),
  };
  const cislunarTrajectory = buildCislunarTrajectory(
    {
      parking_orbit: {
        altitude_km: parkingAltKm,
        inclination_deg: cell.feasible ? cell.inclinationDeg : site.latDeg,
      },
      lunar_arrival: {
        type: freeReturn ? 'flyby' : landing ? 'orbit_and_land' : 'orbit',
        altitude_km: 100,
        periselene_km: 100,
      },
    },
    {
      dep_day_sim: launchDay,
      transit_days: arrivalDay - launchDay,
      is_return_trip: freeReturn,
      events: {
        ...(window ? { tli: window.tliDay - launchDay } : {}),
        arrival: arrivalDay - launchDay,
        // a free return is home when the film ends (MET counts from liftoff)
        ...(freeReturn ? { earthReturn: timeline.arr_day - launchDay } : {}),
      },
      planes,
    },
  );
  const { outPts, retPts } = buildCislunarArcs(timeline, freeReturn);
  return {
    timeline,
    isFreeReturn: freeReturn,
    isMoonMission: true,
    activeDestination: missionDestToHeliocentricDestinationId('MOON') ?? ('mars' as DestinationId),
    outPts,
    retPts,
    cislunarTrajectory,
    interplanetaryTrajectory: null,
    missionMeta: {
      name: `EARTH → MOON · ${type}`,
      vehicle: extras.vehicle ?? '—',
      payload: extras.payload ?? '—',
      ...(extras.dest ? { dest: extras.dest } : {}),
      // the site the flight launches from (its pad named and modelled), beside the plan's rocket
      fleet_refs: [
        ...(extras.fleet_refs ?? []).filter((r) => r.role !== 'launch-site'),
        { id: site.catalogId, role: 'launch-site' as const },
      ],
      ...(landing ? { lunarLander: poweredLander('moon') } : {}),
      dv_total: defaults.dvFallback,
      dv_used: null,
      dep_label: `Day ${depDay}`,
      ...(window ? { planLaunchUtcMs: SIM_DAY_EPOCH_MS + launchDay * 86_400_000 } : {}),
      arr_label: `Day ${depDay + (timeline.arr_day - simDep)}`,
      arrival_days: timeline.arr_day - launchDay,
      timeline,
      isFromData: true,
    },
    missionEvents: [],
    appliedId: `plan-moon-${type}`,
  };
}
