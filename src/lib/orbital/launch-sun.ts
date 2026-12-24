/**
 * The Sun at a launch pad at a real instant (G3: a real mission takes its light from its
 * actual launch time). Pure; the kernel's Sun (`skyPosition`, the sky view's and AR's), no
 * refraction.
 *
 * Light rule (`lightFromSunElevation`), documented here because the scene's four light picks
 * are not astronomical terms:
 *   elevation < -6      night   (past civil twilight)
 *   -6 .. +6            dusk    (civil twilight and the sun on the horizon, rising or setting
 *                               alike: a dawn launch has the same red-purple look as dusk)
 *   +6 .. +15           golden  (the low warm sun)
 *   > +15               midday
 */

import { flightOf } from '../fly-trajectory-ids';
import type { LightId } from './ascent-director';
import { skyPosition } from '$lib/physics/ephemeris';

const mod = (a: number, n: number): number => ((a % n) + n) % n;

export interface SunPosition {
  /** Degrees above the horizon (negative below). */
  elevDeg: number;
  /** Compass bearing of the Sun, degrees clockwise from north. */
  azDeg: number;
}

/**
 * Sun position at a pad. `lonDeg` east positive, as in the launch-site data
 * (Cape Canaveral is -80.6).
 */
export function sunAt(utcMs: number, latDeg: number, lonDeg: number): SunPosition {
  // the kernel's Sun (audit K4): the sky view's and AR's, not a second NOAA series
  const s = skyPosition('sun', new Date(utcMs), latDeg, lonDeg);
  return { elevDeg: s.altitudeDeg, azDeg: s.azimuthDeg };
}

/** The scene's light pick for a real sun elevation (rule in the file header). */
export function lightFromSunElevation(elevDeg: number): LightId {
  if (elevDeg < -6) return 'night';
  if (elevDeg < 6) return 'dusk';
  if (elevDeg <= 15) return 'golden';
  return 'midday';
}

/**
 * Compass bearing to the scene azimuth the conditions rig uses (0 = +x downrange, 90 = +z, the
 * camera side). Downrange is taken as due east, which is where most launches go; the
 * profile data holds no launch azimuth.
 */
export function compassToSceneAz(compassDeg: number): number {
  return mod(compassDeg - 90, 360);
}

/** A launch instant with its pad, as the director takes it. */
export interface LaunchInstant {
  utcMs: number;
  latDeg: number;
  lonDeg: number;
}

export interface LaunchEntryLike {
  orrery_mission_ref?: string | null;
  orrery_launcher_ref?: string | null;
  orrery_launch_site_ref?: string | null;
  net?: string;
  net_precision?: string;
}

const hasTimeOfDay = (e: LaunchEntryLike): boolean =>
  e.net_precision === 'minute' || e.net_precision === 'second';

/**
 * The launches-dataset entry (static/data/launches-historic/*.json) that is this mission's
 * real launch, or null. Matches, in order:
 *   1. `orrery_mission_ref` equal to the mission id;
 *   2. when no entry names the mission (the Shuttle's "OV-104 IUS deploy" rows do not): the
 *      single entry on the mission's departure date (UTC) flown by the mission's launcher.
 * Only an entry with a time of day (minute or second precision) counts: a date-only mission,
 * a mission with no entry or a Plan flight has no real time, and the light is then seeded
 * rather than invented.
 */
export function findLaunchEntry<E extends LaunchEntryLike>(
  entries: Iterable<E>,
  q: { missionId?: string; departureDate?: string; launcherId?: string },
  /** true: match the entry whatever its time precision (the pad name does not need a time). */
  anyPrecision = false,
): E | null {
  if (!q.missionId || q.missionId.startsWith('plan-')) return null;
  const all = [...entries];
  const own = flightOf(q.missionId);
  const byRef = all.find((e) => e.orrery_mission_ref === own);
  if (byRef) return anyPrecision || hasTimeOfDay(byRef) ? byRef : null;
  if (!q.departureDate || !q.launcherId) return null;
  const same = all.filter(
    (e) =>
      e.orrery_launcher_ref === q.launcherId &&
      !e.orrery_mission_ref &&
      (anyPrecision || hasTimeOfDay(e)) &&
      (e.net ?? '').slice(0, 10) === q.departureDate,
  );
  return same.length === 1 ? same[0] : null;
}

/** The real launch instant (ms, UTC) of a mission, or null. See {@link findLaunchEntry}. */
export function launchUtcMsFor(
  entries: Iterable<LaunchEntryLike>,
  missionId: string | undefined,
  extra: { departureDate?: string; launcherId?: string } = {},
): number | null {
  const e = findLaunchEntry(entries, { missionId, ...extra });
  const ms = e ? Date.parse(e.net ?? '') : NaN;
  return Number.isFinite(ms) ? ms : null;
}
