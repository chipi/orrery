/**
 * `npm run data:sheet`: every mission, its launch and its events as flat tables, for checking the
 * catalogue by eye (operator, 2026-12-15). Read-only and generated: the per-mission JSON stays the
 * source of truth, and a check that matters becomes a validate-data rule.
 *
 * Writes (gitignored) `data-sheet/`:
 *   missions.csv  one row per mission: status, dates, the launch /fly resolves, event counts
 *   events.csv    one row per event of either layer: the locale overlay (`i18n-src/en-US`, what
 *                 /fly shows first) and the mission file's `flight.events`, each named, with the
 *                 number the merged list gives it, its MET and its UTC from the launch instant
 *   links.csv     the mission's cited links
 *   index.html    the same three tables, filterable, in one file
 *   mission-sheet.md  one section per mission (launch, then its events in MET order), for reading
 *                 or attaching where HTML does not go
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findLaunchEntry, type LaunchEntryLike } from '../src/lib/orbital/launch-sun.js';
import { resolveLauncher } from '../src/lib/physics/ascent/launch-profile-registry.js';
import { mergeFlightEvents } from '../src/lib/mission-event-merge.js';
import type { FleetRef, FlightTimelineEvent, MissionEvent } from '../src/types/mission.js';

const DATA = 'static/data';
const OUT = 'data-sheet';

type Entry = LaunchEntryLike & {
  id: string;
  net_precision?: string;
  provenance_chain?: Array<{ source: string; source_url?: string }>;
};

const entries: Entry[] = [];
for (const f of readdirSync(join(DATA, 'launches-historic')).filter((x) => x.endsWith('.json'))) {
  const j = JSON.parse(readFileSync(join(DATA, 'launches-historic', f), 'utf8')) as {
    entries: Record<string, Entry>;
  };
  for (const [id, e] of Object.entries(j.entries)) entries.push({ ...e, id });
}

interface Mission {
  id: string;
  agency?: string;
  dest: string;
  status: string;
  year: number;
  departure_date?: string;
  arrival_date?: string;
  vehicle?: string;
  data_quality?: string;
  flight_data_quality?: string;
  fleet_refs?: FleetRef[];
  links?: Array<{ l: string; u: string; t?: string }>;
  flight?: { events?: FlightTimelineEvent[]; launch?: { source?: string } };
}

const csvCell = (v: unknown): string => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: Array<Record<string, unknown>>): string => {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  return (
    [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n'
  );
};

/** MET in days as "D d hh:mm:ss" (days, then the clock). */
function metClock(days: number): string {
  const s = Math.round(days * 86_400);
  const d = Math.floor(s / 86_400);
  const hh = Math.floor((s % 86_400) / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d}d ${p(hh)}:${p(mm)}:${p(ss)}`;
}

const missionRows: Array<Record<string, unknown>> = [];
const eventRows: Array<Record<string, unknown>> = [];
const linkRows: Array<Record<string, unknown>> = [];

const dests = readdirSync(join(DATA, 'missions'), { withFileTypes: true }).filter((d) =>
  d.isDirectory(),
);
for (const dir of dests) {
  for (const f of readdirSync(join(DATA, 'missions', dir.name)).filter((x) =>
    x.endsWith('.json'),
  )) {
    const m = JSON.parse(readFileSync(join(DATA, 'missions', dir.name, f), 'utf8')) as Mission;
    const overlayPath = join('i18n-src', 'en-US', 'missions', dir.name, f);
    const overlay: { events?: MissionEvent[] } = existsSync(overlayPath)
      ? JSON.parse(readFileSync(overlayPath, 'utf8'))
      : {};
    const launcher = resolveLauncher(m.fleet_refs, m.vehicle);
    const launch = findLaunchEntry(entries, {
      missionId: m.id,
      departureDate: /^\d{4}-\d{2}-\d{2}$/.test(m.departure_date ?? '')
        ? m.departure_date
        : undefined,
      launcherId: launcher?.id,
    }) as Entry | null;
    const t0 = launch?.net ? Date.parse(launch.net) : NaN;
    const prov = launch?.provenance_chain?.[0];

    const overlayEvents = overlay.events ?? [];
    const flightEvents = m.flight?.events ?? [];
    missionRows.push({
      mission: m.id,
      dest: m.dest,
      status: m.status,
      agency: m.agency ?? '',
      year: m.year,
      departure_date: m.departure_date ?? '',
      arrival_date: m.arrival_date ?? '',
      vehicle: m.vehicle ?? '',
      launch_id: launch?.id ?? '',
      launch_utc: launch?.net ?? '',
      launch_precision: launch?.net_precision ?? '',
      launch_source: prov ? `${prov.source}${prov.source_url ? ` ${prov.source_url}` : ''}` : '',
      overlay_events: overlayEvents.length,
      flight_events: flightEvents.length,
      links: m.links?.length ?? 0,
      data_quality: m.data_quality ?? '',
      flight_data_quality: m.flight_data_quality ?? '',
    });

    const merged = mergeFlightEvents(overlayEvents, flightEvents);
    const numberOf = (met: number, label: string) =>
      merged.findIndex((e) => e.met === met && e.label === label) + 1 || '';
    const utc = (met: number) =>
      Number.isFinite(t0) ? new Date(t0 + met * 86_400_000).toISOString() : '';
    overlayEvents.forEach((e, i) =>
      eventRows.push({
        mission: m.id,
        dest: m.dest,
        status: m.status,
        layer: 'overlay',
        i,
        n: numberOf(e.met, e.label),
        met_days: e.met,
        met: metClock(e.met),
        utc: utc(e.met),
        type: e.type,
        label: e.label,
        text: e.note ?? '',
      }),
    );
    flightEvents.forEach((e, i) =>
      eventRows.push({
        mission: m.id,
        dest: m.dest,
        status: m.status,
        layer: 'flight',
        i,
        n: e.label ? numberOf(e.met_days, e.label) : '',
        met_days: e.met_days,
        met: metClock(e.met_days),
        utc: utc(e.met_days),
        type: e.type,
        label: e.label ?? '',
        text: e.description ?? '',
      }),
    );
    for (const l of m.links ?? [])
      linkRows.push({ mission: m.id, tier: l.t ?? '', label: l.l, url: l.u });
  }
}

missionRows.sort((a, b) => String(a.mission).localeCompare(String(b.mission)));
eventRows.sort(
  (a, b) =>
    String(a.mission).localeCompare(String(b.mission)) || Number(a.met_days) - Number(b.met_days),
);

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'missions.csv'), csv(missionRows));
writeFileSync(join(OUT, 'events.csv'), csv(eventRows));
writeFileSync(join(OUT, 'links.csv'), csv(linkRows));

const template = readFileSync('scripts/data-sheet.template.html', 'utf8');
const DATA_MARK = /\/\*DATA\*\/\s*null/;
if (!DATA_MARK.test(template))
  throw new Error('data-sheet.template.html: the /*DATA*/ null marker is missing');
const data = JSON.stringify({
  generated: new Date().toISOString(),
  missions: missionRows,
  events: eventRows,
  links: linkRows,
}).replace(/</g, '\\u003c');
const page = template.replace(DATA_MARK, () => data);
writeFileSync(join(OUT, 'index.html'), page);

const mdCell = (v: unknown) =>
  String(v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, ' ');
const md: string[] = [
  '# Orrery mission sheet',
  '',
  `Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by \`npm run data:sheet\`. ` +
    `Read-only: fix data in its JSON file. ${missionRows.length} missions, ${eventRows.length} events. ` +
    'Events come from two layers: overlay (the editorial list /fly shows first, from i18n-src/en-US) ' +
    "and flight (the mission file's flight.events). n is the number the merged list gives an event; " +
    'UTC is the launch instant plus MET.',
];
for (const dest of [...new Set(missionRows.map((r) => String(r.dest)))].sort()) {
  md.push('', `## ${dest}`);
  for (const m of missionRows.filter((r) => r.dest === dest)) {
    md.push('', `### ${m.mission}`, '');
    md.push(
      `${m.status} · ${m.agency || '—'} · departure ${m.departure_date || '—'} · ${m.vehicle || '—'}`,
      '',
      m.launch_utc
        ? `Launch ${m.launch_utc} (${m.launch_precision}; ${m.launch_source || 'no source recorded'})`
        : 'Launch: no launch entry resolved',
    );
    const evs = eventRows.filter((e) => e.mission === m.mission);
    if (!evs.length) {
      md.push('', 'No events.');
      continue;
    }
    md.push('', '| n | MET | UTC | layer | type | label | text |', '|---|---|---|---|---|---|---|');
    for (const e of evs)
      md.push(
        `| ${e.n} | ${e.met} | ${String(e.utc).slice(0, 19).replace('T', ' ')} | ${e.layer} | ${e.type} | ${mdCell(e.label)} | ${mdCell(e.text)} |`,
      );
  }
}
writeFileSync(join(OUT, 'mission-sheet.md'), md.join('\n') + '\n');

const noLaunch = missionRows.filter(
  (r) => !r.launch_id && !['PLANNED', 'CANCELLED'].includes(String(r.status)),
);
console.log(
  `data-sheet/: ${missionRows.length} missions, ${eventRows.length} events, ${linkRows.length} links; ` +
    `flown without a resolved launch: ${noLaunch.length ? noLaunch.map((r) => r.mission).join(', ') : 'none'}`,
);
