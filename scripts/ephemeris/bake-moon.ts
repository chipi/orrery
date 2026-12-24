/**
 * Bake the app's one Moon from JPL Horizons (RFC-046 step 1): geocentric Moon states (301 @
 * 500@399, ecliptic of J2000, ICRF, UT), fitted as Chebyshev segments, one file a decade,
 * `static/data/ephemeris/moon-<decade>.json`, 1900–2100. The kernel reads them
 * (`src/lib/physics/ephemeris/moon-horizons.ts`).
 *
 *   npx tsx scripts/ephemeris/bake-moon.ts [--decades=1900,2020] [--cache=<dir>]
 *
 * Per decade: one Horizons request of 6-hour states with velocities; each 16-day segment's 21
 * Chebyshev nodes taken by cubic Hermite interpolation of them; coefficients rounded to 0.1 km.
 * Then a check against Horizons itself: hourly states over two days in the decade, fetched
 * separately, evaluated through the kernel; the largest position error is printed and must stay
 * under 1 km.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fetchHorizons, parseHorizonsCsv } from '../lib/horizons.mjs';
import {
  MOON_COEFFS,
  MOON_EPOCH_JD,
  MOON_LAST_JD,
  MOON_SEGMENT_DAYS,
  evalMoonSegment,
  moonDecadeOfSegment,
  type MoonDecadeFile,
} from '../../src/lib/physics/ephemeris/moon-horizons';
import { JD_UNIX_EPOCH } from '../../src/lib/physics/util/constants';

const OUT = 'static/data/ephemeris';
const STEP_H = 6;
const MAX_CHECK_ERR_KM = 1;

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.join('=')];
  }),
);

type Row = { jd: number; p: number[]; v: number[] };

const QUERY_BASE = {
  COMMAND: '301',
  CENTER: '500@399',
  EPHEM_TYPE: 'VECTORS',
  VEC_TABLE: '2',
  OUT_UNITS: 'KM-S',
  REF_PLANE: 'ECLIPTIC',
  REF_SYSTEM: 'ICRF',
  TIME_TYPE: 'UT',
  CSV_FORMAT: 'YES',
  OBJ_DATA: 'NO',
};

const isoOfJd = (jd: number) =>
  new Date((jd - JD_UNIX_EPOCH) * 86_400_000).toISOString().slice(0, 16).replace('T', ' ');

async function states(startJd: number, stopJd: number, step: string, tag: string): Promise<Row[]> {
  const cache = args.cache ? path.join(args.cache, `${tag}.txt`) : null;
  let text: string;
  if (cache && existsSync(cache)) text = readFileSync(cache, 'utf8');
  else {
    ({ text } = await fetchHorizons({
      ...QUERY_BASE,
      START_TIME: isoOfJd(startJd),
      STOP_TIME: isoOfJd(stopJd),
      STEP_SIZE: step,
    }));
    if (cache) {
      mkdirSync(args.cache, { recursive: true });
      writeFileSync(cache, text);
    }
  }
  return parseHorizonsCsv(text).map((r: string[]) => ({
    jd: +r[0],
    p: [+r[2], +r[3], +r[4]],
    v: [+r[5], +r[6], +r[7]],
  }));
}

/** Cubic Hermite interpolation of position axis `k` at `jd` from evenly spaced `rows`. */
function hermite(rows: Row[], jd: number, k: number): number {
  const h = rows[1].jd - rows[0].jd;
  const i = Math.min(rows.length - 2, Math.max(0, Math.floor((jd - rows[0].jd) / h)));
  const a = rows[i];
  const b = rows[i + 1];
  const t = (jd - a.jd) / h;
  const hs = h * 86_400;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * a.p[k] +
    (t3 - 2 * t2 + t) * hs * a.v[k] +
    (-2 * t3 + 3 * t2) * b.p[k] +
    (t3 - t2) * hs * b.v[k]
  );
}

function fitSegment(rows: Row[], startJd: number): number[] {
  const n = MOON_COEFFS;
  const out: number[] = [];
  const nodes = Array.from({ length: n }, (_, j) => Math.cos((Math.PI * (j + 0.5)) / n));
  for (let k = 0; k < 3; k++) {
    const v = nodes.map((x) => hermite(rows, startJd + ((x + 1) / 2) * MOON_SEGMENT_DAYS, k));
    for (let m = 0; m < n; m++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += v[j] * Math.cos((Math.PI * m * (j + 0.5)) / n);
      out.push(Math.round(((m === 0 ? 1 : 2) / n) * s * 10) / 10);
    }
  }
  return out;
}

async function bakeDecade(decade: number): Promise<void> {
  const nSeg = Math.ceil((MOON_LAST_JD - MOON_EPOCH_JD) / MOON_SEGMENT_DAYS);
  const mine: number[] = [];
  for (let i = 0; i < nSeg; i++) if (moonDecadeOfSegment(i) === decade) mine.push(i);
  const first = mine[0];
  const last = mine.at(-1)!;
  const startJd = MOON_EPOCH_JD + first * MOON_SEGMENT_DAYS;
  const stopJd = MOON_EPOCH_JD + (last + 1) * MOON_SEGMENT_DAYS;
  // a day either side, so every node has samples round it
  const rows = await states(startJd - 1, stopJd + 1, `${STEP_H}h`, `moon-${decade}-6h`);
  const segments = mine.map((i) => fitSegment(rows, MOON_EPOCH_JD + i * MOON_SEGMENT_DAYS));
  const file: MoonDecadeFile = { decade, first_segment: first, segments };

  // The check: hourly Horizons states over two days mid-decade, against the kernel's evaluation.
  const mid = startJd + Math.floor((stopJd - startJd) / 2) + 0.25;
  const check = await states(mid, mid + 2, '1h', `moon-${decade}-check`);
  let worst = 0;
  for (const r of check) {
    const i = Math.floor((r.jd - MOON_EPOCH_JD) / MOON_SEGMENT_DAYS);
    const s = evalMoonSegment(segments[i - first], MOON_EPOCH_JD + i * MOON_SEGMENT_DAYS, r.jd);
    worst = Math.max(worst, Math.hypot(s.pos.x - r.p[0], s.pos.y - r.p[1], s.pos.z - r.p[2]));
  }
  if (worst > MAX_CHECK_ERR_KM)
    throw new Error(
      `moon-${decade}: ${worst.toFixed(3)} km from Horizons, over ${MAX_CHECK_ERR_KM}`,
    );

  mkdirSync(OUT, { recursive: true });
  const body = JSON.stringify({
    source:
      'JPL Horizons, Moon (301) geocentric (500@399) state vectors, ecliptic of J2000 (ICRF), UT',
    fitted: `Chebyshev, ${MOON_SEGMENT_DAYS}-day segments, ${MOON_COEFFS} coefficients an axis, km to 0.1`,
    ...file,
  });
  writeFileSync(path.join(OUT, `moon-${decade}.json`), body + '\n');
  console.log(
    `moon-${decade}: ${segments.length} segments, ${(body.length / 1e3).toFixed(0)} KB, worst ${(worst * 1000).toFixed(0)} m against Horizons hourly`,
  );
}

const all = Array.from({ length: 20 }, (_, k) => 1900 + 10 * k);
const decades = args.decades ? args.decades.split(',').map(Number) : all;
for (const d of decades) await bakeDecade(d);
