// Fetch the Lab's selenography from the IAU / USGS Gazetteer of Planetary Nomenclature and write
// src/lib/lab/selenography.data.ts: for each mare its centre, diameter and official outline
// (the gazetteer's WKT polygon, the largest ring, simplified to at most MAX_VERTICES points); for
// each crater its centre and diameter. Every feature keeps its gazetteer URL as the citation.
// Numbers we draw from, not imagery (operator, 2026-12-07); nothing is invented (2026-12-08).
//
//   node scripts/data/fetch-selenography.mjs
//
// Network: one GET per feature to planetarynames.wr.usgs.gov. Re-run only to refresh the data.
import { writeFileSync } from 'node:fs';

// Gazetteer Feature IDs on the Moon (a bare name resolves to the first body that has it:
// "Copernicus" and "Kepler" are also craters on Mars). Read from the Moon's search listing,
// /SearchResults?Target=16_Moon, 2026-12-08; every page is checked to say Target Moon.
const MARIA = [
  ['Oceanus Procellarum', 4395],
  ['Mare Imbrium', 3678],
  ['Mare Serenitatis', 3686],
  ['Mare Tranquillitatis', 3691],
  ['Mare Crisium', 3671],
  ['Mare Fecunditatis', 3673],
  ['Mare Nectaris', 3683],
  ['Mare Nubium', 3684],
  ['Mare Humorum', 3677],
  ['Mare Vaporum', 3694],
  ['Mare Cognitum', 3670],
  ['Mare Frigoris', 3674],
];
const CRATERS = [
  ['Tycho', 6163],
  ['Copernicus', 1296],
  ['Kepler', 2990],
  ['Aristarchus', 380],
  ['Plato', 4757],
  ['Grimaldi', 2252],
];
const MAX_VERTICES = 48;
const BASE = 'https://planetarynames.wr.usgs.gov/Feature/';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0 (orrery selenography fetch)';

const num = (text, label) => {
  const m = new RegExp(`${label}\\s+(-?[\\d.]+)`).exec(text);
  if (!m) throw new Error(`no ${label}`);
  return Number(m[1]);
};

/** Douglas-Peucker on a closed ring of [lon, lat] points (split at the point farthest from the
 *  first, so neither half runs between identical ends), raising the tolerance until few enough
 *  remain. */
function simplify(ring, max) {
  const pts = ring.slice(0, -1);
  let far = 0;
  pts.forEach((p, i) => {
    if (Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > Math.hypot(pts[far][0] - pts[0][0], pts[far][1] - pts[0][1])) far = i;
  });
  const a = simplifyOpen(pts.slice(0, far + 1), Math.ceil(max / 2));
  const b = simplifyOpen([...pts.slice(far), pts[0]], Math.floor(max / 2));
  return [...a, ...b.slice(1, -1)];
}

function simplifyOpen(pts, max) {
  const dp = (a, b, tol, out) => {
    let worst = -1;
    let dmax = 0;
    const [x1, y1] = pts[a];
    const [x2, y2] = pts[b];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1e-12;
    for (let i = a + 1; i < b; i += 1) {
      const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / len;
      if (d > dmax) [dmax, worst] = [d, i];
    }
    if (dmax > tol && worst > 0) {
      dp(a, worst, tol, out);
      out.push(worst);
      dp(worst, b, tol, out);
    }
  };
  for (let tol = 0.05; ; tol *= 1.4) {
    const keep = [0];
    dp(0, pts.length - 1, tol, keep);
    keep.push(pts.length - 1);
    keep.sort((x, y) => x - y);
    if (keep.length <= max) return keep.map((i) => pts[i]);
  }
}

function largestRing(wkt) {
  const rings = [...wkt.matchAll(/\(\(\(?([^()]+)\)/g)].map((m) =>
    m[1].split(',').map((p) => p.trim().split(/\s+/).map(Number)),
  );
  const area = (r) =>
    Math.abs(r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * y, 0)) / 2;
  return rings.sort((a, b) => area(b) - area(a))[0];
}

async function feature([name, id], withOutline) {
  const url = BASE + id;
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const text = (await res.text())
    .replace(/<[^>]*>/g, ' ')
    .replace(/&deg;/g, '°')
    .replace(/\s+/g, ' ');
  if (!/Target Moon\b/.test(text)) throw new Error(`${name} (${id}): not a Moon feature`);
  if (!text.includes(`Clean Name ${name} `)) throw new Error(`${name} (${id}): another name`);
  // the first coordinate block with a real extent: Mare Frigoris lists a legacy block first, a
  // 2.4°-tall placeholder with no east-west extent, then its current outline (2026-12-09)
  const blocks = [...text.matchAll(/Northmost Latitude/g)].map((m) => m.index);
  const start =
    blocks.find((i) => {
      const b = text.slice(i, i + 300);
      return num(b, 'Eastmost Longitude') !== num(b, 'Westmost Longitude');
    }) ?? blocks[0];
  const at = text.indexOf('Diameter', start);
  const block = text.slice(at, at + 400);
  const out = {
    name,
    latDeg: num(block, 'Center Latitude'),
    lonDeg: num(block, 'Center Longitude'),
    diameterKm: num(block, 'Diameter'),
    url,
  };
  if (withOutline) {
    const w = /MULTIPOLYGON \(\(\(.*?\)\)\)|POLYGON \(\(.*?\)\)/.exec(text.slice(at - 400));
    if (!w) throw new Error(`${name}: no outline`);
    // the outlines run 0-360° and continue past 360 (Imbrium 321.6-368.6): one shift per ring
    const raw = largestRing(w[0]);
    const mean = raw.reduce((t, p) => t + p[0], 0) / raw.length;
    const ring = raw.map(([lon, lat]) => [mean > 180 ? lon - 360 : lon, lat]);
    out.outline = simplify(ring, MAX_VERTICES).map(([lon, lat]) => [
      Math.round(lon * 100) / 100,
      Math.round(lat * 100) / 100,
    ]);
  }
  return out;
}

const maria = [];
for (const n of MARIA) maria.push(await feature(n, true));
const craters = [];
for (const n of CRATERS) craters.push(await feature(n, false));

const today = new Date().toISOString().slice(0, 10);
const ts = `// GENERATED by scripts/data/fetch-selenography.mjs on ${today}: do not edit by hand.
// IAU / USGS Gazetteer of Planetary Nomenclature: centres and diameters as published; maria
// outlines are the gazetteer's own polygons, largest ring, simplified to at most ${MAX_VERTICES}
// points. Longitudes east-positive, degrees.

export interface Mare {
  name: string;
  latDeg: number;
  lonDeg: number;
  diameterKm: number;
  url: string;
  /** [lon, lat] degrees */
  outline: [number, number][];
}
export interface Crater {
  name: string;
  latDeg: number;
  lonDeg: number;
  diameterKm: number;
  url: string;
}

export const MARIA: Mare[] = ${JSON.stringify(maria)};

export const CRATERS: Crater[] = ${JSON.stringify(craters)};
`;
writeFileSync('src/lib/lab/selenography.data.ts', ts);
for (const f of [...maria, ...craters])
  console.log(`${f.name}: ${f.latDeg}, ${f.lonDeg}, ${f.diameterKm} km${f.outline ? `, ${f.outline.length} pts` : ''}`);
