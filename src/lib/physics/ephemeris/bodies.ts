/**
 * Where any Solar System body /fly and /plan use is, by id: Earth and the planets from JPL's
 * approximate Keplerian elements (planets.ts), Pluto and the small bodies from their JPL
 * Horizons orbits (horizons-orbits.ts). Heliocentric ecliptic J2000, AU, in 3D.
 *
 * Time is the app's simulation day: days from 2000-01-01 00:00 (JD 2451544.5).
 */
import { heliocentric, isAnalyticPlanet, orbitPath, type Vec3 } from './planets';
import { horizonsOrbitPoints, horizonsPosition } from './horizons-orbits';
import { SIM_DAY_0_JD } from '../util/constants';

export { SIM_DAY_0_JD };

export function bodyPosition(id: string, simDay: number): Vec3 {
  const jd = SIM_DAY_0_JD + simDay;
  return isAnalyticPlanet(id) ? heliocentric(id, jd) : horizonsPosition(id, jd);
}

/** Velocity (AU/day) by central difference over ±0.05 day. */
export function bodyVelocity(id: string, simDay: number): Vec3 {
  const h = 0.05;
  const a = bodyPosition(id, simDay - h);
  const b = bodyPosition(id, simDay + h);
  return { x: (b.x - a.x) / (2 * h), y: (b.y - a.y) / (2 * h), z: (b.z - a.z) / (2 * h) };
}

/** The body's orbit as it stands on `simDay`, `n` + 1 points. */
export function bodyOrbit(id: string, simDay: number, n = 256): Vec3[] {
  const jd = SIM_DAY_0_JD + simDay;
  return isAnalyticPlanet(id) ? orbitPath(id, jd, n) : horizonsOrbitPoints(id, jd, n);
}
