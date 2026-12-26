/**
 * Convert a calendar date string (YYYY-MM-DD) into a "simulation day"
 * — an integer day-count from a fixed epoch — so the /fly route can
 * compute an Earth/Mars phase that matches the mission's actual
 * launch window.
 *
 * Epoch: 2000-01-01. Earth/Mars phase functions (`earthPos`,
 * `marsPos` in $lib/mission-arc) are circular-orbit approximations
 * that take a day-count and return a heliocentric position. They
 * don't care which epoch you use as long as you use the same one
 * consistently. 2000-01-01 is the conventional J2000 reference and
 * keeps day-counts in a sensible range for all the historical
 * missions in the data set (1957 → present → 2030+).
 *
 * Returns `null` for unparseable input — caller falls back to the
 * scenario's hardcoded dep_day.
 */
import { SIM_DAY_0_JD, SIM_DAY_EPOCH_MS } from '$lib/physics/util/constants';

const MS_PER_DAY = 86_400_000;

/** Julian Date of a simulation day (day 0 = 2000-01-01T00:00Z). */
export const simDayToJd = (simDay: number): number => SIM_DAY_0_JD + simDay;
/** Simulation day of a Julian Date. */
export const jdToSimDay = (jd: number): number => jd - SIM_DAY_0_JD;

export function dateToSimDay(date: string | undefined): number | null {
  if (!date) return null;
  // Accept YYYY-MM-DD; reject everything else so we don't silently
  // misparse a partial string.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [, y, mo, d] = m;
  const ms = Date.UTC(Number(y), Number(mo) - 1, Number(d));
  if (Number.isNaN(ms)) return null;
  return Math.round((ms - SIM_DAY_EPOCH_MS) / MS_PER_DAY);
}
