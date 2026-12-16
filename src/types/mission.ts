export type Destination =
  | 'EARTH'
  // The Sun–Earth L2 point, ~1.5 million km beyond the Earth (Roman, W14): drawn Earth-centred.
  | 'L2'
  // The Sun–Earth L1 point, ~1.5 million km towards the Sun (LISA Pathfinder): drawn Earth-centred.
  | 'L1'
  | 'MARS'
  | 'MOON'
  | 'MERCURY'
  | 'VENUS'
  | 'JUPITER'
  | 'SATURN'
  | 'URANUS'
  | 'NEPTUNE'
  | 'PLUTO'
  | 'CERES'
  // Non-planetary targets — added 2026-06-07 to host the global
  // iconic-missions expansion (Rosetta + Giotto comets, Hayabusa
  // asteroid, Ulysses polar Sun). /explore PATHS layer renders their
  // heliocentric trajectories; /missions filter pills + MissionPanel
  // treat them as first-class destinations.
  | 'COMET'
  | 'ASTEROID'
  | 'SUN'
  // GH #341 small-body destinations — first-class on /fly so the hero
  // composition at the iconic moment frames the specific body (DART
  // at Dimorphos, Lucy at each Trojan, Hayabusa 1 at Itokawa, etc.)
  // rather than the generic ASTEROID catch-all.
  | 'BENNU'
  | 'PSYCHE'
  | 'VESTA'
  | 'ARROKOTH'
  | 'ITOKAWA'
  | 'DIDYMOS'
  | 'DIMORPHOS'
  | 'DONALDJOHANSON'
  | 'EURYBATES'
  | 'POLYMELE'
  | 'LEUCUS'
  | 'ORUS'
  | 'PATROCLUS'
  | 'MENOETIUS';
export type MissionStatus = 'ACTIVE' | 'FLOWN' | 'PLANNED' | 'CANCELLED';
export type Sector = 'gov' | 'private';
export type DataQuality = 'good' | 'partial' | 'reconstructed';
export type LinkTier = 'intro' | 'core' | 'deep';
export type EventType = 'nominal' | 'info' | 'warning';

// ─── Flight params (ADR-027, v0.1.7) ──────────────────────────────
// Honesty flag for the mission's flight-data record. Drives the UI's
// caveat banner + the rendering convention for missing values.
export type FlightDataQuality = 'measured' | 'reconstructed' | 'sparse' | 'unknown';

// MET-stamped event types. Editorial notes for events live in the
// i18n overlay under events[].note (per ADR-017); this base-file
// enum is language-neutral so a typo fails ajv at PR.
export type FlightEventType =
  | 'launch'
  | 'max_q' // powered-ascent beats (RFC-034 §11.1 — launch act)
  | 'meco'
  | 'fairing_jettison'
  | 'seco'
  | 'tli_or_tmi'
  | 'tcm'
  | 'arrival'
  | 'edl_or_oi'
  | 'flyby'
  | 'earth_return'
  | 'anomaly'
  | 'parking_orbit_exit'
  | 'loi'
  | 'tei'
  | 'descent_start'
  | 'ascent'
  | 'separation'
  | 'phasing'
  // A dated moment on the way that is not a burn or an encounter (Voyager 1's Pale Blue Dot,
  // its heliopause crossing).
  | 'milestone';

/** ADR-107: a mission's one event list (`flight.events` in the base record) also carries the
 *  editorial moments that are not flight dynamics (Apollo 11's first step). They are listed by the
 *  CAPCOM wall and the mission page, never staged by /fly's scene. */
export type EventKind = FlightEventType | 'note';

/** How well an event's time is known (ADR-107): a reader prints a UTC time only to this unit. */
export type TimePrecision = 'second' | 'minute' | 'hour' | 'day';

/** An event as the base record stores it (ADR-107); its text is in the overlay, keyed by `id`. */
export interface StoredFlightEvent {
  id: string;
  met_days: number;
  time_precision: TimePrecision;
  source?: string;
  kind: EventKind;
  severity: EventType;
  dv_km_s?: number;
}

/** An event's text in one locale's overlay (ADR-107 `events`, keyed by id). */
export interface EventText {
  /** The short label (the CAPCOM plan, the mission page). */
  label: string;
  /** The longer structural label /fly's chips show, when it differs from `label`. */
  title?: string;
  note?: string;
  /** The structural description /fly's milestone card shows. */
  description?: string;
}

/** Who leaves Earth orbit — see mission.schema.json `flight.launch.departure`. */
export type LaunchDeparture =
  'launcher' | 'stage-then-kick' | 'kick-stage' | 'spacecraft' | 'direct';

export interface FlightLaunch {
  vehicle_stage?: string;
  /** Who leaves Earth orbit; absent = 'launcher'. */
  departure?: LaunchDeparture;
  c3_km2_s2?: number;
  declination_deg?: number;
  mass_at_tli_kg?: number;
  /** Launch azimuth (deg from north) when the flight did not head east: the /fly ascent turns
   *  the globe so this bearing faces downrange. */
  azimuth_deg?: number;
  source?: string;
}

export interface FlightCruise {
  tcm_count?: number;
  peak_heliocentric_speed_km_s?: number;
  source?: string;
}

/** The Entry, Descent & Landing system class for a lander (RFC-034 §12).
 *  Phase 2 adds the outer/small-body classes: micro-g sample touch-and-go,
 *  comet harpoon bounce-landing, and the Jupiter atmospheric probe. */
export type EDLSystemKind =
  | 'powered'
  | 'airbag'
  | 'skycrane'
  | 'aeroshell'
  | 'parachute_retro'
  | 'direct_impact'
  | 'touch_and_go'
  | 'harpoon'
  | 'atmospheric_probe';

export interface FlightArrival {
  v_infinity_km_s?: number;
  entry_velocity_km_s?: number;
  /** Landers: null. Orbiters: target periapsis altitude in km. */
  periapsis_km?: number | null;
  inclination_deg?: number | null;
  /** Landers: null. Orbiters: orbit-insertion ∆v in km/s. */
  orbit_insertion_dv_km_s?: number | null;
  /** EDL system class (landers only) — derived from the descent profile
   *  (RFC-034 §12); the descent-profile registry stays the source of truth. */
  edl_system?: EDLSystemKind;
  /** EDL duration, entry interface → touchdown (s) — derived from the descent profile. */
  edl_duration_s?: number;
  /** Touchdown speed (m/s) — derived from the descent profile (high = a crash). */
  touchdown_velocity_ms?: number;
  source?: string;
}

export interface FlightTotals {
  total_dv_km_s?: number;
  tli_or_tmi_dv_km_s?: number;
  source?: string;
}

/** A scene event as getMission() hands it to readers: every kind but `note`, with its text. */
export interface FlightTimelineEvent {
  /** ADR-107 id; absent only on hand-built events (/plan flights, tests). */
  id?: string;
  time_precision?: TimePrecision;
  source?: string;
  severity?: EventType;
  met_days: number;
  type: FlightEventType;
  dv_km_s?: number;
  /** Optional human-readable milestone label (e.g. "Venus #1 — gravity assist",
   *  "Jupiter — closest approach", "Saturn orbit insertion"). When set, /fly
   *  renders a accent blue milestone chip at the event's arc position alongside the
   *  gold FD stage markers — distinct visual treatment because milestones are
   *  per-mission historical narrative beats, not the 7-stage cinematic cadence.
   *  Backfilled from /explore's labeled trajectory waypoints. Optional so
   *  non-iconic missions stay schema-compatible. */
  label?: string;
  /** The base record's English label when `label` is a locale's translation (set by
   *  getMission). Logic that reads a label (flyby body, impact, capture burn, lunar
   *  phases) matches on `label_en ?? label`; display uses `label`. */
  label_en?: string;
  /** Optional 1-2 sentence description for the milestone — surfaces in /fly
   *  as the expanded-card treatment when the milestone is "active" (within
   *  ±15 days of the simulation time). Examples: "Venus #1 — first of four
   *  gravity assists building velocity for Saturn. Closest approach 284 km
   *  above the surface." Per-mission narrative copy, optional. */
  description?: string;
}

export type CislunarSourceTier = 'tier_1_analytic' | 'tier_1_5_hybrid' | 'tier_2_published';
export type TranslunarType = 'direct' | 'free_return' | 'hybrid_free_return' | 'spiral';
export type LunarArrivalType = 'impact' | 'orbit' | 'orbit_and_land' | 'flyby' | 'lor_orbit';
export type CislunarReturnType = 'none' | 'tei_direct' | 'tei_lor';

export interface CislunarProfile {
  source_tier?: CislunarSourceTier;
  parking_orbit?: { altitude_km?: number; inclination_deg?: number; revs?: number };
  tli?: { dv_kms?: number; c3_km2_s2?: number };
  translunar?: { type?: TranslunarType };
  lunar_arrival?: {
    type?: LunarArrivalType;
    altitude_km?: number;
    inclination_deg?: number;
    periselene_km?: number;
  };
  return?: { type?: CislunarReturnType; dv_kms?: number };
  waypoints_km?: Array<[number, number, number, number]>;
  waypoints_source?: string;
  orbit_raising?: Array<[number, number, number]>;
  lunar_orbits?: Array<[number, number, number]>;
}

export interface FlightParams {
  launch?: FlightLaunch;
  cruise?: FlightCruise;
  arrival?: FlightArrival;
  totals?: FlightTotals;
  events?: FlightTimelineEvent[];
  /** Cislunar trajectory profile (ADR-058). Drives the Earth-centred
   *  cislunar view for Moon missions. Optional; if absent, defaults
   *  are inferred from flight.arrival + flight.totals. */
  cislunar_profile?: CislunarProfile;
  /** Heliocentric interplanetary trajectory profile (#107 Step 6d).
   *  Parallels cislunar_profile for Mars + outer-system missions.
   *  Optional; if absent, /fly's parametric path (transferEllipse) is
   *  used. Schema is intentionally loose at the TS level — fields are
   *  enforced by mission.schema.json. */
  interplanetary_profile?: {
    source_tier?: 'tier_1_analytic' | 'tier_1_5_hybrid' | 'tier_2_published';
    reference_frame?: 'heliocentric_ecliptic_J2000';
    departure_body?: 'earth';
    arrival_body?: 'mars' | 'ceres' | 'jupiter' | 'neptune' | 'pluto';
    transfer_type?: 'hohmann' | 'type1_lambert' | 'type2_lambert';
    tcm_count?: number;
    /** Optional return-leg semantics for sample-return missions
     *  (MMX, future Mars Sample Return). Field absent = one-way. */
    return?: { type?: 'none' | 'tei_helio_direct' | 'tei_helio_lor' };
    waypoints_helio_au?: Array<[number, number, number, number]>;
  };
}

export interface MissionIndex {
  id: string;
  agency: string;
  dest: Destination;
  status: MissionStatus;
  year: number;
  sector: Sector;
  color: string;
  /** True if any phase of the mission carried a crew. Derived offline
   *  from overlay.type containing 'CREWED' via scripts/backfill-crewed-flag.mjs. */
  crewed?: boolean;
  /** Set when the mission did not achieve its primary objective; the
   *  /missions status filter FAILED lists these. Status is unchanged. */
  outcome?: 'failure';
}

export interface MissionLink {
  l: string;
  u: string;
  t: LinkTier;
}

export interface MissionEvent {
  /** ADR-107 id; absent only on hand-built events (/plan flights, the demo flight, tests). */
  id?: string;
  met: number;
  label: string;
  note: string;
  type: EventType;
  /** ADR-107 kind; a `note` is an editorial moment /fly's scene does not stage. Absent on
   *  hand-built events. */
  kind?: EventKind;
  time_precision?: TimePrecision;
  source?: string;
}

/** Cross-link to a fleet entry (launcher / spacecraft / payload /
 *  launch-site) — wired during the missions audit (commits 1063dfd22 +
 *  1eecf1ef6 + 6a253e2e5). MissionPanel uses these to render vehicle +
 *  payload cells as anchors to /fleet?id=<entry>. */
export interface FleetRef {
  id: string;
  role: 'launcher' | 'spacecraft' | 'payload' | 'launch-site';
}

/** A crew seat's title, one key per wording (operator 2026-12-01: people are crew, never payload);
 *  each is translated once in messages (crew_role_*). */
export const CREW_ROLES = [
  'commander',
  'pilot',
  'command-pilot',
  'command-module-pilot',
  'lunar-module-pilot',
  'docking-module-pilot',
  'science-pilot',
  'flight-engineer',
  'research-engineer',
  'physician',
  'mission-specialist',
  'payload-specialist',
  'medical-officer',
  'operator',
  'engineer',
  'joint-operations-commander',
  'station-commander',
  'station-flight-engineer',
] as const;
export type CrewRole = (typeof CREW_ROLES)[number];

/** One person aboard: the full name, the surname alone (share cards), the seat. The overlay
 *  localizes name and surname by position; the role and the order are the record's. */
export interface CrewMember {
  name: string;
  surname: string;
  role: CrewRole;
}

export interface Mission extends MissionIndex {
  agency_full: string;
  departure_date: string;
  arrival_date: string;
  /** The mission comes back to Earth (crewed flights, sample returns, the X-37B):
   *  /fly draws a return leg. Language-neutral, unlike the translated `type`. */
  round_trip?: boolean;
  transit_days: number;
  vehicle: string;
  /** The hardware carried; absent when there is none (the crew is `crew`, not payload). */
  payload?: string;
  /** Who flew it (or was assigned, for Apollo 1 and an announced future crew). */
  crew?: CrewMember[];
  delta_v: string;
  data_quality: DataQuality;
  credit: string;
  links: MissionLink[];
  /** Cross-link to fleet entries. Optional; missions older than the
   *  Phase 3 backfill (commits 1063dfd22 → 6a253e2e5) may not have it. */
  fleet_refs?: FleetRef[];
  /** Editorial fields merged from locale overlay at fetch time (per ADR-017). */
  name?: string;
  type?: string;
  first?: string;
  description?: string;
  /**
   * Editorial lead paragraph (PRD-029 / programs-editorial-voice.md §6) — the
   * *why-it-matters*, in the programs voice, shown above `first`/`description`
   * on OVERVIEW. Authored when a program's roster links this mission. Distinct
   * from `description` (the facts): the dispatch is framing, not a fact summary.
   */
  dispatch?: string;
  events?: MissionEvent[];
  /** Flight params (ADR-027). Optional; missing = unknown. */
  flight_data_quality?: FlightDataQuality;
  flight?: FlightParams;
}
