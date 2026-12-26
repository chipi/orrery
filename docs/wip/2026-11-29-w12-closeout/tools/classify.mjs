import sharp from 'sharp';
const [f, box] = process.argv.slice(2);
const [x0, y0, x1, y1] = box.split(',').map(Number);
const { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true });
const cls = { red: [], white: [], dark: [] };
for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
  const i = (y * info.width + x) * info.channels; const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  if (r > g + 45 && r > b + 45) cls.red.push([r, g, b]);
  else if (l > 175 && Math.abs(r - b) < 30) cls.white.push([r, g, b]);
  else if (l < 70) cls.dark.push([r, g, b]);
}
const hx = (a) => a.length ? '#' + [0, 1, 2].map((k) => Math.round(a.reduce((s, p) => s + p[k], 0) / a.length).toString(16).padStart(2, '0')).join('') : '-';
console.log(info.width, info.height, Object.entries(cls).map(([k, v]) => `${k} ${v.length} ${hx(v)}`).join(' | '));
