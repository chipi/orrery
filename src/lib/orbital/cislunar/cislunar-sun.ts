/**
 * The Sun's direction in the cislunar scene on a mission's real date: the real Sun, in the scene's
 * axes, beside the real Moon (RFC-046), so the phases from Earth and from the Moon are that day's.
 */
import { julianDay, skyPosition } from '$lib/physics/ephemeris';
import { geocentricSun } from '$lib/physics/ephemeris/planets';
import { gmstRad } from '$lib/physics/ephemeris/time';
import { eclipticToScene } from './cislunar-geometry';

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

/** Unit vector from Earth toward the Sun, in the scene's frame (`eclipticToScene`): the real
 *  Sun at the scene clock's instant, so the Moon (`moonEciPos`, the real Moon then) shows that
 *  day's phase from Earth, and Earth its phase from the Moon (RFC-046). `realDay` is kept for the
 *  callers whose clock starts at the launch date's midnight; the Sun follows the scene clock, as
 *  the Moon does. */
export function cislunarSunDir(simDay: number, _realDay: number = simDay): Dir3 {
  // The Sun's ecliptic latitude is arc-seconds: it is set in the ecliptic (the scene's x-z plane),
  // where Earth's turn (`earthTurn`) is reckoned.
  const s = eclipticToScene(geocentricSun(julianDay(simDayDate(simDay))));
  const r = Math.hypot(s.x, s.z);
  return { x: s.x / r, y: 0, z: s.z / r };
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
