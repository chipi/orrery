/**
 * The Sun's direction in the cislunar scene on a mission's real date. The scene's Moon runs on a
 * circle (`moonEciPos`), so the Sun is set behind it by the Moon's real age (its lead over the Sun
 * in longitude, from the ephemeris): the Moon's phase from Earth, and Earth's from the Moon, are
 * then the ones of that day. The light used to sit at one fixed corner for every flight.
 */
import { julianDay, skyPosition } from '$lib/physics/ephemeris';
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';
import { gmstRad } from '$lib/physics/ephemeris/time';
import { T_MOON_DAYS } from './cislunar-geometry';

/** sim-day's epoch (sim-day.ts): 2000-01-01T00:00Z. */
export const SIM_DAY_EPOCH_MS = Date.UTC(2000, 0, 1);
const EPOCH_MS = SIM_DAY_EPOCH_MS;
const MS_PER_DAY = 86_400_000;

export interface Dir3 {
  x: number;
  y: number;
  z: number;
}

/** The instant of a (fractional) sim day. */
export function simDayDate(simDay: number): Date {
  return new Date(EPOCH_MS + simDay * MS_PER_DAY);
}

/** Unit vector from Earth toward the Sun, in the scene's frame (y up, the Moon's orbit in xz).
 *  `realDay`: the real instant, when the scene clock (`simDay`, which places the Moon) runs from
 *  the launch date's midnight. */
export function cislunarSunDir(simDay: number, realDay: number = simDay): Dir3 {
  const moonAngle = (simDay / T_MOON_DAYS) * 2 * Math.PI;
  const age = (moonPhase(simDayDate(realDay)).ageDeg * Math.PI) / 180;
  const a = moonAngle - age;
  return { x: Math.cos(a), y: 0, z: Math.sin(a) };
}

/** Where the Sun stands overhead on Earth at a sim day (deg; east longitude). */
export function earthSubSolar(simDay: number): { latDeg: number; lonDeg: number } {
  const date = simDayDate(simDay);
  const sun = skyPosition('sun', date, 0, 0);
  const lon = (((sun.raHours * 15 - (gmstRad(julianDay(date)) * 180) / Math.PI) % 360) + 540) % 360;
  return { latDeg: sun.decDeg, lonDeg: lon - 180 };
}

/** The scene's north: the Moon runs from +x toward +z (`moonEciPos`), clockwise seen from +y, so
 *  its orbit's pole, and Earth's, is -y. */
export const SCENE_NORTH = { x: 0, y: -1, z: 0 } as const;

/**
 * The globe's turn so the face toward the scene's Sun is the one the Sun stood over that day, and
 * Earth spins the way the Moon goes round it. A three.js sphere (Greenwich toward +x, north +y)
 * is first turned half over about x, so its north is the scene's (-y) and east lies toward +z;
 * then spun about y by `spinRad` (as Object3D.rotation.y); then tilted by `tiltRad` about the
 * horizontal axis across the Sun's line (positive turns the Sun's direction toward +y), which
 * brings the sub-solar latitude onto it. The crew's whole-Earth views show the continents and the
 * lit pole of their hour, not a fixed face.
 *
 * `simDay` is the real instant (the hour sets the face); `sceneDay`, the scene clock that places
 * the Moon and the Sun, when it differs (a flight whose clock starts at its launch date's midnight).
 */
export function earthTurn(
  simDay: number,
  sceneDay: number = simDay,
): { spinRad: number; tiltRad: number } {
  const s = cislunarSunDir(sceneDay, simDay);
  const a = Math.atan2(s.z, s.x);
  const { latDeg, lonDeg } = earthSubSolar(simDay);
  return { spinRad: (lonDeg * Math.PI) / 180 - a, tiltRad: (latDeg * Math.PI) / 180 };
}
