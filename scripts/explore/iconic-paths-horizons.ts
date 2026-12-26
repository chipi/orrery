/**
 * iconic-paths-horizons.ts — rebuild /explore's iconic mission paths (static/data/trajectories/<id>.json)
 * from JPL Horizons, so each path lies where the craft really flew and each flyby sits on its planet.
 *
 * The first files were a hand-drawn layout: their radii were right but their longitudes were not
 * (Voyager 1's Jupiter waypoint at -10° against Jupiter's 127.5° on 1979-03-05), so with the planets
 * drawn on their real orbits the flyby marks floated far from the bodies.
 *
 * - A craft Horizons carries: heliocentric ecliptic J2000 vectors (AU), sampled evenly from its first
 *   to its last waypoint date (clamped to Horizons' coverage), plus every labelled waypoint at its
 *   own date. The old unlabelled points are dropped.
 * - A craft it does not (Giotto, Vega 1 and 2, Venera 13): each labelled waypoint is put on the body
 *   met that day (Earth, Venus, comet Halley, comet Grigg-Skjellerup, from Horizons), with points
 *   between them interpolated prograde in radius and longitude (a schematic leg, said in the file).
 *   A trailing current-position point with no label is kept as it was.
 * - Every labelled waypoint keeps its date, label and order, so the locale overlays
 *   (i18n-src/<loc>/trajectories/<id>.json, waypoints by index) are re-indexed, not retranslated.
 * - The raw Horizons replies are saved for provenance.
 *
 * Read-only network use: the public Horizons API, no key.
 *   npx tsx scripts/explore/iconic-paths-horizons.ts [--out-raw=<dir>] [<id>…]
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JD_UNIX_EPOCH } from '../../src/lib/physics/util/constants';

const ROOT = resolve(import.meta.dirname, '../..');
const DATA = resolve(ROOT, 'static/data/trajectories');
const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const SAMPLES = 300;
/** "Today" for the craft still flying (or coasting where Horizons predicts it). */
const TODAY = '2026-12-04';

const CRAFT: Record<string, string> = {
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
};
/** Labelled waypoint → the body met that day, for the craft Horizons does not carry. */
const ANCHORED = new Set(['giotto', 'vega-1', 'vega-2', 'venera-13']);
const bodyFor = (label: string): string | null => {
  const l = label.toLowerCase();
  if (l.includes('launch') || l.startsWith('earth') || l.includes('lunar-earth')) return '399';
  if (l.includes('mercury')) return '199';
  if (l.includes('venus')) return '299';
  if (l.includes('mars')) return '499';
  if (l.includes('jupiter')) return '599';
  if (l.includes('saturn') || l.includes('grand finale')) return '699';
  if (l.includes('uranus')) return '799';
  if (l.includes('neptune')) return '899';
  if (l.includes('halley')) return 'DES=1P;CAP<1987;NOFRAG';
  if (l.includes('grigg')) return 'DES=26P;CAP<1993;NOFRAG';
  return null;
};

interface Wp {
  date: string;
  label?: string;
  x: number;
  y: number;
  z: number;
}
type Vec = [number, number, number];

const args = process.argv.slice(2);
const rawDir = resolve(
  ROOT,
  args.find((a) => a.startsWith('--out-raw='))?.slice(10) ?? 'scripts/data/horizons/raw',
);
mkdirSync(rawDir, { recursive: true });
const only = args.filter((a) => !a.startsWith('--'));

const dayOf = (d: string) => (/^\d{4}-\d{2}$/.test(d) ? `${d}-15` : d);
const jdOf = (d: string) => Date.parse(`${dayOf(d)}T12:00:00Z`) / 86_400_000 + JD_UNIX_EPOCH;
const round = (v: number) => Math.round(v * 10_000) / 10_000;

async function horizons(params: Record<string, string>, rawName: string): Promise<string> {
  const q = new URLSearchParams({
    format: 'text',
    MAKE_EPHEM: 'YES',
    EPHEM_TYPE: 'VECTORS',
    CENTER: "'500@10'",
    REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'J2000',
    OUT_UNITS: 'AU-D',
    VEC_TABLE: '1',
    CSV_FORMAT: 'YES',
    OBJ_DATA: 'NO',
    ...params,
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${API}?${q}`);
    if (res.ok) {
      const text = await res.text();
      writeFileSync(resolve(rawDir, rawName), text);
      return text;
    }
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error(`Horizons failed: ${rawName}`);
}

/** The rows between $$SOE and $$EOE as [jd, x, y, z]. */
function rows(text: string): Array<[number, number, number, number]> {
  const a = text.indexOf('$$SOE');
  const b = text.indexOf('$$EOE');
  if (a < 0 || b < 0) return [];
  return text
    .slice(a + 5, b)
    .trim()
    .split('\n')
    .map((l) => l.split(',').map((s) => s.trim()))
    .map(
      (c) =>
        [Number(c[0]), Number(c[2]), Number(c[3]), Number(c[4])] as [
          number,
          number,
          number,
          number,
        ],
    );
}

/** Horizons' coverage message, as a calendar date: "No ephemeris for target … prior to A.D. 1977-SEP-05 …". */
function coverage(text: string): { before?: string; after?: string } {
  const m = /(prior to|after) A\.D\. (\d{4})-([A-Z]{3})-(\d{2})/.exec(text);
  if (!m) return {};
  const mon = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC'.indexOf(m[3]!) / 3 + 1;
  const d = `${m[2]}-${String(mon).padStart(2, '0')}-${m[4]}`;
  return m[1] === 'prior to' ? { before: d } : { after: d };
}
const shift = (d: string, days: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

async function span(cmd: string, start: string, stop: string, tag: string) {
  for (let i = 0; i < 4; i++) {
    const text = await horizons(
      {
        COMMAND: `'${cmd}'`,
        START_TIME: `'${start}'`,
        STOP_TIME: `'${stop}'`,
        STEP_SIZE: `'${SAMPLES}'`,
      },
      `${tag}-span.txt`,
    );
    const r = rows(text);
    if (r.length) return { rows: r, start, stop };
    const c = coverage(text);
    if (c.before) start = shift(c.before, 1);
    else if (c.after) stop = shift(c.after, -1);
    else throw new Error(`${tag}: no rows and no coverage message`);
  }
  throw new Error(`${tag}: coverage not resolved`);
}

async function at(cmd: string, dates: string[], tag: string): Promise<Map<string, Vec>> {
  const out = new Map<string, Vec>();
  if (!dates.length) return out;
  let list = [...dates];
  let r: Array<[number, number, number, number]> = [];
  for (let k = 0; k < 4 && list.length; k++) {
    const text = await horizons(
      {
        COMMAND: `'${cmd}'`,
        TLIST: list.map((d) => jdOf(d).toFixed(4)).join(' '),
        TLIST_TYPE: 'JD',
      },
      `${tag}-at.txt`,
    );
    r = rows(text);
    if (r.length) break;
    const c = coverage(text);
    if (c.before) list = list.filter((d) => d > c.before!);
    else if (c.after) list = list.filter((d) => d < c.after!);
    else break;
  }
  for (const d of dates) {
    const jd = jdOf(d);
    const hit = r.find((x) => Math.abs(x[0] - jd) < 0.01);
    if (hit) out.set(d, [hit[1], hit[2], hit[3]]);
  }
  return out;
}

/** Prograde interpolation between two heliocentric points: radius and z linear, longitude forward. */
function interp(a: Vec, b: Vec, t: number): Vec {
  const ra = Math.hypot(a[0], a[1]);
  const rb = Math.hypot(b[0], b[1]);
  const la = Math.atan2(a[1], a[0]);
  let lb = Math.atan2(b[1], b[0]);
  while (lb < la) lb += 2 * Math.PI;
  const r = ra + (rb - ra) * t;
  const l = la + (lb - la) * t;
  return [r * Math.cos(l), r * Math.sin(l), a[2] + (b[2] - a[2]) * t];
}

const report: string[] = [];
const ids = readdirSync(DATA)
  .map((f) => f.replace(/\.json$/, ''))
  .filter((id) => !id.endsWith('-tour'))
  .filter((id) => !only.length || only.includes(id));

for (const id of ids) {
  const path = resolve(DATA, `${id}.json`);
  const file = JSON.parse(readFileSync(path, 'utf8'));
  const old: Wp[] = file.waypoints;
  const labelled = old.map((w, i) => ({ w, i })).filter(({ w }) => w.label);
  let next: Array<Wp & { from?: number }> = [];
  let note: string;

  let current: { date: string; v: Vec } | null = null;
  if (CRAFT[id]) {
    const cmd = CRAFT[id]!;
    // A craft's own end point (a "Today" mark, or an unlabelled last point) moves to today; a path
    // that runs into the future (JUICE) keeps its plan and gets a today point inside it.
    const end = old.at(-1)!;
    const endIsNow = !end.label || /today/i.test(end.label);
    const lastDate = dayOf(end.date) > TODAY ? dayOf(end.date) : endIsNow ? TODAY : dayOf(end.date);
    const s = await span(cmd, dayOf(old[0]!.date), lastDate, id);
    if (endIsNow && dayOf(end.date) < s.stop) end.date = s.stop;
    const nowDate = TODAY < s.stop ? TODAY : s.stop;
    const nowV = (await at(cmd, [nowDate], `${id}-now`)).get(nowDate);
    if (nowV) current = { date: nowDate, v: nowV };
    const exact = await at(
      cmd,
      labelled.map(({ w }) => dayOf(w.date)).filter((d) => d >= s.start && d <= s.stop),
      id,
    );
    for (const [jd, x, y, z] of s.rows) {
      const date = new Date((jd - JD_UNIX_EPOCH) * 86_400_000).toISOString().slice(0, 10);
      next.push({ date, x, y, z });
    }
    for (const { w, i } of labelled) {
      let v = exact.get(dayOf(w.date));
      // Outside the craft's coverage (a launch hours before its first vector): the body it was at.
      const body = v ? null : bodyFor(w.label!);
      if (body) v = (await at(body, [dayOf(w.date)], `${id}-${i}-body`)).get(dayOf(w.date));
      if (v) next.push({ date: w.date, label: w.label, x: v[0], y: v[1], z: v[2], from: i });
      else {
        next.push({ ...w, from: i });
        report.push(
          `${id}: "${w.label}" ${w.date} outside Horizons coverage (${s.start}..${s.stop}); kept as drawn`,
        );
      }
    }
    // A sample within a day of a labelled waypoint is the same moment: keep the labelled one.
    const lab = next.filter((w) => w.label);
    next = next.filter(
      (w) => w.label || !lab.some((l) => Math.abs(jdOf(l.date) - jdOf(w.date)) < 1),
    );
    note = `Positions from JPL Horizons (target ${cmd}, heliocentric, ecliptic J2000, AU), ${SAMPLES} even steps from ${s.start} to ${s.stop} plus each labelled waypoint on its date; raw replies in scripts/data/horizons/raw.`;
  } else if (ANCHORED.has(id)) {
    const anchors: Array<{ w: Wp; i: number; v: Vec }> = [];
    for (const { w, i } of labelled) {
      const body = bodyFor(w.label!);
      if (!body) throw new Error(`${id}: no body for "${w.label}"`);
      const v = (await at(body, [dayOf(w.date)], `${id}-${i}`)).get(dayOf(w.date));
      if (!v) throw new Error(`${id}: Horizons gave no ${body} on ${w.date}`);
      anchors.push({ w, i, v });
    }
    for (let k = 0; k < anchors.length; k++) {
      const a = anchors[k]!;
      next.push({ date: a.w.date, label: a.w.label, x: a.v[0], y: a.v[1], z: a.v[2], from: a.i });
      const b = anchors[k + 1];
      if (!b) break;
      const ja = jdOf(a.w.date);
      const jb = jdOf(b.w.date);
      const n = Math.max(6, Math.min(40, Math.round((jb - ja) / 10)));
      for (let s = 1; s < n; s++) {
        const t = s / n;
        const v = interp(a.v, b.v, t);
        const date = new Date((ja + (jb - ja) * t - JD_UNIX_EPOCH) * 86_400_000)
          .toISOString()
          .slice(0, 10);
        next.push({ date, x: v[0], y: v[1], z: v[2] });
      }
    }
    const tail = old.at(-1)!;
    if (!tail.label && Date.parse(dayOf(tail.date)) > Date.parse(dayOf(anchors.at(-1)!.w.date))) {
      next.push({ ...tail, from: old.length - 1 });
      report.push(
        `${id}: trailing current position ${tail.date} kept as drawn (no tracking after the mission)`,
      );
    }
    note = `Horizons does not carry this craft. Each labelled waypoint is on the body met that day (JPL Horizons, heliocentric, ecliptic J2000, AU; raw replies in scripts/data/horizons/raw); the points between are interpolated prograde in radius and longitude, a schematic leg.`;
  } else {
    report.push(`${id}: no source configured; unchanged`);
    continue;
  }

  next.sort((a, b) => jdOf(a.date) - jdOf(b.date));
  // Locale overlays index the waypoints: move each labelled entry to its new index.
  const newIndex = new Map<number, number>();
  next.forEach((w, k) => {
    if (w.from !== undefined) newIndex.set(w.from, k);
  });
  const waypoints = next.map(({ from: _from, ...w }) => ({
    ...w,
    x: round(w.x),
    y: round(w.y),
    z: round(w.z),
  }));
  const lastWp = waypoints.at(-1)!;
  const cur: Vec = current
    ? [round(current.v[0]), round(current.v[1]), round(current.v[2])]
    : [lastWp.x, lastWp.y, lastWp.z];
  const last = { x: cur[0], y: cur[1], z: cur[2] };
  const dist = Math.hypot(last.x, last.y, last.z);
  if (current && current.date < lastWp.date) file.current_date = current.date;
  else delete file.current_date;
  report.push(
    `${id}: ${old.length} → ${waypoints.length} waypoints; current ${JSON.stringify(file.current_position_au)} ${file.current_distance_au} AU → [${round(last.x)}, ${round(last.y)}, ${round(last.z)}] ${dist.toFixed(2)} AU (label: ${file.current_distance_label})`,
  );
  file.waypoints = waypoints;
  file.current_position_au = [last.x, last.y, last.z];
  file.current_distance_au = dist >= 10 ? Math.round(dist * 10) / 10 : Math.round(dist * 100) / 100;
  file.positions_source = note;
  writeFileSync(path, JSON.stringify(file, null, 2) + '\n');

  for (const loc of readdirSync(resolve(ROOT, 'i18n-src'))) {
    const op = resolve(ROOT, 'i18n-src', loc, 'trajectories', `${id}.json`);
    let ov: { waypoints?: Array<unknown> };
    try {
      ov = JSON.parse(readFileSync(op, 'utf8'));
    } catch {
      continue;
    }
    if (!Array.isArray(ov.waypoints)) continue;
    const moved: unknown[] = Array.from({ length: waypoints.length }, () => null);
    ov.waypoints.forEach((e, i) => {
      const k = newIndex.get(i);
      if (e != null && k !== undefined) moved[k] = e;
      else if (e != null)
        report.push(`${loc}/${id}: overlay entry ${i} has no labelled waypoint; dropped`);
    });
    ov.waypoints = moved;
    writeFileSync(op, JSON.stringify(ov, null, 2) + '\n');
  }
}
console.log(report.join('\n'));
