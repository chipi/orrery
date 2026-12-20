import sharp from 'sharp';
const [f, page, out, scale] = process.argv.slice(2);
const b = sharp(f, { page: Number(page) });
const m = await b.metadata();
await b.resize(Math.round(m.width * Number(scale)), null, { kernel: 'nearest' }).png().toFile(out);
console.log(m.width, m.pageHeight ?? m.height);
