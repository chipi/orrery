/**
 * Flight maps — the data behind the capstone/milestone GRAND HERO (FlightMapCanvas). Each map is a
 * data-driven scientific diagram of one whole mission: the trajectory as hand-authored schematic
 * conic geometry (distances compressed for legibility — the honesty line says so), annotated with
 * the REAL event sequence, MET, and Δv, plus a per-phase filmstrip of spacecraft configurations.
 *
 * Speeds/Δv that the Physics Lab can COMPUTE are derived here from the same kernel the lessons use
 * (see `deriveApollo`), so the map never disagrees with the cards; MET + historical burn values
 * come from the flight record (not computable).
 *
 * Text is message keys (14 locales, operator 2026-12-08: the maps follow the reader's language like
 * every other Lab figure): `tx(key, params)`, with kernel numbers as `num(value, decimals)` params
 * formatted in the reader's locale, and mission-clock notation ("T+02:44") as `raw`.
 * `renderFlightMap` turns a map into display strings for the canvas and the phone list.
 */
import {
  MU_EARTH_KM3_S2,
  MU_SUN_KM3_S2,
  R_EARTH_KM,
  MOON_ORBIT_RADIUS_KM,
  AU_TO_KM,
} from '$lib/physics/util/constants';
import { circularVelocityKms, visVivaKms, escapeVelocityKms } from '$lib/physics/mechanics/orbits';
import { APOLLO11_ASCENT, REFERENCE_CASES } from '$lib/physics/reference-cases';
import { VOYAGER2_FLYBYS } from '$lib/physics/voyager2-flybys.data';

/** "T+mm:ss" for an Apollo 11 ascent event (R4, NASA SP-4029), rounded to the second. */
const ascentMet = (labelKey: string): Txt => {
  const ev = APOLLO11_ASCENT.find((e) => e.labelKey === labelKey);
  if (!ev) throw new Error(`no Apollo 11 ascent event ${labelKey}`);
  const s = Math.round(ev.tS);
  return raw(`T+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
};

/** A kernel number, formatted in the reader's locale with a fixed number of decimals. */
export type Num = { n: number; d: number };
/** A text: a message key with parameters, or locale-free notation (mission clock, formulas). */
export type Txt = { k: string; p?: Record<string, string | Num> } | { raw: string };
const tx = (k: string, p?: Record<string, string | Num>): Txt => ({ k, p });
const raw = (s: string): Txt => ({ raw: s });
const num = (n: number, d: number): Num => ({ n, d });

/** A body drawn on the map (Earth, Moon, …). Position is canvas-space; r is draw radius. */
export type FlightBody = { x: number; y: number; r: number; label: Txt; ring?: boolean };

/** A numbered event station on the trajectory, with its real number + the physics that governs it. */
export type FlightEvent = {
  n: number;
  dot: [number, number]; // station dot on the path
  at: [number, number]; // text-block anchor
  align?: 'left' | 'right';
  name: Txt;
  met: Txt; // mission elapsed time, "T+hh:mm"
  physics: Txt; // the why/how — the headline number + its mechanism
  burn?: boolean; // an engine event (gold)
  /** 1-based lesson-rung index that computes this phase — the map-to-lesson
   *  connective tissue (FB4: "the opening diagram isn't connected to the lesson"). */
  step?: number;
};

/** A spacecraft-configuration icon kind, drawn in the filmstrip. */
export type IconKind =
  | 'stack-full'
  | 'stack-upper'
  | 'burn-stage'
  | 'docked'
  | 'docked-burn'
  | 'lm-descend'
  | 'lm-surface'
  | 'lm-ascend'
  | 'csm-burn'
  | 'capsule-entry'
  | 'capsule-chutes'
  | 'probe'
  | 'probe-burn'
  | 'aeroshell';

/** A faint heliocentric orbit ring (drawn around a shared centre, e.g. the Sun). */
/** `labelAt` moves the ring's label off its top, where a body on the ring would cover it. */
export type OrbitRing = {
  cx: number;
  cy: number;
  r: number;
  label?: Txt;
  labelAt?: [number, number];
};

/** A planetary limb — a large disc below the frame acts as the surface, with an atmosphere band
 *  (for ascent/entry profiles drawn against the horizon rather than a space trajectory). */
export type Limb = {
  cx: number;
  cy: number;
  r: number;
  atmoKm?: number;
  atmoPx?: number;
  label: Txt;
};

/** One filmstrip cell — a config line-icon + caption, aligned by number to a trajectory station. */
export type FilmCell = { n: number; icon: IconKind; caption: Txt };

export type FlightMap = {
  title: Txt;
  subtitle: Txt;
  bodies: FlightBody[];
  /** optional planetary limb (ascent/entry profiles) — a horizon + atmosphere band. */
  limb?: Limb;
  /** optional faint heliocentric orbit rings (interplanetary maps) — drawn under the trajectory. */
  orbits?: OrbitRing[];
  /** trajectory as flat cubic beziers [x0,y0,c1x,c1y,c2x,c2y,x1,y1], drawn in order. */
  beziers: number[][];
  events: FlightEvent[];
  film: FilmCell[];
  honesty: Txt;
};

// ─── Kernel-derived headline numbers (honest, consistent with the lessons) ────────
// Only the physically-computable speeds are derived; MET + mid-course/ascent Δv are flight record.
function deriveApollo(): {
  leoKms: number;
  tliDvKms: number;
  entryKms: number;
} {
  const Re = R_EARTH_KM; // km
  const rLeo = Re + 185; // km — Apollo parking orbit
  const leo = circularVelocityKms(rLeo, MU_EARTH_KM3_S2); // circular LEO, km/s
  // Trans-lunar injection: perigee speed of the 185 km × ~384,400 km transfer ellipse, minus LEO.
  const rApo = Re + MOON_ORBIT_RADIUS_KM; // km — lunar distance
  const aTli = (rLeo + rApo) / 2;
  const tliPerigee = visVivaKms(rLeo, aTli, MU_EARTH_KM3_S2); // km/s
  const tliDv = tliPerigee - leo;
  // Return: the ~11 km/s Earth-atmosphere interface speed is fixed by lunar-distance fall — the
  // perigee speed of the same class of ellipse (record value 10.8–11.0 km/s; keep the flown 11.0).
  return { leoKms: leo, tliDvKms: tliDv, entryKms: 11.0 };
}
const A = deriveApollo();
/** Apollo 11's flown values (the reference ledger: NASA 70-FM-20, SP-4029, the Mission Report). */
const A11 = REFERENCE_CASES.apollo11.values;

const apolloRoundTrip: FlightMap = {
  title: tx('lab.map.apollo.title'),
  subtitle: tx('lab.map.apollo.subtitle'),
  bodies: [
    { x: 175, y: 305, r: 30, label: tx('lab.body.earth') },
    { x: 778, y: 130, r: 16, label: tx('lab.body.moon'), ring: true },
  ],
  beziers: [
    [203, 282, 380, 120, 600, 95, 758, 150], // outbound (translunar)
    [760, 155, 600, 300, 380, 375, 200, 330], // return (transearth)
  ],
  events: [
    {
      n: 1,
      dot: [163, 332],
      at: [34, 360],
      name: tx('lab.map.liftoff'),
      met: raw('T+00:00'),
      step: 1,
      physics: tx('lab.map.p-saturn-v-to', { v: num(A.leoKms, 1) }),
    },
    {
      n: 2,
      dot: [203, 282],
      at: [46, 246],
      name: tx('lab.map.earth-orbit'),
      met: raw('T+00:12'),
      step: 1,
      physics: tx('lab.map.p-leo-ascent', { v: num(A.leoKms, 2) }),
    },
    {
      n: 3,
      dot: [257, 237],
      at: [232, 200],
      name: tx('lab.map.trans-lunar-injection'),
      met: raw('T+02:44'),
      step: 2,
      physics: tx('lab.map.p-tli-lambert', { v: num(A.tliDvKms, 2) }),
      burn: true,
    },
    {
      n: 4,
      dot: [458, 141],
      at: [396, 104],
      name: tx('lab.map.midcourse-correction'),
      met: raw('T+26:45'),
      physics: tx('lab.map.p-mcc', { v: num(A11.mcc2Dv.value, 1) }),
    },
    {
      n: 5,
      dot: [709, 132],
      at: [566, 74],
      name: tx('lab.map.lunar-orbit-insertion'),
      met: raw('T+75:50'),
      step: 2,
      physics: tx('lab.map.p-loi', {
        a: num(A11.loi1Dv.value, 1),
        b: num(A11.loi1CutoffSpeed.value, 1),
      }),
      burn: true,
    },
    {
      n: 6,
      dot: [797, 148],
      at: [812, 150],
      name: tx('lab.map.powered-descent'),
      met: raw('T+102:33'),
      step: 3,
      physics: tx('lab.map.throttle-nulls-v'),
      burn: true,
    },
    {
      n: 7,
      dot: [801, 140],
      at: [812, 198],
      name: tx('lab.map.touchdown'),
      met: raw('T+102:45'),
      step: 3,
      physics: tx('lab.map.p-touchdown-down', { v: num(A11.touchdownVertical.value, 1) }),
    },
    {
      n: 8,
      dot: [806, 106],
      at: [812, 96],
      name: tx('lab.map.lunar-ascent'),
      met: raw('T+124:22'),
      step: 4,
      physics: tx('lab.map.p-plus-kms', { v: num(A11.lmAscentDv.value, 2) }),
      burn: true,
    },
    {
      n: 9,
      dot: [710, 196],
      at: [724, 252],
      name: tx('lab.map.trans-earth-injection'),
      met: raw('T+135:24'),
      step: 5,
      physics: tx('lab.map.p-plus-kms-home', { v: num(A11.teiDv.value, 1) }),
      burn: true,
    },
    {
      n: 10,
      dot: [255, 340],
      at: [286, 388],
      name: tx('lab.map.entry-interface'),
      met: raw('T+195:03'),
      step: 6,
      physics: tx('lab.map.p-entry-peak', {
        v: num(A.entryKms, 1),
        g: num(A11.maxEntryG.value, 2),
      }),
      burn: true,
    },
    {
      n: 11,
      dot: [188, 338],
      // Right of LIFTOFF's block: at [70, 400] the leader crossed its lines.
      at: [280, 430],
      name: tx('lab.map.splashdown'),
      met: raw('T+195:18'),
      physics: tx('lab.map.p-splashdown'),
    },
  ],
  film: [
    { n: 1, icon: 'stack-full', caption: tx('lab.map.saturn-v') },
    { n: 2, icon: 'stack-upper', caption: tx('lab.map.s-ivb-payload') },
    { n: 3, icon: 'burn-stage', caption: tx('lab.map.tli-burn') },
    { n: 4, icon: 'docked', caption: tx('lab.map.csm-lm') },
    { n: 5, icon: 'docked-burn', caption: tx('lab.map.loi-burn') },
    { n: 6, icon: 'lm-descend', caption: tx('lab.map.lm-descent') },
    { n: 7, icon: 'lm-surface', caption: tx('lab.map.on-the-moon') },
    { n: 8, icon: 'lm-ascend', caption: tx('lab.map.lm-ascent') },
    { n: 9, icon: 'csm-burn', caption: tx('lab.map.tei-burn') },
    { n: 10, icon: 'capsule-entry', caption: tx('lab.map.cm-entry') },
    { n: 11, icon: 'capsule-chutes', caption: tx('lab.map.splashdown-2') },
  ],
  honesty: tx('lab.map.apollo.honesty'),
};

// ─── Get to Mars — heliocentric Hohmann transfer (Earth → Mars) ──────────────────
function deriveMars(): { tmiDvKms: number; arrivalVinfKms: number; tofDays: number } {
  const AU = AU_TO_KM; // km
  const rE = AU;
  const rM = 1.523679 * AU; // Mars semi-major axis
  const aT = (rE + rM) / 2; // transfer ellipse
  const vE = circularVelocityKms(rE, MU_SUN_KM3_S2);
  const vPeri = visVivaKms(rE, aT, MU_SUN_KM3_S2);
  const vApo = visVivaKms(rM, aT, MU_SUN_KM3_S2);
  const vM = circularVelocityKms(rM, MU_SUN_KM3_S2);
  const tofS = Math.PI * Math.sqrt(aT ** 3 / MU_SUN_KM3_S2);
  return { tmiDvKms: vPeri - vE, arrivalVinfKms: vM - vApo, tofDays: tofS / 86400 };
}
const M = deriveMars();

const getToMars: FlightMap = {
  title: tx('lab.map.mars.title'),
  subtitle: tx('lab.map.mars.subtitle', { days: num(M.tofDays, 0) }),
  bodies: [
    { x: 250, y: 250, r: 17, label: tx('lab.body.sun') },
    { x: 250, y: 350, r: 11, label: tx('lab.body.earth') },
    { x: 250, y: 85, r: 9, label: tx('lab.body.mars') },
  ],
  orbits: [
    { cx: 250, cy: 250, r: 100, label: tx('lab.map.earth-orbit') },
    // Mars sits on the ring's top, so its label goes to the left side.
    { cx: 250, cy: 250, r: 165, label: tx('lab.map.mars-orbit'), labelAt: [99, 303] },
  ],
  beziers: [
    [250, 350, 470, 345, 520, 250, 495, 150],
    [495, 150, 475, 95, 360, 85, 250, 85],
  ],
  events: [
    {
      // No step ref — C3/departure energy precedes the ladder; step 2 is the
      // synodic WINDOW, not the escape energy (advisor review 2026-09-09).
      n: 1,
      dot: [250, 350],
      at: [300, 392],
      name: tx('lab.map.launch'),
      met: raw('L+0'),
      physics: tx('lab.map.earth-escape-c3'),
    },
    {
      n: 2,
      dot: [330, 348],
      // Above and left of the path, which crossed the block at [330, 330].
      at: [270, 296],
      name: tx('lab.map.trans-mars-injection'),
      met: raw('L+0'),
      step: 1,
      physics: tx('lab.map.p-tmi-helio', { v: num(M.tmiDvKms, 2) }),
      burn: true,
    },
    {
      n: 3,
      dot: [512, 232],
      at: [540, 236],
      name: tx('lab.map.heliocentric-cruise'),
      met: tx('lab.map.met-days', { d: num(M.tofDays / 2, 0) }),
      step: 1,
      physics: tx('lab.map.vis-viva-coast'),
    },
    {
      n: 4,
      dot: [470, 120],
      at: [500, 96],
      name: tx('lab.map.deep-space-maneuver'),
      met: tx('lab.map.en-route'),
      physics: tx('lab.map.few-m-s-trim'),
    },
    {
      n: 5,
      dot: [352, 86],
      at: [372, 60],
      name: tx('lab.map.mars-arrival'),
      met: tx('lab.map.met-days', { d: num(M.tofDays, 0) }),
      step: 1,
      physics: tx('lab.map.p-vinf', { v: num(M.arrivalVinfKms, 2) }),
    },
    {
      n: 6,
      dot: [258, 78],
      // Below MARS's own label, which the detail line ran into at [70, 96].
      at: [40, 128],
      name: tx('lab.map.orbit-insertion'),
      met: tx('lab.map.met-days', { d: num(M.tofDays, 0) }),
      physics: tx('lab.map.capture-areo-orbit'),
      burn: true,
    },
  ],
  film: [
    { n: 1, icon: 'stack-full', caption: tx('lab.map.launcher') },
    { n: 2, icon: 'burn-stage', caption: tx('lab.map.tmi-burn') },
    { n: 3, icon: 'probe', caption: tx('lab.map.cruise') },
    { n: 4, icon: 'probe-burn', caption: tx('lab.map.trim-burn') },
    { n: 5, icon: 'probe', caption: tx('lab.map.approach') },
    { n: 6, icon: 'probe-burn', caption: tx('lab.map.capture') },
  ],
  honesty: tx('lab.map.mars.honesty'),
};

// ─── Leave the solar system — the Voyager grand tour (gravity-assist chain) ───────
const AU_KM = AU_TO_KM;
const solarEscape1Au = escapeVelocityKms(AU_KM, MU_SUN_KM3_S2); // ~42.1 km/s
const sun = { x: 110, y: 330 };
// Voyager 2's dates as NASA's mission page gives them (science.nasa.gov/mission/voyager/voyager-2,
// read 2026-12-08); the heliopause crossing, Nov. 5, 2018, from JPL's release of Dec. 10, 2018
// (jpl.nasa.gov/news/nasas-voyager-2-probe-enters-interstellar-space).
const V2_LAUNCH = Date.UTC(1977, 7, 20);
const v2Years = (y: number, m: number, d: number): Txt =>
  tx('lab.map.met-years', { y: num((Date.UTC(y, m - 1, d) - V2_LAUNCH) / (365.25 * 86400000), 1) });
/** Voyager 2's speed around the Sun before → after a flyby (JPL Horizons, voyager2-flybys.data). */
const v2Speeds = (planet: string, key: string): Txt => {
  const f = VOYAGER2_FLYBYS.find((x) => x.planet === planet);
  if (!f) throw new Error(`no Voyager 2 flyby at ${planet}`);
  return tx(key, { a: num(f.vInKms, 1), b: num(f.vOutKms, 1) });
};
const leaveSolarSystem: FlightMap = {
  title: tx('lab.map.tour.title'),
  subtitle: tx('lab.map.tour.subtitle'),
  bodies: [
    { x: sun.x, y: sun.y, r: 15, label: tx('lab.body.sun') },
    { x: 152, y: 328, r: 6, label: tx('lab.body.earth') },
    { x: 300, y: 250, r: 13, label: tx('lab.body.jupiter') },
    { x: 460, y: 205, r: 11, label: tx('lab.body.saturn'), ring: true },
    { x: 610, y: 176, r: 9, label: tx('lab.body.uranus') },
    { x: 760, y: 150, r: 9, label: tx('lab.body.neptune') },
  ],
  orbits: [
    { cx: sun.x, cy: sun.y, r: 205 }, // Jupiter
    { cx: sun.x, cy: sun.y, r: 372 }, // Saturn
    { cx: sun.x, cy: sun.y, r: 523 }, // Uranus
    { cx: sun.x, cy: sun.y, r: 675 }, // Neptune
  ],
  beziers: [
    [152, 326, 210, 300, 255, 270, 300, 250], // Earth → Jupiter
    [300, 250, 360, 232, 410, 216, 460, 205], // Jupiter → Saturn (kink = assist)
    [460, 205, 510, 196, 562, 185, 610, 176], // Saturn → Uranus
    [610, 176, 660, 168, 712, 159, 760, 150], // Uranus → Neptune
    [760, 150, 820, 138, 880, 120, 936, 92], // Neptune → interstellar
  ],
  events: [
    {
      n: 1,
      dot: [152, 326],
      // Under Earth, clear of the Sun's label: at [40, 360] it read "LAUNCH SUN".
      at: [200, 380],
      name: tx('lab.map.launch'),
      met: raw('L+0'),
      step: 1,
      physics: tx('lab.map.p-escape-1au', { v: num(solarEscape1Au, 1) }),
    },
    {
      n: 2,
      dot: [300, 250],
      at: [244, 288],
      name: tx('lab.map.jupiter-flyby'),
      met: v2Years(1979, 7, 9),
      step: 4,
      physics: v2Speeds('jupiter', 'lab.map.p-v2-around-sun'),
      burn: true,
    },
    {
      n: 3,
      dot: [460, 205],
      at: [420, 246],
      name: tx('lab.map.saturn-flyby'),
      met: v2Years(1981, 8, 26),
      step: 4,
      physics: v2Speeds('saturn', 'lab.map.p-v2-no-fuel'),
      burn: true,
    },
    {
      n: 4,
      dot: [610, 176],
      at: [566, 214],
      name: tx('lab.map.uranus-flyby'),
      met: v2Years(1986, 1, 24),
      step: 4,
      physics: v2Speeds('uranus', 'lab.map.p-v2'),
      burn: true,
    },
    {
      n: 5,
      dot: [760, 150],
      at: [700, 196],
      name: tx('lab.map.neptune-flyby'),
      met: v2Years(1989, 8, 25),
      step: 4,
      physics: v2Speeds('neptune', 'lab.map.p-v2-slowed'),
      burn: true,
    },
    {
      n: 6,
      dot: [900, 106],
      at: [770, 78],
      name: tx('lab.map.interstellar'),
      met: v2Years(2018, 11, 5),
      step: 5,
      physics: tx('lab.map.past-the-heliopause'),
    },
  ],
  film: [
    { n: 1, icon: 'stack-full', caption: tx('lab.map.launcher') },
    { n: 2, icon: 'probe-burn', caption: tx('lab.map.injection') },
    { n: 3, icon: 'probe', caption: tx('lab.map.jupiter-flyby') },
    { n: 4, icon: 'probe', caption: tx('lab.map.saturn-flyby') },
    { n: 5, icon: 'probe', caption: tx('lab.map.uranus-flyby') },
    { n: 6, icon: 'probe', caption: tx('lab.map.neptune-out') },
  ],
  honesty: tx('lab.map.tour.honesty'),
};

// ─── Plan a deep-space mission (Family C capstone) — Earth → Jupiter → escape ─────
// Shares the grand-tour geometry; the six stations mirror the capstone's six lesson steps
// (launch window · interplanetary leg · Oberth departure · gravity assist · assist chain · verdict).
const planAMission: FlightMap = {
  title: tx('lab.map.plan.title'),
  subtitle: tx('lab.map.plan.subtitle'),
  bodies: leaveSolarSystem.bodies,
  orbits: leaveSolarSystem.orbits,
  beziers: leaveSolarSystem.beziers,
  events: [
    {
      n: 1,
      dot: [152, 326],
      // Under Earth, clear of the Sun's label (the text was drawn over it) and of dot 2's leader.
      at: [200, 380],
      name: tx('lab.map.launch-window'),
      met: tx('lab.map.step', { n: '1' }),
      physics: tx('lab.map.p-align'),
    },
    {
      n: 2,
      dot: [226, 288],
      // Above the path: under it, the second line ran across dot 1.
      at: [20, 240],
      name: tx('lab.map.oberth-departure'),
      met: tx('lab.map.step', { n: '3' }),
      physics: tx('lab.map.p-oberth'),
      burn: true,
    },
    {
      n: 3,
      dot: [300, 250],
      at: [250, 288],
      name: tx('lab.map.jupiter-gravity-assist'),
      met: tx('lab.map.step', { n: '4' }),
      physics: tx('lab.map.p-assist-ceiling'),
      burn: true,
    },
    {
      n: 4,
      dot: [460, 205],
      at: [420, 246],
      name: tx('lab.map.assist-chain'),
      met: tx('lab.map.step', { n: '5' }),
      physics: tx('lab.map.stack-flybys-for-speed'),
      burn: true,
    },
    {
      n: 5,
      dot: [760, 150],
      at: [700, 196],
      name: tx('lab.map.neptune-last-kick'),
      met: tx('lab.map.step', { n: '5' }),
      physics: tx('lab.map.p-top-step'),
      burn: true,
    },
    {
      n: 6,
      dot: [900, 106],
      at: [744, 78],
      name: tx('lab.map.escape-verdict'),
      met: tx('lab.map.step', { n: '6' }),
      physics: tx('lab.map.p-margin'),
    },
  ],
  film: [
    { n: 1, icon: 'stack-full', caption: tx('lab.map.launcher') },
    { n: 2, icon: 'burn-stage', caption: tx('lab.map.departure') },
    { n: 3, icon: 'probe', caption: tx('lab.map.jupiter') },
    { n: 4, icon: 'probe', caption: tx('lab.map.saturn') },
    { n: 5, icon: 'probe', caption: tx('lab.map.neptune') },
    { n: 6, icon: 'probe', caption: tx('lab.map.escape') },
  ],
  honesty: tx('lab.map.plan.honesty'),
};

// ─── Reach orbit — the ascent profile (altitude vs downrange over Earth's limb) ───
const reachOrbit: FlightMap = {
  title: tx('lab.map.orbit.title'),
  subtitle: tx('lab.map.orbit.subtitle'),
  bodies: [],
  limb: { cx: 480, cy: 1650, r: 1400, atmoKm: 100, atmoPx: 95, label: tx('lab.body.earth') },
  beziers: [
    [150, 250, 205, 205, 250, 182, 322, 168], // vertical climb → pitch program
    [322, 168, 470, 150, 700, 112, 900, 98], // gravity turn to horizontal (orbit)
  ],
  events: [
    {
      n: 1,
      dot: [150, 250],
      at: [40, 226],
      name: tx('lab.map.liftoff'),
      met: raw('T+00:00'),
      physics: tx('lab.map.full-thrust-vertical'),
    },
    {
      n: 2,
      dot: [262, 186],
      at: [212, 150],
      name: tx('lab.map.max-q'),
      met: ascentMet('lab.ev.max-q'),
      physics: tx('lab.map.peak-dynamic-pressure'),
      burn: true,
    },
    {
      n: 3,
      dot: [430, 154],
      at: [392, 122],
      name: tx('lab.map.stage-separation'),
      met: ascentMet('lab.ev.s-ic-cutoff'),
      physics: tx('lab.map.first-stage-spent'),
      burn: true,
    },
    {
      n: 4,
      dot: [660, 116],
      at: [548, 84],
      name: tx('lab.map.second-stage-cutoff'),
      met: ascentMet('lab.ev.s-ii-cutoff'),
      step: 2,
      physics: tx('lab.map.vacuum-thrust'),
      burn: true,
    },
    {
      n: 5,
      dot: [900, 98],
      at: [740, 72],
      name: tx('lab.map.orbit-insertion'),
      met: ascentMet('lab.ev.insertion'),
      step: 1,
      physics: tx('lab.map.p-leo-orbit', { v: num(A.leoKms, 2) }),
    },
  ],
  film: [
    { n: 1, icon: 'stack-full', caption: tx('lab.map.liftoff-2') },
    { n: 2, icon: 'stack-full', caption: tx('lab.map.max-q-2') },
    { n: 3, icon: 'stack-upper', caption: tx('lab.map.stage-sep') },
    { n: 4, icon: 'burn-stage', caption: tx('lab.map.second-stage') },
    { n: 5, icon: 'probe', caption: tx('lab.map.in-orbit') },
  ],
  honesty:
    // Kármán line: JPL Education, "How Far Away Is Space?" ("the Von Karman Line – is only 62
    // miles (100 kilometers) above sea level"), read 2026-12-08
    tx('lab.map.orbit.honesty'),
};

// ─── Reach the Moon — one-way Earth → lunar orbit (translunar transfer) ───────────
const reachTheMoon: FlightMap = {
  title: tx('lab.map.moon.title'),
  subtitle: tx('lab.map.moon.subtitle'),
  bodies: [
    { x: 200, y: 300, r: 30, label: tx('lab.body.earth') },
    { x: 770, y: 150, r: 17, label: tx('lab.body.moon'), ring: true },
  ],
  beziers: [[230, 276, 400, 130, 640, 105, 748, 165]],
  events: [
    {
      n: 1,
      dot: [190, 331],
      at: [50, 360],
      name: tx('lab.map.liftoff'),
      met: raw('T+00:00'),
      physics: tx('lab.map.earth-escape-ladder'),
    },
    {
      n: 2,
      dot: [230, 276],
      at: [70, 244],
      name: tx('lab.map.earth-orbit'),
      met: raw('T+00:12'),
      step: 1,
      physics: tx('lab.map.p-leo', { v: num(A.leoKms, 2) }),
    },
    {
      n: 3,
      dot: [286, 228],
      at: [258, 192],
      name: tx('lab.map.trans-lunar-injection'),
      met: raw('T+02:44'),
      step: 4,
      physics: tx('lab.map.p-tli-lambert', { v: num(A.tliDvKms, 2) }),
      burn: true,
    },
    {
      n: 4,
      dot: [520, 132],
      at: [452, 100],
      name: tx('lab.map.cislunar-coast'),
      met: raw('T+02:50–75:50'),
      step: 2,
      physics: tx('lab.map.vis-viva-to-lunar-distance'),
    },
    {
      n: 5,
      dot: [724, 150],
      at: [618, 210],
      name: tx('lab.map.lunar-orbit-insertion'),
      met: raw('T+75:50'),
      step: 4,
      physics: tx('lab.map.p-loi', {
        a: num(A11.loi1Dv.value, 1),
        b: num(A11.loi1CutoffSpeed.value, 1),
      }),
      burn: true,
    },
    {
      n: 6,
      dot: [772, 168],
      at: [736, 64],
      name: tx('lab.map.lunar-orbit'),
      met: raw('T+80:12'),
      step: 1,
      // R6: "circularized the orbit at 66.1 by 54.5 n mi" (080:11:36.75), 122.4 × 100.9 km
      physics: tx('lab.map.p-lunar-orbit'),
    },
  ],
  film: [
    { n: 1, icon: 'stack-full', caption: tx('lab.map.launcher') },
    { n: 2, icon: 'stack-upper', caption: tx('lab.map.in-leo') },
    { n: 3, icon: 'burn-stage', caption: tx('lab.map.tli-burn') },
    { n: 4, icon: 'probe', caption: tx('lab.map.coast') },
    { n: 5, icon: 'probe-burn', caption: tx('lab.map.loi-burn') },
    { n: 6, icon: 'probe', caption: tx('lab.map.lunar-orbit-2') },
  ],
  honesty: tx('lab.map.moon.honesty'),
};

export const FLIGHT_MAPS: Record<string, FlightMap> = {
  'apollo-round-trip': apolloRoundTrip,
  'get-to-mars': getToMars,
  'leave-the-solar-system': leaveSolarSystem,
  'plan-a-mission': planAMission,
  'reach-orbit': reachOrbit,
  'reach-the-moon': reachTheMoon,
};

export function getFlightMap(goalId: string): FlightMap | null {
  return FLIGHT_MAPS[goalId] ?? null;
}

/** The /fly mission each map draws from, linked under the map. The ascent times come from
 *  Apollo 11 (SP-4029), so reach-orbit flies it too. Plan a mission is a generic capstone and has
 *  none; Get to Mars is a Hohmann sketch, and Perseverance is the Mars flight /fly has. */
export const FLY_MISSIONS: Record<string, { mission: string; name: string }> = {
  'apollo-round-trip': { mission: 'apollo11', name: 'Apollo 11' },
  'get-to-mars': { mission: 'perseverance', name: 'Perseverance' },
  'leave-the-solar-system': { mission: 'voyager-2', name: 'Voyager 2' },
  'reach-orbit': { mission: 'apollo11', name: 'Apollo 11' },
  'reach-the-moon': { mission: 'apollo11', name: 'Apollo 11' },
};

export function getFlyMission(goalId: string): { mission: string; name: string } | null {
  return FLY_MISSIONS[goalId] ?? null;
}

/** The Lab's translator (`t` from ./t), passed in so this module stays free of the message tables. */
export type Translate = (key: string, params?: Record<string, string | number>) => string;

export type ShownEvent = Omit<FlightEvent, 'name' | 'met' | 'physics'> & {
  name: string;
  met: string;
  physics: string;
};
/** A map with every text resolved for one locale: what the canvas and the phone list draw. */
export type ShownFlightMap = {
  title: string;
  subtitle: string;
  bodies: (Omit<FlightBody, 'label'> & { label: string })[];
  limb?: Omit<Limb, 'label'> & { label: string };
  orbits?: (Omit<OrbitRing, 'label'> & { label?: string })[];
  beziers: number[][];
  events: ShownEvent[];
  film: (Omit<FilmCell, 'caption'> & { caption: string })[];
  honesty: string;
};

export function showText(x: Txt, t: Translate, locale: string): string {
  if ('raw' in x) return x.raw;
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(x.p ?? {}))
    params[k] =
      typeof v === 'string'
        ? v
        : new Intl.NumberFormat(locale, {
            minimumFractionDigits: v.d,
            maximumFractionDigits: v.d,
          }).format(v.n);
  return t(x.k, params);
}

export function renderFlightMap(map: FlightMap, t: Translate, locale: string): ShownFlightMap {
  const s = (x: Txt): string => showText(x, t, locale);
  return {
    title: s(map.title),
    subtitle: s(map.subtitle),
    bodies: map.bodies.map((b) => ({ ...b, label: s(b.label) })),
    limb: map.limb && { ...map.limb, label: s(map.limb.label) },
    orbits: map.orbits?.map((o) => ({ ...o, label: o.label && s(o.label) })),
    beziers: map.beziers,
    events: map.events.map((e) => ({
      ...e,
      name: s(e.name),
      met: s(e.met),
      physics: s(e.physics),
    })),
    film: map.film.map((c) => ({ ...c, caption: s(c.caption) })),
    honesty: s(map.honesty),
  };
}
