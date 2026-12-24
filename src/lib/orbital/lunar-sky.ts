import { geocentricMoon } from '$lib/physics/ephemeris/moon';
import {
  moonLibration,
  selenographicDirection,
  subSolarPoint,
} from '$lib/physics/ephemeris/moon-observer';
import { gmstRad, julianDay } from '$lib/physics/ephemeris/time';
import { AU_TO_KM } from '$lib/physics/util/constants';

/**
 * W8 G3: the sky over a lunar landing site at a given minute: where the Sun and Earth stand, and
 * how Earth is turned (its axis and the point of it facing the Moon), so the scene can draw the
 * real light, Earth's real phase and the side of Earth the crew saw.
 *
 * Vectors are unit and body-fixed, in the frame the descent scene builds the Moon in: a
 * selenographic point (lat, lon) is (cos lat cos lon, sin lat, -cos lat sin lon). Accuracy follows
 * the ephemeris (the Moon model's arc-minutes; the site's own 0.26° parallax on Earth is
 * dropped), far finer than a shadow's length needs. Every input is ecliptic of date (the Moon
 * model, the sub-solar point, GMST).
 */

export type Vec3 = [number, number, number];

const DEG = Math.PI / 180;
const AU_KM = AU_TO_KM;
/** Obliquity at J2000; the Moon is of date, and the obliquity has changed by about 10″ since 2000. */
const OBLIQUITY_J2000 = 23.439291 * DEG;

/** The body-fixed unit vector of a selenographic (or geographic) lat/lon in degrees. */
export function surfaceVector(latDeg: number, lonDeg: number): Vec3 {
  const la = latDeg * DEG;
  const lo = lonDeg * DEG;
  return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
}

export interface LunarSky {
  sun: Vec3;
  earth: Vec3;
  earthDistanceKm: number;
  /** Earth's north pole direction, in the same Moon-fixed frame. */
  earthPole: Vec3;
  /** The point on Earth facing the Moon (geographic, east positive). */
  subMoon: { latDeg: number; lonDeg: number };
}

export function lunarSkyAt(date: Date): LunarSky {
  const jd = julianDay(date);
  const sun = subSolarPoint(date);
  const earth = moonLibration(date);
  const pole = selenographicDirection(date, {
    x: 0,
    y: Math.sin(OBLIQUITY_J2000),
    z: Math.cos(OBLIQUITY_J2000),
  });
  const m = geocentricMoon(jd);
  const ce = Math.cos(OBLIQUITY_J2000);
  const se = Math.sin(OBLIQUITY_J2000);
  const yq = m.pos.y * ce - m.pos.z * se;
  const zq = m.pos.y * se + m.pos.z * ce;
  const ra = Math.atan2(yq, m.pos.x);
  const dec = Math.asin(zq / Math.hypot(m.pos.x, m.pos.y, m.pos.z));
  const lon = (((ra - gmstRad(jd)) / DEG + 540) % 360) - 180;
  return {
    sun: surfaceVector(sun.latDeg, sun.lonDeg),
    earth: surfaceVector(earth.latDeg, earth.lonDeg),
    earthDistanceKm: m.distanceAu * AU_KM,
    earthPole: surfaceVector(pole.latDeg, pole.lonDeg),
    subMoon: { latDeg: dec / DEG, lonDeg: lon },
  };
}

/** Elevation (degrees) of body-fixed direction `dir` above the horizon at a site. */
export function elevationAt(dir: Vec3, latDeg: number, lonDeg: number): number {
  const n = surfaceVector(latDeg, lonDeg);
  return Math.asin(Math.max(-1, Math.min(1, n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2]))) / DEG;
}
