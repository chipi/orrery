/**
 * Lagrange-Gauss short-way Lambert solver.
 *
 * Pure orbital mechanics: given two heliocentric position vectors and a
 * time-of-flight, find the Keplerian transfer orbit connecting them.
 * Returns the transfer's semi-major axis and the heliocentric velocity
 * magnitudes at each end. The caller computes ∆v by comparing to the
 * source/target body's orbital velocity.
 *
 * Called only from the Lambert worker (ADR-008). Never invoke from the
 * main thread — for 11,200-cell porkchops this blocks UI for seconds.
 *
 * Ported faithfully from P02 prototype (Lagrange-Gauss formulation,
 * 52-iteration bisection on semi-major axis). MU is in natural units
 * (AU³/yr²); times in years; positions in AU.
 */

import type { Vec3 } from '../ephemeris/planets';

export interface LambertResult {
  /** Transfer ellipse semi-major axis (AU) */
  a: number;
  /** Heliocentric speed at r1 (AU/yr) */
  v1: number;
  /** Heliocentric speed at r2 (AU/yr) */
  v2: number;
  /** Transfer ellipse semi-latus rectum p = a(1−e²), same units as a. Lets the
   *  caller split the endpoint velocity into tangential (√(µp)/r) + radial parts
   *  and compute a VECTOR arrival v∞ instead of a scalar speed difference — the
   *  scalar form collapses on fast transfers and inverts the TOF gradient
   *  (ADR-085 §D2, and the same bug the moon/helio grids must avoid). */
  p: number;
}

/**
 * Lagrange-Gauss TOF as a function of semi-major axis.
 * Exported primarily for round-trip testing — the inverse of
 * `solveLambert`. Production code should not normally need it.
 *
 * `highPath` selects the branch on the same geometry:
 *  - false (default): the LOW/short path — α as computed. Covers TOF from the
 *    parabolic floor up to the minimum-energy ellipse (a = s/2, α = π), and is
 *    monotonically DECREASING in a. This is the original behaviour; the value
 *    is byte-identical to the pre-branch solver for every heliocentric grid.
 *  - true: the HIGH path — α → 2π − α. Covers TOF from minimum-energy upward
 *    (slow / phasing transfers), monotonically INCREASING in a. Needed for the
 *    geocentric Earth→Moon grid's long TOF band (ADR-085): beyond ~5 d the
 *    minimum-energy ceiling, the only feasible transfer is the high path.
 *
 * `longWay` selects the transfer angle: false (default) is the short way (< 180°), true the long
 * way (> 180°), where β → −β. The prograde heliocentric grids need it: a Venus or Mercury
 * transfer that sweeps more than half an orbit, or any slow one, is long-way.
 */
export function lambertTOF(
  a: number,
  s: number,
  c: number,
  mu: number,
  highPath: boolean = false,
  longWay: boolean = false,
): number {
  if (a <= s / 2 + 1e-9) return 1e9;
  const sinAlpha = Math.sqrt(Math.min(1, s / (2 * a)));
  const sinBeta = Math.sqrt(Math.max(0, (s - c) / (2 * a)));
  const alpha = highPath ? 2 * Math.PI - 2 * Math.asin(sinAlpha) : 2 * Math.asin(sinAlpha);
  const beta = (longWay ? -2 : 2) * Math.asin(sinBeta);
  return Math.sqrt((a * a * a) / mu) * (alpha - Math.sin(alpha) - (beta - Math.sin(beta)));
}

/**
 * Solve Lambert's problem (short way) by bisection on the transfer
 * semi-major axis. Returns null if the transfer is not feasible
 * (TOF below parabolic minimum, or outside the bisection bounds).
 *
 * Units are set by the caller and must be self-consistent across all
 * four numeric args: the heliocentric grids use AU + years + µ(AU³/yr²);
 * the geocentric Earth→Moon grid (ADR-085) uses km + seconds + µ(km³/s²).
 * The solver is µ-agnostic but NOT scale-agnostic — the bisection ceiling
 * `aMax` is the one bound that must grow with the transfer scale (an
 * Earth–Moon transfer needs a ≈ 1.8–3.5×10⁵ km, far above the AU-scale
 * default). Pass a larger `aMax` for non-heliocentric transfers.
 *
 * @param r1 position vector at departure (AU or km)
 * @param r2 position vector at arrival (same units as r1)
 * @param tof time of flight (years or seconds, matching µ)
 * @param mu gravitational parameter (AU³/yr² ≈ 4π² for the Sun; km³/s² for Earth)
 * @param aMax bisection ceiling on the transfer semi-major axis (same units as r1); default AU-scale
 * @param opts `highPath: true` solves the slow/phasing HIGH branch (α → 2π − α),
 *   for TOF beyond the minimum-energy ceiling. Default (omitted / false) is the
 *   original LOW-branch solve — byte-identical for every existing caller. `longWay: true`
 *   solves the > 180° transfer (β → −β); default short way, byte-identical as before.
 */
export function solveLambert(
  r1: readonly [number, number],
  r2: readonly [number, number],
  tof: number,
  mu: number,
  aMax: number = 200.0,
  opts: { highPath?: boolean; longWay?: boolean } = {},
): LambertResult | null {
  const highPath = opts.highPath ?? false;
  const longWay = opts.longWay ?? false;
  const r1mag = Math.hypot(r1[0], r1[1]);
  const r2mag = Math.hypot(r2[0], r2[1]);
  const c = Math.hypot(r2[0] - r1[0], r2[1] - r1[1]);
  const s = (r1mag + r2mag + c) / 2;

  // Parabolic TOF — no solution faster than this is achievable.
  const tParabolic =
    ((Math.pow(s, 1.5) + (longWay ? 1 : -1) * Math.pow(Math.abs(s - c), 1.5)) * Math.sqrt(2 / mu)) /
    3;
  if (tof < tParabolic * 0.98) return null;

  let aLo = s / 2 + 1e-6;
  let aHi = aMax;

  // Both branches start 1e-6 above the minimum-energy ellipse (a = s/2), so a TOF between the
  // two branches' values there (the min-energy time itself, e.g. a Hohmann half-period) was
  // rejected by both. It is the min-energy transfer: take a = s/2 on either branch.
  const tLowAtMin = lambertTOF(aLo, s, c, mu, false, longWay);
  const tHighAtMin = lambertTOF(aLo, s, c, mu, true, longWay);
  if (tof >= tLowAtMin && tof <= tHighAtMin) {
    aLo = s / 2;
    aHi = s / 2;
  } else if (!highPath) {
    // LOW branch: lambertTOF is monotonically DECREASING in a.
    if (lambertTOF(aLo, s, c, mu, false, longWay) < tof) return null;
    if (lambertTOF(aHi, s, c, mu, false, longWay) > tof) return null;
    for (let i = 0; i < 52; i++) {
      const aMid = (aLo + aHi) / 2;
      if (lambertTOF(aMid, s, c, mu, false, longWay) > tof) aLo = aMid;
      else aHi = aMid;
    }
  } else {
    // HIGH branch: lambertTOF(..., true) is monotonically INCREASING in a
    // (min-energy TOF at a = s/2, →∞ as a grows). tof below the min-energy
    // floor belongs to the low branch; tof above aMax's reach is unsolvable.
    if (lambertTOF(aLo, s, c, mu, true, longWay) > tof) return null;
    if (lambertTOF(aHi, s, c, mu, true, longWay) < tof) return null;
    for (let i = 0; i < 52; i++) {
      const aMid = (aLo + aHi) / 2;
      if (lambertTOF(aMid, s, c, mu, true, longWay) < tof) aLo = aMid;
      else aHi = aMid;
    }
  }
  const a = (aLo + aHi) / 2;
  if (!isFinite(a) || a <= 0) return null;

  // Vis-viva for heliocentric speeds at the two endpoints.
  const v1 = Math.sqrt(Math.max(0, mu * (2 / r1mag - 1 / a)));
  const v2 = Math.sqrt(Math.max(0, mu * (2 / r2mag - 1 / a)));

  // Semi-latus rectum from the Lagrange solution at the solved a (branch-aware
  // via α). p = (4a(s−r1)(s−r2)/c²)·sin²((α+β)/2). Reduces exactly to the 180°
  // form 2·r1·r2/(r1+r2) when β = 0. Lets callers split the endpoint velocity
  // into tangential √(µp)/r + radial and take a vector v∞ (ADR-085/086).
  const sinAlpha = Math.sqrt(Math.min(1, s / (2 * a)));
  const sinBeta = Math.sqrt(Math.max(0, (s - c) / (2 * a)));
  const alpha = highPath ? 2 * Math.PI - 2 * Math.asin(sinAlpha) : 2 * Math.asin(sinAlpha);
  const beta = (longWay ? -2 : 2) * Math.asin(sinBeta);
  const p =
    c > 1e-12
      ? ((4 * a * (s - r1mag) * (s - r2mag)) / (c * c)) * Math.sin((alpha + beta) / 2) ** 2
      : a; // degenerate (coincident endpoints) — unused, avoid /0

  return { a, v1, v2, p };
}

/**
 * Prograde (counter-clockwise, the way every planet goes) Lambert transfer between two in-plane
 * heliocentric positions: picks the short or long way from the actual transfer angle r1 → r2,
 * then the low (fast) branch, falling back to the high (slow) one — the single solution a
 * planet-to-planet porkchop cell has. `solveLambert` alone only knows chord geometry, so on its
 * own it returns the short-way answer even when the prograde path is the long way, and nothing
 * for flights slower than the minimum-energy ellipse.
 */
export function solveLambertPrograde(
  r1: readonly [number, number],
  r2: readonly [number, number],
  tof: number,
  mu: number,
  aMax: number = 200.0,
): LambertResult | null {
  const cross = r1[0] * r2[1] - r1[1] * r2[0];
  const longWay = cross < 0;
  return (
    solveLambert(r1, r2, tof, mu, aMax, { longWay }) ??
    solveLambert(r1, r2, tof, mu, aMax, { longWay, highPath: true })
  );
}

// ─── Izzo (2015): the kernel's one Lambert solver (RFC-043 §3) ──────────────────────────────────
// D. Izzo, "Revisiting Lambert's problem", Celestial Mechanics and Dynamical Astronomy 121, 1-15
// (2015), doi:10.1007/s10569-014-9587-y. One variable x (Lancaster-Blanchard) spans ellipse,
// parabola and hyperbola; Householder iterations from Izzo's initial guess; dimensionless, so any
// central body and scale. Single revolution only (`revs` is reserved for #680).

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

/** Dimensionless time of flight T(x) for single-revolution λ (Izzo eqs. 9, 18, 20). */
function timeOfFlight(x: number, lambda: number): number {
  const dist = Math.abs(x - 1);
  if (dist < 0.2 && dist > 0.01) {
    // Lagrange's form, between the two regions where it loses digits.
    const a = 1 / (1 - x * x);
    if (a > 0) {
      const alfa = 2 * Math.acos(x);
      let beta = 2 * Math.asin(Math.sqrt((lambda * lambda) / a));
      if (lambda < 0) beta = -beta;
      return (a * Math.sqrt(a) * (alfa - Math.sin(alfa) - (beta - Math.sin(beta)))) / 2;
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
    return (eta * eta * eta * q + 4 * lambda * eta) / 2;
  }
  // Lancaster's form.
  const y = Math.sqrt(rho);
  const g = x * z - lambda * e;
  const d = e < 0 ? Math.acos(g) : Math.log(y * (z - lambda * x) + g);
  return (x - lambda * z - d / y) / e;
}

/**
 * The Lambert problem: the conic around a body of gravitational parameter `mu` that takes `tof`
 * from `r1` to `r2`. Prograde by default: the transfer's angular momentum points to +z (north of
 * the reference plane), so a transfer angle above 180° is the long way; `retrograde` flips that.
 * `pole` gives the transfer plane's pole when r1 and r2 are (anti)parallel, where 3D has no plane
 * (the Earth→Moon grid's exactly-180° transfers pass the ecliptic pole). Null when there is no
 * single-revolution solution or the inputs are degenerate.
 */
export function lambert(
  r1: Vec3,
  r2: Vec3,
  tof: number,
  mu: number,
  opts: { retrograde?: boolean; pole?: Vec3; revs?: 0 } = {},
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

  // Initial guess (Izzo eq. 30), then Householder iterations on T(x) = T.
  const T00 = Math.acos(lambda) + lambda * Math.sqrt(1 - lambda2);
  const T1 = (2 / 3) * (1 - lambda3);
  let x: number;
  if (T >= T00) x = Math.pow(T00 / T, 2 / 3) - 1;
  else if (T <= T1) x = ((2.5 * T1) / T) * ((T1 - T) / (1 - lambda2 * lambda3)) + 1;
  else x = Math.pow(T00 / T, Math.log2(T1 / T00)) - 1;

  let converged = false;
  for (let it = 0; it < 40; it++) {
    const tofX = timeOfFlight(x, lambda);
    const umx2 = 1 - x * x;
    const y = Math.sqrt(1 - lambda2 * umx2);
    const dT = (3 * tofX * x - 2 + (2 * lambda3 * x) / y) / umx2;
    const ddT = (3 * tofX + 5 * x * dT + (2 * (1 - lambda2) * lambda3) / (y * y * y)) / umx2;
    const dddT =
      (7 * x * ddT + 8 * dT - (6 * (1 - lambda2) * lambda2 * lambda3 * x) / Math.pow(y, 5)) / umx2;
    const delta = tofX - T;
    const dT2 = dT * dT;
    const xNew =
      x -
      (delta * (dT2 - (delta * ddT) / 2)) / (dT * (dT2 - delta * ddT) + (dddT * delta * delta) / 6);
    if (!Number.isFinite(xNew) || xNew <= -1) return null;
    const step = Math.abs(xNew - x);
    x = xNew;
    if (step <= 1e-13 * Math.max(1, Math.abs(x))) {
      converged = true;
      break;
    }
  }
  if (!converged) return null;

  // Velocities from x (Izzo Algorithm 1, last lines).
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
  return (t: number): Vec3 => {
    if (t === 0) return { ...r1 };
    // Starting guess (Vallado, Fundamentals of Astrodynamics, Algorithm 8): a plain sqrt(µ)·|α|·t
    // overflows cosh on a fast hyperbola.
    let chi: number;
    if (alpha > 1e-12) chi = sqrtMu * t * alpha;
    else if (alpha < -1e-12) {
      const a = 1 / alpha;
      const sg = Math.sign(t);
      chi =
        sg *
        Math.sqrt(-a) *
        Math.log(
          (-2 * mu * alpha * t) / (dot(r1, v1) + sg * Math.sqrt(-mu * a) * (1 - R1 * alpha)),
        );
      if (!Number.isFinite(chi)) chi = (sqrtMu * t) / R1;
    } else chi = (sqrtMu * t) / R1;
    for (let i = 0; i < 100; i++) {
      const z = alpha * chi * chi;
      const [C, S] = stumpff(z);
      const F =
        ((R1 * vr1) / sqrtMu) * chi * chi * C +
        (1 - alpha * R1) * chi * chi * chi * S +
        R1 * chi -
        sqrtMu * t;
      const dF = ((R1 * vr1) / sqrtMu) * chi * (1 - z * S) + (1 - alpha * R1) * chi * chi * C + R1;
      const step = F / dF;
      chi -= step;
      if (Math.abs(step) <= 1e-13 * Math.max(1, Math.abs(chi))) break;
    }
    const z = alpha * chi * chi;
    const [C, S] = stumpff(z);
    const f = 1 - ((chi * chi) / R1) * C;
    const g = t - (chi * chi * chi * S) / sqrtMu;
    return add(scale(r1, f), scale(v1, g));
  };
}
