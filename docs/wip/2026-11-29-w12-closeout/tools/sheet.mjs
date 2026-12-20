import sharp from 'sharp';
const [out, ...files] = process.argv.slice(2);
const W = 480;
const tiles = [];
for (const f of files) { const b = await sharp(f).resize(W).png().toBuffer(); const m = await sharp(b).metadata(); tiles.push({ b, h: m.height }); }
const H = Math.max(...tiles.map((t) => t.h));
const cols = 3, rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#000' } })
  .composite(tiles.map((t, i) => ({ input: t.b, left: (i % cols) * W, top: Math.floor(i / cols) * H })))
  .png().toFile(out);
