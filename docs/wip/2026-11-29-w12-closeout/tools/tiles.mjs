import sharp from 'sharp';
// usage: zz-tiles.mjs <lat> <lon> <zoom> <radiusTiles> <out>
const [lat, lon, z, r, out] = process.argv.slice(2).map((v, i) => (i < 4 ? Number(v) : v));
const n = 2 ** z;
const xt = ((lon + 180) / 360) * n;
const yt = ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const x0 = Math.floor(xt) - r, y0 = Math.floor(yt) - r, N = 2 * r + 1;
const tiles = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y0 + j}/${x0 + i}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'orrery-data-fetch/1.0' } });
  tiles.push({ input: Buffer.from(await res.arrayBuffer()), left: i * 256, top: j * 256 });
}
await sharp({ create: { width: N * 256, height: N * 256, channels: 3, background: '#000' } }).composite(tiles).jpeg().toFile(out);
const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / n;
console.log(JSON.stringify({ z, x0, y0, N, mpp: +mpp.toFixed(4), centrePx: [+((xt - x0) * 256).toFixed(1), +((yt - y0) * 256).toFixed(1)] }));
