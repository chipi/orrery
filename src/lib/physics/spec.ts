/**
 * The Physics-Lab contract types (S2a · RFC-037 §4/§5 + Amendment 01) — FROZEN
 * after two Fable-5 pre-freeze rounds.
 *
 * These are the shapes the whole flagship shares: the registry, the Lab views,
 * the MCP server, and the `.orrlab.json` document format. They live in the kernel
 * (pure) because kernel formulas EMIT `FigureSpec`/`FormulaResult`. Changing any
 * shape here is a contract re-freeze.
 *
 * Text discipline: every user-facing string is an i18n message KEY (`*Key`),
 * resolved from the paraglide bundle — EXCEPT user-authored free text (Notebook
 * `title`, `Card.note`). Provenance discipline: kernel formulas emit only
 * `fidelity: 'computed'`; `geometric`/`replayed-published` come from app-side
 * producers. The honesty line, made structural.
 */
import type { Unit, Quantity } from './util/units';
import type { RefSourceId } from './reference-cases';
import type { PhaseTimeline } from './transfer/phase-timeline';

export type { Unit, Quantity } from './util/units';

// Body identifiers the kernel knows. Per-body gravity resolves via
// `util/planet-stats` (`mechanics/bodies.bodyGravityMs2`), which THROWS on an
// unknown id — so a `FieldSpec.bodyIds` list must contain only resolvable ids
// (guarded by the body-resolve test in registry/index.test.ts). Out-of-domain
// inputs from an untrusted source (the MCP, S4) must be rejected fail-honest.
export type BodyId = string;

// ─── Inputs / outputs ───────────────────────────────────────────────────────

/** A typed input field: drives the slider UI, the derived MCP JSON-Schema, and caps. */
export interface FieldSpec {
  key: string;
  labelKey: string; // i18n
  units: Unit;
  kind: 'number' | 'enum' | 'body' | 'date'; // 'date' = ISO string, adapter → JD
  default: number | string;
  min?: number;
  max?: number;
  step?: number; // number
  enumValues?: { value: string; labelKey: string }[]; // labeled — no raw untranslated ids
  bodyIds?: BodyId[]; // 'body': per-formula domain (Lambert ≠ free-fall)
  serverCap?: number; // MCP abuse bound (e.g. steps ≤ N)
  injected?: true; // adapter-owned (e.g. fresh TLE) — NOT an MCP user param
  gravityInLabel?: true; // 'body': label shows the selected body's surface g (FB5, opt-in
  // per field — a heliocentric depart/arrive or micro-g body select must NOT claim it)
  /** Shown only while another input holds one of these values (the cislunar card's launch site,
   *  read by its minimum-energy transfer alone). MCP still takes it: an unread input is harmless. */
  showWhen?: { key: string; values: readonly string[] };
}

/** Whether a card shows `field` for these input values (`FieldSpec.showWhen`). */
export function fieldShown(field: FieldSpec, inputs: Record<string, number | string>): boolean {
  if (!field.showWhen) return true;
  return field.showWhen.values.includes(String(inputs[field.showWhen.key]));
}

/** A declared output — makes wires + MCP result docs statically checkable. */
export interface OutputSpec {
  key: string;
  labelKey: string;
  units: Unit;
}

// ─── Formula definition + result ────────────────────────────────────────────

/**
 * The single source the palette, all views, and the MCP tool generator derive
 * from. One place to add a formula.
 *
 * Invariant (S2c test): keys are UNIQUE across `outputs ∪ selectionOutputs`, so
 * merging picks into the output namespace on recompute is unambiguous. String
 * picks (body/enum) declare `units: ''` and match a wire's target by
 * `FieldSpec.kind`; numeric picks match by `units`.
 */
export interface FormulaDef<I = Record<string, number | string>> {
  id: string;
  titleKey: string;
  /** Enum-input key whose SELECTED value's label augments the card title
   *  ("Engine Performance — F-1"). Differentiates a formula a goal repeats
   *  back-to-back (UX review: three identical headings read as a stuck page). */
  titleFromInput?: string;
  domain:
    'ephemeris' | 'transfer' | 'ascent' | 'descent' | 'propulsion' | 'satellite' | 'mechanics';
  tier: number; // difficulty rank (concept graph)
  prereqs: string[]; // FormulaDef ids that should precede
  inputs: FieldSpec[];
  outputs: OutputSpec[]; // static; a test asserts compute() keys align (see FormulaResult)
  selectionOutputs?: OutputSpec[]; // interactive-figure picks (porkchop cell, sky-chart body …)
  staleAfterDays?: number; // data-staleness bound for `epochAgeDays`
  citationKey?: string; // internal /science deep-link — `section/slug` (e.g. 'orbits/escape-velocity')
  alsoScience?: string[]; // more /science sections this card belongs to (`tab/section`); feeds static/data/science/_lab-links.json
  learnMore?: LearnMore; // external first-principles resource — the card's "Learn more" row
  latex?: string; // LaTeX source for the equation card (server-rendered at build, ADR-034)
  // "How to read this equation": names each symbol, ties it to the physical law, and links
  // back to earlier rungs (FB2). Rendered under the symbolic equation, BEFORE the inputs, so
  // the learner meets the formula as meaning before substituting numbers. i18n-keyed, ×14.
  inWordsKey?: string;
  /** i18n key: what an MCP agent must know beyond the title and outputs (the model, the result's
   *  extra fields). Appended to the tool's description. */
  toolNoteKey?: string;
  compute(inputs: I): FormulaResult;
}

/**
 * External "learn more" pointer for a formula card (curated best-per-formula).
 * `source` drives the shown label (a proper name — never translated); `url` is a
 * VERIFIED live link (no invented URLs). HyperPhysics is the first-principles home
 * for mechanics/orbits/energy; NASA Glenn's Beginner's Guide for rocketry/aero;
 * Wikipedia is the universal fallback.
 */
export type LearnMoreSource = 'hyperphysics' | 'nasa-glenn' | 'wikipedia';
export interface LearnMore {
  url: string;
  source: LearnMoreSource;
}

export type Registry = ReadonlyMap<string, FormulaDef>;

/** One run on the `entry-loop` figure. A skip-out lands far long; `missKm` is then a floor. */
export interface EntryLoopRun {
  outcome: 'captured' | 'skip';
  missKm: number;
  peakG: number;
  trajectory: { tS: number; altKm: number; downrangeKm: number; g: number; cosBank: number }[];
}

/** One flight on the `entry-predictor` figure: a constant bank from the instant, its landing and path. */
export interface EntryPredictorFlight {
  bankDeg: number;
  landedKm: number;
  trajectory: { tS: number; altKm: number; downrangeKm: number }[];
}

export interface FormulaResult {
  /** keys ⊆ FormulaDef.outputs[].key always; ≡ when status.ok is true. */
  values: Record<string, Quantity>;
  figure?: FigureSpec;
  /** fail-honest: infeasible carries an i18n reason key; `values` may be partial when !ok. */
  status: { ok: true } | { ok: false; reasonKey: string };
  /** i18n keys naming what the model ignores (the teaching-honesty payload). */
  assumptions: string[];
  /** data staleness (TLE/ephemeris); the bound is FormulaDef.staleAfterDays. */
  epochAgeDays?: number;
  /** Published values beside the kernel's at the same conditions (RFC-043): the porkchop's
   *  references for its window. Additive; absent where a formula has none. */
  references?: ResultReference[];
}

/** One published transfer and the kernel's own at its dates (`compareReferences`). */
export interface ResultReference {
  source: RefSourceId;
  kind: 'published-optimum' | 'tool-optimum' | 'flown' | 'lunar-flown';
  /** The launch window as the source names it; the mission for a flown row. */
  window: string;
  mission?: string;
  transferType?: 'I' | 'II' | 'III' | 'IV';
  /** What the source minimised (empty for a flown mission). */
  optimizes: ('c3' | 'vinf-arr')[];
  /** Launch and arrival, ISO dates, and the same as grid days (from 2026-01-01). */
  dep: string;
  arr: string;
  depDay: number;
  tofDay: number;
  compared: {
    quantity: 'c3' | 'vinf-dep' | 'vinf-arr' | 'tli' | 'loi';
    theirs: number;
    ours: number;
    deltaPct: number;
  }[];
}

// ─── FigureSpec + provenance ────────────────────────────────────────────────

export interface Vec2 {
  x: number;
  y: number;
}

export type Fidelity = 'computed' | 'geometric' | 'replayed-published';

/** Kernel-emitted figures are ALWAYS `fidelity: 'computed'`. */
export interface Provenance {
  fidelity: Fidelity;
  module: string;
}

export interface Annotation {
  at: Vec2;
  labelKey: string;
  kind: 'point' | 'vector' | 'region' | 'note';
}

export interface Axis {
  labelKey: string;
  units: Unit;
  scale?: 'linear' | 'log';
}

/**
 * The FROZEN public surface every FigureSpec carries. Renderers MUST fall back
 * to an honest "provenance + assumptions + unsupported figure" render for an
 * unknown `kind` (degrade, never crash), so old documents / MCP clients survive.
 * `figure.assumptions ⊆ result.assumptions` (S2a test).
 */
export interface FigureBase {
  provenance: Provenance;
  assumptions: string[];
}

export type FigureSpec = FigureBase &
  (
    | {
        kind: 'curve';
        x: Axis;
        y: Axis;
        series: { labelKey?: string; points: Vec2[] }[];
        marks?: Annotation[];
        // Additive, all optional (2026-12-08, Lab plan step 4).
        // Flown cases on the same axes, each from reference-cases: x and y = a point; x alone =
        // a tick on the x axis; y alone = a rule across the plot (a Δv a mission spent).
        refs?: { x?: number; y?: number; labelKey: string; source: RefSourceId }[];
        // Where the physics rules a value out (r ≥ 2a, thrust below weight, below the horizon):
        // a band along one axis, hatched and named.
        regions?: { axis: 'x' | 'y'; from: number; to: number; labelKey: string }[];
        // The operating point ("you are here") rides the first series and writes this input as
        // it is dragged; the Card's field bounds apply.
        drag?: { inputKey: string };
      }
    | {
        kind: 'force-diagram';
        bodyLabelKey: string;
        vectors: { labelKey: string; dir: Vec2; magN: number }[];
        // Additive, all optional (v0.9.13): an older document / MCP client that omits them still renders.
        massKg?: number; // the body's mass: sizes the body glyph and rides the readout strip
        accelMs2?: number; // kernel-computed net acceleration magnitude (0 = forces balance), along the net force
        // The input the reader can set by dragging one vector's arrow: its value is magN / perUnit
        // (1 for a force input, g for a mass input behind a weight arrow). Absent = read-only.
        drag?: {
          vectorIndex: number;
          inputKey: string;
          perUnit: number;
          min?: number;
          max?: number;
        };
      }
    // Delta-v budget: gains stack to what is available, costs to what is needed. `units` is km/s
    // unless a landing check compares speeds in m/s (soft landing, airbags, retro descent).
    | {
        kind: 'dv-waterfall';
        segments: { labelKey: string; dv: number; kind: 'gain' | 'cost' }[];
        units?: 'km/s' | 'm/s';
      }
    | {
        // `frame` gained 'geocentric' at M2 (LEO→Moon Hohmann) — the heliocentric-only
        // typing was an M1-era gap; additive union extension, no shape break.
        kind: 'transfer-ellipse';
        frame: 'heliocentric' | 'geocentric';
        bodies: { labelKey: string; at: Vec2 }[];
        arc: Vec2[];
        marks: Annotation[];
        // Additive, all optional (2026-12-08, Lab plan step 5): the transfer in real units, so the
        // figure draws it to scale, ticks equal times along it and scrubs through the flight.
        r1Km?: number; // departure orbit radius
        r2Km?: number; // target orbit radius
        muKm3s2?: number; // the primary's GM
        tofDays?: number;
        dv1Kms?: number;
        dv2Kms?: number;
        primaryRadiusKm?: number; // the primary, drawn to scale in the geocentric frame
        primaryLabelKey?: string;
        departLabelKey?: string; // the planets, in the heliocentric frame
        arriveLabelKey?: string;
        // A flown cruise beside the Hohmann ellipse: the two-body (Lambert) path between the planets'
        // JPL positions on its launch and landing days, km in the ecliptic, turned so it leaves from
        // the figure's departure point (+x). Not the flown path itself (no course corrections).
        flown?: { labelKey: string; days: number; points: Vec2[]; sources: RefSourceId[] };
      }
    // `tofDays` = Time-of-Flight (the kernel grid rows are TOF, not arrival dates).
    // Porkchop: `grid` is the shaded field ([tof row][departure col], NaN where Lambert has no
    // transfer), C3 in km²/s² for the Lab card; `vInfArrGrid` the arrival v∞ (km/s), same layout.
    | {
        kind: 'porkchop';
        depDays: number[];
        tofDays: number[];
        grid: number[][];
        vInfArrGrid?: number[][];
        // Transfer angle (deg) per cell; its 180 contour splits Type I from Type II.
        angleGrid?: number[][];
        // The 180° line itself, traced by the kernel (`typeBoundary`, the one /plan draws):
        // polylines of [departure day, time of flight in days]. Drawn in place of angleGrid's contour.
        typeLine?: [number, number][][];
        // Loops round the Sun first (RFC-045): the line then parts Type III / IV (V / VI).
        loops?: 1 | 2;
        branch?: 'lower' | 'higher';
        // Calendar date of grid day 0 (departure day d is epochIso + d days).
        epochIso?: string;
        // A flown mission on the same axes (Mars 2020), when the model agrees with its C3.
        refPoint?: { depDay: number; tofDay: number; c3: number; labelKey: string };
        // Published optima on the same axes (RFC-043): NASA Glenn's handbook rows for the window.
        references?: ResultReference[];
        // The destination (a /plan destination id), so the card can open the window in /plan.
        destination?: string;
        // How wide the window is for a launcher with a flown mission's launch energy: the
        // departure days (grid days, interpolated) on which some flight time needs no more C3
        // than `c3`. `clipped` when the span runs off the grid (the width is then a floor).
        window?: {
          c3: number;
          labelKey: string;
          source: RefSourceId;
          fromDay: number;
          toDay: number;
          clipped: boolean;
        };
        units: Unit;
      }
    // Moon-phase disc (Family B / G8) — the lit fraction + waxing/waning + the phase name.
    | {
        kind: 'moon-phase';
        illuminatedFraction: number;
        waxing: boolean;
        phaseLabelKey: string;
        // Optional (lab-visuals v2 §2.11), all from the Moon model (ephemeris/moon-observer.ts):
        // the lit sphere is shaded from the sub-solar point and turned to the sub-Earth point
        // (optical libration); the next full and new Moon (UTC, to the minute). Older documents
        // draw the plain phase disc.
        dateIso?: string;
        phaseAngleDeg?: number;
        ageDeg?: number;
        ageDays?: number;
        libration?: { lonDeg: number; latDeg: number };
        subSolar?: { lonDeg: number; latDeg: number };
        nextFullIso?: string;
        nextNewIso?: string;
        // the date input a slider on the figure writes
        drag?: { inputKey: string };
      }
    // Orbit-shell diagram (Family B / G10 "choose an orbit") — the body drawn to scale with the
    // satellite's orbit ring at `altitudeKm` and an optional reference ring (e.g. geostationary).
    // Values (period/speed) ride the figure as readouts, so it needs no extra i18n text.
    | {
        kind: 'orbit';
        bodyRadiusKm: number;
        altitudeKm: number;
        refAltitudeKm?: number; // a reference ring (geostationary), drawn faint + dashed
        periodMin: number;
        speedKms: number;
        bodyLabelKey: string;
        // Additive, all optional (2026-12-08, Lab plan step 5). Flown orbits on the same to-scale
        // drawing, each from reference-cases: a ring, or a band from altitudeKm to toAltitudeKm
        // where the source gives a range (the ISS's 370–460 km, Apollo 11's perigee to apogee).
        rings?: {
          labelKey: string;
          altitudeKm: number;
          toAltitudeKm?: number;
          periodMin?: number;
          source: RefSourceId;
          // circular speed at altitudeKm (and at toAltitudeKm for a band), from the kernel
          speedKms?: number;
          toSpeedKms?: number;
        }[];
        // Where space is said to begin (Earth only), a dashed line with its source.
        karman?: { labelKey: string; altitudeKm: number; source: RefSourceId };
        // The learner's ring drags in and out and writes this input (the Card's bounds apply).
        drag?: { inputKey: string };
      }
    // Ground-track map (Family B / G9 "catch the ISS") — successive orbits as sine tracks on an
    // equirectangular graticule, each marching west by `shiftDeg`. `tracks` are (lonDeg, latDeg)
    // polylines; the renderer wraps longitude to [-180,180]. No continents — the longitudes are
    // relative (the shape + inclination cap + westward march are the honest content).
    | {
        kind: 'ground-track';
        tracks: Vec2[][];
        inclinationDeg: number;
        shiftDeg: number;
        // Optional (lab-visuals v2 §2.13): the true spherical track each minute over three laps
        // (longitude wrapped to ±180°; lap 1 crosses north at 0°, a chosen start), the laps'
        // northward equator crossings, the altitude from the period and the horizon footprint.
        periodMin?: number;
        altitudeKm?: number;
        footprintDeg?: number;
        track?: { tMin: number; latDeg: number; lonDeg: number }[];
        nodesDeg?: number[];
        // the clock (lap 1's UTC start) and the Sun's sub-point every 10 min, for day and night
        startIso?: string;
        sun?: { tMin: number; latDeg: number; lonDeg: number }[];
        // you, and this model orbit's first pass at least `passMinElevDeg` up (minutes in, peak)
        observer?: { latDeg: number; lonDeg: number; passTMin?: number; maxElevDeg?: number };
        // set when the track is the real ISS: its element set's epoch, and how far the start is
        // from it (days); absent for a model orbit
        elementSet?: { epochIso: string; ageDays: number };
        passMinElevDeg?: number;
      }
    // Horizon view (G7 rung 5): a computed placement for a stated latitude, date and twilight (the
    // Sun 6° down, a model setting; longitude 0°): every body's altitude and azimuth (deg, azimuth
    // from north, clockwise) from the JPL-element ephemeris, the chosen planet named by `target`.
    | {
        kind: 'horizon-view';
        side: 'evening' | 'morning';
        timeIso: string;
        latitudeDeg: number;
        sunAltDeg: number;
        target: string;
        bodies: { id: string; altDeg: number; azDeg: number }[];
      }
    // Sky-chart (Family B / G7 "observe the sky") — an honest Sun-centred elongation schematic:
    // the planet's angular separation from the Sun and whether it trails (eastern → evening star)
    // or leads (western → morning star). NOT a literal horizon placement (that would overclaim
    // altitude); the honest content is the angle from the Sun + the morning/evening side.
    | {
        kind: 'sky-chart';
        elongationDeg: number;
        eastern: boolean; // true → evening star (east of the Sun); false → morning star
        planetLabelKey: string;
        maxElongationDeg?: number; // inner planets: the cap the elongation can never exceed
        // Optional (lab-visuals v2 §2.14), from the JPL elements (ephemeris/planets.ts): both
        // planets where they are on the date (AU, ecliptic), their orbits, the Sun-planet-Earth
        // angle and lit fraction, and for an inner planet the next greatest elongation. Older
        // documents draw the dome sketch.
        dateIso?: string;
        earthXY?: [number, number];
        planetXY?: [number, number];
        earthOrbit?: [number, number][];
        planetOrbit?: [number, number][];
        phaseAngleDeg?: number;
        litFraction?: number;
        nextGreatest?: { dateIso: string; deg: number; eastern: boolean };
        // the date input a slider on the figure writes
        drag?: { inputKey: string };
      }
    // Entry-corridor (Family A landings) — the re-entry knife-edge. Two rigorously-computed
    // boundaries: the SKIP boundary (shallower → the Keplerian perigee grazes above the capture
    // floor and the vehicle skips back out) and the G-LIMIT boundary (steeper → ballistic peak
    // deceleration exceeds the survivable limit). The corridor is the gap between them — and for a
    // fast lunar return it CLOSES (skip > g-limit), the honest reason a ballistic capsule can't
    // come back from the Moon and Apollo needed a lifting entry.
    | {
        kind: 'entry-corridor';
        skipBoundaryDeg: number; // shallower than this → skips out (perigee above the capture floor)
        gLimitBoundaryDeg: number; // steeper than this → ballistic peak-g exceeds the limit
        entryDeg: number; // the chosen entry flight-path angle
        peakGeeAtEntry: number; // ballistic peak g-load at the chosen angle (readout)
        perigeeAltKm: number; // Keplerian perigee altitude at the chosen angle (readout)
        // Optional (lab-visuals v2 §2.5): the model's two altitudes and, for the chosen angle and
        // both limits, the vacuum conic from the entry interface as (downrange km, altitude km);
        // on Earth, flown lifting entries (Apollo 11, Artemis I) for comparison; the input a
        // slider on the figure writes.
        entryAltKm?: number;
        /** where the entry interface comes from; absent, it is a model setting */
        entryAltSource?: RefSourceId;
        captureAltKm?: number;
        paths?: {
          chosen: [number, number][];
          skip: [number, number][];
          gLimit: [number, number][];
        };
        reference?: {
          labelKey: string;
          angleDeg: number;
          speedKms: number;
          source: RefSourceId;
          /** A lifting entry (not a point of this ballistic model) or a ballistic one. */
          lifting: boolean;
        }[];
        drag?: { inputKey: string };
      }
    // Cislunar transfer (Earth→Moon, ECI frame) — the trans-lunar coast ellipse from a LEO
    // parking orbit to the Moon, drawn in the Earth-centred-inertial frame with the Moon's orbit
    // and its travel during the flight. TLI + LOI Δv are the kernel's geocentric-Lambert
    // patched-conic values. The idealized min-energy (Hohmann) trans-lunar geometry.
    | {
        kind: 'cislunar-eci';
        earthRadiusKm: number;
        leoRadiusKm: number;
        moonDistanceKm: number;
        moonTravelDeg: number; // how far the Moon moves during the transfer (lead angle)
        tofDays: number;
        tliKms: number; // trans-lunar injection Δv from LEO
        loiKms: number; // lunar-orbit-insertion Δv
        // Optional (lab-visuals v2 §2.7): the coast to scale with a time slider. Older documents
        // without them draw the geometry only.
        muKm3s2?: number;
        moonRadiusKm?: number;
        // the Moon's path from the Moon model, one lap ending where it meets the craft, turned so
        // that point is on −x; tDays from the TLI burn (negative before it)
        moonTrack?: { tDays: number; x: number; y: number }[];
        // where the Moon's gravity takes over from Earth's in the patched-conic picture: the
        // Laplace sphere of influence a·(µ_Moon/µ_Earth)^(2/5), from JPL's GM values
        moonSoiKm?: number;
        // a flown trip beside the minimum-energy one, every number sourced
        reference?: {
          labelKey: string;
          coastDays: number;
          tliKms: number;
          sources: RefSourceId[];
          tliBurnS?: number; // the TLI burn, ignition to cutoff
        };
      }
    // A circumlunar free return (reach-the-Moon, trajectory = free-return): flown in 3D, Earth and
    // Moon point masses, the Moon on the app's Moon model from `injectionIso`, round the far side
    // and back to the entry interface with no burn. Paths in km, in the parking orbit's plane:
    // `inertial` Earth-centred, the Moon at perilune on −x (`moonPath`: its last month to there);
    // `rotating` turning with the Moon (Moon on +x), the figure of eight. Every 30 min of flight.
    | {
        kind: 'free-return';
        provenance: Provenance;
        assumptions: string[];
        injectionIso: string;
        /** Apollo 11's own flight: its date, parking orbit and desired pericynthion. */
        apollo11Flight: boolean;
        /** The parking orbit's inclination to the equator (deg); unset = the Moon's arc plane. */
        parkingInclinationDeg?: number;
        earthRadiusKm: number;
        moonRadiusKm: number;
        moonDistanceKm: number;
        parkingRadiusKm: number;
        periluneAltKm: number;
        entryInterfaceAltKm: number;
        entryAngleDeg: number;
        injectionDvKms: number;
        periluneDays: number;
        entryDays: number;
        inertial: [number, number][];
        rotating: [number, number][];
        moonPath: [number, number][];
        moonAtStart: [number, number];
        // the flight's largest distance out of that plane (the Moon's orbit is inclined)
        maxOutOfPlaneKm: number;
        reference?: {
          labelKey: string;
          coastDays: number;
          tliKms: number;
          sources: RefSourceId[];
        };
      }
    // Ascent trajectory (reach-orbit) — the real gravity-turn from the kernel's ascent
    // integrator: the flight path (downrange × altitude) coloured by active stage, the
    // staging/Max-Q/insertion events, and the Δv loss ledger (gravity + drag + steering)
    // that is the whole reason orbit costs ~9.4 km/s for 7.8 km/s of orbital speed.
    | {
        kind: 'ascent-trajectory';
        points: { x: number; y: number; stage: number }[]; // downrange km, altitude km, stage idx
        events: { type: string; x: number; y: number }[];
        losses: { gravityKms: number; dragKms: number; steeringKms: number };
        idealDvKms: number;
        orbitAltKm: number;
        reachedOrbit: boolean;
        finalSpeedKms: number;
        targetSpeedKms: number;
        // guidance switched off on the card: the pitch table flew the whole climb
        openLoop?: boolean;
        // the two-body orbit of the last state (km above the surface); absent on an escape
        endOrbit?: { perigeeKm: number; apogeeKm: number };
        // Optional (lab-visuals v2 §2.4): the flight against time for the strip chart (T+ s,
        // km, inertial km/s, km, degrees above the local horizontal, kPa) and the events' times.
        // Older documents draw the downrange × altitude sketch.
        states?: {
          t: number;
          altKm: number;
          speedKms: number;
          downrangeKm: number;
          pitchDeg: number;
          qKpa: number;
        }[];
        eventTimes?: { type: string; t: number }[];
        // a flown ascent beside it, every point sourced (Apollo 11: R4)
        reference?: {
          labelKey: string;
          points: { labelKey: string; tS: number; altKm: number; speedKms: number }[];
          sources: RefSourceId[];
        };
        // where space is said to begin, drawn on the altitude lane with its source
        karman?: { labelKey: string; altitudeKm: number; source: RefSourceId };
        // a flown rocket's event times on the same T+ axis (no heights or speeds: the source
        // gives times only)
        flownEvents?: {
          labelKey: string;
          events: { labelKey: string; tS: number }[];
          source: RefSourceId;
        };
      }
    // Guidance timeline (systems — ascent guidance / PEG) — the flight computer's commanded
    // pitch γ over the burn, split into the OPEN-loop pre-planned pitch table (in the atmosphere)
    // and the CLOSED-loop guidance takeover (PEG for a low-TWR upper stage, which lofts the arc
    // by pitching BELOW horizontal to trade altitude for speed — a command no human flies by hand).
    | {
        kind: 'guidance-timeline';
        // altKm and speedKms (inertial) are optional: the strip chart's altitude lane
        samples: {
          t: number;
          pitchDeg: number;
          closedLoop: boolean;
          altKm?: number;
          speedKms?: number;
        }[];
        events: { type: string; t: number; pitchDeg: number }[];
        handoffTimeS: number; // when the open→closed handoff completes
        minPitchDeg: number; // the deepest commanded pitch of the powered closed-loop flight
        loftPeakKm: number; // the highest point of the powered climb
        burnTimeS: number;
        reachedOrbit: boolean;
        karman?: { labelKey: string; altitudeKm: number; source: RefSourceId };
        // a flown rocket's event times on the same T+ axis (no heights or speeds: the source
        // gives times only)
        flownEvents?: {
          labelKey: string;
          events: { labelKey: string; tS: number }[];
          source: RefSourceId;
        };
      }
    // Descent guidance (systems — powered descent) — the landing computer's phase portrait:
    // altitude vs speed, with the descent-rate SCHEDULE line (v = gain·h) the controller tracks
    // down to a terminal touchdown speed. When the brake authority can't keep up with a fast
    // arrival the actual path stays right of the schedule and touches down hard — a crash.
    | {
        kind: 'descent-guidance';
        // tS and throttle (share of the model's maximum thrust) are optional (lab-visuals v2 §2.17)
        samples: { altKm: number; speedMs: number; tS?: number; throttle?: number }[];
        scheduleGain: number; // the schedule slope v = gain·altitude (s⁻¹)
        terminalMs: number; // the survivable touchdown speed
        touchdownMs: number; // the actual speed at the surface
        peakDecelG: number;
        dvUsedMs: number; // propellant Δv spent (m/s)
        landedSoft: boolean;
        bodyLabelKey: string;
        // Optional (§2.17): the start height, the brake cap and gravity (the stopping boundary
        // v = √(2·a·h) comes from them) and the verdict's soft-touchdown line.
        startAltKm?: number;
        maxBrakeMs2?: number;
        gravityMs2?: number;
        softMs?: number;
        /** Apollo 11's descent beside it, on the Moon: from the descent orbit's perilune to touchdown. */
        reference?: {
          labelKey: string;
          startAltKm: number;
          durationS: number;
          touchdownMs: number;
          sources: string[];
        };
      }
    // Entry steering (systems — re-entry lift-vector steering) — the payoff of the ballistic
    // entry-corridor: a lifting capsule steered by BANK has a WIDER survivable entry-angle
    // corridor than a ballistic one. Shows the representative lifting-entry trajectory (altitude
    // × speed) plus the corridor-width comparison (ballistic band vs lifting band).
    | {
        kind: 'entry-steering';
        trajectory: {
          altKm: number;
          speedKms: number;
          // optional (lab-visuals v2 §2.18): time, downrange, drag g and the bank lift fraction
          tS?: number;
          downrangeKm?: number;
          g?: number;
          cosBank?: number;
        }[];
        liftShallowDeg: number;
        liftSteepDeg: number;
        liftWidthDeg: number;
        ballShallowDeg: number;
        ballSteepDeg: number;
        ballWidthDeg: number;
        entryAngleDeg: number;
        peakGeeAtEntry: number;
        gLimitG: number;
        liftToDrag: number;
        captured: boolean;
        // Optional (lab-visuals v2 §2.18): the model's entry speed and held load, flown lunar
        // returns' entry angles (R3, R11) and Apollo 11's two sensed load peaks (R3).
        entrySpeedKms?: number;
        targetG?: number;
        // the bank held through the entry (deg, 0 = full lift up)
        bankDeg?: number;
        reference?: { labelKey: string; angleDeg: number; source: string }[];
        referencePeaksG?: number[];
      }
    | {
        // Range-control footprint (ADR-088): the reachable landing-range band + the g each range
        // costs, with the target + the bank the computer solved to hit it. `footprint` runs
        // lift-down (short, high-g) → lift-up (far, low-g).
        kind: 'entry-range';
        footprint: { rangeKm: number; peakG: number }[];
        footLoKm: number;
        footHiKm: number;
        targetKm: number;
        solvedRangeKm: number;
        solvedPeakG: number;
        bankDeg: number;
        reachable: boolean;
        liftToDrag: number;
        // Optional (lab-visuals v2 §2.19): the model's entry speed, Apollo 11's planned and flown
        // ranges for scale (R3; a lunar return, not this model) and the target slider.
        entrySpeedKms?: number;
        reference?: { labelKey: string; plannedKm: number; flownKm: number; source: string }[];
        drag?: { inputKey: string; min: number; max: number; step: number };
      }
    | {
        // Fixed bank against closed loop (ADR-104): one off-nominal lunar return flown twice, once
        // on the bank planned for the nominal entry and once by the Apollo CMC, each with its
        // path, its g and where it lands against the target.
        kind: 'entry-loop';
        targetKm: number;
        /** The bank planned for the nominal entry (deg, 0 = full lift up). */
        bankDeg: number;
        angleErrDeg: number;
        liftToDragErrPct: number;
        fixed: EntryLoopRun;
        closedLoop: EntryLoopRun;
        /** How far the flown entry landed from its target, for scale. */
        reference: { labelKey: string; missKm: number; source: string };
        drag?: { inputKey: string; min: number; max: number; step: number };
      }
    | {
        // The predictor-corrector's look-ahead (RFC-047): Chang'e 5's or Artemis I's baked entry, and from one
        // instant the three whole flights the computer would predict at constant banks.
        kind: 'entry-predictor';
        targetKm: number;
        instantS: number;
        /** The bank the computer chose (deg from lift-up). */
        bankDeg: number;
        baked: EntryPredictorFlight;
        /** The three look-aheads, more lift up first; the chosen one is the baked flight. */
        fan: { role: 'up' | 'chosen' | 'down'; flight: EntryPredictorFlight }[];
        drag?: { inputKey: string; min: number; max: number; step: number };
      }
    // Launch-window geometry (synodic) — the two coplanar circular orbits, the departure planet,
    // the target at the REQUIRED lead angle for a Hohmann arrival, and the transfer half-ellipse.
    // The synodic period is how often this alignment recurs — i.e. how often a window opens.
    | {
        kind: 'launch-window';
        innerDrawR: number; // normalised draw radii (inner/outer orbit)
        outerDrawR: number;
        departInner: boolean; // is the departure planet on the inner orbit?
        requiredPhaseDeg: number; // target lead angle at departure
        synodicDays: number;
        transferDays: number;
        departLabelKey: string; // i18n key (lab.body.*) — the kernel contract carries keys, not raw copy
        arriveLabelKey: string;
        // Optional (lab-visuals v2 §2.8): the planets where they really are on a date axis, and
        // the days the required angle comes due. Older documents draw the circular sketch.
        timeline?: PhaseTimeline;
        // a flown launch period on the same axis (days from 2000-01-01), every number sourced
        reference?: {
          labelKey: string;
          fromDay: number;
          toDay: number;
          /** the mission's flown cruise, launch to landing (days) */
          flownDays?: number;
          sources: RefSourceId[];
        };
      }
    // Gravity-assist deflection — the incoming v∞, the planet, the bent outgoing v∞ (same speed
    // in the planet frame), the turn angle, and the heliocentric Δv the flyby banks (≤ 2·v∞).
    | {
        kind: 'assist-turn';
        vInfKms: number;
        turnDeg: number; // the turn the closest approach allows (older documents: a sketch's 110°)
        boostKms: number; // the ceiling 2·v∞
        // Optional (lab-visuals v2 §2.10): the flyby at Jupiter. Planet radius and µ (JPL GM),
        // the closest approach in radii and the hyperbola's eccentricity; in the Sun's frame
        // (x along the planet's motion, km/s) the planet's circular speed and the craft's
        // velocity before and after for a Hohmann arrival, and the speed it gains.
        planetLabelKey?: string;
        planetRadiusKm?: number;
        muKm3s2?: number;
        periapsisRadii?: number;
        eccentricity?: number;
        planetKms?: number;
        helioIn?: [number, number];
        helioOut?: [number, number];
        gainKms?: number;
        // the input a periapsis slider on the figure writes (log scale between min and max)
        drag?: { inputKey: string; min: number; max: number };
        /** Voyager 2 at Jupiter: v∞ in and out (JPL Horizons). */
        voyager2?: { vInfInKms: number; vInfOutKms: number };
      }
    // Gravity-assist chain — the cumulative-Δv staircase, one step per flyby (each ≤ 2·v∞), the
    // upper-bound sum a tour like Voyager 2 can bank.
    | {
        // A gravity-assist tour as speed around the Sun against distance (mechanics/assist-tour):
        // `trace` is (AU, km/s) along the coasts with a vertical step at each flyby; the solar
        // escape speed at d AU is escapeAt1AuKms / √d.
        kind: 'assist-staircase';
        departKms: number;
        trace: [number, number][];
        escapeAt1AuKms: number;
        flybys: {
          planetLabelKey: string;
          rAu: number;
          vInKms: number;
          vOutKms: number;
          gainKms: number;
          turnDeg: number;
        }[];
        stoppedAtLabelKey?: string;
        escapes: boolean;
        // Optional (item 12): Voyager 2's speed around the Sun before and after each of its four
        // flybys, read just outside each planet's sphere of influence (JPL Horizons).
        voyager2?: { planetLabelKey: string; rAu: number; vInKms: number; vOutKms: number }[];
      }
  );

// ─── Goal / GoalStep (curriculum) + Card / Notebook (user documents) ────────

export interface Goal {
  id: string;
  titleKey: string; // authored curriculum text — i18n-keyed, translated ×14
  // Short hook shown under the (short) title in the notebook header — the "why care"
  // that the dropdown title deliberately omits. i18n-keyed, translated ×14.
  descriptionKey: string;
  // 'systems' (ADR-087) = the guidance/control CONTROLLERS that fly the physics — a different
  // question from the physics itself ("how does a machine fly this?").
  family: 'spaceflight' | 'observe' | 'cross-cutting' | 'systems';
  tier: number;
  prereqs: string[]; // Goal ids
  path: GoalStep[];
  connection?: Connection; // v0.9 reality-punch — the "so what" panel (additive, optional)
  /** `tab/section` /science articles about the goal as a whole that none of its cards cites
   *  (a card's own citationKey / alsoScience already links its goals). Rendered under the goal
   *  and indexed both ways by scripts/build-lab-science-links.ts (additive, optional). */
  alsoScience?: string[];
}

/**
 * The practical-connection ("reality punch") layer — the panel a Goal renders AFTER
 * its ladder, linking the lesson's CONCLUSION to the real missions, vehicles, programs
 * and launch sites in Orrery that live this physics, plus the citizen-science hook that
 * makes it click. Additive/optional like `GoalStep.presetInputs`: a Goal without one
 * renders no panel. Every string is an i18n KEY; every `href` is an INTERNAL Orrery route
 * (a leading-'/' path + optional query). The route PATH is covered by `check-internal-links`;
 * the query TARGET ID (`?site=`/`?mission=`/`?id=`, or a `/programs/<id>` segment) is
 * validated against the real data index by the connection-href test in `goals.test.ts`
 * (check-internal-links strips the query, so it can't see the id). So the lesson hands the
 * learner into a fleet/mission/surface page that provably exists — with the exact item
 * selected. Global-program representation is first-class (the `agency` tag).
 */
export interface Connection {
  /** the engineering "why" this lesson explains in the real world (Kourou's latitude, the sky-crane…) */
  whyKey: string;
  /** the famous thought-experiment / event this lesson unlocks (Newton's cannonball, Apollo 13's free-return…) */
  hookKey?: string;
  /** real missions/vehicles/sites that embody the conclusion — deep links OUT to Orrery routes */
  links: ConnectionLink[];
  /** rockets.json ids (FB3) — real launchers whose PROVENANCED numbers (payload-to-LEO,
   *  Isp, Δv) render as a stat strip with vetted agency logos; validated by goals.test.ts. */
  rockets?: string[];
  /** optional forward pointer to a not-yet-built goal or the next rung (e.g. land-on-Mars → "leave the system") */
  nextKey?: string;
}

export interface ConnectionLink {
  labelKey: string;
  href: string; // internal Orrery route WITHOUT base (e.g. '/fleet?id=perseverance'); the view prepends `base`
  agency?: string; // optional agency tag for the badge — NASA / ESA / CNSA / ISRO / Roscosmos / JAXA / SpaceIL …
}

export interface GoalStep {
  formulaId: string;
  narrativeKey: string;
  /**
   * Optional challenge prompt (P2) — an invitation to manipulate this rung toward its
   * edge ("find the payload where this rocket just fails"). Rendered as a highlighted
   * callout; used on verdict / fail-honest rungs where a target state already exists.
   */
  challengeKey?: string;
  wiresFrom?: { fromStep: number; output: string; toInput: string }[];
  /**
   * Seed values for THIS rung's inputs, over the formula defaults (M3+). Lets a goal
   * put a reused formula in the right context — e.g. "land on the Moon" presets
   * `body: 'moon'` on the shared orbital-velocity/TWR rungs. The user can still edit;
   * codec-clamped like any input. Keys not in the formula's inputs are ignored.
   */
  presetInputs?: Record<string, number | string>;
  /**
   * A flown mission the figure draws beside the learner's numbers (house rule 3), when the
   * formula is generic and only the goal knows the case: `reach-the-moon`'s verdict carries
   * Apollo 11's TLI and LOI-1. An id in `reference-cases.ts`.
   */
  referenceCase?: 'apollo11';
  /**
   * false: the figure leaves out the formula's own flown cases, when they belong to another world
   * (Apollo 11 and Artemis I entered Earth's air; a Venus or Titan entry is not compared with them).
   */
  flownCases?: false;
}

/**
 * The user-authored atom (Notebook/Canvas). Distinct from `Goal` (curriculum).
 * A wire is valid iff `output` names a declared `OutputSpec.key` (or
 * `selectionOutputs.key`) of the source formula AND that output's `units` equals
 * the target `FieldSpec.units` (no implicit conversion). Wire beats `inputs` on
 * recompute; `inputs` is the unwired fallback.
 */
export interface Card {
  id: string;
  formulaId: string; // registry formulas only — non-formula figures are Lab-view overlays, not cards
  inputs: Record<string, number | string>;
  wires?: { fromCard: string; output: string; toInput: string }[];
  selection?: Record<string, number | string>; // interactive-figure picks, persisted
  note?: string; // USER free text; NEVER URL-serialized (localStorage/.orrlab only)
}

export interface Notebook {
  /**
   * .orrlab.json schema VERSION (frozen at 1). CONTRACT AMENDMENT (S5 · #463,
   * Fable-5 pre-review B): unknown fields are DROPPED by the sanitizing codec —
   * BY DESIGN, not preservation. The codec's whole posture is
   * sanitize-everything-untrusted; round-tripping opaque attacker-controlled
   * bags would invert it. Known optional fields (like `canvas`) degrade
   * honestly instead: an old decoder ignores them, losing LAYOUT ONLY —
   * cards/wires/notes/selection always survive.
   */
  orrlab: 1;
  title: string; // USER free text — NOT i18n-keyed
  cards: Card[];
  /**
   * Canvas layout (S5 · T2). Positions are card-id keyed; `Card.wires` IS the
   * edge set (a separate edges array would double-count — pre-review premise
   * correction of RFC-037 §5). Never URL-serialized; sanitized on decode
   * (finite, clamped, ids ⊆ cards).
   */
  canvas?: { positions: Record<string, { x: number; y: number }> };
}
