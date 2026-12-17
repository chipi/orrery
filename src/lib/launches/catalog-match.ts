/**
 * The launch → mission name heuristic of `scripts/fetch-launches.ts` (PRD-020 M17), for launches
 * no curation `mission_refs` entry links. A launch matches a catalogue mission when the mission id
 * (lowercase alphanumeric) is a substring of the launch's name + mission name AND the launch's
 * UTC date is the mission's `departure_date`. Exact: a day's tolerance would give Vostok 4's
 * launch (1962-08-12) to vostok-3 (08-11) again. A mission dated in local time (Opportunity,
 * 2003-07-07, launched 03:18 UTC on 07-08) gets a curation `mission_refs` link instead.
 *
 * The date is required because rocket names contain mission ids: on the year alone, until
 * 2026-12-15, "Voskhod 11A57" linked three Zenit-4 launches to voskhod-1, "Soyuz 11A511" Kosmos
 * launches to soyuz-1 and soyuz-11, "Vostok-3A" Vostok 4's launch to vostok-3, and "Chang'e-4
 * relay" Queqiao to change4. A mission without a `departure_date` keeps the year rule.
 */

export interface CatalogMission {
  id: string;
  year: number;
  /** YYYY-MM-DD, from the mission file. */
  departureDate?: string;
}

const normalise = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function findCatalogMatch(
  entry: { net: string; name: string; mission_name?: string },
  catalogue: readonly CatalogMission[],
): string | null {
  const t = Date.parse(entry.net);
  const year = new Date(t).getUTCFullYear();
  const haystack = normalise(`${entry.name} ${entry.mission_name ?? ''}`);
  for (const m of catalogue) {
    const id = normalise(m.id);
    if (id.length < 4 || !haystack.includes(id)) continue;
    if (m.departureDate ? entry.net.slice(0, 10) === m.departureDate : m.year === year) return m.id;
  }
  return null;
}
