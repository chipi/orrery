/**
 * Dawn's arrivals at Vesta and Ceres as flown (RFC-044 step 6e, decision 18): JPL Horizons'
 * positions centred on each body, from capture (the first sample bound to it, with /fly's GM) to
 * one turn of the first science orbit. Dawn spiralled in on its ion engine, so no conic fits; the
 * act draws these positions. Horizons gives no osculating elements around Vesta or Ceres (no GM
 * defined there), so the vectors are used.
 *
 *   npx tsx scripts/fly/horizons-arrival-spirals.ts            # reuse cached replies
 *   npx tsx scripts/fly/horizons-arrival-spirals.ts --refresh
 *
 * Writes static/data/fly-arrival-paths/<id>.json (the positions, rotated into the science orbit's
 * plane, km) and each act's summary into static/data/fly-arrivals.json (`spirals`).
 * Raw Horizons replies: scripts/data/horizons/raw/arrival/<id>.txt.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GM_KM3_S2 } from '../../src/lib/physics/transfer/planet-constants';
import { tcross as cross, tdot as dot, tunit as norm } from '../../src/lib/physics/util/vec3';
import { JD_UNIX_EPOCH } from '../../src/lib/physics/util/constants';

/** The file's text, or null when it does not exist (read once: no check-then-read race). */
function readIfExists(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
}

const RAW = 'scripts/data/horizons/raw/arrival';
const OUT_DIR = 'static/data/fly-arrival-paths';
const SUMMARY = 'static/data/fly-arrivals.json';

/** Each act: the body's Horizons centre, the window (capture inside it, one science orbit at its
 *  end: Vesta's survey orbit from early August 2011, ~69 h; Ceres' RC3 orbit from 23 April 2015,
 *  ~15 d) and the sample step. */
const SPIRALS = [
  {
    id: 'dawn-vesta',
    mission: 'dawn',
    body: 'vesta' as const,
    center: '500@2000004',
    start: '2011-07-08',
    stop: '2011-08-10',
    step: '2 h',
  },
  {
    id: 'dawn-ceres',
    mission: 'dawn',
    body: 'ceres' as const,
    center: '500@2000001',
    start: '2015-03-01',
    stop: '2015-05-10',
    step: '3 h',
  },
];

async function horizons(q: Record<string, string>): Promise<string> {
  const u = new URL('https://ssd.jpl.nasa.gov/api/horizons.api');
  const base = {
    format: 'text',
    COMMAND: "'-203'",
    EPHEM_TYPE: 'VECTORS',
    REF_PLANE: 'FRAME',
    REF_SYSTEM: 'ICRF',
    OUT_UNITS: 'KM-S',
    VEC_TABLE: '2',
    CSV_FORMAT: 'YES',
  };
  for (const [k, v] of Object.entries({ ...base, ...q })) u.searchParams.set(k, v);
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u);
    if (r.ok) return r.text();
    await new Promise((res) => setTimeout(res, 2000 * (k + 1)));
  }
  throw new Error(`Horizons failed for ${q.CENTER}`);
}

type V = [number, number, number];
const isoOfJd = (jd: number) =>
  new Date((jd - JD_UNIX_EPOCH) * 86_400_000).toISOString().slice(0, 16) + 'Z';

const refresh = process.argv.includes('--refresh');
mkdirSync(RAW, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
const spirals: Record<string, unknown[]> = {};
for (const s of SPIRALS) {
  const file = `${RAW}/${s.id}.txt`;
  let text: string;
  const cached = refresh ? null : readIfExists(file);
  if (cached !== null) text = cached;
  else {
    text = await horizons({
      CENTER: `'${s.center}'`,
      START_TIME: `'${s.start}'`,
      STOP_TIME: `'${s.stop}'`,
      STEP_SIZE: `'${s.step}'`,
    });
    writeFileSync(file, text);
  }
  const body = text.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!body) throw new Error(`no $$SOE block for ${s.id}`);
  const mu = GM_KM3_S2[s.body];
  const rows = body
    .trim()
    .split('\n')
    .map((l) => l.split(',').map((x) => x.trim()))
    .map((r) => ({ jd: +r[0], p: [+r[2], +r[3], +r[4]] as V, v: [+r[5], +r[6], +r[7]] as V }));
  const bound = (r: (typeof rows)[number]) => dot(r.v, r.v) / 2 - mu / Math.hypot(...r.p) < 0;
  // Capture: from the first sample after which the craft stays bound.
  let cap = rows.length - 1;
  while (cap > 0 && bound(rows[cap - 1])) cap--;
  const kept = rows.slice(cap);
  const last = kept[kept.length - 1];
  const rSci = Math.hypot(...last.p);
  const periodS = 2 * Math.PI * Math.sqrt(rSci ** 3 / mu);
  // The science orbit's plane is the drawing's: its angular momentum becomes +z.
  const z = norm(cross(last.p, last.v));
  const x = norm(
    cross([0, 0, 1], z).some((c) => Math.abs(c) > 1e-6) ? cross([0, 0, 1], z) : [1, 0, 0],
  );
  const y = cross(z, x);
  const points = kept.map((r) => [dot(r.p, x), dot(r.p, y), dot(r.p, z)].map(Math.round));
  // Where the science orbit begins: the first sample from which the radius stays within 3 %.
  let sci = kept.length - 1;
  while (sci > 0 && Math.abs(Math.hypot(...kept[sci - 1].p) / rSci - 1) < 0.03) sci--;
  const stepS = (kept[1].jd - kept[0].jd) * 86_400;
  writeFileSync(
    `${OUT_DIR}/${s.id}.json`,
    JSON.stringify({
      _doc: `Dawn's positions centred on ${s.body} (km, the science orbit's plane as x-y), every ${s.step} from capture, JPL Horizons target -203 (${/\{source: ([^}]+)\}/.exec(text)?.[1] ?? ''}). Built by scripts/fly/horizons-arrival-spirals.ts.`,
      stepS: Math.round(stepS),
      points,
    }) + '\n',
  );
  (spirals[s.mission] ??= []).push({
    body: s.body,
    path: `fly-arrival-paths/${s.id}.json`,
    captureUtc: isoOfJd(kept[0].jd),
    captureKm: Math.round(Math.hypot(...kept[0].p)),
    scienceUtc: isoOfJd(kept[sci].jd),
    scienceRadiusKm: Math.round(rSci),
    periodS: Math.round(periodS),
    endUtc: isoOfJd(last.jd),
  });
  console.log(
    `${s.id}: capture ${isoOfJd(kept[0].jd)} at ${Math.round(Math.hypot(...kept[0].p))} km; science orbit ${isoOfJd(kept[sci].jd)}, r ${Math.round(rSci)} km, P ${(periodS / 3600).toFixed(1)} h; ${points.length} points`,
  );
}

const summary = JSON.parse(readFileSync(SUMMARY, 'utf8'));
summary.spirals = spirals;
writeFileSync(SUMMARY, JSON.stringify(summary, null, 1) + '\n');
console.log(`wrote ${SUMMARY} spirals`);
