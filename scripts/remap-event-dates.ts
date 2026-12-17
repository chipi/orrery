/**
 * remap-event-dates.ts — move flight events to their sourced dates, consistently everywhere.
 *
 * An event's MET (days after `departure_date`) lives in the base mission's `flight.events[].met_days`
 * and is repeated in its trajectory waypoints (`interplanetary_profile.waypoints_helio_au` anchors a
 * flyby at the same MET). The overlays carry no METs (ADR-107: they key text on the event id). This
 * sets each corrected event to `realDate − departure_date` and remaps the mission's whole time axis
 * piecewise-linearly between its events, so cruise waypoints keep their place between the flybys.
 * Refuses a change that reorders events.
 *
 *   npx tsx scripts/remap-event-dates.ts <fixes.json> [--write]
 *
 * fixes.json: [{ "mission": "mercury/messenger", "label": "Mercury #1 — gravity assist",
 *               "realDate": "2008-01-14", "source": { "l": "…", "u": "…" } }, …]
 * `label` is the event's en-US `title ?? label`; an `id` field names the event instead.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Fix {
  mission: string;
  id?: string;
  label?: string;
  realDate: string;
}
const ROOT = resolve(import.meta.dirname, '..');
const [fixesPath, ...rest] = process.argv.slice(2);
const write = rest.includes('--write');
const fixes = JSON.parse(readFileSync(fixesPath, 'utf8')) as Fix[];

const dayOf = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86400000;

const byMission = new Map<string, Fix[]>();
for (const f of fixes) byMission.set(f.mission, [...(byMission.get(f.mission) ?? []), f]);

let failed = 0;
for (const [mission, list] of byMission) {
  const path = resolve(ROOT, `static/data/missions/${mission}.json`);
  const m = JSON.parse(readFileSync(path, 'utf8'));
  const events: { id: string; met_days: number }[] = m.flight?.events ?? [];
  const text: Record<string, { label?: string; title?: string }> =
    JSON.parse(readFileSync(resolve(ROOT, `i18n-src/en-US/missions/${mission}.json`), 'utf8'))
      .events ?? {};
  const nameOf = (id: string) => text[id]?.title ?? text[id]?.label;
  const dep = dayOf(m.departure_date);
  const moves = new Map<number, number>();
  for (const f of list) {
    const e = events.find((x) => (f.id ? x.id === f.id : nameOf(x.id) === f.label));
    if (!e) {
      console.log(`✘ ${mission}: no event ${f.id ? `with id "${f.id}"` : `labelled "${f.label}"`}`);
      failed++;
      continue;
    }
    moves.set(e.met_days, Math.round(dayOf(f.realDate) - dep));
  }
  // Anchors: every event (moved or not), 0 → 0.
  const anchors = [
    [0, 0],
    ...events.map((e) => [e.met_days, moves.get(e.met_days) ?? e.met_days]),
  ].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < anchors.length; i++) {
    if (anchors[i][0] > anchors[i - 1][0] && anchors[i][1] <= anchors[i - 1][1]) {
      console.log(`✘ ${mission}: the move reorders events at MET ${anchors[i][0]}`);
      failed++;
    }
  }
  const remap = (t: number): number => {
    if (moves.has(t)) return moves.get(t) as number;
    for (let i = 1; i < anchors.length; i++) {
      const [a0, b0] = anchors[i - 1];
      const [a1, b1] = anchors[i];
      if (t <= a1 && a1 > a0)
        return Math.round((b0 + ((t - a0) / (a1 - a0)) * (b1 - b0)) * 1000) / 1000;
    }
    const [aL, bL] = anchors[anchors.length - 1];
    return t + (bL - aL);
  };
  const changes = [...moves].filter(([a, b]) => a !== b);
  console.log(`${mission}: ${changes.map(([a, b]) => `${a}→${b}`).join(', ') || 'no change'}`);
  for (const e of events) e.met_days = remap(e.met_days);
  const wp = m.flight?.interplanetary_profile?.waypoints_helio_au as number[][] | undefined;
  if (wp) for (const w of wp) w[0] = remap(w[0]);
  if (write) writeFileSync(path, JSON.stringify(m, null, 2) + '\n');
}
console.log(failed ? `remap-event-dates: ${failed} problem(s)` : 'remap-event-dates: ok');
process.exit(failed ? 1 : 0);
