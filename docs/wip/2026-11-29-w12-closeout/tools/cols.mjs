import sharp from 'sharp';
// cut a tall strip [left, top, width, height] into k columns laid side by side, scaled s
const [f, out, ext, k, s] = process.argv.slice(2);
const [l, t, w, h] = ext.split(',').map(Number);
const K = Number(k), S = Number(s), seg = Math.ceil(h / K);
const parts = [];
for (let i = 0; i < K; i++) {
  const hh = Math.min(seg, h - i * seg);
  const b = await sharp(f).extract({ left: l, top: t + i * seg, width: w, height: hh }).resize(Math.round(w * S), Math.round(hh * S), { kernel: 'nearest' }).png().toBuffer();
  parts.push({ input: b, left: Math.round(i * (w * S + 12)), top: 0 });
}
await sharp({ create: { width: Math.round(K * (w * S + 12)), height: Math.round(seg * S), channels: 3, background: '#f00' } }).composite(parts).png().toFile(out);
console.log('segment px', seg, 'each column covers native y', t, '+', seg, '* i');
