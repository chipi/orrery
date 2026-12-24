/**
 * The Sun's direction in the cislunar scene on a mission's real date: the real Sun, in the scene's
 * axes, beside the real Moon (RFC-046), so the phases from Earth and from the Moon are that day's.
 */
import { julianDay, skyPosition } from '$lib/physics/ephemeris';
import { geocentricSun } from '$lib/physics/ephemeris/planets';
import { gmstRad } from '$lib/physics/ephemeris/time';
import { eclipticToScene, equatorialOfDateToScene } from './cislunar-geometry';
import { SIM_DAY_EPOCH_MS } from '$lib/physics/util/constants';

/** sim-day's epoch: 2000-01-01T00:00Z (the kernel's one constant). */
export { SIM_DAY_EPOCH_MS };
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
  // The Sun's ecliptic latitude is arc-seconds: it is set in the ecliptic (the scene's x-z plane).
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
 * Earth's axes in the scene at an instant (unit vectors): its north pole and Greenwich on the
 * equator, from the equator of date and Greenwich mean sidereal time, in the frame the parking
 * orbits of /plan flights are drawn in (RFC-046 decision 12), so a launch site's orbit passes over
 * it. The Sun's sub-solar point follows from these (the scene Sun is the real one). A three.js
 * sphere (Greenwich +x, north +y, east -z) takes them as its x and y axes.
 *
 * `simDay` is the real instant (the hour turns Greenwich); `sceneDay`, the scene clock that places
 * the Moon and the Sun, when it differs (a flight whose clock starts at its launch date's midnight).
 */
export function earthAxes(
  simDay: number,
  sceneDay: number = simDay,
): { north: Dir3; greenwich: Dir3 } {
  const th = gmstRad(julianDay(simDayDate(simDay)));
  return {
    north: equatorialOfDateToScene({ x: 0, y: 0, z: 1 }, sceneDay),
    greenwich: equatorialOfDateToScene({ x: Math.cos(th), y: Math.sin(th), z: 0 }, sceneDay),
  };
}
