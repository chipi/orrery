/**
 * The Moon, from JPL Horizons (RFC-046 decision 4): the app's one Moon. Geocentric position and
 * velocity of the Moon (Horizons 301 @ 500@399), ecliptic of J2000 (ICRF), km and km/s, on Julian
 * Days in UT, from Chebyshev segments baked by `scripts/ephemeris/bake-moon.ts` into one file a
 * decade (`static/data/ephemeris/moon-<decade>.json`, 1900–2100).
 *
 * Pure: the decade files are registered by the data layer (`registerMoonDecade`); a date whose
 * decade is not registered, or outside the span, has no Moon (`moonState` returns null), never one
 * computed another way.
 */
import type { Vec3 } from './planets';
import { JD_UNIX_EPOCH } from '../util/constants';

/** Segment 0 starts at 1900-01-01 00:00 UT. */
export const MOON_EPOCH_JD = 2_415_020.5;
/** Segment length (days) and Chebyshev coefficients per axis (measured 2026-12-24: under 5 m). */
export const MOON_SEGMENT_DAYS = 16;
export const MOON_COEFFS = 21;
/** The span: 1900-01-01 to 2100-01-01 (UT). */
export const MOON_FIRST_JD = MOON_EPOCH_JD;
export const MOON_LAST_JD = 2_488_069.5;

export interface MoonDecadeFile {
  /** First year of the decade (1900, 1910, …, 2090). */
  decade: number;
  /** Index of the file's first segment (segment i starts at MOON_EPOCH_JD + 16 i). */
  first_segment: number;
  /** One row a segment: the x, y and z coefficients (MOON_COEFFS each), km. */
  segments: number[][];
}

export interface MoonState {
  /** Geocentric position, ecliptic of J2000, km. */
  pos: Vec3;
  /** Geocentric velocity, km/s. */
  vel: Vec3;
}

const decades = new Map<number, MoonDecadeFile>();

/** The segment holding `jd`, or -1 outside the span. */
export function moonSegmentOf(jd: number): number {
  if (!(jd >= MOON_FIRST_JD && jd < MOON_LAST_JD)) return -1;
  return Math.floor((jd - MOON_EPOCH_JD) / MOON_SEGMENT_DAYS);
}

/** The decade whose file holds segment `i`: the year its start falls in, rounded down to ten. */
export function moonDecadeOfSegment(i: number): number {
  const startJd = MOON_EPOCH_JD + i * MOON_SEGMENT_DAYS;
  const year = new Date((startJd - JD_UNIX_EPOCH) * 86_400_000).getUTCFullYear();
  return Math.floor(year / 10) * 10;
}

/** The decade file a date needs, or null outside the span. */
export function moonDecadeFor(jd: number): number | null {
  const i = moonSegmentOf(jd);
  return i < 0 ? null : moonDecadeOfSegment(i);
}

export function registerMoonDecade(file: MoonDecadeFile): void {
  decades.set(file.decade, file);
}

export function moonDecadeLoaded(decade: number): boolean {
  return decades.has(decade);
}

/** Value and derivative (per unit x) of a Chebyshev series at x in [−1, 1] (Clenshaw). */
export function chebValueAndSlope(c: ArrayLike<number>, off: number, n: number, x: number) {
  let b0 = 0;
  let b1 = 0;
  let d0 = 0;
  let d1 = 0;
  for (let k = n - 1; k >= 1; k--) {
    const b = 2 * x * b0 - b1 + c[off + k];
    const d = 2 * x * d0 - d1 + 2 * b0;
    b1 = b0;
    b0 = b;
    d1 = d0;
    d0 = d;
  }
  return { value: x * b0 - b1 + c[off], slope: x * d0 - d1 + b0 };
}

/** One segment's state at `jd` (its coefficients `row`, starting at `startJd`). */
export function evalMoonSegment(row: ArrayLike<number>, startJd: number, jd: number): MoonState {
  const x = (2 * (jd - startJd)) / MOON_SEGMENT_DAYS - 1;
  const perSecond = 2 / (MOON_SEGMENT_DAYS * 86_400);
  const axis = (k: number) => chebValueAndSlope(row, k * MOON_COEFFS, MOON_COEFFS, x);
  const [ax, ay, az] = [axis(0), axis(1), axis(2)];
  return {
    pos: { x: ax.value, y: ay.value, z: az.value },
    vel: { x: ax.slope * perSecond, y: ay.slope * perSecond, z: az.slope * perSecond },
  };
}

/** The Moon at `jd` (UT), or null outside 1900–2100 or before its decade is registered. */
export function moonState(jd: number): MoonState | null {
  const i = moonSegmentOf(jd);
  if (i < 0) return null;
  const file = decades.get(moonDecadeOfSegment(i));
  const row = file?.segments[i - file.first_segment];
  if (!row) return null;
  return evalMoonSegment(row, MOON_EPOCH_JD + i * MOON_SEGMENT_DAYS, jd);
}
