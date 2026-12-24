/**
 * A circumlunar free return, flown: out from a low Earth orbit, round the far side of the Moon and
 * back into the atmosphere with no burn after injection. Earth and Moon are point masses (the JPL
 * GM values, `util/constants`); the Moon moves on the app's Moon model (`ephemeris/moon.ts`,
 * eccentric and inclined, after Meeus) from the stated injection date, so the flight is 3D. The
 * equations are Earth-centred with the indirect terms (the Moon and the Sun also pull the Earth):
 * the Sun is a point mass on the app's JPL planetary elements (`ephemeris/planets.ts`), turned to
 * the ecliptic of date like the Moon model. `sun: false` leaves it out, to measure what it moves.
 *
 * The parking orbit lies in the plane of the Moon's coming arc (its positions at injection and
 * three days on). Two unknowns are shot for, the injection speed and how far behind the Moon the
 * injection point lies, against two targets: the closest approach to the Moon (perilune altitude)
 * and the flight-path angle on reaching the entry interface. The caller states all target numbers.
 */
import {
  MU_EARTH_KM3_S2,
  MU_MOON_KM3_S2,
  R_EARTH_KM,
  R_MOON_KM,
  AU_TO_KM,
  MU_SUN_KM3_S2,
} from '../util/constants';
import { geocentricMoon } from '../ephemeris/moon';
import { geocentricSun } from '../ephemeris/planets';

export interface FreeReturnTargets {
  /** Circular parking-orbit radius (km). */
  parkingRadiusKm: number;
  /** Injection date (Julian Day, UT). */
  injectionJd: number;
  periluneAltKm: number;
  entryInterfaceAltKm: number;
  /** Flight-path angle at the entry interface (deg, negative = descending). */
  entryAngleDeg: number;
  /** The Sun's pull (default on). */
  sun?: boolean;
  /** The parking orbit's inclination to Earth's equator (deg), as a launch site sets it; the node
   *  is whichever of the two puts the Moon at arrival in the plane. Unset: the plane of the
   *  Moon's coming arc. */
  parkingInclinationDeg?: number;
  /** When the flight is known to reach the Moon (days after injection): the plane is aimed at the
   *  Moon then first, before the generic guesses. */
  planeAimDays?: number;
}

export interface FreeReturnSolve {
  ok: boolean;
  /** Injection speed at the parking radius (km/s), and the Δv from circular orbit speed. */
  injectionKms: number;
  injectionDvKms: number;
  /** How far behind the Moon (in its plane) the injection point lies at injection (deg). */
  leadDeg: number;
  periluneAltKm: number;
  entryAngleDeg: number;
  /** Days from injection to perilune and to the entry interface. */
  periluneDays: number;
  entryDays: number;
  /** The Moon's distance at perilune (km). */
  moonDistanceKm: number;
  /** The flight in the parking orbit's plane, Earth-centred, turned so the Moon sits on −x at
   *  perilune (km); every 30 min. */
  inertial: [number, number][];
  /** The same flight in axes that turn with the Moon (Moon on +x): the figure of eight. */
  rotating: [number, number][];
  /** The Moon's path over one month ending at perilune, and its place at injection (same axes). */
  moonPath: [number, number][];
  moonAtStart: [number, number];
  /** The flight's largest distance out of the parking orbit's plane (km). */
  maxOutOfPlaneKm: number;
  /** The parking plane's inclination to Earth's equator (deg). */
  parkingToEquatorDeg: number;
  /** The check: the solved flight re-flown at half the step; the change in each target. */
  halfStepPeriluneKm: number;
  halfStepEntryDeg: number;
}

type V3 = [number, number, number];

const MAX_DAYS = 12;
const SAMPLE_S = 1800;
/** The Moon model sampled every 0.05 d (72 min) for the integrator, interpolated in between. */
const MOON_STEP_D = 0.05;
/** The first guess's two-body apogee, in Moon distances: past the Moon, for a ~3-day coast. */
const GUESS_APOGEE_RATIO = 1.35;
/** Weighs the entry-angle miss against the perilune miss in the solve (km per degree). */
const KM_PER_DEG = 30;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => {
  const n = norm(a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

function moonKm(jd: number): V3 {
  const { pos } = geocentricMoon(jd);
  return [pos.x * AU_TO_KM, pos.y * AU_TO_KM, pos.z * AU_TO_KM];
}

/** The Sun in the Moon model's axes (km): J2000 ecliptic turned by the precession in longitude
 *  (1.397° a century, IAU 1976 general precession) to the ecliptic of date. */
function sunKm(jd: number): V3 {
  const s = geocentricSun(jd);
  const a = (((jd - 2_451_545) / 36_525) * 1.397 * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return [(c * s.x - n * s.y) * AU_TO_KM, (n * s.x + c * s.y) * AU_TO_KM, s.z * AU_TO_KM];
}

/** A body on a grid from the injection date, with a cubic Hermite in between (km, s). */
function table(at: (jd: number) => V3, jd0: number): (t: number) => V3 {
  const h = MOON_STEP_D * 86400;
  const n = Math.ceil(MAX_DAYS / MOON_STEP_D) + 2;
  const P: V3[] = [];
  const V: V3[] = [];
  const dd = 0.01;
  for (let i = 0; i < n; i += 1) {
    const jd = jd0 + i * MOON_STEP_D;
    P.push(at(jd));
    const a = at(jd + dd);
    const b = at(jd - dd);
    V.push(sub(a, b).map((q) => q / (2 * dd * 86400)) as V3);
  }
  return (t: number): V3 => {
    const i = Math.max(0, Math.min(n - 2, Math.floor(t / h)));
    const u = t / h - i;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = (u3 - 2 * u2 + u) * h;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = (u3 - u2) * h;
    const a = P[i];
    const b = P[i + 1];
    const va = V[i];
    const vb = V[i + 1];
    return [
      h00 * a[0] + h10 * va[0] + h01 * b[0] + h11 * vb[0],
      h00 * a[1] + h10 * va[1] + h01 * b[1] + h11 * vb[1],
      h00 * a[2] + h10 * va[2] + h01 * b[2] + h11 * vb[2],
    ];
  };
}

interface Frame {
  e1: V3;
  e2: V3;
  n: V3;
}

/** Days out at which a plane is aimed at the Moon: the arc plane at 3 d; an inclined plane at
 *  2.7 d, then 3 d (measured: aiming at 3 d first left 12 of 30 days in January 2026 unsolved,
 *  2.7 d none). */
const ARRIVAL_GUESS_D = 3;
const INCLINED_AIM_D = [2.7, 3];

/** The obliquity of date: IAU 1976, 23.4393° − 0.0130°·T (T in Julian centuries from J2000). */
function obliquityRad(jd: number): number {
  return ((23.4393 - (0.013 * (jd - 2_451_545)) / 36_525) * Math.PI) / 180;
}

/** The angle between a plane (normal `n`, ecliptic of date) and the equator of date (deg). */
function toEquatorDeg(n: V3, jd: number): number {
  const eps = obliquityRad(jd);
  const z = n[1] * Math.sin(eps) + n[2] * Math.cos(eps);
  return (Math.acos(Math.min(1, Math.abs(z))) * 180) / Math.PI;
}

/**
 * A parking plane at `incDeg` to the equator containing the ecliptic direction `d`, x toward `m0`
 * as seen in the plane; `branch` picks one of the two nodes. Null if `d` lies farther from the
 * equator than the inclination reaches.
 */
function inclinedFrame(d: V3, m0: V3, incDeg: number, jd: number, branch: 0 | 1): Frame | null {
  const eps = obliquityRad(jd);
  const ce = Math.cos(eps);
  const se = Math.sin(eps);
  const [dx, dy, dz] = [d[0], d[1] * ce - d[2] * se, d[1] * se + d[2] * ce];
  const i = (incDeg * Math.PI) / 180;
  const R = Math.hypot(dx, dy);
  const q = (-dz * Math.cos(i)) / Math.sin(i) / R;
  if (Math.abs(q) > 1) return null;
  const phi = Math.atan2(dy, dx);
  const node = branch === 0 ? phi + Math.asin(q) : phi + Math.PI - Math.asin(q);
  const nq: V3 = [Math.sin(node) * Math.sin(i), -Math.cos(node) * Math.sin(i), Math.cos(i)];
  const n = unit([nq[0], nq[1] * ce + nq[2] * se, -nq[1] * se + nq[2] * ce]);
  const e1 = unit(sub(m0, n.map((c) => c * dot(m0, n)) as V3));
  return { e1, e2: cross(n, e1), n };
}

interface Run {
  periR: number;
  periT: number;
  /** γ at the entry interface (deg), or NaN if the return never reaches it. */
  gammaDeg: number;
  entryT: number;
  /** The closest return to Earth when the entry interface is missed (km). */
  missR: number;
  pts: { t: number; p: V3 }[];
}

/** Integrate one flight (RK4, the step shrinking near either body; `fine` halves it). */
function fly(
  T: FreeReturnTargets,
  moon: (t: number) => V3,
  sun: ((t: number) => V3) | null,
  F: Frame,
  v0: number,
  lead: number,
  keep: boolean,
  fine = 1,
): Run {
  const muE = MU_EARTH_KM3_S2;
  const muM = MU_MOON_KM3_S2;
  const muS = MU_SUN_KM3_S2;
  const rEi = R_EARTH_KM + T.entryInterfaceAltKm;
  const aMoon0 = norm(moon(0));
  const acc = (t: number, p: V3): V3 => {
    const m = moon(t);
    const re3 = norm(p) ** 3;
    const dx = p[0] - m[0];
    const dy = p[1] - m[1];
    const dz = p[2] - m[2];
    const rm3 = Math.hypot(dx, dy, dz) ** 3;
    const am3 = norm(m) ** 3;
    const a: V3 = [
      (-muE * p[0]) / re3 - (muM * dx) / rm3 - (muM * m[0]) / am3,
      (-muE * p[1]) / re3 - (muM * dy) / rm3 - (muM * m[1]) / am3,
      (-muE * p[2]) / re3 - (muM * dz) / rm3 - (muM * m[2]) / am3,
    ];
    if (!sun) return a;
    const s = sun(t);
    const sx = p[0] - s[0];
    const sy = p[1] - s[1];
    const sz = p[2] - s[2];
    const rs3 = Math.hypot(sx, sy, sz) ** 3;
    const as3 = norm(s) ** 3;
    a[0] += (-muS * sx) / rs3 - (muS * s[0]) / as3;
    a[1] += (-muS * sy) / rs3 - (muS * s[1]) / as3;
    a[2] += (-muS * sz) / rs3 - (muS * s[2]) / as3;
    return a;
  };
  const c = Math.cos(-lead);
  const s = Math.sin(-lead);
  let p: V3 = [0, 1, 2].map((k) => T.parkingRadiusKm * (c * F.e1[k] + s * F.e2[k])) as V3;
  let v: V3 = [0, 1, 2].map((k) => v0 * (-s * F.e1[k] + c * F.e2[k])) as V3;
  let t = 0;
  let periR = Infinity;
  let periT = 0;
  let pastMoon = false;
  let gammaDeg = NaN;
  let entryT = 0;
  let missR = Infinity;
  let prevRdot = 1;
  let prevR = norm(p);
  let prevGamma = 0;
  const pts: { t: number; p: V3 }[] = keep ? [{ t, p }] : [];
  let lastKeep = 0;
  const add = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  while (t < MAX_DAYS * 86400) {
    const rE = norm(p);
    const rM = norm(sub(p, moon(t)));
    const dt = Math.max(
      0.5,
      Math.min(600, (0.01 * Math.min(rE, rM)) / Math.max(norm(v), 0.1)) / fine,
    );
    const k1v = acc(t, p);
    const k1p = v;
    const k2v = acc(t + dt / 2, add(p, k1p, dt / 2));
    const k2p = add(v, k1v, dt / 2);
    const k3v = acc(t + dt / 2, add(p, k2p, dt / 2));
    const k3p = add(v, k2v, dt / 2);
    const k4v = acc(t + dt, add(p, k3p, dt));
    const k4p = add(v, k3v, dt);
    const w = dt / 6;
    p = [
      p[0] + w * (k1p[0] + 2 * k2p[0] + 2 * k3p[0] + k4p[0]),
      p[1] + w * (k1p[1] + 2 * k2p[1] + 2 * k3p[1] + k4p[1]),
      p[2] + w * (k1p[2] + 2 * k2p[2] + 2 * k3p[2] + k4p[2]),
    ];
    v = [
      v[0] + w * (k1v[0] + 2 * k2v[0] + 2 * k3v[0] + k4v[0]),
      v[1] + w * (k1v[1] + 2 * k2v[1] + 2 * k3v[1] + k4v[1]),
      v[2] + w * (k1v[2] + 2 * k2v[2] + 2 * k3v[2] + k4v[2]),
    ];
    t += dt;
    const rM2 = norm(sub(p, moon(t)));
    if (rM2 < periR) {
      periR = rM2;
      periT = t;
    } else if (periR < aMoon0 * 0.2) pastMoon = true;
    const r = norm(p);
    const rdot = dot(p, v) / r;
    const gamma = (Math.asin(Math.max(-1, Math.min(1, rdot / norm(v)))) * 180) / Math.PI;
    if (keep && t - lastKeep >= SAMPLE_S) {
      pts.push({ t, p });
      lastKeep = t;
    }
    if (pastMoon && prevR >= rEi && r < rEi) {
      // down through the entry interface: γ there, between the two steps
      const u = (prevR - rEi) / (prevR - r);
      gammaDeg = prevGamma + (gamma - prevGamma) * u;
      entryT = t - dt * (1 - u);
      break;
    }
    if (pastMoon && prevRdot < 0 && rdot >= 0) {
      missR = r; // past perigee above the entry interface: it skims by
      entryT = t;
      break;
    }
    prevR = r;
    prevRdot = rdot;
    prevGamma = gamma;
  }
  if (keep) pts.push({ t, p });
  return { periR, periT, gammaDeg, entryT, missR, pts };
}

/**
 * The return's miss as one continuous number (km): the entry-angle miss weighted by KM_PER_DEG,
 * and, for a return that skims past above the entry interface, that grazing miss plus the height.
 */
function returnMiss(r: Run, T: FreeReturnTargets): number {
  if (Number.isFinite(r.gammaDeg)) return (r.gammaDeg - T.entryAngleDeg) * KM_PER_DEG;
  if (!Number.isFinite(r.missR)) return Infinity;
  return -T.entryAngleDeg * KM_PER_DEG + (r.missR - R_EARTH_KM - T.entryInterfaceAltKm);
}

/** Shoot for a free return that meets the stated targets. */
export function solveFreeReturn(T: FreeReturnTargets): FreeReturnSolve {
  const moon = table(moonKm, T.injectionJd);
  const sun = T.sun === false ? null : table(sunKm, T.injectionJd);
  const m0 = moon(0);
  // the plane of the Moon's coming arc, x toward the Moon at injection
  const nrm = unit(cross(m0, moon(ARRIVAL_GUESS_D * 86400)));
  const moonPlane: Frame = { e1: unit(m0), e2: cross(nrm, unit(m0)), n: nrm };
  if (T.parkingInclinationDeg === undefined) return solveIn(T, moon, sun, moonPlane);
  let first: FreeReturnSolve | null = null;
  const aims = T.planeAimDays === undefined ? INCLINED_AIM_D : [T.planeAimDays, ...INCLINED_AIM_D];
  for (const aim of aims)
    for (const branch of [0, 1] as const) {
      const F = inclinedFrame(
        moon(aim * 86400),
        m0,
        T.parkingInclinationDeg,
        T.injectionJd,
        branch,
      );
      if (!F) continue;
      const s = solveIn(T, moon, sun, F);
      if (s.ok) return s;
      first ??= s;
    }
  // the Moon sits farther from the equator than the plane reaches: no such flight
  return first ?? { ...solveIn(T, moon, sun, moonPlane), ok: false };
}

/** Newton starts tried from the lead scan before a plane is given up on. */
const START_LEADS = 4;

/** Shoot for the targets with the parking orbit in plane `F`. */
function solveIn(
  T: FreeReturnTargets,
  moon: (t: number) => V3,
  sun: ((t: number) => V3) | null,
  F: Frame,
): FreeReturnSolve {
  const m0 = moon(0);
  const r0 = T.parkingRadiusKm;
  const periT = R_MOON_KM + T.periluneAltKm;
  const ra = norm(m0) * GUESS_APOGEE_RATIO;
  let v = Math.sqrt((2 * MU_EARTH_KM3_S2 * ra) / (r0 * (r0 + ra)));
  const v0 = v;
  // the leads that bring the closest passes that still come home, best first, 3° apart: Newton
  // starts from each in turn, since one can sit where it stalls (2026-01-15 against the JPL
  // Horizons Moon, RFC-046: the 1° scan's best pass was 150 km out)
  const scan: { L: number; miss: number }[] = [];
  for (let deg = 100; deg <= 170; deg += 1) {
    const L = (deg * Math.PI) / 180;
    const r = fly(T, moon, sun, F, v0, L, false);
    if (!Number.isFinite(returnMiss(r, T))) continue;
    scan.push({ L, miss: Math.abs(r.periR - periT) });
  }
  scan.sort((p, q) => p.miss - q.miss);
  const starts: { L: number; miss: number }[] = [];
  for (const c of scan)
    if (
      starts.length < START_LEADS &&
      starts.every((o) => Math.abs(o.L - c.L) >= (3 * Math.PI) / 180)
    )
      starts.push(c);
  if (starts.length === 0) starts.push({ L: Math.PI / 2, miss: Infinity });
  // the pass moves ~2,000 km a degree of lead: each start is refined to 0.05° before Newton
  const refine = (c: { L: number; miss: number }): number => {
    let best = c;
    for (let k = -20; k <= 20; k += 1) {
      const L = c.L + (k * 0.05 * Math.PI) / 180;
      const r = fly(T, moon, sun, F, v0, L, false);
      if (!Number.isFinite(returnMiss(r, T))) continue;
      const miss = Math.abs(r.periR - periT);
      if (miss < best.miss) best = { L, miss };
    }
    return best.L;
  };
  // Newton on (v, lead): a central-difference Jacobian, the step capped and halved until the miss
  // shrinks (the return moves ~10 km per mm/s of injection speed)
  const f = (vv: number, ll: number): [number, number] => {
    const r = fly(T, moon, sun, F, vv, ll, false);
    return [r.periR - periT, returnMiss(r, T)];
  };
  const size = (a: number, b: number): number =>
    Number.isFinite(a) && Number.isFinite(b) ? Math.hypot(a, b) : Infinity;
  const newton = (vStart: number, lStart: number) => {
    let vv = vStart;
    let ll = lStart;
    let [e1, e2] = f(vv, ll);
    for (let it = 0; it < 40 && size(e1, e2) > 0.2; it += 1) {
      const hv = 2e-6;
      const hl = 2e-7;
      const [a1, a2] = f(vv + hv, ll);
      const [c1, c2] = f(vv - hv, ll);
      const [b1, b2] = f(vv, ll + hl);
      const [d1, d2] = f(vv, ll - hl);
      const J00 = (a1 - c1) / (2 * hv);
      const J01 = (b1 - d1) / (2 * hl);
      const J10 = (a2 - c2) / (2 * hv);
      const J11 = (b2 - d2) / (2 * hl);
      const det = J00 * J11 - J01 * J10;
      if (!Number.isFinite(det) || Math.abs(det) < 1e-12) break;
      let dv = (J11 * e1 - J01 * e2) / det;
      let dl = (-J10 * e1 + J00 * e2) / det;
      // no more than 5 m/s or 0.5° a step
      const sc = Math.min(1, 0.005 / Math.abs(dv || 1e-12), 0.0087 / Math.abs(dl || 1e-12));
      dv *= sc;
      dl *= sc;
      const was = size(e1, e2);
      let k = 1;
      let next = f(vv - dv, ll - dl);
      while (size(next[0], next[1]) >= was && k > 1 / 64) {
        k /= 2;
        next = f(vv - dv * k, ll - dl * k);
      }
      // stalled: no step shrinks the miss from here
      if (size(next[0], next[1]) >= was) break;
      vv -= dv * k;
      ll -= dl * k;
      [e1, e2] = next;
    }
    return { vv, ll, e1, e2 };
  };
  const converged = (n: { e1: number; e2: number }) => Math.abs(n.e1) <= 1 && Math.abs(n.e2) <= 0.3;
  let pick = newton(v0, refine(starts[0]));
  for (const c of starts.slice(1)) {
    if (converged(pick)) break;
    const n = newton(v0, refine(c));
    if (converged(n) || size(n.e1, n.e2) < size(pick.e1, pick.e2)) pick = n;
  }
  v = pick.vv;
  const lead = pick.ll;
  const [e1m, e2m] = [pick.e1, pick.e2];
  const run = fly(T, moon, sun, F, v, lead, true);
  const half = fly(T, moon, sun, F, v, lead, false, 2);
  const ok = Number.isFinite(run.gammaDeg) && Math.abs(e1m) <= 1 && Math.abs(e2m) <= 0.3;

  // drawing axes: the parking plane, turned so the Moon at perilune sits on −x
  const inPlane = (q: V3): [number, number] => [dot(q, F.e1), dot(q, F.e2)];
  const [mpx, mpy] = inPlane(moon(run.periT));
  const rot = Math.PI - Math.atan2(mpy, mpx);
  const turn = ([x, y]: [number, number], a: number): [number, number] => [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
  ];
  const moonAngle = (t: number): number => {
    const [x, y] = inPlane(moon(t));
    return Math.atan2(y, x);
  };
  const moonPath: [number, number][] = [];
  // a sidereal month of the Moon, every ~6 h, ending exactly at perilune
  for (let k = 0; k <= 110; k += 1)
    moonPath.push(
      turn(inPlane(moonKm(T.injectionJd + run.periT / 86400 - 27.32 * (1 - k / 110))), rot),
    );
  return {
    ok,
    injectionKms: v,
    injectionDvKms: v - Math.sqrt(MU_EARTH_KM3_S2 / r0),
    leadDeg: ((((lead * 180) / Math.PI) % 360) + 360) % 360,
    periluneAltKm: run.periR - R_MOON_KM,
    entryAngleDeg: run.gammaDeg,
    periluneDays: run.periT / 86400,
    entryDays: run.entryT / 86400,
    moonDistanceKm: norm(moon(run.periT)),
    inertial: run.pts.map((q) => turn(inPlane(q.p), rot)),
    rotating: run.pts.map((q) => turn(inPlane(q.p), -moonAngle(q.t))),
    moonPath,
    moonAtStart: turn(inPlane(m0), rot),
    maxOutOfPlaneKm: Math.max(...run.pts.map((q) => Math.abs(dot(q.p, F.n)))),
    parkingToEquatorDeg: toEquatorDeg(F.n, T.injectionJd),
    halfStepPeriluneKm: Math.abs(half.periR - run.periR),
    halfStepEntryDeg: Math.abs(half.gammaDeg - run.gammaDeg),
  };
}
