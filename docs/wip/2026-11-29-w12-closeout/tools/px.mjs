import sharp from 'sharp';
const [file, out] = process.argv.slice(2);
const img = sharp(file);
const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
const px = (x, y) => {
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
};
// red-orange canopy pixels: r high, g and b low
const red = [];
const xs = [], ys = [];
for (let y = 0; y < info.height; y++)
  for (let x = 0; x < info.width; x++) {
    const [r, g, b] = px(x, y);
    if (x >= 215 && x <= 300 && y < 125 && r > 80 && r > g * 1.4 && r > b * 1.5) {
      red.push([r, g, b]);
      xs.push(x);
      ys.push(y);
    }
  }
const avg = (a, k) => Math.round(a.reduce((s, p) => s + p[k], 0) / a.length);
console.log('canopy pixels', red.length, 'mean rgb', avg(red, 0), avg(red, 1), avg(red, 2));
// columns with red, clustered
const cols = [...new Set(xs)].sort((a, b) => a - b);
let runs = [], s = cols[0], p = cols[0];
for (const c of cols.slice(1)) { if (c > p + 3) { runs.push([s, p]); s = c; } p = c; }
runs.push([s, p]);
console.log('red x-runs', JSON.stringify(runs));
for (const [a, b] of runs) {
  const yy = ys.filter((_, i) => xs[i] >= a && xs[i] <= b);
  console.log(`  x ${a}-${b} (${b - a + 1}px) y ${Math.min(...yy)}-${Math.max(...yy)} (${Math.max(...yy) - Math.min(...yy) + 1}px)`);
}
// sky and ground samples
console.log('sky', px(60, 15), px(300, 10), 'ground', px(60, 180), px(300, 182), 'runway', px(200, 162));
if (out) await sharp(file).resize(info.width * 3).toFile(out);
