/**
 * A circumlunar free return, flown: out from a low Earth orbit, round the far side of the Moon and
 * back into the atmosphere with no burn after injection. Earth and Moon are point masses, the Moon
 * on a circular orbit at the given distance (the circular restricted three-body problem, written
 * in Earth-centred coordinates with the indirect term), the flight planar. The JPL GM values
 * (`util/constants`) set both pulls.
 *
 * Two unknowns are shot for, the injection speed and the Moon's lead angle at injection, against
 * two targets: the closest approach to the Moon (perilune altitude) and the flight-path angle on
 * reaching the entry interface. The caller states all three target numbers.
 */
import { MU_EARTH_KM3_S2, MU_MOON_KM3_S2, R_EARTH_KM, R_MOON_KM } from '../util/constants';

export interface FreeReturnTargets {
  /** Circular parking-orbit radius (km). Injection is tangential, prograde, at +x. */
  parkingRadiusKm: number;
  /** Earth–Moon distance (km): the radius of the Moon's circle. */
  moonDistanceKm: number;
  periluneAltKm: number;
  entryInterfaceAltKm: number;
  /** Flight-path angle at the entry interface (deg, negative = descending). */
  entryAngleDeg: number;
}

export interface FreeReturnSolve {
  ok: boolean;
  /** Injection speed at the parking radius (km/s), and the Δv from circular orbit speed. */
  injectionKms: number;
  injectionDvKms: number;
  /** The Moon's angle ahead of the injection point at injection (deg). */
  leadDeg: number;
  periluneAltKm: number;
  entryAngleDeg: number;
  /** Days from injection to perilune and to the entry interface. */
  periluneDays: number;
  entryDays: number;
  /** The flight in Earth-centred inertial axes turned so the Moon sits on +x at perilune (km). */
  inertial: [number, number][];
  /** The same flight in axes that turn with the Moon (Moon fixed on +x): the figure of eight. */
  rotating: [number, number][];
  /** The Moon's place at injection, in the inertial axes above (km). */
  moonAtStart: [number, number];
  /** Jacobi constant (km²/s²) and its largest drift over the flight: the integration check. */
  jacobi: number;
  jacobiDrift: number;
}

interface Run {
  periR: number;
  periT: number;
  /** γ at the entry interface (deg), or NaN if the return never reaches it. */
  gammaDeg: number;
  entryT: number;
  /** The closest return to Earth when the entry interface is missed (km). */
  missR: number;
  pts: { t: number; x: number; y: number }[];
  jacobi: number;
  drift: number;
}

const MAX_DAYS = 12;
/** The first guess's two-body apogee, in Moon distances: past the Moon, for a ~3-day coast. */
const GUESS_APOGEE_RATIO = 1.35;
/** Weighs the entry-angle miss against the perilune miss in the solve (km per degree). */
const KM_PER_DEG = 30;

/** Integrate one flight (RK4, the step shrinking near either body). */
function fly(T: FreeReturnTargets, v0: number, lead: number, keep: boolean): Run {
  const muE = MU_EARTH_KM3_S2;
  const muM = MU_MOON_KM3_S2;
  const aMoon = T.moonDistanceKm;
  const rEi = R_EARTH_KM + T.entryInterfaceAltKm;
  const n = Math.sqrt((muE + muM) / aMoon ** 3);
  const am3 = aMoon ** 3;
  const moonX = (t: number): number => aMoon * Math.cos(lead + n * t);
  const moonY = (t: number): number => aMoon * Math.sin(lead + n * t);
  const acc = (t: number, x: number, y: number): [number, number] => {
    const mx = moonX(t);
    const my = moonY(t);
    const re3 = Math.hypot(x, y) ** 3;
    const dx = x - mx;
    const dy = y - my;
    const rm3 = Math.hypot(dx, dy) ** 3;
    // the last term is the indirect one: the Moon pulls the Earth too
    return [
      (-muE * x) / re3 - (muM * dx) / rm3 - (muM * mx) / am3,
      (-muE * y) / re3 - (muM * dy) / rm3 - (muM * my) / am3,
    ];
  };
  // the Jacobi constant, in barycentric axes turning with the Moon (conserved by the exact flow)
  const bary = (muM / (muE + muM)) * aMoon;
  const jac = (t: number, x: number, y: number, vx: number, vy: number): number => {
    const th = lead + n * t;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const X = x * c + y * s - bary;
    const Y = -x * s + y * c;
    // velocity relative to the barycentre (the Earth circles it at n·bary), then turned
    const vbx = vx + n * bary * s;
    const vby = vy - n * bary * c;
    const VX = vbx * c + vby * s + n * Y;
    const VY = -vbx * s + vby * c - n * X;
    const r1 = Math.hypot(X + bary, Y);
    const r2 = Math.hypot(X - (aMoon - bary), Y);
    return n * n * (X * X + Y * Y) + (2 * muE) / r1 + (2 * muM) / r2 - (VX * VX + VY * VY);
  };
  let t = 0;
  let x = T.parkingRadiusKm;
  let y = 0;
  let vx = 0;
  let vy = v0;
  const j0 = jac(0, x, y, vx, vy);
  let drift = 0;
  let periR = Infinity;
  let periT = 0;
  let pastMoon = false;
  let gammaDeg = NaN;
  let entryT = 0;
  let missR = Infinity;
  let prevRdot = 1;
  let prevR = x;
  let prevGamma = 0;
  const pts: { t: number; x: number; y: number }[] = keep ? [{ t, x, y }] : [];
  let lastKeep = 0;
  while (t < MAX_DAYS * 86400) {
    const rE = Math.hypot(x, y);
    const rM = Math.hypot(x - moonX(t), y - moonY(t));
    const sp = Math.hypot(vx, vy);
    const dt = Math.max(1, Math.min(600, (0.01 * Math.min(rE, rM)) / Math.max(sp, 0.1)));
    const k1 = acc(t, x, y);
    const v1x = vx + (k1[0] * dt) / 2;
    const v1y = vy + (k1[1] * dt) / 2;
    const k2 = acc(t + dt / 2, x + (vx * dt) / 2, y + (vy * dt) / 2);
    const v2x = vx + (k2[0] * dt) / 2;
    const v2y = vy + (k2[1] * dt) / 2;
    const k3 = acc(t + dt / 2, x + (v1x * dt) / 2, y + (v1y * dt) / 2);
    const v3x = vx + k3[0] * dt;
    const v3y = vy + k3[1] * dt;
    const k4 = acc(t + dt, x + v2x * dt, y + v2y * dt);
    x += (dt / 6) * (vx + 2 * v1x + 2 * v2x + v3x);
    y += (dt / 6) * (vy + 2 * v1y + 2 * v2y + v3y);
    vx += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    vy += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    t += dt;
    const rM2 = Math.hypot(x - moonX(t), y - moonY(t));
    if (rM2 < periR) {
      periR = rM2;
      periT = t;
    } else if (periR < aMoon * 0.2) pastMoon = true;
    const r = Math.hypot(x, y);
    const rdot = (x * vx + y * vy) / r;
    const gamma = (Math.asin(Math.max(-1, Math.min(1, rdot / Math.hypot(vx, vy)))) * 180) / Math.PI;
    if (keep && t - lastKeep >= 1800) {
      pts.push({ t, x, y });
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
    drift = Math.max(drift, Math.abs(jac(t, x, y, vx, vy) - j0));
    prevR = r;
    prevRdot = rdot;
    prevGamma = gamma;
  }
  if (keep) pts.push({ t, x, y });
  return { periR, periT, gammaDeg, entryT, missR, pts, jacobi: j0, drift };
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
  const r0 = T.parkingRadiusKm;
  const periT = R_MOON_KM + T.periluneAltKm;
  const ra = T.moonDistanceKm * GUESS_APOGEE_RATIO;
  let v = Math.sqrt((2 * MU_EARTH_KM3_S2 * ra) / (r0 * (r0 + ra)));
  // the lead angle that brings the closest pass that still comes home
  let lead = Math.PI / 2;
  let best = Infinity;
  for (let deg = 100; deg <= 170; deg += 1) {
    const L = (deg * Math.PI) / 180;
    const r = fly(T, v, L, false);
    if (!Number.isFinite(returnMiss(r, T))) continue;
    const miss = Math.abs(r.periR - periT);
    if (miss < best) {
      best = miss;
      lead = L;
    }
  }
  // Newton on (v, lead): a central-difference Jacobian, the step capped and halved until the miss
  // shrinks (the return moves ~10 km per mm/s of injection speed)
  const f = (vv: number, ll: number): [number, number] => {
    const r = fly(T, vv, ll, false);
    return [r.periR - periT, returnMiss(r, T)];
  };
  const size = (a: number, b: number): number =>
    Number.isFinite(a) && Number.isFinite(b) ? Math.hypot(a, b) : Infinity;
  let [e1, e2] = f(v, lead);
  for (let it = 0; it < 40 && size(e1, e2) > 0.2; it += 1) {
    const hv = 2e-6;
    const hl = 2e-7;
    const [a1, a2] = f(v + hv, lead);
    const [c1, c2] = f(v - hv, lead);
    const [b1, b2] = f(v, lead + hl);
    const [d1, d2] = f(v, lead - hl);
    const J00 = (a1 - c1) / (2 * hv);
    const J01 = (b1 - d1) / (2 * hl);
    const J10 = (a2 - c2) / (2 * hv);
    const J11 = (b2 - d2) / (2 * hl);
    const det = J00 * J11 - J01 * J10;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) break;
    let dv = (J11 * e1 - J01 * e2) / det;
    let dl = (-J10 * e1 + J00 * e2) / det;
    // no more than 5 m/s or 0.5° a step
    const s = Math.min(1, 0.005 / Math.abs(dv || 1e-12), 0.0087 / Math.abs(dl || 1e-12));
    dv *= s;
    dl *= s;
    const was = size(e1, e2);
    let k = 1;
    let next = f(v - dv, lead - dl);
    while (size(next[0], next[1]) >= was && k > 1 / 64) {
      k /= 2;
      next = f(v - dv * k, lead - dl * k);
    }
    v -= dv * k;
    lead -= dl * k;
    [e1, e2] = next;
  }
  const run = fly(T, v, lead, true);
  const ok = Number.isFinite(run.gammaDeg) && Math.abs(e1) <= 1 && Math.abs(e2) <= 0.3;
  const n = Math.sqrt((MU_EARTH_KM3_S2 + MU_MOON_KM3_S2) / T.moonDistanceKm ** 3);
  const th = (t: number): number => lead + n * t;
  const turn = (x: number, y: number, a: number): [number, number] => [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
  ];
  const rot = -th(run.periT);
  return {
    ok,
    injectionKms: v,
    injectionDvKms: v - Math.sqrt(MU_EARTH_KM3_S2 / r0),
    leadDeg: ((((lead * 180) / Math.PI) % 360) + 360) % 360,
    periluneAltKm: run.periR - R_MOON_KM,
    entryAngleDeg: run.gammaDeg,
    periluneDays: run.periT / 86400,
    entryDays: run.entryT / 86400,
    inertial: run.pts.map((p) => turn(p.x, p.y, rot)),
    rotating: run.pts.map((p) => turn(p.x, p.y, -th(p.t))),
    moonAtStart: turn(T.moonDistanceKm * Math.cos(lead), T.moonDistanceKm * Math.sin(lead), rot),
    jacobi: run.jacobi,
    jacobiDrift: run.drift,
  };
}
