import sharp from 'sharp';
// NE threshold from the z14 mosaic pixel, then a z18 strip SW along the runway, rotated so the
// landing direction points down the image.
const Z0 = 14, X0 = 11067, Y0 = 5823, PX = [1213, 462];
const toLL = (xt, yt, n) => [Math.atan(Math.sinh(Math.PI * (1 - (2 * yt) / n))) * 180 / Math.PI, (xt / n) * 360 - 180];
const [lat, lon] = toLL(X0 + PX[0] / 256, Y0 + PX[1] / 256, 2 ** Z0);
console.log('threshold ~', lat.toFixed(5), lon.toFixed(5));
const z = Number(process.argv[4] ?? 18), n = 2 ** z;
const xt = ((lon + 180) / 360) * n;
const yt = ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / n;
const hdg = 245.7 * Math.PI / 180;
const L = Number(process.argv[2] ?? 1200) / mpp; // px along the runway
const ex = xt * 256 + Math.sin(hdg) * L, ey = yt * 256 - Math.cos(hdg) * L;
const pad = 1.2;
const xa = Math.floor(Math.min(xt * 256, ex) / 256 - pad), xb = Math.floor(Math.max(xt * 256, ex) / 256 + pad);
const ya = Math.floor(Math.min(yt * 256, ey) / 256 - pad), yb = Math.floor(Math.max(yt * 256, ey) / 256 + pad);
const tiles = [];
for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
  const res = await fetch(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, { headers: { 'User-Agent': 'orrery-data-fetch/1.0' } });
  tiles.push({ input: Buffer.from(await res.arrayBuffer()), left: (x - xa) * 256, top: (y - ya) * 256 });
}
const W = (xb - xa + 1) * 256, H = (yb - ya + 1) * 256;
const mosaic = await sharp({ create: { width: W, height: H, channels: 3, background: '#000' } }).composite(tiles).png().toBuffer();
// rotate so the landing direction (heading) points down: rotate by (180 - heading) deg
const rot = await sharp(mosaic).rotate(180 - 245.7, { background: '#000' }).png().toBuffer();
await sharp(rot).toFile(process.argv[3]);
const tx = xt * 256 - xa * 256, ty = yt * 256 - ya * 256;
console.log(JSON.stringify({ mpp: +mpp.toFixed(4), W, H, thresholdInMosaic: [Math.round(tx), Math.round(ty)], tiles: tiles.length }));
