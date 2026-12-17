/**
 * Which trajectory file /fly flies for a mission. Pure (no `$app/paths`), so Node/tsx scripts
 * (the audit, the mission thumbnail generator) pick the same file the app does.
 * `src/lib/data/interstellar.ts` re-exports everything here.
 */

/**
 * Missions that flew on another mission's spacecraft: Huygens rode Cassini to Saturn. They share
 * the carrier's trajectory (`flyTrajectoryPath`) and launch (`findLaunchEntry`).
 */
export const RODE_WITH: Readonly<Record<string, string>> = { huygens: 'cassini' };

/** The mission whose flight this one flew: the carrier, or the mission itself. */
export const flightOf = (id: string): string => RODE_WITH[id] ?? id;

/** Missions that ship `static/data/trajectories/<id>.json` (the orbiter `-tour`
 *  files are extra layers of these and not listed). Callers check it before
 *  fetching: /fly used to request the file for every mission and got a 404 for
 *  each one without it. interstellar.test.ts keeps it equal to the files. */
export const TRAJECTORY_IDS = [
  'voyager-1',
  'voyager-2',
  'pioneer-10',
  'pioneer-11',
  'new-horizons',
  'galileo',
  'juno',
  'cassini',
  'dawn',
  'rosetta',
  'vega-1',
  'vega-2',
  'venera-13',
  'giotto',
  'hayabusa2',
  'juice',
  'bepicolombo',
  'ulysses',
] as const;
const TRAJECTORY_ID_SET: ReadonlySet<string> = new Set(TRAJECTORY_IDS);
export const hasTrajectory = (id: string): boolean => TRAJECTORY_ID_SET.has(id);

/** /fly trajectories (static/data/fly-trajectories/): the craft's JPL Horizons positions for every
 *  craft Horizons carries (scripts/fly/horizons-fly-paths.ts), computed from the mission's events
 *  for the rest (Mariner 10, Giotto, Vega 1 and 2, Hayabusa: scripts/generate-fly-trajectory.ts). */
export const FLY_TRAJECTORY_IDS = [
  'messenger',
  'osiris-rex',
  'hera',
  'lucy',
  'hayabusa1',
  'europa-clipper',
  'psyche-mission',
  'mariner10',
  'bepicolombo',
  'cassini',
  'dawn',
  'galileo',
  'juice',
  'juno',
  'new-horizons',
  'rosetta',
  'giotto',
  'pioneer-11',
  'ulysses',
  'voyager-1',
  'voyager-2',
  'hayabusa2',
  'near-shoemaker',
  'parker-solar-probe',
  'solar-orbiter',
  // Generated: the path runs on past Venus to Halley (flyPathDays).
  'vega-1',
  'vega-2',
  // The measured orbit from JPL Horizons (scripts/fly/roadster-horizons-path.ts), not generated.
  'falcon-heavy-demo',
  'pioneer-10',
] as const;
const FLY_TRAJECTORY_ID_SET: ReadonlySet<string> = new Set(FLY_TRAJECTORY_IDS);
/** Direct transfers with an /explore file: /fly flies its transfer ellipse instead of the
 *  stylised cruise points. */
const FLY_DIRECT_IDS: ReadonlySet<string> = new Set(['venera-13']);

/** The data path of the trajectory /fly flies for a mission, or null (the ellipse fallback). */
export function flyTrajectoryPath(id: string): string | null {
  const own = flightOf(id);
  if (FLY_TRAJECTORY_ID_SET.has(own)) return `fly-trajectories/${own}.json`;
  if (FLY_DIRECT_IDS.has(own)) return null;
  if (TRAJECTORY_ID_SET.has(own)) return `trajectories/${own}.json`;
  return null;
}
