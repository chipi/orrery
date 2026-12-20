import sharp from 'sharp';
const [f, out] = process.argv.slice(2);
const m = await sharp(f, { animated: true }).metadata();
console.log('pages', m.pages, m.width, m.pageHeight);
const n = m.pages;
const picks = [0, Math.floor(n * 0.5), Math.floor(n * 0.75), n - 1];
const tiles = await Promise.all(picks.map((p) => sharp(f, { page: p }).resize(560).png().toBuffer()));
const h = Math.round((m.pageHeight / m.width) * 560);
await sharp({ create: { width: 1120, height: h * 2, channels: 3, background: '#000' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % 2) * 560, top: Math.floor(i / 2) * h })))
  .png().toFile(out);
console.log('frames', picks.join(','));
