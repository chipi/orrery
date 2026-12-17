import { get, type FetchLike } from './core';
import type {
  Destination,
  EventText,
  Mission,
  MissionIndex,
  StoredFlightEvent,
} from '$types/mission';
import { missionEventViews } from './mission-events';
import { mergeCrew } from './crew';

export async function getMissionIndex(fetchFn: FetchLike = fetch): Promise<MissionIndex[]> {
  return get<MissionIndex[]>('missions/index.json', fetchFn);
}

export async function getMission(
  id: string,
  dest: string,
  locale = 'en-US',
  fetchFn: FetchLike = fetch,
): Promise<Mission | null> {
  const destLower = dest.toLowerCase();
  try {
    const baseRecord = await get<Mission>(`missions/${destLower}/${id}.json`, fetchFn);
    const overlay = await get<Partial<Mission>>(
      `i18n/${locale}/missions/${destLower}/${id}.json`,
      fetchFn,
    ).catch(() => ({}) as Partial<Mission>);
    const merged: Mission = { ...baseRecord, ...overlay };
    merged.crew = mergeCrew(baseRecord.crew, (overlay as { crew?: unknown }).crew);
    if (!merged.crew) delete merged.crew;

    // ADR-107: the base record holds the one event list, each locale's overlay its text keyed by
    // id. A locale falls back to the English for an event it has no text for (fetched once more).
    const stored = baseRecord.flight?.events as unknown as StoredFlightEvent[] | undefined;
    if (Array.isArray(stored)) {
      const text = (overlay as { events?: Record<string, EventText> }).events;
      const enText =
        locale === 'en-US'
          ? text
          : (
              await get<{ events?: Record<string, EventText> }>(
                `i18n/en-US/missions/${destLower}/${id}.json`,
                fetchFn,
              ).catch(() => ({}) as { events?: Record<string, EventText> })
            ).events;
      const views = missionEventViews(stored, text, enText);
      merged.events = views.events;
      merged.flight = { ...baseRecord.flight, events: views.flight };
    }
    // The overlay carries the upper-stage line (/fly injection beat, FLIGHT tab) at the top
    // level; the structural record keeps it under flight.launch.
    const stage = (overlay as { vehicle_stage?: unknown }).vehicle_stage;
    if (typeof stage === 'string' && merged.flight?.launch) {
      merged.flight = { ...merged.flight, launch: { ...merged.flight.launch, vehicle_stage: stage } };
    }
    return merged;
  } catch {
    return null;
  }
}

export interface MissionFilter {
  dest?: Destination;
  status?: 'ACTIVE' | 'FLOWN' | 'PLANNED' | 'CANCELLED';
  agency?: string;
}

export async function filterMissions(filters: MissionFilter = {}): Promise<MissionIndex[]> {
  const all = await getMissionIndex();
  return all.filter(
    (m) =>
      (!filters.dest || m.dest === filters.dest) &&
      (!filters.status || m.status === filters.status) &&
      (!filters.agency || m.agency === filters.agency),
  );
}

/**
 * Returns every mission with its locale overlay merged. Used by the
 * /missions library to render cards with the editorial fields (name,
 * type, first) without having to round-trip per-card.
 *
 * Fetches in parallel — 36 missions × ~2 KB each = ~72 KB total, well
 * within reason for a one-shot library load. The cache then services
 * any subsequent `getMission(id, dest)` call instantly.
 */
export async function getMissionsForLibrary(locale = 'en-US'): Promise<Mission[]> {
  const index = await getMissionIndex();
  const missions = await Promise.all(
    index.map(async (entry) => {
      const merged = await getMission(entry.id, entry.dest, locale);
      // Fall back to the index entry if the per-mission file is missing
      // for some reason — better an under-decorated card than a crash.
      if (!merged) return { ...entry } as Mission;
      // `outcome` lives only in the index (the status filter's FAILED reads it).
      return entry.outcome ? { ...merged, outcome: entry.outcome } : merged;
    }),
  );
  return missions;
}
