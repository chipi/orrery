/**
 * /fly paths from JPL Horizons: each craft's reconstructed heliocentric position (ecliptic J2000,
 * x = X, z = Y, y = Z, AU), written to static/data/fly-trajectories/<id>.json.
 *
 * The labelled waypoints (launch, flybys, arrival) keep the dates and labels of the mission's
 * flight events, already in the file; each becomes the craft's Horizons position that day, or the
 * body's JPL position when Horizons does not cover the date yet (launch, a few hours before the
 * first tracked state). Between them: a sample every 1-10 days (about 1,500 a path), daily within
 * 15 days of each event, so a flyby turn is drawn as flown. Sun missions end at their first
 * perihelion, measured, unless RUN_ON_TO carries them on.
 *
 *   npx tsx scripts/fly/horizons-fly-paths.ts [id…]
 *
 * Raw replies: scripts/data/horizons/raw/fly/<id>.txt.
 * Craft Horizons does not carry (Mariner 10, Giotto, Vega 1 and 2, Hayabusa's outbound leg)
 * stay computed: scripts/generate-fly-trajectory.ts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { bodyPosition } from '../../src/lib/physics/ephemeris/bodies';
import { labelToPlanetId } from '../../src/lib/fly-mission-apply';
import { dateToSimDay } from '../../src/lib/sim-day';
import { loadHorizonsOrbitsFromDisk } from '../../src/lib/physics/ephemeris/horizons-orbits-disk';
import { JD_UNIX_EPOCH } from '../../src/lib/physics/util/constants';

loadHorizonsOrbitsFromDisk();

/** Horizons spacecraft IDs, checked against each target's name (2026-12-04). */
export const FLY_HORIZONS_IDS: Record<string, string> = {
  'voyager-1': '-31',
  'voyager-2': '-32',
  'pioneer-10': '-23',
  'pioneer-11': '-24',
  galileo: '-77',
  cassini: '-82',
  ulysses: '-55',
  'new-horizons': '-98',
  rosetta: '-226',
  dawn: '-203',
  juno: '-61',
  hayabusa2: '-37',
  bepicolombo: '-121',
  juice: '-28',
  messenger: '-236',
  'osiris-rex': '-64',
  hera: '-91',
  lucy: '-49',
  'europa-clipper': '-159',
  'psyche-mission': '-255',
  'near-shoemaker': '-93',
  'parker-solar-probe': '-96',
  'solar-orbiter': '-144',
};

/** Paths that run on past the catalogue arrival to a later hero beat (flight-beats.ts): Pioneer 11
 *  past Saturn's closest approach (16:31 UT on its arrival day), Voyager 1 past its last beat
 *  (one light-day, 2026-11-18), Voyager 2
 *  to the heliopause (2018-11-05), Ulysses over the Sun's poles to comet Hyakutake's tail
 *  (1996-05-01). Galileo, Cassini and Juno run on in orbit to their last beat: Galileo's plunge
 *  (2003-09-21), Cassini's (2017-09-15), Juno's Io pass (2024-02-03); Rosetta at 67P to its
 *  descent onto the comet (2016-09-30), Dawn through Ceres' capture (2015-03-06), New Horizons past
 *  Arrokoth (2019-01-01). Parker and Solar Orbiter, Sun missions that once ended at their first
 *  perihelion, run on to their last event: Parker's 22nd perihelion (2024-12-24), Solar Orbiter's
 *  first polar imaging (2026-02-18). */
const RUN_ON_TO: Record<string, string> = {
  'parker-solar-probe': '2024-12-26',
  'solar-orbiter': '2026-02-20',
  cassini: '2017-09-17',
  dawn: '2015-03-12',
  galileo: '2003-09-23',
  juno: '2024-02-06',
  'new-horizons': '2019-01-25',
  rosetta: '2016-10-02',
  'pioneer-11': '1979-10-01',
  'voyager-1': '2026-12-20',
  'voyager-2': '2018-12-05',
  ulysses: '1996-06-01',
};

const OUT = 'static/data/fly-trajectories';
const RAW = 'scripts/data/horizons/raw/fly';
const TARGET_POINTS = 1500;
const EVENT_WINDOW_DAYS = 15;

interface Waypoint {
  date: string;
  label?: string;
  x: number;
  y: number;
  z: number;
}
interface PathFile {
  id: string;
  waypoints: Waypoint[];
  ends_at_perihelion_au?: number;
  runs_on_to?: string;
  [k: string]: unknown;
}

async function horizons(q: Record<string, string>): Promise<string> {
  const u = new URL('https://ssd.jpl.nasa.gov/api/horizons.api');
  const base = {
    format: 'text',
    EPHEM_TYPE: 'VECTORS',
    CENTER: "'500@10'",
    REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'J2000',
    OUT_UNITS: 'AU-D',
    VEC_TABLE: '1',
    CSV_FORMAT: 'YES',
  };
  for (const [k, v] of Object.entries({ ...base, ...q })) u.searchParams.set(k, v);
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u);
    if (r.ok) return r.text();
    await new Promise((res) => setTimeout(res, 2000 * (k + 1)));
  }
  throw new Error(`Horizons failed: ${q.COMMAND}`);
}

const isoOfJd = (jd: number) =>
  new Date((jd - JD_UNIX_EPOCH) * 86_400_000).toISOString().slice(0, 10);
/** JD of a waypoint date: a day (00:00 UTC) or an hour ("1980-11-12T23:46Z", an encounter's time). */
const jdOfIso = (iso: string) =>
  Date.parse(iso.length > 10 ? iso : `${iso}T00:00:00Z`) / 86_400_000 + JD_UNIX_EPOCH;
/** The day an event falls on, for the daily grid. */
const dayOf = (iso: string) => jdOfIso(iso.slice(0, 10));
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;

/** The craft's daily positions over [first, last] JD (00:00), clipped to Horizons' coverage. */
async function craftDaily(cmd: string, first: number, last: number, raw: string[]) {
  const mon = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC';
  const jdOf = (m: RegExpMatchArray) =>
    Date.UTC(+m[1], mon.indexOf(m[2]!) / 3, +m[3], +m[4], +m[5]) / 86_400_000 + JD_UNIX_EPOCH;
  let from = first;
  let to = last;
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = await horizons({
      COMMAND: `'${cmd}'`,
      START_TIME: `'JD ${from}'`,
      STOP_TIME: `'JD ${to}'`,
      STEP_SIZE: "'1 d'",
    });
    const before = text.match(/prior to A\.D\. (\d{4})-([A-Z]{3})-(\d{2}) (\d{2}):(\d{2})/);
    const after = text.match(/after A\.D\. (\d{4})-([A-Z]{3})-(\d{2}) (\d{2}):(\d{2})/);
    if (before) {
      from = Math.ceil(jdOf(before) - 0.5) + 0.5;
      continue;
    }
    if (after) {
      to = Math.floor(jdOf(after) - 0.5) + 0.5;
      continue;
    }
    const body = text.split('$$SOE')[1]?.split('$$EOE')[0];
    if (!body) throw new Error(`no table for ${cmd}: ${text.slice(0, 600)}`);
    raw.push(text);
    const out = new Map<number, Waypoint>();
    for (const line of body.trim().split('\n')) {
      const c = line.split(',').map((x) => x.trim());
      const jd = Math.round(+c[0]! * 2) / 2;
      out.set(jd, { date: isoOfJd(jd), x: r5(+c[2]!), y: r5(+c[4]!), z: r5(+c[3]!) });
    }
    return out;
  }
  throw new Error(`${cmd}: coverage not resolved`);
}

function bodyWaypoint(id: string, date: string, label: string): Waypoint {
  const p = bodyPosition(id, dateToSimDay(date)!);
  return { date, label, x: r5(p.x), y: r5(p.z), z: r5(p.y) };
}

async function build(id: string, cmd: string): Promise<void> {
  const flyPath = `${OUT}/${id}.json`;
  const explorePath = `static/data/trajectories/${id}.json`;
  // Read, not exists-then-read: the file can change between the check and the read.
  let text: string;
  try {
    text = readFileSync(flyPath, 'utf8');
  } catch {
    text = readFileSync(explorePath, 'utf8');
  }
  const src: PathFile = JSON.parse(text);
  const events = src.waypoints
    // Encounters only: /explore's milestone labels ("Past Pluto orbit") name a body it never met.
    .filter(
      (w) =>
        w.label &&
        !/\b(past|cross(es|ing)?|beyond|leav)/i.test(w.label) &&
        labelToPlanetId(w.label),
    )
    .map((w) => ({ date: w.date, label: w.label! }));
  if (events.length < 1) throw new Error(`${id}: no labelled events`);
  const start = dayOf(src.waypoints[0]!.date);
  // A Sun mission searches a few days on for its first perihelion.
  const end = Math.max(
    dayOf(src.waypoints[src.waypoints.length - 1]!.date) + (src.ends_at_perihelion_au ? 5 : 0),
    RUN_ON_TO[id] ? dayOf(RUN_ON_TO[id]) : 0,
  );
  const step = Math.min(10, Math.max(1, Math.round((end - start) / TARGET_POINTS)));
  const days = new Set<number>();
  for (let jd = start; jd <= end; jd += step) days.add(jd);
  days.add(end);
  for (const e of events) {
    const c = dayOf(e.date);
    for (let d = -EVENT_WINDOW_DAYS; d <= EVENT_WINDOW_DAYS; d++)
      if (c + d >= start && c + d <= end) days.add(c + d);
  }
  const jds = [...days].sort((a, b) => a - b);
  const raw: string[] = [];
  const daily = await craftDaily(cmd, start, end, raw);
  const craft = new Map([...daily].filter(([jd]) => days.has(jd)));
  if (craft.size < 20) throw new Error(`${id}: Horizons covers only ${craft.size} of the dates`);

  // An encounter timed to the hour gets the craft's position at that hour (Voyager 1 passed
  // Saturn at 23:46 UT: the day's 00:00 state is 0.03 AU short).
  const timed = events.filter((e) => e.date.length > 10);
  const atHour = new Map<string, Waypoint>();
  if (timed.length) {
    const text = await horizons({
      COMMAND: `'${cmd}'`,
      TLIST: timed.map((e) => `'${jdOfIso(e.date)}'`).join(' '),
      TLIST_TYPE: 'JD',
    });
    raw.push(text);
    const body = text.split('$SOE')[1]?.split('$EOE')[0];
    if (body) {
      body
        .trim()
        .split('\n')
        .forEach((line) => {
          const c = line.split(',').map((x) => x.trim());
          const e = timed.find((t) => Math.abs(jdOfIso(t.date) - +c[0]!) < 1e-3);
          if (e) atHour.set(e.date, { date: e.date, x: r5(+c[2]!), y: r5(+c[4]!), z: r5(+c[3]!) });
        });
    }
  }
  const eventByDay = new Map(events.map((e) => [dayOf(e.date), e]));
  const waypoints: Waypoint[] = [];
  for (const jd of jds) {
    const e = eventByDay.get(jd);
    const c = craft.get(jd);
    if (!e) {
      if (c) waypoints.push(c);
      continue;
    }
    const isLaunch = /^launch/i.test(e.label);
    const exact = atHour.get(e.date);
    if (exact) {
      if (c) waypoints.push(c);
      waypoints.push({ ...exact, label: e.label });
    } else if (c && !isLaunch) waypoints.push({ ...c, label: e.label });
    else waypoints.push(bodyWaypoint(labelToPlanetId(e.label)!, e.date.slice(0, 10), e.label));
  }

  const out: PathFile = {
    id,
    source: 'jpl-horizons',
    _doc: `JPL Horizons (target ${cmd}): the craft's heliocentric ecliptic J2000 position (reconstructed from tracking up to the fetch date, the planned trajectory after it), x = X, z = Y, y = Z (AU), every ${step} day${step > 1 ? 's' : ''} and daily within ${EVENT_WINDOW_DAYS} days of each event. Labelled waypoints keep the mission's flight-event dates; launch (and any event before Horizons covers the craft) is the body's JPL position. Built by scripts/fly/horizons-fly-paths.ts.`,
    waypoints,
  };
  if (RUN_ON_TO[id]) out.runs_on_to = RUN_ON_TO[id];
  else if (src.ends_at_perihelion_au) {
    // Sun missions without a run-on date: end at the first measured perihelion.
    let k = 0;
    const r = (w: Waypoint) => Math.hypot(w.x, w.z, w.y);
    while (k < waypoints.length - 1 && r(waypoints[k + 1]!) >= r(waypoints[k]!)) k++;
    while (k < waypoints.length - 1 && r(waypoints[k + 1]!) < r(waypoints[k]!)) k++;
    out.waypoints = waypoints.slice(0, k + 1);
    const last = out.waypoints[out.waypoints.length - 1]!;
    out.ends_at_perihelion_au = +Math.hypot(last.x, last.z).toFixed(4);
  }
  mkdirSync(RAW, { recursive: true });
  writeFileSync(`${RAW}/${id}.txt`, raw.join('\n'));
  writeFileSync(flyPath, JSON.stringify(out, null, 1) + '\n');
  const labelled = out.waypoints.filter((w) => w.label).length;
  console.log(
    `${id}: ${out.waypoints.length} points, step ${step} d, ${labelled}/${events.length} events, ${craft.size} Horizons states`,
  );
}

const only = process.argv.slice(2);
for (const [id, cmd] of Object.entries(FLY_HORIZONS_IDS)) {
  if (only.length && !only.includes(id)) continue;
  await build(id, cmd);
}
