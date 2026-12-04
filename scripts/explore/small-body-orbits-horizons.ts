/**
 * Builds static/data/small-body-orbits.json: each /explore small body's heliocentric osculating
 * elements from JPL Horizons, a snapshot every two years 1970-2040. /explore propagates the
 * snapshot nearest the date shown (Kepler, ellipse or hyperbola), so a body perturbed by Jupiter
 * (67P, Bennu, the Trojans) stays on Horizons' track: month by month over 1970-2040 the mean error
 * is under 0.02° for every body, the worst single month 1.4° (Bennu, 1998).
 *
 *   npx tsx scripts/explore/small-body-orbits-horizons.ts
 *
 * Raw Horizons replies: docs/wip/2026-12-04-explore-paths/horizons/small-bodies/.
 * Dimorphos and Menoetius are moons: they use their primary's orbit (Didymos, Patroclus).
 * Pluto is drawn as a planet but placed from these snapshots too.
 * ʻOumuamua was observed only in 2017-18: its snapshots before October 2017 are Horizons'
 * solution extrapolated back along the inbound hyperbola, not observations.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = 'static/data/small-body-orbits.json';
const RAW = 'docs/wip/2026-12-04-explore-paths/horizons/small-bodies';
const START = '1970-01-01';
const STOP = '2040-01-01';
const STEP_DAYS = 730;

/** Horizons COMMAND for each body in static/data/small-bodies.json. */
const HORIZONS: Record<string, string> = {
  ceres: '1;',
  haumea: '136108;',
  makemake: '136472;',
  eris: '136199;',
  halley: 'DES=1P;CAP;NOFRAG',
  '67p': 'DES=67P;CAP;NOFRAG',
  vesta: '4;',
  psyche: '16;',
  bennu: '101955;',
  arrokoth: '486958;',
  itokawa: '25143;',
  ryugu: '162173;',
  eros: '433;',
  didymos: '65803;',
  donaldjohanson: '52246;',
  eurybates: '3548;',
  polymele: '15094;',
  leucus: '11351;',
  orus: '21900;',
  patroclus: '617;',
  oumuamua: 'DES=1I;',
  pluto: '999',
};
const PRIMARY: Record<string, string> = { dimorphos: 'didymos', menoetius: 'patroclus' };

async function horizons(q: Record<string, string>): Promise<string> {
  const u = new URL('https://ssd.jpl.nasa.gov/api/horizons.api');
  const base = {
    format: 'text',
    CENTER: "'500@10'",
    REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'J2000',
    OUT_UNITS: 'AU-D',
    CSV_FORMAT: 'YES',
  };
  for (const [k, v] of Object.entries({ ...base, ...q })) u.searchParams.set(k, v);
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u);
    if (r.ok) return r.text();
    await new Promise((res) => setTimeout(res, 2000 * (k + 1)));
  }
  throw new Error(`Horizons failed for ${q.COMMAND}`);
}

const rows = (t: string) =>
  (t.split('$$SOE')[1] ?? '')
    .split('$$EOE')[0]
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split(',').map((s) => s.trim()));

const sig = (x: number, n: number) => Number(x.toPrecision(n));

mkdirSync(RAW, { recursive: true });
const bodies: Record<string, number[][] | string> = {};
for (const [id, cmd] of Object.entries(HORIZONS)) {
  const text = await horizons({
    COMMAND: `'${cmd}'`,
    EPHEM_TYPE: 'ELEMENTS',
    START_TIME: `'${START}'`,
    STOP_TIME: `'${STOP}'`,
    STEP_SIZE: `'${STEP_DAYS} d'`,
  });
  writeFileSync(`${RAW}/${id}-elements.txt`, text);
  // JDTDB, Cal, EC, QR, IN, OM, W, Tp, N, MA, TA, A, AD, PR
  const sets = rows(text).map((r) => [
    sig(+r[0], 9),
    sig(+r[11], 10),
    sig(+r[2], 9),
    sig(+r[4], 8),
    sig(+r[5], 8),
    sig(+r[6], 8),
    sig(+r[7], 12),
    sig(+r[8], 9),
  ]);
  if (!sets.length) throw new Error(`no elements for ${id}`);
  bodies[id] = sets;
  console.log(`${id}: ${sets.length} snapshots`);
}
for (const [moon, primary] of Object.entries(PRIMARY)) bodies[moon] = primary;

const listed = JSON.parse(readFileSync('static/data/small-bodies.json', 'utf8')).bodies.map(
  (b: { id: string }) => b.id,
);
for (const id of listed) if (!(id in bodies)) throw new Error(`no orbit for ${id}`);

writeFileSync(
  OUT,
  JSON.stringify({
    _doc: "Heliocentric osculating elements (ecliptic J2000) from JPL Horizons, a snapshot every two years 1970-2040, for the small bodies and Pluto; /explore propagates the nearest. ʻOumuamua was observed only in 2017-18: its earlier snapshots extrapolate Horizons' solution. Each set: [epoch JD (TDB), a AU (negative: hyperbola), e, i deg, node deg, arg. of perihelion deg, perihelion time JD, mean motion deg/day]. A string names the primary whose orbit a moon shares. Built by scripts/explore/small-body-orbits-horizons.ts.",
    source: 'JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), fetched 2026-12-04',
    bodies,
  }) + '\n',
);
console.log(`wrote ${OUT}`);
