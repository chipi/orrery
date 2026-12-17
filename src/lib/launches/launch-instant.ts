/**
 * The real launch instant and pad of a mission (G3): the launch's lighting takes the Sun at the
 * pad at the actual launch time, and the launch dossier names that pad. Reads the launches
 * dataset (launches-historic/<decade>) for the mission's entry (time of day, launch-site ref)
 * and the fleet launch-site entry for the pad's name and coordinates.
 *
 * Pad priority, for the sun and for the displayed name alike: the mission's own launch-site
 * fleet ref, else the launches entry's launch-site ref, else the launch profile's site. Time:
 * null when there is no time of day (a Plan flight, a date-only mission): the light is seeded.
 */

import { findLaunchEntry, type LaunchEntryLike, type LaunchInstant } from '$lib/orbital/launch-sun';
import { padSiteFromProfileName, resolvePadSpec, type PadSpec } from './pad-family';

const DECADES: [number, number, string][] = [
  [1957, 1969, '1957-1969'],
  [1970, 1979, '1970-1979'],
  [1980, 1989, '1980-1989'],
  [1990, 1999, '1990-1999'],
  [2000, 2009, '2000-2009'],
  [2010, 2019, '2010-2019'],
  [2020, 2026, '2020-2026'],
];

export interface LaunchInstantQuery {
  missionId?: string;
  /** The mission's `departure_date` (YYYY-MM-DD). */
  departureDate?: string;
  launcherId?: string;
  /** A launch-site fleet ref of the mission, when it has one. */
  launchSiteRef?: string;
}

export interface LaunchPad {
  /** The fleet launch-site id, when the pad resolved to one (picks the pad model). */
  id?: string;
  /** The displayed site name (the fleet launch-site entry's, else the profile's). */
  name?: string;
  lat: number;
  lon: number;
}

export interface LaunchContext {
  instant: LaunchInstant | null;
  /** The launch's UTC instant (ms) when the entry is timed to the minute, with or without a pad:
   *  the CAPCOM wall's clock needs the time, not the place. */
  utcMs: number | null;
  pad: LaunchPad | null;
  /** The pad model for the launch site at the launch year; null keeps the generic tower. */
  padSpec: PadSpec | null;
}

/**
 * Where the ascent is drawn and integrated: the launch profile's site, unless the flight's resolved
 * pad is elsewhere (more than 0.6 deg away, the launch-ground match radius). A flagship profile
 * carries its vehicle's usual site (Falcon 9: SLC-40), so DART and SPHEREx, both from Vandenberg
 * SLC-4E, were drawn at the Cape until 2026-11-28.
 */
export function launchSiteForPad<S extends { lat: number; lon: number; name?: string }>(
  profileSite: S | undefined,
  pad: LaunchPad | null | undefined,
): S | { lat: number; lon: number; name?: string } | undefined {
  if (!pad) return profileSite;
  if (
    profileSite &&
    Math.abs(pad.lat - profileSite.lat) <= 0.6 &&
    Math.abs(pad.lon - profileSite.lon) <= 0.6
  )
    return profileSite;
  return { lat: pad.lat, lon: pad.lon, ...(pad.name ? { name: pad.name } : {}) };
}

async function fetchJson<T>(fetchFn: typeof fetch, url: string): Promise<T | null> {
  try {
    const res = await fetchFn(url);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

async function fleetPad(
  fetchFn: typeof fetch,
  base: string,
  siteRef: string | null | undefined,
): Promise<LaunchPad | null> {
  if (!siteRef) return null;
  const j = await fetchJson<{ name?: string; lat?: number; lon?: number }>(
    fetchFn,
    `${base}/data/fleet/launch-site/${siteRef}.json`,
  );
  return j && typeof j.lat === 'number' && typeof j.lon === 'number'
    ? { id: siteRef, name: j.name, lat: j.lat, lon: j.lon }
    : null;
}

/**
 * The pad and the launch instant of a mission. `profileSite` (the launch profile's site) is the
 * last resort for the pad and the only pad of a Plan flight.
 */
export async function resolveLaunchContext(
  q: LaunchInstantQuery,
  profileSite: { lat: number; lon: number; name?: string } | undefined,
  fetchFn: typeof fetch = fetch,
  base = '',
): Promise<LaunchContext> {
  const hint = padSiteFromProfileName(profileSite?.name);
  const fallback: LaunchPad | null = profileSite
    ? { ...profileSite, ...(hint ? { id: hint } : {}) }
    : null;
  if (!q.missionId || q.missionId.startsWith('plan-'))
    return {
      instant: null,
      utcMs: null,
      pad: fallback,
      padSpec: resolvePadSpec(fallback?.id, null),
    };

  const year = q.departureDate ? Number(q.departureDate.slice(0, 4)) : NaN;
  const files = Number.isFinite(year)
    ? DECADES.filter(([a, b]) => year >= a && year <= b)
    : DECADES;
  let entry: LaunchEntryLike | null = null;
  for (const [, , name] of files) {
    const j = await fetchJson<{ entries?: Record<string, LaunchEntryLike> }>(
      fetchFn,
      `${base}/data/launches-historic/${name}.json`,
    );
    if (!j?.entries) continue;
    entry = findLaunchEntry(Object.values(j.entries), q, true);
    if (entry) break;
  }
  const pad =
    (await fleetPad(fetchFn, base, q.launchSiteRef)) ??
    (await fleetPad(fetchFn, base, entry?.orrery_launch_site_ref)) ??
    fallback;
  const hasTime = entry && (entry.net_precision === 'minute' || entry.net_precision === 'second');
  const utcMs = hasTime ? Date.parse(entry?.net ?? '') : NaN;
  const padYear = Number.isFinite(utcMs)
    ? new Date(utcMs).getUTCFullYear()
    : Number.isFinite(year)
      ? year
      : null;
  return {
    instant: pad && Number.isFinite(utcMs) ? { utcMs, latDeg: pad.lat, lonDeg: pad.lon } : null,
    utcMs: Number.isFinite(utcMs) ? utcMs : null,
    pad,
    padSpec: resolvePadSpec(pad?.id, padYear),
  };
}

/** The launch instant, or null. See {@link resolveLaunchContext}. */
export async function resolveLaunchInstant(
  q: LaunchInstantQuery,
  profileSite: { lat: number; lon: number } | undefined,
  fetchFn: typeof fetch = fetch,
  base = '',
): Promise<LaunchInstant | null> {
  return (await resolveLaunchContext(q, profileSite, fetchFn, base)).instant;
}
