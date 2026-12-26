import sharp from 'sharp';
const [f, ...boxes] = process.argv.slice(2);
const { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true });
console.log(info.width, info.height);
for (const bx of boxes) {
  const [x0, y0, x1, y1] = bx.split(',').map(Number);
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * info.width + x) * info.channels; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  const h = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  console.log(bx, `#${h(r)}${h(g)}${h(b)}`);
}
