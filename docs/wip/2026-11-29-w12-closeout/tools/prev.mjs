import sharp from 'sharp';
const [f, out, w, ext] = process.argv.slice(2);
let img = sharp(f);
if (ext) { const [l, t, ww, h] = ext.split(',').map(Number); img = img.extract({ left: l, top: t, width: ww, height: h }); }
const m = await sharp(f).metadata();
console.log(m.width, m.height);
await img.resize(Number(w)).toFile(out);
