/**
 * Two-body positions from heliocentric osculating elements (JPL Horizons' ELEMENTS table:
 * ecliptic J2000, AU, degrees, days): an ellipse (e < 1) or a hyperbola (e > 1, a < 0).
 */
import type { Vec3 } from './planets';

export interface OsculatingElements {
  /** Semi-major axis, AU; negative for a hyperbola. */
  a: number;
  e: number;
  /** Inclination, longitude of the ascending node, argument of perihelion: degrees. */
  i: number;
  node: number;
  peri: number;
  /** Time of perihelion, JD (TDB). */
  tp: number;
  /** Mean motion, degrees per day. */
  n: number;
}

const DEG = Math.PI / 180;

/** Perifocal (xp toward perihelion, yp along the motion) AU → J2000 ecliptic. */
function toEcliptic(el: OsculatingElements, xp: number, yp: number): Vec3 {
  const cw = Math.cos(el.peri * DEG);
  const sw = Math.sin(el.peri * DEG);
  const cO = Math.cos(el.node * DEG);
  const sO = Math.sin(el.node * DEG);
  const ci = Math.cos(el.i * DEG);
  const si = Math.sin(el.i * DEG);
  return {
    x: (cw * cO - sw * sO * ci) * xp + (-sw * cO - cw * sO * ci) * yp,
    y: (cw * sO + sw * cO * ci) * xp + (-sw * sO + cw * cO * ci) * yp,
    z: sw * si * xp + cw * si * yp,
  };
}

/** The body at true anomaly ν (radians). */
function atTrueAnomaly(el: OsculatingElements, nu: number): Vec3 {
  const p = Math.abs(el.a) * Math.abs(1 - el.e * el.e);
  const r = p / (1 + el.e * Math.cos(nu));
  return toEcliptic(el, r * Math.cos(nu), r * Math.sin(nu));
}

/** Heliocentric ecliptic position (AU) at Julian Day `jd`. */
export function positionFromElements(el: OsculatingElements, jd: number): Vec3 {
  const M = el.n * DEG * (jd - el.tp);
  const e = el.e;
  if (e < 1) {
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 50; k++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-12) break;
    }
    return toEcliptic(el, el.a * (Math.cos(E) - e), el.a * Math.sqrt(1 - e * e) * Math.sin(E));
  }
  let H = Math.asinh(M / e);
  for (let k = 0; k < 100; k++) {
    const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1);
    H -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  const A = Math.abs(el.a);
  return toEcliptic(el, A * (e - Math.cosh(H)), A * Math.sqrt(e * e - 1) * Math.sinh(H));
}

/**
 * The orbit as `n` + 1 points evenly spaced in true anomaly: a closed ellipse (the first point
 * repeated at the end), or for a hyperbola the open branch out to `maxR` AU on both sides.
 */
export function orbitFromElements(el: OsculatingElements, n = 256, maxR = 150): Vec3[] {
  if (el.e < 1)
    return Array.from({ length: n + 1 }, (_, k) => atTrueAnomaly(el, (k / n) * 2 * Math.PI));
  const p = Math.abs(el.a) * (el.e * el.e - 1);
  const nuMax = Math.acos(Math.max(-1, Math.min(1, (p / maxR - 1) / el.e)));
  return Array.from({ length: n + 1 }, (_, k) => atTrueAnomaly(el, -nuMax + (2 * nuMax * k) / n));
}
