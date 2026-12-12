/**
 * A comet a /fly beat draws (comet-ion-tail.ts computes its ion tail at run time): its heliocentric
 * ecliptic J2000 position from JPL Horizons every 6 hours, written to
 * static/data/fly-trajectories/<id>.json as [JD, X, Y, Z] in AU (Horizons axes).
 *
 *   npx tsx scripts/fly/comet-track.ts <id>
 *
 * Hyakutake (C/1996 B2) for Ulysses' tail crossing; 3I/ATLAS (C/2025 N1) for Juice's observations;
 * 67P/Churyumov-Gerasimenko at perihelion, with Rosetta beside it.
 */
import { writeFileSync } from 'node:fs';

const COMETS: Record<string, { des: string; name: string; start: string; stop: string }> = {
  hyakutake: {
    des: '1996 B2',
    name: 'C/1996 B2 (Hyakutake)',
    start: '1996-02-01',
    stop: '1996-06-01',
  },
  '67p': { des: '67P', name: '67P/Churyumov-Gerasimenko', start: '2015-07-01', stop: '2015-10-01' },
  '3i-atlas': {
    des: '2025 N1',
    name: '3I/ATLAS (C/2025 N1)',
    start: '2025-10-15',
    stop: '2025-12-01',
  },
};

const id = process.argv[2] ?? '';
const c = COMETS[id];
if (!c) throw new Error(`unknown comet "${id}": ${Object.keys(COMETS).join(', ')}`);
const URL =
  `https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='DES%3D${encodeURIComponent(c.des)}%3BCAP%3B'` +
  "&EPHEM_TYPE='VECTORS'&CENTER='500@10'&REF_PLANE='ECLIPTIC'&REF_SYSTEM='J2000'&OUT_UNITS='AU-D'" +
  `&VEC_TABLE='1'&CSV_FORMAT='YES'&START_TIME='${c.start}'&STOP_TIME='${c.stop}'&STEP_SIZE='6h'`;

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const text = await (await fetch(URL)).text();
const body = text.split('$$SOE')[1]?.split('$$EOE')[0];
if (!body) throw new Error(`no table: ${text.slice(0, 400)}`);
const points = body
  .trim()
  .split('\n')
  .map((l) => l.split(',').map((x) => x.trim()))
  .map((r) => [+r[0]!, r5(+r[2]!), r5(+r[3]!), r5(+r[4]!)]);
writeFileSync(
  `static/data/fly-trajectories/${id}.json`,
  JSON.stringify(
    {
      id,
      _doc: `JPL Horizons, comet ${c.name}: heliocentric ecliptic J2000 position every 6 h, [JD, X, Y, Z] in AU. Built by scripts/fly/comet-track.ts.`,
      points,
    },
    null,
    0,
  ) + '\n',
);
console.log(`${id}: ${points.length} points`);
