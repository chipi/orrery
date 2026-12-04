/**
 * Small bodies and Pluto on their JPL Horizons orbits: osculating elements every two years
 * 1970-2040 (static/data/small-body-orbits.json, scripts/explore/small-body-orbits-horizons.ts).
 * A position blends the two snapshots around the date, so a body never jumps at a snapshot
 * boundary and a finite-difference velocity stays smooth.
 */
import smallBodyOrbits from '$data/small-body-orbits.json';
import { orbitFromElements, positionFromElements, type OsculatingElements } from './osculating';
import type { Vec3 } from './planets';

type ElementSet = [number, number, number, number, number, number, number, number];
const ORBITS = smallBodyOrbits.bodies as unknown as Record<string, ElementSet[] | string>;

function snapshots(id: string): ElementSet[] {
  let sets = ORBITS[id];
  if (typeof sets === 'string') sets = ORBITS[sets];
  if (!Array.isArray(sets) || !sets.length) throw new Error(`no Horizons orbit for ${id}`);
  return sets;
}

const toElements = ([, a, e, i, node, peri, tp, n]: ElementSet): OsculatingElements => ({
  a,
  e,
  i,
  node,
  peri,
  tp,
  n,
});

export function hasHorizonsOrbit(id: string): boolean {
  const sets = ORBITS[id];
  return Array.isArray(sets) || (typeof sets === 'string' && Array.isArray(ORBITS[sets]));
}

/** The snapshot nearest `jd` (a moon takes its primary's). */
export function horizonsElementsAt(id: string, jd: number): OsculatingElements {
  const sets = snapshots(id);
  let best = sets[0]!;
  for (const set of sets) if (Math.abs(set[0] - jd) < Math.abs(best[0] - jd)) best = set;
  return toElements(best);
}

/** Heliocentric ecliptic J2000 position (AU) at Julian Day `jd`. */
export function horizonsPosition(id: string, jd: number): Vec3 {
  const sets = snapshots(id);
  let k = 0;
  while (k < sets.length - 1 && sets[k + 1]![0] <= jd) k++;
  const a = sets[k]!;
  const b = sets[k + 1];
  if (!b || jd <= a[0]) return positionFromElements(toElements(a), jd);
  const w = (jd - a[0]) / (b[0] - a[0]);
  const pa = positionFromElements(toElements(a), jd);
  const pb = positionFromElements(toElements(b), jd);
  return {
    x: pa.x + (pb.x - pa.x) * w,
    y: pa.y + (pb.y - pa.y) * w,
    z: pa.z + (pb.z - pa.z) * w,
  };
}

/** The orbit as it stands at `jd`, `n` + 1 points (a hyperbola's open branch to `maxR` AU). */
export function horizonsOrbitPoints(id: string, jd: number, n = 256, maxR = 150): Vec3[] {
  return orbitFromElements(horizonsElementsAt(id, jd), n, maxR);
}
