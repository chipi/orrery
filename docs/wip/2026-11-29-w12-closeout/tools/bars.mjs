import sharp from 'sharp';
const [f, x0s, x1s, y0s, y1s, mpps] = process.argv.slice(2);
const [x0, x1, y0, y1, mpp] = [x0s, x1s, y0s, y1s, mpps].map(Number);
const { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true });
const lum = (x, y) => { const i = (y * info.width + x) * info.channels; return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; };
// runway edges: column mean luminance
const colMean = [];
for (let x = x0; x < x1; x++) { let s = 0; for (let y = y0; y < y1; y++) s += lum(x, y); colMean.push(s / (y1 - y0)); }
// white blobs: pixels well above the local runway level
const base = [...colMean].sort((a, b) => a - b)[Math.floor(colMean.length / 2)];
const thr = base + Number(process.argv[7] ?? 45);
const seen = new Set(), blobs = [];
for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
  const k = y * info.width + x;
  if (seen.has(k) || lum(x, y) < thr) continue;
  const st = [[x, y]]; seen.add(k); let xa = x, xb = x, ya = y, yb = y, n = 0;
  while (st.length) { const [cx, cy] = st.pop(); n++; xa = Math.min(xa, cx); xb = Math.max(xb, cx); ya = Math.min(ya, cy); yb = Math.max(yb, cy);
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = cx + dx, ny = cy + dy, nk = ny * info.width + nx;
      if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1 || seen.has(nk) || lum(nx, ny) < thr) continue; seen.add(nk); st.push([nx, ny]); } }
  if (n >= 6) blobs.push({ xa, xb, ya, yb, n });
}
console.log('runway level', base.toFixed(0), 'thr', thr.toFixed(0));
for (const b of blobs.sort((a, c) => a.ya - c.ya))
  console.log(`y ${b.ya}-${b.yb} x ${b.xa}-${b.xb}  len ${((b.yb - b.ya + 1) * mpp).toFixed(1)} m  wid ${((b.xb - b.xa + 1) * mpp).toFixed(1)} m  n ${b.n}`);
