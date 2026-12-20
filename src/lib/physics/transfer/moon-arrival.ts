/**
 * Arriving at a moon from a hyperbolic approach to its host planet, in 3D (#681). The craft comes in
 * from infinity with the arrival v∞ (a vector), falls to the moon's orbital radius and meets the moon
 * there; the moon-relative speed sets the insertion burn. The moon's phase is free (the arrival is
 * timed to meet it), so the best case is the approach hyperbola whose velocity at the moon's radius
 * lies closest to the moon's own. When v∞ lies in the moon's plane that is the tangential meeting
 * the earlier model assumed (|v_s − v_m|); out of the plane it costs more.
 *
 * `nodeBoundVRel` is the closed-form floor (the craft's velocity tilted from the moon's by at least
 * the asymptote's out-of-plane angle β): v_rel² = v_s² + v_m² − 2 v_s v_m cos β. `bestMoonArrival`
 * searches the real hyperbolas (periapsis distance and approach plane) and is never below it.
 */
import type { Vec3 } from '../ephemeris/planets';

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const norm = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(a.x, a.y, a.z));
/** Rotate `v` about the unit axis `k` by `angle` (Rodrigues). */
const rotate = (v: Vec3, k: Vec3, angle: number): Vec3 =>
  add(
    add(scale(v, Math.cos(angle)), scale(cross(k, v), Math.sin(angle))),
    scale(k, dot(k, v) * (1 - Math.cos(angle))),
  );

/** The closed-form floor of the moon-relative speed, for craft speed `vs`, moon speed `vm` and the
 *  angle `angleRad` between their directions (the out-of-plane angle β gives the node bound). */
export function nodeBoundVRel(vs: number, vm: number, angleRad: number): number {
  return Math.sqrt(Math.max(0, vs * vs + vm * vm - 2 * vs * vm * Math.cos(angleRad)));
}

export interface MoonArrival {
  /** Best moon-relative speed at the moon, km/s. */
  vRel: number;
  /** The arrival asymptote's angle out of the moon's orbital plane, deg (0 = in the plane). */
  outOfPlaneDeg: number;
  /** The closed-form floor for that angle, km/s (`vRel` is never below it). */
  floor: number;
}

/**
 * The best arrival at a moon on a circular orbit of radius `aMoon` (km) with orbital pole `pole`
 * (unit vector: the moon moves along pole × r̂; a retrograde moon's pole points the other way), for a
 * craft arriving at the host with hyperbolic excess `vInf` (km/s, same frame) under host gravity
 * `muHost` (km³/s²), periapsis no lower than `rpMin` (km, the host's radius).
 */
export function bestMoonArrival(
  vInf: Vec3,
  pole: Vec3,
  muHost: number,
  aMoon: number,
  rpMin: number,
): MoonArrival {
  const vinf = Math.hypot(vInf.x, vInf.y, vInf.z);
  const s = scale(vInf, 1 / vinf);
  const n = norm(pole);
  const vs = Math.sqrt(vinf * vinf + (2 * muHost) / aMoon);
  const vm = Math.sqrt(muHost / aMoon);
  const beta = Math.asin(Math.max(-1, Math.min(1, dot(s, n))));
  const floor = nodeBoundVRel(vs, vm, Math.abs(beta));

  // Two axes across the asymptote: the approach plane's normal turns through them (angle psi).
  const seed = Math.abs(s.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
  const k1 = norm(cross(s, seed));
  const k2 = cross(s, k1);
  const u = scale(s, -1); // where the craft comes from

  /** For periapsis `rp`, plane angle `psi` and the inbound (-1) or outbound (+1) crossing of the
   *  moon's radius: how far the crossing lies out of the moon's plane, and the moon-relative speed. */
  const crossing = (rp: number, psi: number, side: -1 | 1) => {
    const e = 1 + (rp * vinf * vinf) / muHost;
    const p = rp * (1 + e);
    const nuInf = Math.acos(-1 / e);
    const nuC = side * Math.acos(Math.max(-1, Math.min(1, (p / aMoon - 1) / e)));
    const h = add(scale(k1, Math.cos(psi)), scale(k2, Math.sin(psi)));
    // Incoming from -s at true anomaly -nuInf: periapsis is nuInf further on.
    const r = rotate(u, h, nuC + nuInf);
    const k = Math.sqrt(muHost / p);
    const v = add(scale(r, k * e * Math.sin(nuC)), scale(cross(h, r), k * (1 + e * Math.cos(nuC))));
    const vMoon = scale(cross(n, r), vm);
    const d = add(v, scale(vMoon, -1));
    return { off: dot(r, n), vRel: Math.hypot(d.x, d.y, d.z) };
  };

  /** The best speed for one periapsis: the plane angles where a crossing lies in the moon's plane. */
  const PSI = 96;
  const atRp = (rp: number): number => {
    let best = Infinity;
    for (const side of [-1, 1] as const) {
      let prevPsi = 0;
      let prev = crossing(rp, 0, side);
      for (let q = 1; q <= PSI; q++) {
        const psi = (q / PSI) * 2 * Math.PI;
        const cur = crossing(rp, psi, side);
        if (prev.off * cur.off <= 0) {
          let lo = prevPsi;
          let hi = psi;
          let flo = prev.off;
          for (let it = 0; it < 40; it++) {
            const mid = (lo + hi) / 2;
            const fm = crossing(rp, mid, side).off;
            if (flo * fm <= 0) hi = mid;
            else {
              lo = mid;
              flo = fm;
            }
          }
          best = Math.min(best, crossing(rp, (lo + hi) / 2, side).vRel);
        }
        prevPsi = psi;
        prev = cur;
      }
    }
    return best;
  };

  // Periapsis between the host's surface and the moon's radius: scan, then golden-section refine.
  const lo0 = Math.min(rpMin, aMoon * 0.999);
  const N = 16;
  let bestRp = aMoon;
  let bestV = atRp(aMoon);
  for (let q = 0; q < N; q++) {
    const rp = lo0 + (q / N) * (aMoon - lo0);
    const v = atRp(rp);
    if (v < bestV) {
      bestV = v;
      bestRp = rp;
    }
  }
  const step = (aMoon - lo0) / N;
  let a = Math.max(lo0, bestRp - step);
  let b = Math.min(aMoon, bestRp + step);
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  let fc = atRp(c);
  let fd = atRp(d);
  for (let it = 0; it < 16; it++) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - g * (b - a);
      fc = atRp(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + g * (b - a);
      fd = atRp(d);
    }
  }
  bestV = Math.min(bestV, fc, fd);
  return { vRel: bestV, outOfPlaneDeg: (Math.abs(beta) * 180) / Math.PI, floor };
}
