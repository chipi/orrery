import sharp from 'sharp';
const m = await sharp(process.argv[2]).metadata();
console.log(m.space, m.channels, m.width, m.height);
