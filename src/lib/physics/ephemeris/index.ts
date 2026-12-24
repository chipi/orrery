/**
 * Sky-pointing astronomy (#393) — public API.
 *
 * `skyPosition(body, date, lat, lon)` returns where a Solar-System body appears
 * in the observer's sky: altitude/azimuth (from true North), plus RA/Dec and
 * distance. `skyDirectionENU` turns that into a unit direction vector matching
 * ARKit's gravity-and-heading world frame (x=East, y=Up, z=South), so a marker
 * can be placed straight along it.
 */
import { julianDay, DEG, gmstRad } from './time';
import { geocentricPlanet, geocentricSun, type PlanetId, type Vec3 } from './planets';
import { geocentricMoon } from './moon';
import {
  eclipticToEquatorial,
  equatorialToHorizontal,
  precessEclipticJ2000ToDate,
  type Horizontal,
} from './horizontal';

export type SkyBody = 'sun' | 'moon' | Exclude<PlanetId, 'earth'>;

/** The bodies the sky mode can point to (Earth is the observer). */
export const SKY_BODIES: SkyBody[] = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];

export interface SkyPosition extends Horizontal {
  body: SkyBody;
  /** Right ascension, hours [0, 24). */
  raHours: number;
  /** Declination, degrees. */
  decDeg: number;
  /** Geocentric distance, AU. */
  distanceAu: number;
  /** True when the body is above the horizon. */
  aboveHorizon: boolean;
}

function geocentricEcliptic(body: SkyBody, jd: number): Vec3 {
  // Sun + planets come from the Standish elements referenced to the J2000
  // equinox, so precess them onto the equinox OF DATE (M1) before the of-date
  // obliquity + of-date sidereal-time steps downstream — otherwise the frames
  // are mixed and the sky pointing carries a ~0.36°-in-2026 precession error.
  // The Moon (geocentricMoon, RFC-046) is already turned to the ecliptic of date: not again.
  if (body === 'sun') return precessEclipticJ2000ToDate(geocentricSun(jd), jd);
  if (body === 'moon') return geocentricMoon(jd).pos;
  return precessEclipticJ2000ToDate(geocentricPlanet(body, jd), jd);
}

/**
 * Where `body` appears in the sky for an observer at `latDeg`/`lonDeg`
 * (east longitude positive) at `date`.
 */
export function skyPosition(
  body: SkyBody,
  date: Date,
  latDeg: number,
  lonDeg: number,
): SkyPosition {
  const jd = julianDay(date);
  const eq = eclipticToEquatorial(geocentricEcliptic(body, jd), jd);
  const hor = equatorialToHorizontal(eq, jd, latDeg * DEG, lonDeg * DEG);
  return {
    body,
    ...hor,
    raHours: ((eq.raRad * 12) / Math.PI + 24) % 24,
    decDeg: (eq.decRad * 180) / Math.PI,
    distanceAu: eq.distanceAu,
    aboveHorizon: hor.altRad > 0,
  };
}

/**
 * The point on Earth under the Sun at `date` (deg; east longitude in [-180, 180)): its
 * declination, and its right ascension less Greenwich sidereal time. The one home (audit K5) for
 * the AR globe, the ISS ground-track card and /fly's cislunar Earth.
 */
export function subSolarPoint(date: Date): { latDeg: number; lonDeg: number } {
  const sun = skyPosition('sun', date, 0, 0); // RA/Dec do not depend on the observer
  const lon = sun.raHours * 15 - (gmstRad(julianDay(date)) * 180) / Math.PI;
  return { latDeg: sun.decDeg, lonDeg: ((((lon + 180) % 360) + 360) % 360) - 180 };
}

/** All bodies' sky positions for one observer + time (convenience). */
export function skyPositions(date: Date, latDeg: number, lonDeg: number): SkyPosition[] {
  return SKY_BODIES.map((b) => skyPosition(b, date, latDeg, lonDeg));
}

/**
 * Unit direction to a body in ARKit's gravity-and-heading world frame:
 * x = East, y = Up, z = South (so North = −z). Multiply by a large radius to
 * place a marker "at infinity" along the line of sight.
 */
export function skyDirectionENU(
  pos: Pick<SkyPosition, 'altRad' | 'azRad'>,
): [number, number, number] {
  const ca = Math.cos(pos.altRad);
  const east = ca * Math.sin(pos.azRad);
  const north = ca * Math.cos(pos.azRad);
  const up = Math.sin(pos.altRad);
  return [east, up, -north];
}

// Domain barrel (S1.5, Fable-5 S1 holistic M1): expose the whole ephemeris
// surface — JD/GMST/obliquity (time), JPL-Standish positions (planets), Kepler
// solver (kepler), Moon (moon / moon-observer), frame transforms (horizontal),
// sidereal time (earth-sidereal) — so `$lib/physics` reaches the core, not just
// sky-pointing. A barrel smoke test (index.test.ts) keeps this contract executable.
export * from './time';
export * from './planets';
export * from './kepler';
export * from './moon';
export * from './moon-observer';
export * from './horizontal';
export * from './earth-sidereal';
