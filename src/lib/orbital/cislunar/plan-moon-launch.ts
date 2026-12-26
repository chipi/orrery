/**
 * The launch window of a /plan Moon flight (RFC-046 decision 12): the hour the launch site lies
 * under the parking plane, Earth turning it there twice a day (once, at a touch, when the plane's
 * inclination is the site's latitude: a due-east launch; nearest, never under, when the plane is
 * below the latitude: a dogleg, Vostochny's 51.7° from 51.9° N). The craft leaves from over the site
 * and rides the parking orbit one to three times round to the TLI point; the TLI lands as near the
 * chart cell's departure as the window allows, the arrival stays the cell's.
 */
import { gmstRad } from '$lib/physics/ephemeris/time';
import type { MoonLaunchSite } from '$lib/physics/transfer/moon-launch-sites';
import { SIM_DAY_0_JD } from '$lib/physics/ephemeris/bodies';
import { MU_EARTH_KM3_S2, R_EARTH_EQ_KM } from '$lib/physics/util/constants';
import * as v3 from '$lib/physics/util/vec3';
import { equatorialOfDateToScene, inPlaneUnit, type Vec3Km } from './cislunar-geometry';

// bound once: vitest's module transform makes each imported call a property read (vec3.ts)
const { dot: dot3 } = v3;

/** The slack on the site's closest approach to the plane that still counts as a touch: 0.01°. */
const TOUCH = Math.sin((0.01 * Math.PI) / 180);
const MINUTE = 1 / 1440;

export interface LaunchWindow {
  /** Liftoff (sim day): the craft over the site, in the parking plane. */
  launchDay: number;
  /** The TLI (sim day): the craft at the TLI point. */
  tliDay: number;
  /** The parking orbit's sweep from over the site to the TLI point, radians (≥ one turn). */
  sweepRad: number;
  /** Where the parking orbit starts, scene axes, on its radius: over the site (a dogleg: its
   *  plane's point nearest the site). */
  start: Vec3Km;
}

/** The site's direction at a sim day, scene axes (unit): its latitude and longitude on Earth
 *  turned by Greenwich sidereal time, in the equator of date. */
export function siteDirection(site: MoonLaunchSite, simDay: number): Vec3Km {
  const lat = (site.latDeg * Math.PI) / 180;
  const ra = gmstRad(SIM_DAY_0_JD + simDay) + (site.lonDeg * Math.PI) / 180;
  return equatorialOfDateToScene(
    { x: Math.cos(lat) * Math.cos(ra), y: Math.cos(lat) * Math.sin(ra), z: Math.sin(lat) },
    simDay,
  );
}

/** The times in [t0, t1] the site lies in the plane of `pole`: sign changes, and touches (its
 *  closest approaches, where the plane is tangent to its latitude or below it), refined by
 *  bisection and golden section. */
function underPlane(site: MoonLaunchSite, pole: Vec3Km, t0: number, t1: number): number[] {
  const f = (t: number) => dot3(siteDirection(site, t), pole);
  // The closest the site comes to the plane: |sin(latitude − inclination)| when the plane is below
  // the latitude, else none (it crosses).
  const north = equatorialOfDateToScene({ x: 0, y: 0, z: 1 }, (t0 + t1) / 2);
  const incRad = Math.acos(Math.min(1, dot3(north, pole)));
  const latRad = (site.latDeg * Math.PI) / 180;
  const nearest = Math.abs(latRad) > incRad ? Math.sin(Math.abs(latRad) - incRad) : 0;
  const touch = nearest + TOUCH;
  const out: number[] = [];
  let ta = t0;
  let fa = f(ta);
  let fPrev = NaN;
  for (let t = t0 + MINUTE; t <= t1; t += MINUTE) {
    const fb = f(t);
    if (fa === 0 || fa * fb < 0) {
      let lo = ta;
      let hi = t;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (f(lo) * f(mid) <= 0) hi = mid;
        else lo = mid;
      }
      out.push((lo + hi) / 2);
    } else if (
      Number.isFinite(fPrev) &&
      Math.abs(fa) < touch &&
      Math.abs(fa) <= Math.abs(fPrev) &&
      Math.abs(fa) <= Math.abs(fb)
    ) {
      // a touch near ta: the extremum of f between its neighbours (golden section on |f|)
      let lo = ta - MINUTE;
      let hi = t;
      for (let i = 0; i < 60; i++) {
        const m1 = hi - (hi - lo) * 0.618;
        const m2 = lo + (hi - lo) * 0.618;
        if (Math.abs(f(m1)) < Math.abs(f(m2))) hi = m2;
        else lo = m1;
      }
      out.push((lo + hi) / 2);
    }
    fPrev = fa;
    ta = t;
    fa = fb;
  }
  return out;
}

/**
 * The window nearest the cell's departure `cellDepDay` (sim day): of the times the site is under
 * the parking plane in the day and a half around it, the one whose TLI (one to three turns later,
 * at the parking orbit's speed) falls nearest the departure and at least half a day before the
 * arrival.
 */
export function planMoonLaunchWindow(
  site: MoonLaunchSite,
  parkingPole: Vec3Km,
  tliPoint: Vec3Km,
  cellDepDay: number,
  arrivalDay: number,
  altitudeKm: number,
): LaunchWindow | null {
  const r = R_EARTH_EQ_KM + altitudeKm;
  const omegaPerDay = Math.sqrt(MU_EARTH_KM3_S2 / r ** 3) * 86_400;
  const e = Math.hypot(tliPoint.x, tliPoint.y, tliPoint.z);
  const eHat = { x: tliPoint.x / e, y: tliPoint.y / e, z: tliPoint.z / e };
  let best: LaunchWindow | null = null;
  for (const tc of underPlane(site, parkingPole, cellDepDay - 1, cellDepDay + 0.5)) {
    // over the site, or (a dogleg) the plane's point nearest it
    const s = inPlaneUnit(siteDirection(site, tc), parkingPole);
    // the prograde angle from over the site to the TLI point, in the plane (pole · (s × e))
    const cr = {
      x: s.y * eHat.z - s.z * eHat.y,
      y: s.z * eHat.x - s.x * eHat.z,
      z: s.x * eHat.y - s.y * eHat.x,
    };
    let phi = Math.atan2(dot3(cr, parkingPole), dot3(s, eHat));
    if (phi < 0) phi += 2 * Math.PI;
    // one to three turns (φ, the part turn to the TLI point, plus one or two; Apollo parked one and
    // a half)
    for (let k = 1; k <= 2; k++) {
      const sweep = phi + 2 * Math.PI * k;
      const tli = tc + sweep / omegaPerDay;
      if (tli > arrivalDay - 0.5) break;
      if (!best || Math.abs(tli - cellDepDay) < Math.abs(best.tliDay - cellDepDay))
        best = {
          launchDay: tc,
          tliDay: tli,
          sweepRad: sweep,
          start: { x: s.x * r, y: s.y * r, z: s.z * r },
        };
    }
  }
  return best;
}
