import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { findLaunchEntry, type LaunchEntryLike } from '$lib/orbital/launch-sun';
import { resolveLauncher } from '$lib/physics/ascent/launch-profile-registry';
import type { FleetRef } from '$types/mission';

/**
 * Every flown mission resolves to its own launch, with a time of day, through the matcher /fly
 * lights the pad with (and the CAPCOM clock reads): the launcher /fly picks, then
 * `findLaunchEntry`. The entry must be within a day of the mission's `departure_date` (some files
 * carry the local date: Opportunity's 2003-07-07 launched 03:18 UTC on 07-08): until 2026-12-15
 * the fetcher linked launches by substring, and Voskhod 1, Soyuz 1, Soyuz 11 and Chang'e 4
 * resolved to other launches.
 */
const DATA = resolve(__dirname, '../../../static/data');

const entries: Array<LaunchEntryLike & { id: string }> = [];
let generatedAt = '';
for (const f of readdirSync(join(DATA, 'launches-historic')).filter((x) => x.endsWith('.json'))) {
  const j = JSON.parse(readFileSync(join(DATA, 'launches-historic', f), 'utf-8')) as {
    generated_at: string;
    entries: Record<string, LaunchEntryLike>;
  };
  generatedAt = j.generated_at > generatedAt ? j.generated_at : generatedAt;
  for (const [id, e] of Object.entries(j.entries)) entries.push({ ...e, id });
}

interface MissionFile {
  id: string;
  status?: string;
  departure_date?: string;
  vehicle?: string;
  fleet_refs?: FleetRef[];
}
const missions: MissionFile[] = [];
for (const dir of readdirSync(join(DATA, 'missions'), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  for (const f of readdirSync(join(DATA, 'missions', dir.name)).filter((x) => x.endsWith('.json')))
    missions.push(JSON.parse(readFileSync(join(DATA, 'missions', dir.name, f), 'utf-8')));
}

const DAY_MS = 86_400_000;
/** The launch's UTC date is within a day of the mission's date (local dates differ from UTC). */
const onDate = (net: string | undefined, date: string | undefined): boolean => {
  const t = Date.parse(net ?? '');
  const d = Date.parse(`${date}T00:00:00Z`);
  return t >= d - DAY_MS && t < d + 2 * DAY_MS;
};

/** Not flown, or flown after the launches dataset was generated: no launch to find. */
const noLaunchYet = (m: MissionFile): boolean =>
  m.status === 'PLANNED' ||
  m.status === 'CANCELLED' ||
  (m.departure_date ?? '') > generatedAt.slice(0, 10);

function resolveFor(m: MissionFile) {
  const launcher = resolveLauncher(m.fleet_refs, m.vehicle);
  return findLaunchEntry(entries, {
    missionId: m.id,
    departureDate: /^\d{4}-\d{2}-\d{2}$/.test(m.departure_date ?? '')
      ? m.departure_date
      : undefined,
    launcherId: launcher?.id,
  }) as (LaunchEntryLike & { id: string }) | null;
}

describe('every flown mission resolves to its own timed launch', () => {
  it('reads the missions and the launches', () => {
    expect(missions.length).toBeGreaterThanOrEqual(175);
    expect(entries.length).toBeGreaterThan(7000);
  });
  for (const m of missions.filter((x) => !noLaunchYet(x))) {
    it(`${m.id} (${m.departure_date})`, () => {
      const e = resolveFor(m);
      expect(e?.id ?? null, 'no timed launch found').not.toBeNull();
      expect(onDate(e?.net, m.departure_date), `${e?.id} is not on ${m.departure_date}`).toBe(true);
    });
  }
});

describe('launch → mission links', () => {
  const byMission = new Map(missions.map((m) => [m.id, m]));
  const linked = entries.filter((e) => e.orrery_mission_ref);
  it('each mission is linked from one launch at most', () => {
    const seen = new Map<string, string[]>();
    for (const e of linked)
      seen.set(e.orrery_mission_ref!, [...(seen.get(e.orrery_mission_ref!) ?? []), e.id]);
    expect([...seen].filter(([, ids]) => ids.length > 1)).toEqual([]);
  });
  it('each link points at a launch on the mission’s departure date', () => {
    const wrong = linked
      .filter((e) => byMission.has(e.orrery_mission_ref!))
      .filter((e) => !onDate(e.net, byMission.get(e.orrery_mission_ref!)!.departure_date))
      .map((e) => `${e.orrery_mission_ref} -> ${e.id}`);
    expect(wrong).toEqual([]);
  });
});
