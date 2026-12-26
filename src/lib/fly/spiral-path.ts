/**
 * Dawn's arrivals as flown (RFC-044 step 6e, decision 18): JPL Horizons' positions centred on Vesta
 * or Ceres, from capture to one turn of the first science orbit, behind the act's path interface.
 * t = 0 is where the science orbit begins: the spiral in comes before it (drawn like an approach),
 * the orbit after. Loaded with the act.
 */
import { circularSpeed } from '$lib/physics/mechanics/orbits';
import type { ArrivalPath, ArrivalPoint } from '$lib/physics/transfer/arrival-path';
import type { ArrivalSpec } from './arrival-spec';

export interface SpiralData {
  stepS: number;
  points: [number, number, number][];
}

export function spiralPath(
  data: SpiralData,
  mu: number,
  scienceIndex: number,
  scienceRadiusKm: number,
  periodS: number,
): ArrivalPath {
  const { stepS, points } = data;
  const tStart = -scienceIndex * stepS;
  const tEnd = (points.length - 1 - scienceIndex) * stepS;
  const pos = (t: number) => {
    const f = Math.min(points.length - 1, Math.max(0, (t - tStart) / stepS));
    const i = Math.min(points.length - 2, Math.floor(f));
    const w = f - i;
    const [a, b] = [points[i], points[i + 1]];
    return {
      x: a[0] + (b[0] - a[0]) * w,
      y: a[1] + (b[1] - a[1]) * w,
      z: a[2] + (b[2] - a[2]) * w,
    };
  };
  const vCirc = circularSpeed(scienceRadiusKm, mu);
  return {
    kind: 'spiral',
    mu,
    tStart,
    tEnd,
    rp: scienceRadiusKm,
    ra: scienceRadiusKm,
    periodS,
    eccentricity: 0,
    vPeriIn: vCirc,
    vPeriOut: vCirc,
    dv: 0,
    at: (t): ArrivalPoint => {
      const p = pos(t);
      const q = pos(t + 60);
      return {
        pos: p,
        r: Math.hypot(p.x, p.y, p.z),
        speed: Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 60,
      };
    },
  };
}

const cache = new Map<string, Promise<SpiralData>>();

/** The spec with its flown positions, fetched once per path. */
export async function withSpiralData(
  spec: ArrivalSpec,
  fetchFn: typeof fetch,
  base: string,
): Promise<ArrivalSpec> {
  const sp = spec.spiral;
  if (!sp || sp.data) return spec;
  let p = cache.get(sp.path);
  if (!p) {
    p = fetchFn(`${base}/data/${sp.path}`).then((r) => {
      if (!r.ok) throw new Error(`${sp.path}: ${r.status}`);
      return r.json() as Promise<SpiralData>;
    });
    cache.set(sp.path, p);
  }
  return { ...spec, spiral: { ...sp, data: await p } };
}
