#!/usr/bin/env node
/**
 * Fetches JPL's Small-Body Mission Design porkchops (mode M of https://ssd-api.jpl.nasa.gov/mdesign.api)
 * for the /plan destinations JPL covers, over the same launch dates and flight times as our grids, and
 * keeps each raw response as provenance (RFC-043 §5.2). `derive-jpl-mdesign.ts` reads these files.
 *
 * Usage: node scripts/data/references/fetch-jpl-mdesign.mjs
 * Output: scripts/data/references/jpl-mdesign/<id>.json  ({ fetched, url, response })
 *
 * Pluto is not fetched: the API's time of flight stops at 9,200 days, below our Pluto axis.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'jpl-mdesign');
// Our grids: departure 2026-01-01 (MJD 61041) + 0-1460 days; flight times per scripts/precompute-porkchops.ts.
const MJD0 = 61041;
const SPAN = 1460;
const STEP = 10;
const TARGETS = [
  { id: 'bennu', sstr: '101955', tof: [60, 300] },
  { id: 'ceres', sstr: '1', tof: [120, 480] },
  { id: 'vesta', sstr: '4', tof: [100, 420] },
  { id: 'psyche', sstr: '16', tof: [140, 540] },
];

mkdirSync(OUT, { recursive: true });
for (const t of TARGETS) {
  const url =
    `https://ssd-api.jpl.nasa.gov/mdesign.api?sstr=${t.sstr}&mjd0=${MJD0}&span=${SPAN}` +
    `&tof-min=${t.tof[0]}&tof-max=${t.tof[1]}&step=${STEP}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${t.id}: HTTP ${res.status}`);
  const response = await res.json();
  if (!response.dep_date) throw new Error(`${t.id}: no porkchop in the response`);
  const fetched = new Date().toISOString().slice(0, 10);
  writeFileSync(join(OUT, `${t.id}.json`), JSON.stringify({ fetched, url, response }) + '\n');
  console.log(`${t.id}: ${response.tof.length} x ${response.dep_date.length}, orbit ${response.object.orbit_id}`);
}
