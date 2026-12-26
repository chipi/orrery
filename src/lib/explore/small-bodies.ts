import { eclipticToScene } from '$lib/scale';
import smallBodiesData from '$data/small-bodies.json';
import { horizonsOrbitPoints, horizonsPosition } from '$lib/physics/ephemeris/horizons-orbits';
import { JD_UNIX_EPOCH } from '$lib/physics/util/constants';

// Small bodies: dwarf planets, comets, the one known interstellar
// visitor. Clickable on the 2D view since v0.x.x — same data drives
// the SmallBodyPanel's overview/technical/learn tabs.
export type SmallBody = {
  id: string;
  name: string;
  type: 'dwarf' | 'comet' | 'interstellar' | 'asteroid' | 'kbo';
  a: number;
  e: number;
  T: number;
  incl: number;
  color: string;
  radius_km?: number;
  discovered?: string;
  mission_visited?: string | null;
  next_perihelion?: string;
  description?: string;
  wiki?: string;
  note?: string;
};
export const SMALL_BODIES: SmallBody[] = smallBodiesData.bodies as SmallBody[];
export const smallBodyById = new Map(SMALL_BODIES.map((b) => [b.id, b]));

const jdOf = (ms: number) => ms / 86_400_000 + JD_UNIX_EPOCH;
const toPoint = ([x, y, z]: [number, number, number]) => ({ x, y, z });

/** A body on its Horizons orbit (the snapshot nearest `epochMs`), in scene units. Pluto too:
 *  the /explore planet model asks here for it. */
export function horizonsOrbitPosition(id: string, epochMs: number): [number, number, number] {
  const jd = jdOf(epochMs);
  return eclipticToScene(horizonsPosition(id, jd));
}

/** That orbit as `steps` + 1 scene points (an interstellar visitor's open branch to 150 AU). */
export function horizonsOrbitPath(
  id: string,
  epochMs: number,
  steps: number,
): Array<[number, number, number]> {
  return horizonsOrbitPoints(id, jdOf(epochMs), steps).map(eclipticToScene);
}

/**
 * The body's orbit in scene units (the paths' projection, `eclipticToScene`), as Horizons gives
 * it on `epochMs`: a closed ring for a dwarf, comet or asteroid, the open branch (out to 150 AU)
 * for an interstellar visitor. Used by both the 2D and 3D views.
 */
export function sampleOrbitPoints(
  b: SmallBody,
  steps: number,
  epochMs = Date.now(),
): { x: number; y: number; z: number }[] {
  return horizonsOrbitPath(b.id, epochMs, steps).map(toPoint);
}

/** Where the body is on `epochMs` (JPL Horizons elements, Kepler), in scene units. */
export function smallBodyPosition(
  b: SmallBody,
  epochMs: number,
): { x: number; y: number; z: number } {
  return toPoint(horizonsOrbitPosition(b.id, epochMs));
}
