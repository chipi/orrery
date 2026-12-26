/**
 * Builds static/data/fly-arrivals.json: each catalog orbiter's arrival conics (RFC-044 step 6e,
 * decision 13) from JPL Horizons' osculating elements, centred on the planet (body equator), an
 * hour apart over four days either side of the insertion: the incoming hyperbola and the first
 * orbit, which /fly's arrival act flies through the same kernel as a /plan flight (arrivalPath).
 *
 *   npx tsx scripts/fly/horizons-arrival-conics.ts            # reuse cached replies
 *   npx tsx scripts/fly/horizons-arrival-conics.ts --refresh  # fetch again
 *
 * Raw Horizons replies: scripts/data/horizons/raw/arrival/<id>.txt.
 * Not in Horizons at their insertion (2026-12-22): Magellan, Mariner 9, Viking 1 and 2, Tianwen-1,
 * MMX, JUICE. BepiColombo and Dawn arrive bound, with no hyperbola (decision 14: a rendezvous).
 * Not two-body: Europa Clipper's planned JOI follows a Ganymede flyby that sheds speed (the conics
 * would need 1.32 km/s, the plan burns 0.76). Galileo passed Io about four hours before perijove,
 * six and a half before JOI began: ASSISTS below.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  GM_KM3_S2,
  sphereOfInfluenceKm,
  type ArrivalPlanet,
} from '../../src/lib/physics/transfer/planet-constants';
import { fitArrivalConics, hyperbolaAfter, parseElements } from './arrival-conics.lib';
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

const OUT = 'static/data/fly-arrivals.json';
const RAW = 'scripts/data/horizons/raw/arrival';
const WINDOW_DAYS = 4;

/** Mission id → Horizons target, the planet it inserts at, and the insertion day (the mission's
 *  arrival_date; the window covers a day's slack). */
/** A moon's pass inside the arrival that reshaped the hyperbola: Galileo flew 892 km over Io at
 *  17:45:58 UT on 1995-12-07, about four hours before perijove (21:53:44 UT) and six and a half
 *  before JOI began, and lost nearly 200 m/s to it (PDS, Galileo mission description, GOMW_5002). */
const ASSISTS: Record<string, { moon: string; utc: string; altKm: number }> = {
  galileo: { moon: 'io', utc: '1995-12-07T17:45:58Z', altKm: 892 },
};

const ARRIVALS: { id: string; target: string; body: ArrivalPlanet; center: string; day: string }[] =
  [
    { id: 'messenger', target: '-236', body: 'mercury', center: '199', day: '2011-03-18' },
    { id: 'akatsuki', target: '-5', body: 'venus', center: '299', day: '2015-12-07' },
    { id: 'mars-express', target: '-41', body: 'mars', center: '499', day: '2003-12-25' },
    { id: 'mro', target: '-74', body: 'mars', center: '499', day: '2006-03-10' },
    { id: 'maven', target: '-202', body: 'mars', center: '499', day: '2014-09-22' },
    { id: 'mangalyaan', target: '-3', body: 'mars', center: '499', day: '2014-09-24' },
    { id: 'hope-probe', target: '-62', body: 'mars', center: '499', day: '2021-02-09' },
    { id: 'galileo', target: '-77', body: 'jupiter', center: '599', day: '1995-12-07' },
    { id: 'juno', target: '-61', body: 'jupiter', center: '599', day: '2016-07-05' },
    { id: 'cassini', target: '-82', body: 'saturn', center: '699', day: '2004-07-01' },
  ];

async function horizons(q: Record<string, string>): Promise<string> {
  const u = new URL('https://ssd.jpl.nasa.gov/api/horizons.api');
  const base = {
    format: 'text',
    EPHEM_TYPE: 'ELEMENTS',
    REF_PLANE: "'BODY EQUATOR'",
    OUT_UNITS: 'KM-S',
    CSV_FORMAT: 'YES',
    STEP_SIZE: "'1 h'",
  };
  for (const [k, v] of Object.entries({ ...base, ...q })) u.searchParams.set(k, v);
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u);
    if (r.ok) return r.text();
    await new Promise((res) => setTimeout(res, 2000 * (k + 1)));
  }
  throw new Error(`Horizons failed for ${q.COMMAND}`);
}

const shift = (day: string, d: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const isoOfJd = (jd: number) =>
  new Date((jd - JD_UNIX_EPOCH) * 86_400_000).toISOString().slice(0, 16) + 'Z';
const sig = (x: number, n: number) => Number(x.toPrecision(n));
const jdOfIso = (iso: string) => Date.parse(iso) / 86_400_000 + JD_UNIX_EPOCH;

const refresh = process.argv.includes('--refresh');
mkdirSync(RAW, { recursive: true });
const arrivals: Record<string, unknown> = {};
for (const a of ARRIVALS) {
  const file = `${RAW}/${a.id}.txt`;
  let text: string;
  const cached = refresh ? null : readIfExists(file);
  if (cached !== null) text = cached;
  else {
    text = await horizons({
      COMMAND: `'${a.target}'`,
      CENTER: `'500@${a.center}'`,
      START_TIME: `'${shift(a.day, -WINDOW_DAYS)}'`,
      STOP_TIME: `'${shift(a.day, WINDOW_DAYS)}'`,
    });
    writeFileSync(file, text);
  }
  const source = /Target body name: .*?\{source: ([^}]+)\}/.exec(text)?.[1] ?? '';
  const predicted = /Trajectory thereafter is predicted|pre-launch predictions/.test(text);
  const rows = parseElements(text);
  const c = fitArrivalConics(rows, GM_KM3_S2[a.body], sphereOfInfluenceKm(a.body));
  const pass = ASSISTS[a.id];
  const after = pass
    ? hyperbolaAfter(rows, GM_KM3_S2[a.body], jdOfIso(pass.utc), c.periapsisJd)
    : null;
  arrivals[a.id] = {
    body: a.body,
    horizons: a.target,
    horizonsSource: source,
    ...(predicted ? { predicted: true } : {}),
    periapsisUtc: isoOfJd(c.periapsisJd),
    vInfKms: sig(c.hyperbola.vInfKms, 5),
    hyperbolaUtc: isoOfJd(c.hyperbola.jd),
    hyperbolaRpKm: sig(c.hyperbola.rpKm, 6),
    rpKm: sig(c.orbit.rpKm, 6),
    raKm: sig(c.orbit.raKm, 6),
    periodS: sig(c.orbit.periodS, 6),
    incDeg: sig(c.orbit.incDeg, 4),
    orbitUtc: isoOfJd(c.orbit.jd),
    ...(pass && after
      ? {
          assist: {
            moon: pass.moon,
            utc: pass.utc,
            altKm: pass.altKm,
            vInfKms: sig(after.vInfKms, 5),
            rpKm: sig(after.rpKm, 6),
            hyperbolaUtc: isoOfJd(after.jd),
          },
        }
      : {}),
  };
  if (after)
    console.log(
      `${a.id.padEnd(15)} after ${pass!.moon}: v∞ ${after.vInfKms.toFixed(3)} km/s  rp ${after.rpKm.toFixed(0)} km`,
    );
  console.log(
    `${a.id.padEnd(15)} v∞ ${c.hyperbola.vInfKms.toFixed(3)} km/s  rp ${c.orbit.rpKm.toFixed(0)} (hyperbola ${c.hyperbola.rpKm.toFixed(0)}) km  ra ${c.orbit.raKm.toFixed(0)} km  P ${(c.orbit.periodS / 3600).toFixed(2)} h  i ${c.orbit.incDeg.toFixed(1)}°  peri ${isoOfJd(c.periapsisJd)}${predicted ? '  (predicted)' : ''}`,
  );
}

const kept = readIfExists(OUT);
const spiralsKept = kept === null ? {} : { spirals: JSON.parse(kept).spirals };
writeFileSync(
  OUT,
  JSON.stringify(
    {
      _doc: "Each catalog orbiter's arrival conics for /fly's arrival act (RFC-044 step 6e): JPL Horizons' osculating elements centred on the planet (body equator), the incoming hyperbola read inside a quarter of the sphere of influence (v∞) and the first orbit half a period after periapsis, at most a day (rp, ra, period, inclination). The insertion burn is drawn as one instant at periapsis: the impulsive Δv between the two conics is below the flown one by the cost of a long burn (gravity and steering losses), the flown figure's rounding and the fit. 'predicted': past the last tracking, Horizons' planned trajectory. Built by scripts/fly/horizons-arrival-conics.ts.",
      source: 'JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), fetched 2026-12-22',
      arrivals,
      // Dawn's spirals (scripts/fly/horizons-arrival-spirals.ts) live in the same file: kept.
      ...spiralsKept,
    },
    null,
    1,
  ) + '\n',
);
console.log(`wrote ${OUT}`);
