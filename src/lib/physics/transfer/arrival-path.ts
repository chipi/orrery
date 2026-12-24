/**
 * The planet-centred arrival (RFC-044 step 6, /fly's arrival act): the approach hyperbola from the
 * edge of the sphere of influence, then a capture into the first orbit, a flyby out again, or the
 * fall to an atmosphere's entry interface. Positions are in the periapsis frame (x toward
 * periapsis, the motion in the xy plane, prograde), km and seconds from periapsis; the scene
 * orients the frame. One propagator draws every leg (`propagateConic`), and the burn is the one
 * /plan prices (`captureBurn`).
 */
import type { Vec3 } from '../ephemeris/planets';
import { propagateConic } from './lambert';
import { captureBurn } from './capture';
import { visViva } from '../mechanics/orbits';

export type ArrivalKind = 'capture' | 'flyby' | 'entry' | 'meet' | 'rendezvous' | 'spiral';

export interface ArrivalInput {
  mu: number;
  /** Where the act starts: the sphere of influence's radius (km). */
  soiKm: number;
  vInf: number;
  kind: ArrivalKind;
  /** rendezvous: the station distance from the body's centre (km), where the burn matches its
   *  speed and the craft then holds (a small body's gravity is too weak for a capture).
   *  capture, flyby: the periapsis radius (km). meet: the radius of the moon's orbit, where the
   *  host leg of a moon trip ends (drawn as the tangential meeting; the speed there is exact). */
  rp?: number;
  /** capture: the first orbit's apoapsis radius (km). */
  ra?: number;
  /** meet: end on the way in at this radius instead of at periapsis (Galileo at Io's orbit, where
   *  Io's pass reshaped its hyperbola before JOI). */
  endRadiusKm?: number;
  /** entry: the entry interface's radius (km) and the flight-path angle below the horizon there
   *  (degrees, positive), the reference lander's flown angle. */
  entryRadiusKm?: number;
  entryAngleDeg?: number;
}

export interface ArrivalPoint {
  pos: Vec3;
  r: number;
  speed: number;
}

export interface ArrivalPath {
  kind: ArrivalKind;
  mu: number;
  /** Seconds from periapsis where the act starts (negative) and ends. */
  tStart: number;
  tEnd: number;
  /** Periapsis radius of the approach hyperbola (km); for an entry it lies below the interface. */
  rp: number;
  eccentricity: number;
  /** Speed at periapsis before and after the burn; equal for a flyby (km/s). */
  vPeriIn: number;
  vPeriOut: number;
  /** The capture burn (km/s), 0 for a flyby or an entry. */
  dv: number;
  /** The first orbit's period (s) and apoapsis radius (km), capture only. */
  periodS?: number;
  ra?: number;
  /** How far a flyby turns the path (degrees). */
  turnDeg?: number;
  /** Entry: the speed at the interface (km/s). */
  entrySpeed?: number;
  at(t: number): ArrivalPoint;
}

/** Seconds from periapsis to radius `r` on a hyperbola (semi-major axis a < 0). */
function hyperbolaTimeToRadius(mu: number, a: number, e: number, r: number): number {
  const F = Math.acosh((1 - r / a) / e);
  return Math.sqrt((-a * a * a) / mu) * (e * Math.sinh(F) - F);
}

/** The periapsis radius of the hyperbola that crosses radius `re` at `angleDeg` below the
 *  horizon: the angular momentum h = re·v·cos γ, then v∞²rp² + 2µrp − h² = 0. */
export function periapsisForEntry(mu: number, vInf: number, re: number, angleDeg: number): number {
  const v = Math.sqrt(vInf * vInf + (2 * mu) / re);
  const h = re * v * Math.cos((angleDeg * Math.PI) / 180);
  return (-2 * mu + Math.sqrt(4 * mu * mu + 4 * vInf * vInf * h * h)) / (2 * vInf * vInf);
}

export function arrivalPath(input: ArrivalInput): ArrivalPath {
  const { mu, soiKm, vInf, kind } = input;
  // A spiral (Dawn on its ion engine) is no conic: its path is the flown positions (spiral-path.ts).
  if (kind === 'spiral') throw new Error('a spiral arrival is drawn from its samples');
  const rp =
    kind === 'entry'
      ? periapsisForEntry(mu, vInf, input.entryRadiusKm!, input.entryAngleDeg!)
      : input.rp!;
  const a = -mu / (vInf * vInf);
  const e = 1 - rp / a;
  const vPeriIn = Math.sqrt(vInf * vInf + (2 * mu) / rp);
  const approach = propagateConic({ x: rp, y: 0, z: 0 }, { x: 0, y: vPeriIn, z: 0 }, mu);
  const tStart = -hyperbolaTimeToRadius(mu, a, e, soiKm);
  const point = (pos: Vec3): ArrivalPoint => {
    const r = Math.hypot(pos.x, pos.y, pos.z);
    return { pos, r, speed: 0 };
  };
  // vis-viva gives the speed on each conic from its radius
  const onHyperbola = (t: number): ArrivalPoint => {
    const p = point(approach(t));
    p.speed = Math.sqrt(vInf * vInf + (2 * mu) / p.r);
    return p;
  };

  if (kind === 'capture') {
    const ra = input.ra!;
    const sma = (rp + ra) / 2;
    const vPeriOut = visViva(rp, sma, mu);
    const orbit = propagateConic({ x: rp, y: 0, z: 0 }, { x: 0, y: vPeriOut, z: 0 }, mu);
    const periodS = 2 * Math.PI * Math.sqrt((sma * sma * sma) / mu);
    return {
      kind,
      mu,
      ra,
      tStart,
      tEnd: periodS,
      rp,
      eccentricity: e,
      vPeriIn,
      vPeriOut,
      dv: captureBurn(vInf, mu, rp, ra),
      periodS,
      at: (t) => {
        if (t < 0) return onHyperbola(t);
        const p = point(orbit(t));
        p.speed = visViva(p.r, sma, mu);
        return p;
      },
    };
  }
  if (kind === 'flyby') {
    return {
      kind,
      mu,
      tStart,
      tEnd: -tStart,
      rp,
      eccentricity: e,
      vPeriIn,
      vPeriOut: vPeriIn,
      dv: 0,
      turnDeg: (2 * Math.asin(1 / e) * 180) / Math.PI,
      at: onHyperbola,
    };
  }
  if (kind === 'rendezvous') {
    // The burn at the station point takes the whole speed there (≈ v∞: the body barely pulls); the
    // craft then holds beside the body, a few hours of the act.
    const station = approach(0);
    const holdS = 6 * 3600;
    return {
      kind,
      mu,
      tStart,
      tEnd: holdS,
      rp,
      eccentricity: e,
      vPeriIn,
      vPeriOut: 0,
      dv: vPeriIn,
      at: (t) => {
        if (t < 0) return onHyperbola(t);
        return { pos: station, r: rp, speed: 0 };
      },
    };
  }
  if (kind === 'meet') {
    return {
      kind,
      mu,
      tStart,
      tEnd: input.endRadiusKm ? -hyperbolaTimeToRadius(mu, a, e, input.endRadiusKm) : 0,
      rp,
      eccentricity: e,
      vPeriIn,
      vPeriOut: vPeriIn,
      dv: 0,
      at: onHyperbola,
    };
  }
  const re = input.entryRadiusKm!;
  return {
    kind,
    mu,
    tStart,
    tEnd: -hyperbolaTimeToRadius(mu, a, e, re),
    rp,
    eccentricity: e,
    vPeriIn,
    vPeriOut: vPeriIn,
    dv: 0,
    entrySpeed: Math.sqrt(vInf * vInf + (2 * mu) / re),
    at: onHyperbola,
  };
}

/** The act's clock (decision 2): playback fraction u in [0, 1] to seconds from periapsis. Fast on
 *  the long legs, slow across the burn: the approach takes the first `approachShare` of the act up
 *  to `windowS` before periapsis, the window around periapsis the next `windowShare`, the rest of
 *  the path the remainder. An entry ends at its interface, before periapsis, so its whole act is
 *  the approach with the last `windowS` slowed. */
export function arrivalClock(
  path: Pick<ArrivalPath, 'tStart' | 'tEnd'>,
  windowS = 1200,
  approachShare = 0.4,
  windowShare = 0.25,
): (u: number) => number {
  const { tStart, tEnd } = path;
  const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
  const clamp = (u: number) => Math.min(1, Math.max(0, u));
  if (tEnd <= 0) {
    const w0 = Math.max(tStart, tEnd - windowS);
    const share = approachShare + windowShare;
    return (u) => {
      u = clamp(u);
      return u < share ? lerp(tStart, w0, u / share) : lerp(w0, tEnd, (u - share) / (1 - share));
    };
  }
  const w0 = Math.max(tStart, -windowS);
  const w1 = Math.min(tEnd, windowS);
  const s1 = approachShare;
  const s2 = approachShare + windowShare;
  return (u) => {
    u = clamp(u);
    if (u < s1) return lerp(tStart, w0, u / s1);
    if (u < s2) return lerp(w0, w1, (u - s1) / windowShare);
    return lerp(w1, tEnd, (u - s2) / (1 - s2));
  };
}

/** Inverse of {@link arrivalClock}: the playback fraction at `t` seconds from periapsis (the clock
 *  is monotonic, so bisection). A wall event inside the act (JOI) opens the act there. */
export function arrivalUAt(
  path: Pick<ArrivalPath, 'tStart' | 'tEnd'>,
  t: number,
  windowS = 1200,
): number {
  const clock = arrivalClock(path, windowS);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (clock(mid) < t) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
