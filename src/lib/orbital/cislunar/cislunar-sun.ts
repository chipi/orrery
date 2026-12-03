/**
 * The Sun's direction in the cislunar scene on a mission's real date. The scene's Moon runs on a
 * circle (`moonEciPos`), so the Sun is set behind it by the Moon's real age (its lead over the Sun
 * in longitude, from the ephemeris): the Moon's phase from Earth, and Earth's from the Moon, are
 * then the ones of that day. The light used to sit at one fixed corner for every flight.
 */
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';
import { T_MOON_DAYS } from './cislunar-geometry';

/** sim-day's epoch (sim-day.ts): 2000-01-01T00:00Z. */
const EPOCH_MS = Date.UTC(2000, 0, 1);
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

/** Unit vector from Earth toward the Sun, in the scene's frame (y up, the Moon's orbit in xz). */
export function cislunarSunDir(simDay: number): Dir3 {
  const moonAngle = (simDay / T_MOON_DAYS) * 2 * Math.PI;
  const age = (moonPhase(simDayDate(simDay)).ageDeg * Math.PI) / 180;
  const a = moonAngle - age;
  return { x: Math.cos(a), y: 0, z: Math.sin(a) };
}
