/**
 * Builds static/data/fly-tours/<id>.json: Juno's, Cassini's and Galileo's years in orbit, the craft
 * as JPL Horizons gives it centred on its planet (RFC-044 step 6g, decision 19), from the insertion's
 * periapsis to the film's end. /fly's planet scene flies the craft through them between the beats.
 *
 *   npx tsx scripts/fly/horizons-tours.ts            # reuse cached replies
 *   npx tsx scripts/fly/horizons-tours.ts --refresh
 *
 * Horizons' states every 30 min (position and velocity, body equator), thinned: a sample is dropped
 * when the cubic Hermite curve between its kept neighbours (the curve /fly draws) passes within
 * 0.1 % of its distance from the planet, so periapses keep their dense samples. Positions are turned
 * into the first orbit's frame (periapsis on +x, the orbit's normal +z), the arrival act's, so the
 * tour's first orbit lies on the act's.
 *
 * Raw replies (tens of MB) are cached in scripts/data/horizons/raw/tour/, not committed.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hermiteMiss, type TourState } from './tour-thin.lib';

const RAW = 'scripts/data/horizons/raw/tour';
const OUT = 'static/data/fly-tours';
/** Rows per request: Horizons caps a reply at about 90,000 lines. */
const CHUNK_DAYS = 1500;

/** Each tour: the Horizons target and centre, from the insertion's periapsis (fly-arrivals.json) to
 *  the film's end (the trajectory's last day, or the plunge). */
const TOURS = [
  { id: 'juno', target: '-61', center: '599', start: '2016-07-05 03:00', stop: '2024-02-06' },
  {
    id: 'cassini',
    target: '-82',
    center: '699',
    start: '2004-07-01 03:00',
    stop: '2017-09-15 10:00',
  },
  {
    id: 'galileo',
    target: '-77',
    center: '599',
    start: '1995-12-07 22:00',
    stop: '2003-09-21 18:00',
  },
];

async function horizons(q: Record<string, string>): Promise<string> {
  const u = new URL('https://ssd.jpl.nasa.gov/api/horizons.api');
  const base = {
    format: 'text',
    EPHEM_TYPE: 'VECTORS',
    REF_PLANE: "'BODY EQUATOR'",
    REF_SYSTEM: 'ICRF',
    OUT_UNITS: 'KM-S',
    VEC_TABLE: '2',
    CSV_FORMAT: 'YES',
    STEP_SIZE: "'30 m'",
  };
  for (const [k, v] of Object.entries({ ...base, ...q })) u.searchParams.set(k, v);
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u);
    if (r.ok) return r.text();
    await new Promise((res) => setTimeout(res, 2000 * (k + 1)));
  }
  throw new Error(`Horizons failed for ${q.COMMAND}`);
}

const jdOf = (s: string) =>
  Date.parse(s.replace(' ', 'T') + (s.length > 10 ? ':00Z' : 'T00:00:00Z')) / 86_400_000 +
  2440587.5;
const isoOfJd = (jd: number) =>
  new Date((jd - 2440587.5) * 86_400_000).toISOString().slice(0, 16).replace('T', ' ');

function rows(text: string): TourState[] {
  const body = text.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!body) throw new Error('no $$SOE block');
  return body
    .trim()
    .split('\n')
    .map((l) => l.split(',').map((x) => x.trim()))
    .map((r) => ({ jd: +r[0], p: [+r[2], +r[3], +r[4]], v: [+r[5], +r[6], +r[7]] }));
}

type V = number[];
const cross = (a: V, b: V) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V) => a.map((x) => x / Math.hypot(...a));

const refresh = process.argv.includes('--refresh');
mkdirSync(RAW, { recursive: true });
mkdirSync(OUT, { recursive: true });
for (const t of TOURS) {
  const all: TourState[] = [];
  for (let a = jdOf(t.start), k = 0; a < jdOf(t.stop); a += CHUNK_DAYS, k++) {
    const b = Math.min(a + CHUNK_DAYS, jdOf(t.stop));
    const file = `${RAW}/${t.id}-${k}.txt`;
    let text: string;
    if (!refresh && existsSync(file)) text = readFileSync(file, 'utf8');
    else {
      text = await horizons({
        COMMAND: `'${t.target}'`,
        CENTER: `'500@${t.center}'`,
        START_TIME: `'${isoOfJd(a)}'`,
        STOP_TIME: `'${isoOfJd(b)}'`,
      });
      writeFileSync(file, text);
    }
    for (const r of rows(text)) if (!all.length || r.jd > all[all.length - 1].jd) all.push(r);
  }
  // The first orbit's frame: periapsis (the first sample, the insertion's) on +x, the normal +z.
  const z = unit(cross(all[0].p, all[0].v));
  const x = unit(all[0].p);
  const y = cross(z, x);
  const turn = (a: V) => [dot(a, x), dot(a, y), dot(a, z)];
  const states = all.map((s) => ({ jd: s.jd, p: turn(s.p), v: turn(s.v) }));
  // Thin: keep a sample when the Hermite curve from the last kept one to the next would miss a
  // dropped one by more than 0.1 % of its distance.
  const kept = [states[0]];
  let last = 0;
  for (let i = 1; i < states.length - 1; i++) {
    if (hermiteMiss(states, last, i + 1) > 0.001) {
      kept.push(states[i]);
      last = i;
    }
  }
  kept.push(states[states.length - 1]);
  const t0 = states[0].jd;
  const out = {
    _doc: `${t.id}'s years in orbit, JPL Horizons target ${t.target} centred on ${t.center} (body equator), turned into the first orbit's frame (periapsis on +x, the orbit's normal +z; pole: the planet's in it): each sample [minutes from t0, x, y, z km, vx, vy, vz km/s], 30 min states thinned to the cubic Hermite curve within 0.1 % of the distance. Built by scripts/fly/horizons-tours.ts.`,
    t0Utc: new Date((t0 - 2440587.5) * 86_400_000).toISOString().slice(0, 16) + 'Z',
    // The planet's pole in this frame: its equator (Saturn's rings, the moons' orbits) is drawn from it.
    pole: turn([0, 0, 1]).map((c) => Math.round(c * 1e6) / 1e6),
    samples: kept.map((s) => [
      Math.round((s.jd - t0) * 1440),
      ...s.p.map((c) => Math.round(c)),
      ...s.v.map((c) => Math.round(c * 1000) / 1000),
    ]),
  };
  const json = JSON.stringify(out) + '\n';
  writeFileSync(`${OUT}/${t.id}.json`, json);
  console.log(
    `${t.id}: ${states.length} states -> ${kept.length} kept, ${(json.length / 1024).toFixed(0)} KB`,
  );
}
