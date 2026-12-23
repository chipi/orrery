/**
 * The kernel's one Lambert solver and its conic propagator (RFC-043 §3). Every trajectory the site
 * computes between two positions comes through here: /plan's porkchops, the Lab and MCP, /fly's and
 * /explore's arcs, the Earth→Moon grid, the moon destinations and the build scripts.
 */
import type { Vec3 } from '../ephemeris/planets';

// ─── Izzo (2015): the kernel's one Lambert solver (RFC-043 §3) ──────────────────────────────────
// D. Izzo, "Revisiting Lambert's problem", Celestial Mechanics and Dynamical Astronomy 121, 1-15
// (2015), doi:10.1007/s10569-014-9587-y. One variable x (Lancaster-Blanchard) spans ellipse,
// parabola and hyperbola; Householder iterations from Izzo's initial guess; dimensionless, so any
// central body and scale. With `revs` = N ≥ 1 the transfer loops the central body N full times
// (#680): T(x) then has a minimum on −1 < x < 1, with one solution either side of it, a lower and
// a higher orbit.

export interface LambertSolution {
  /** Velocity at r1 and at r2, in the caller's units (length / time of `mu`). */
  v1: Vec3;
  v2: Vec3;
  /** Semi-major axis (negative for a hyperbola) and semi-latus rectum, caller's length unit. */
  a: number;
  p: number;
}

const dot = (u: Vec3, w: Vec3): number => u.x * w.x + u.y * w.y + u.z * w.z;
const cross = (u: Vec3, w: Vec3): Vec3 => ({
  x: u.y * w.z - u.z * w.y,
  y: u.z * w.x - u.x * w.z,
  z: u.x * w.y - u.y * w.x,
});
const norm = (u: Vec3): number => Math.hypot(u.x, u.y, u.z);
const scale = (u: Vec3, k: number): Vec3 => ({ x: u.x * k, y: u.y * k, z: u.z * k });
const add = (u: Vec3, w: Vec3): Vec3 => ({ x: u.x + w.x, y: u.y + w.y, z: u.z + w.z });

/** Gauss's hypergeometric 2F1(3, 1; 5/2; z), the series Battin's time equation uses near x = 1. */
function hypergeometricF(z: number, tol: number): number {
  let sj = 1;
  let cj = 1;
  for (let j = 0; j < 1000; j++) {
    const cj1 = (cj * (3 + j) * (1 + j) * z) / ((2.5 + j) * (j + 1));
    sj += cj1;
    cj = cj1;
    if (Math.abs(cj1) <= tol) break;
  }
  return sj;
}

/** Dimensionless time of flight T(x) for λ and `revs` full loops (Izzo eqs. 9, 18, 20). */
function timeOfFlight(x: number, lambda: number, revs = 0): number {
  const dist = Math.abs(x - 1);
  if (dist < 0.2 && dist > 0.01) {
    // Lagrange's form, between the two regions where it loses digits.
    const a = 1 / (1 - x * x);
    if (a > 0) {
      const alfa = 2 * Math.acos(x);
      let beta = 2 * Math.asin(Math.sqrt((lambda * lambda) / a));
      if (lambda < 0) beta = -beta;
      return (
        (a *
          Math.sqrt(a) *
          (alfa - Math.sin(alfa) - (beta - Math.sin(beta)) + 2 * Math.PI * revs)) /
        2
      );
    }
    const alfa = 2 * Math.acosh(x);
    let beta = 2 * Math.asinh(Math.sqrt((-lambda * lambda) / a));
    if (lambda < 0) beta = -beta;
    return (-a * Math.sqrt(-a) * (beta - Math.sinh(beta) - (alfa - Math.sinh(alfa)))) / 2;
  }
  const k = lambda * lambda;
  const e = x * x - 1;
  const rho = Math.abs(e);
  const z = Math.sqrt(1 + k * e);
  if (dist < 0.01) {
    // Battin's series, near the parabola.
    const eta = z - lambda * x;
    const s1 = 0.5 * (1 - lambda - x * eta);
    const q = (4 / 3) * hypergeometricF(s1, 1e-11);
    return (eta * eta * eta * q + 4 * lambda * eta) / 2 + (revs * Math.PI) / Math.pow(rho, 1.5);
  }
  // Lancaster's form.
  const y = Math.sqrt(rho);
  const g = x * z - lambda * e;
  const d = e < 0 ? revs * Math.PI + Math.acos(g) : Math.log(y * (z - lambda * x) + g);
  return (x - lambda * z - d / y) / e;
}

/** Householder iterations on T(x) = T inside [lo, hi], where T(x) falls (`falling`) or rises across
 *  the bracket; bisection takes over when a step is not finite or would leave it (the derivatives
 *  divide by 1 − x², which vanishes on a parabola: a 120-day Earth → Ceres cell, RFC-043 §9.2).
 *  The root, or null when it does not converge. */
function solveX(
  T: number,
  lambda: number,
  revs: number,
  x0: number,
  lo0: number,
  hi0: number,
  falling: boolean,
): number | null {
  const lambda2 = lambda * lambda;
  const lambda3 = lambda2 * lambda;
  let lo = lo0;
  let hi = hi0;
  let x = x0 > lo && x0 < hi ? x0 : (lo + hi) / 2;
  for (let it = 0; it < 100; it++) {
    const tofX = timeOfFlight(x, lambda, revs);
    const delta = tofX - T;
    if (delta > 0 === falling) lo = x;
    else hi = x;
    const umx2 = 1 - x * x;
    const y = Math.sqrt(1 - lambda2 * umx2);
    const dT = (3 * tofX * x - 2 + (2 * lambda3 * x) / y) / umx2;
    const ddT = (3 * tofX + 5 * x * dT + (2 * (1 - lambda2) * lambda3) / (y * y * y)) / umx2;
    const dddT =
      (7 * x * ddT + 8 * dT - (6 * (1 - lambda2) * lambda2 * lambda3 * x) / Math.pow(y, 5)) / umx2;
    const dT2 = dT * dT;
    let xNew =
      x -
      (delta * (dT2 - (delta * ddT) / 2)) / (dT * (dT2 - delta * ddT) + (dddT * delta * delta) / 6);
    if (!Number.isFinite(xNew) || xNew <= lo || xNew >= hi) xNew = (lo + hi) / 2;
    const step = Math.abs(xNew - x);
    x = xNew;
    if (step <= 1e-13 * Math.max(1, Math.abs(x)) || hi - lo <= 1e-15 * Math.max(1, Math.abs(x)))
      return x;
  }
  return null;
}

/** Where T(x) is least on −1 < x < 1 for `revs` ≥ 1 loops (T is convex there): golden-section
 *  search, then the least time itself. Below it no transfer with that many loops exists. */
function minTimeOfFlight(lambda: number, revs: number): { x: number; T: number } {
  const g = (Math.sqrt(5) - 1) / 2;
  let a = -1 + 1e-12;
  let b = 1 - 1e-12;
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  let fc = timeOfFlight(c, lambda, revs);
  let fd = timeOfFlight(d, lambda, revs);
  for (let i = 0; i < 200 && b - a > 1e-14; i++) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - g * (b - a);
      fc = timeOfFlight(c, lambda, revs);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + g * (b - a);
      fd = timeOfFlight(d, lambda, revs);
    }
  }
  const x = (a + b) / 2;
  return { x, T: timeOfFlight(x, lambda, revs) };
}

/**
 * The Lambert problem: the conic around a body of gravitational parameter `mu` that takes `tof`
 * from `r1` to `r2`. Prograde by default: the transfer's angular momentum points to +z (north of
 * the reference plane), so a transfer angle above 180° is the long way; `retrograde` flips that.
 * `pole` gives the transfer plane's pole when r1 and r2 are (anti)parallel, where 3D has no plane
 * (the Earth→Moon grid's exactly-180° transfers pass the ecliptic pole). `revs` = N ≥ 1 asks for
 * a transfer that loops N full times first, on the `branch` given: `lower` the one with the smaller
 * semi-major axis, `higher` the larger (#680). Null when there is no such solution (a flight time
 * too short for N loops) or the inputs are degenerate.
 */
export function lambert(
  r1: Vec3,
  r2: Vec3,
  tof: number,
  mu: number,
  opts: { retrograde?: boolean; pole?: Vec3; revs?: number; branch?: 'lower' | 'higher' } = {},
): LambertSolution | null {
  if (!(tof > 0) || !(mu > 0)) return null;
  const R1 = norm(r1);
  const R2 = norm(r2);
  if (R1 === 0 || R2 === 0) return null;
  const c = norm(add(r2, scale(r1, -1)));
  const s = (c + R1 + R2) / 2;
  const ir1 = scale(r1, 1 / R1);
  const ir2 = scale(r2, 1 / R2);
  let ih = cross(ir1, ir2);
  const ihn = norm(ih);
  if (ihn < 1e-12) {
    if (!opts.pole || norm(opts.pole) === 0 || c < 1e-12) return null;
    ih = scale(opts.pole, 1 / norm(opts.pole));
  } else {
    ih = scale(ih, 1 / ihn);
  }
  let lambda = Math.sqrt(Math.max(0, 1 - c / s));
  let it1: Vec3;
  let it2: Vec3;
  if (ih.z < 0) {
    lambda = -lambda;
    it1 = cross(ir1, ih);
    it2 = cross(ir2, ih);
  } else {
    it1 = cross(ih, ir1);
    it2 = cross(ih, ir2);
  }
  it1 = scale(it1, 1 / norm(it1));
  it2 = scale(it2, 1 / norm(it2));
  if (opts.retrograde) {
    lambda = -lambda;
    it1 = scale(it1, -1);
    it2 = scale(it2, -1);
  }
  const lambda2 = lambda * lambda;
  const lambda3 = lambda2 * lambda;
  const T = Math.sqrt((2 * mu) / (s * s * s)) * tof;
  const revs = Math.max(0, Math.floor(opts.revs ?? 0));

  let x: number;
  if (revs > 0) {
    // T(x) falls from ∞ at x → −1 to its least value, then rises to ∞ at x → 1: one root each side.
    const least = minTimeOfFlight(lambda, revs);
    if (!(T >= least.T)) return null;
    const eps = 1e-12;
    const left = solveX(T, lambda, revs, (least.x - 1) / 2, -1 + eps, least.x, true);
    const right = solveX(T, lambda, revs, (least.x + 1) / 2, least.x, 1 - eps, false);
    if (left == null || right == null) return null;
    // The semi-major axis grows with |x| (a = s / 2 / (1 − x²)): the lower orbit is the root nearer 0.
    const lower = Math.abs(left) <= Math.abs(right) ? left : right;
    const higher = lower === left ? right : left;
    x = opts.branch === 'higher' ? higher : lower;
    return velocities(x, lambda, mu, s, c, R1, R2, r1, ir1, ir2, it1, it2);
  }

  // Initial guess (Izzo eq. 30), then Householder iterations on T(x) = T.
  const T00 = Math.acos(lambda) + lambda * Math.sqrt(1 - lambda2);
  const T1 = (2 / 3) * (1 - lambda3);
  if (T >= T00) x = Math.pow(T00 / T, 2 / 3) - 1;
  else if (T <= T1) x = ((2.5 * T1) / T) * ((T1 - T) / (1 - lambda2 * lambda3)) + 1;
  else x = Math.pow(T00 / T, Math.log2(T1 / T00)) - 1;

  // T(x) falls monotonically from ∞ (x → −1) to 0 for a single revolution, so the root can always
  // be bracketed.
  let hi = Math.max(x, 1);
  for (let k = 0; k < 200 && timeOfFlight(hi, lambda) > T; k++) hi = 2 * hi + 1;
  const root = solveX(T, lambda, 0, x, -1, hi, true);
  if (root == null) return null;
  return velocities(root, lambda, mu, s, c, R1, R2, r1, ir1, ir2, it1, it2);
}

/** Velocities from x (Izzo Algorithm 1, last lines). */
function velocities(
  x: number,
  lambda: number,
  mu: number,
  s: number,
  c: number,
  R1: number,
  R2: number,
  r1: Vec3,
  ir1: Vec3,
  ir2: Vec3,
  it1: Vec3,
  it2: Vec3,
): LambertSolution {
  const lambda2 = lambda * lambda;
  const gamma = Math.sqrt((mu * s) / 2);
  const rho = (R1 - R2) / c;
  const sigma = Math.sqrt(Math.max(0, 1 - rho * rho));
  const y = Math.sqrt(1 - lambda2 + lambda2 * x * x);
  const vr1 = (gamma * (lambda * y - x - rho * (lambda * y + x))) / R1;
  const vr2 = (-gamma * (lambda * y - x + rho * (lambda * y + x))) / R2;
  const vt = gamma * sigma * (y + lambda * x);
  const v1 = add(scale(ir1, vr1), scale(it1, vt / R1));
  const v2 = add(scale(ir2, vr2), scale(it2, vt / R2));
  const h = norm(cross(r1, v1));
  return { v1, v2, a: 1 / (2 / R1 - dot(v1, v1) / mu), p: (h * h) / mu };
}

/** Stumpff functions C(z) and S(z) of the universal-variable Kepler problem. */
function stumpff(z: number): [number, number] {
  if (z > 1e-8) {
    const sz = Math.sqrt(z);
    return [(1 - Math.cos(sz)) / z, (sz - Math.sin(sz)) / (sz * sz * sz)];
  }
  if (z < -1e-8) {
    const sz = Math.sqrt(-z);
    return [(Math.cosh(sz) - 1) / -z, (Math.sinh(sz) - sz) / (sz * sz * sz)];
  }
  return [1 / 2 - z / 24, 1 / 6 - z / 120];
}

/**
 * The two-body conic through `r1` with velocity `v1` (any eccentricity), as a position function of
 * the time since r1, in the units of `mu`: universal variables and Lagrange's f and g (Curtis,
 * Orbital Mechanics for Engineering Students, Algorithms 3.3-3.4). The one propagator the kernel's
 * Lambert arcs are drawn with (RFC-043 §3.2).
 */
export function propagateConic(r1: Vec3, v1: Vec3, mu: number): (t: number) => Vec3 {
  const R1 = norm(r1);
  const vr1 = dot(r1, v1) / R1;
  const alpha = 2 / R1 - dot(v1, v1) / mu;
  const sqrtMu = Math.sqrt(mu);
  // Kepler's equation in the universal variable χ: F(χ) = elapsed time − t, with F′(χ) = r/√µ > 0, so
  // F rises monotonically and its root can always be bracketed. Newton steps are kept inside the
  // bracket (bisection when one would leave it): plain Newton diverges on a near-radial conic at
  // the sample nearest perihelion (an Arrokoth → Earth return leg, RFC-043 §9.2).
  const kepler = (chi: number): [number, number] => {
    const z = alpha * chi * chi;
    const [C, S] = stumpff(z);
    const F =
      ((R1 * vr1) / sqrtMu) * chi * chi * C + (1 - alpha * R1) * chi * chi * chi * S + R1 * chi;
    const dF = ((R1 * vr1) / sqrtMu) * chi * (1 - z * S) + (1 - alpha * R1) * chi * chi * C + R1;
    return [F / sqrtMu, dF / sqrtMu];
  };
  return (t: number): Vec3 => {
    if (t === 0) return { ...r1 };
    const sg = Math.sign(t);
    let lo = 0;
    // On a hyperbola (α < 0) the Stumpff functions grow as cosh √(−αχ²): a first guess past
    // −αχ² ≈ 600 overflows them and the bracket closes on garbage (a Jupiter approach from its
    // sphere of influence, 80 days out). Start below that; the doubling finds the bracket.
    const cap = alpha < 0 ? Math.sqrt(600 / -alpha) : Infinity;
    let hi = sg * Math.max(1e-12, Math.min(cap, (sqrtMu * Math.abs(t)) / R1));
    for (let k = 0; k < 200 && sg * (kepler(hi)[0] - t) < 0; k++) {
      lo = hi;
      hi *= 2;
    }
    let chi = (lo + hi) / 2;
    for (let i = 0; i < 200; i++) {
      const [F, dF] = kepler(chi);
      const g = F - t;
      if (sg * g < 0) lo = chi;
      else hi = chi;
      let next = chi - g / dF;
      if (!Number.isFinite(next) || (next - lo) * (next - hi) > 0) next = (lo + hi) / 2;
      const step = Math.abs(next - chi);
      chi = next;
      if (step <= 1e-14 * Math.max(1, Math.abs(chi))) break;
    }
    const z = alpha * chi * chi;
    const [C, S] = stumpff(z);
    const f = 1 - ((chi * chi) / R1) * C;
    const g = t - (chi * chi * chi * S) / sqrtMu;
    return add(scale(r1, f), scale(v1, g));
  };
}
