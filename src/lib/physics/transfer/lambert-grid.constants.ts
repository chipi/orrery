/**
 * Heliocentric ephemerides + the µ_Sun constant for Lambert + porkchop
 * geometry. Sourced directly from `static/data/planets.json` and
 * `static/data/small-bodies.json` at build time via Vite's JSON import —
 * keeps the worker in sync with the data layer without runtime fetches
 * (workers can't use SvelteKit's `$lib/data` client; Vite resolves JSON
 * imports statically).
 *
 * v0.1.6 (ADR-026): Earth → 5 planets (Mercury–Saturn).
 * v0.3.x (ADR-028): + Uranus, Neptune, Pluto, Ceres (9 destinations).
 */

// Sanctioned build-time JSON channel (D2-b) via the $data alias — the ONE
// external data dependency the kernel purity gate permits besides $types.
import planetsData from '$data/planets.json';
import smallBodiesData from '$data/small-bodies.json';

type PlanetEntry = {
  name: string;
  a: number;
  e: number;
  T: number;
};

type SmallBodyEntry = {
  id: string;
  a: number;
  e: number;
  T: number;
};

function planet(name: string): PlanetEntry {
  const p = planetsData.planets.find((x) => x.name === name);
  if (!p) throw new Error(`Missing planet "${name}" in static/data/planets.json`);
  return p;
}

function smallBody(id: string): SmallBodyEntry {
  const b = smallBodiesData.bodies.find((x) => x.id === id);
  if (!b) throw new Error(`Missing small body "${id}" in static/data/small-bodies.json`);
  return b;
}

const EARTH = planet('Earth');
const MARS = planet('Mars');

export const MU_SUN = planetsData.constants.mu_sun;

/** Earth heliocentric distance, AU. Circular-orbit approximation. */
export const R_EARTH_AU = EARTH.a;
/** Mars heliocentric distance, AU. Circular-orbit approximation. */
export const R_MARS_AU = MARS.a;

/** Day offset from the planet elements' epoch (sim day 0 = 2000-01-01, J2000 — the epoch of
 *  every L0 / ϖ in planets.json and of `mission-arc`'s earthPos/destinationPos) to the
 *  heliocentric porkchop grid's day 0 = 2026-01-01 (`porkchop.ts#dayToDate`, /plan, the Lab
 *  porkchop, precompute-porkchops). Grid code adds it before placing a planet; without it every
 *  grid planet but Earth sat out of phase (Jupiter ~69°, Venus ~94°) and Mars' L0 had been
 *  hand-set to its 2026 value, which in turn put /fly's Mars ~61° off. */
export const HELIO_GRID_EPOCH_SIM_DAY = 9497;

/** Earth mean motion, rad/day (= 2π / T_days). */
export const EARTH_MEAN_MOTION_RAD_PER_DAY = (2 * Math.PI) / EARTH.T;
/** Mars mean motion, rad/day. */
export const MARS_MEAN_MOTION_RAD_PER_DAY = (2 * Math.PI) / MARS.T;

/** Earth, in the same shape as a destination: `earthPos` and the grids' departure point. */
export const EARTH_ORBIT = {
  id: 'earth',
  a: EARTH.a,
  meanMotionRadPerDay: EARTH_MEAN_MOTION_RAD_PER_DAY,
} as const;

// ─── Multi-destination support (ADR-026 + ADR-028) ─────────────────

export type DestinationId =
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'ceres'
  | 'vesta'
  | 'psyche'
  | 'bennu'
  | 'arrokoth'
  | 'halley'
  | '67p'
  // #341 Batch 5 body wiring — small-body destinations for missions
  // that previously routed through generic ASTEROID dest. Each gets
  // full per-body composition tuning so the hero shot at the iconic
  // mission moment composes correctly (DART/Dimorphos kinetic impact,
  // Lucy multi-Trojan encounters, Hayabusa/Itokawa station-keeping).
  | 'itokawa'
  | 'didymos'
  | 'dimorphos'
  | 'donaldjohanson'
  | 'eurybates'
  | 'polymele'
  | 'leucus'
  | 'orus'
  | 'patroclus'
  | 'menoetius'
  // Rendezvous asteroids of Hayabusa2 and NEAR Shoemaker.
  | 'ryugu'
  | 'eros';

/**
 * Geocentric (planet-orbiting) destinations. These have NO heliocentric orbit,
 * so they are deliberately NOT in `DestinationId` / the heliocentric
 * `DESTINATIONS` table / the Lambert worker — their porkchops are built
 * geocentrically in the precompute via `lambert-geocentric.ts` (ADR-085). The
 * Moon is the first; planetocentric moons of the giants follow.
 */
export type GeoDestinationId = 'moon';

/**
 * Planetary moons of the giants + Mars (ADR-086). Reached via a multi-leg
 * patched-conic mission (heliocentric Earth→host + moon-orbit insertion), NOT a
 * single Lambert arc — so they are their own category, distinct from the
 * geocentric Earth→Moon path. Their porkchops are built in the precompute via
 * `moon-transfer.ts` and ride their host planet's departure/TOF axes.
 */
export type MoonMissionDestId =
  | 'phobos'
  | 'deimos'
  | 'io'
  | 'europa'
  | 'ganymede'
  | 'callisto'
  | 'titan'
  | 'enceladus'
  | 'triton';

/** Iteration/order-of-appearance list for the moon-mission destinations. */
export const MOON_MISSION_DEST_IDS: MoonMissionDestId[] = [
  'phobos',
  'deimos',
  'io',
  'europa',
  'ganymede',
  'callisto',
  'titan',
  'enceladus',
  'triton',
];

/** Type guard: is this a multi-leg moon-mission destination (ADR-086)? */
export function isMoonMissionDest(id: PlanDestinationId): id is MoonMissionDestId {
  return (MOON_MISSION_DEST_IDS as string[]).includes(id);
}

/**
 * Every destination `/plan` can select and load a porkchop for: the
 * heliocentric Lambert set, the geocentric Earth→Moon path (ADR-085), and the
 * multi-leg moon missions (ADR-086). Use this where a value spans the models
 * (the `/plan` selector, the porkchop JSON contract, `getPorkchopGrid`); keep
 * `DestinationId` for the heliocentric-only Lambert path.
 */
export type PlanDestinationId = DestinationId | GeoDestinationId | MoonMissionDestId;

export interface DestinationConstants {
  id: DestinationId;
  /** Heliocentric semi-major axis, AU (scale and camera distance; positions come from JPL). */
  a: number;
  /** Mean motion, rad/day (one orbital period, for sampling a ring). */
  meanMotionRadPerDay: number;
}

/** A destination's size and period. Its position is `ephemeris/bodies.ts` (JPL). */
function destination(id: DestinationId, entry: { a: number; T: number }): DestinationConstants {
  return { id, a: entry.a, meanMotionRadPerDay: (2 * Math.PI) / entry.T };
}

const planetDest = (id: DestinationId, name: string) => destination(id, planet(name));
const smallDest = (id: DestinationId) => destination(id, smallBody(id));

/** Lookup table for porkchop / arc destinations. Mars stays in step
 *  with the legacy MARS_* exports above so a misedit shows up as a
 *  test failure rather than a silent drift. */
export const DESTINATIONS: Record<DestinationId, DestinationConstants> = {
  mercury: planetDest('mercury', 'Mercury'),
  venus: planetDest('venus', 'Venus'),
  mars: planetDest('mars', 'Mars'),
  jupiter: planetDest('jupiter', 'Jupiter'),
  saturn: planetDest('saturn', 'Saturn'),
  uranus: planetDest('uranus', 'Uranus'),
  neptune: planetDest('neptune', 'Neptune'),
  pluto: smallDest('pluto'),
  ceres: smallDest('ceres'),
  vesta: smallDest('vesta'),
  psyche: smallDest('psyche'),
  bennu: smallDest('bennu'),
  arrokoth: smallDest('arrokoth'),
  halley: smallDest('halley'),
  '67p': smallDest('67p'),
  itokawa: smallDest('itokawa'),
  didymos: smallDest('didymos'),
  dimorphos: smallDest('dimorphos'),
  donaldjohanson: smallDest('donaldjohanson'),
  eurybates: smallDest('eurybates'),
  polymele: smallDest('polymele'),
  leucus: smallDest('leucus'),
  orus: smallDest('orus'),
  patroclus: smallDest('patroclus'),
  menoetius: smallDest('menoetius'),
  ryugu: smallDest('ryugu'),
  eros: smallDest('eros'),
};

export interface PlanDestinationGroup {
  /** The label is the message `plan_group_<id>` (the page maps it: messages are never looked up by a computed key). */
  id: 'inner' | 'asteroids' | 'jupiter' | 'saturn' | 'outer';
  members: PlanDestinationId[];
}

/**
 * Every destination /plan lists, in the five groups its destination `select` shows (UXD-042).
 * Within a group the planet comes first, its moons after (ADR-086). Ceres and Pluto sit with
 * the bodies they are listed beside (the asteroids, the outer system); Bennu with the asteroids.
 */
export const PLAN_DESTINATION_GROUPS: PlanDestinationGroup[] = [
  { id: 'inner', members: ['moon', 'mercury', 'venus', 'mars', 'phobos', 'deimos'] },
  { id: 'asteroids', members: ['vesta', 'ceres', 'psyche', 'bennu'] },
  { id: 'jupiter', members: ['jupiter', 'io', 'europa', 'ganymede', 'callisto'] },
  { id: 'saturn', members: ['saturn', 'titan', 'enceladus'] },
  { id: 'outer', members: ['uranus', 'neptune', 'triton', 'pluto'] },
];

/** The flat list of every destination, in group order. A body panel's "Plan mission" chip reads it. */
export const PLAN_DESTINATION_IDS: PlanDestinationId[] = PLAN_DESTINATION_GROUPS.flatMap(
  (g) => g.members,
);
