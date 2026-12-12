// Record whole /fly flights as films for social media: 1920x1080, 25 fps, H.264 (CRF 18), HUD on
// as the site shows it, from the "start with launch" press to the end of the flight.
//
//   node scripts/record-flights.mjs <outDir> <missionId…>
//   node scripts/record-flights.mjs <outDir> --iconic        every mission with beats (flight-beats.ts)
//
// Env: BASE (default http://localhost:4173, `npx vite preview` of a production build; record from a
// build, not the dev server, which links shaders with its debug checks on), CAP_S (longest film,
// s, default 700), STILL_S (stop once the play bar has not moved for this long, default 60: a
// held beat can pause it for tens of seconds), RENDERER=swiftshader (software GL when the GPU
// is unusable: the film then plays at what the CPU can draw, so it stutters).
//
// The page plays in real time, so a film takes as long as the flight it shows. Needs ffmpeg.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 1920;
const H = 1080;
const BASE = process.env.BASE ?? 'http://localhost:4173';
const CAP_S = Number(process.env.CAP_S ?? 700);
const STILL_S = Number(process.env.STILL_S ?? 60);
const GPU = [
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  '--use-angle=vulkan',
  '--enable-features=Vulkan',
];
const SOFTWARE = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

/** The missions with beats: the keys of FLIGHT_BEATS, read from the source. */
function iconicIds() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const src = readFileSync(join(root, 'src/lib/fly/flight-beats.ts'), 'utf8');
  const body = src.slice(src.indexOf('export const FLIGHT_BEATS'));
  return [...body.matchAll(/^ {2}'?([a-z0-9-]+)'?: \[/gm)].map((m) => m[1]);
}

const [out, ...rest] = process.argv.slice(2);
const ids = rest.includes('--iconic') ? iconicIds() : rest;
if (!out || !ids.length) {
  console.error('usage: node scripts/record-flights.mjs <outDir> <missionId…> | --iconic');
  process.exit(2);
}
execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
mkdirSync(out, { recursive: true });
const args = process.env.RENDERER === 'swiftshader' ? SOFTWARE : GPU;

for (const id of ids) {
  const raw = join(out, `.raw-${id}`);
  rmSync(raw, { recursive: true, force: true });
  const browser = await chromium.launch({ args });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir: raw, size: { width: W, height: H } },
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/fly?mission=${id}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const launch = page.getByTestId('fly-opening-launch');
  const proceed = page.getByTestId('fly-opening-skip');
  await Promise.race([
    launch.waitFor({ timeout: 60_000 }),
    proceed.waitFor({ timeout: 60_000 }),
  ]).catch(() => {});
  // A flight without a launch starts from PROCEED.
  const t0 = Date.now();
  if (await launch.count()) await launch.click();
  else if (await proceed.count()) await proceed.click();
  let last = -1;
  let still = 0;
  while ((Date.now() - t0) / 1000 < CAP_S) {
    await page.waitForTimeout(1000);
    const v = await page.evaluate(() => Number(document.querySelector('input.scrub')?.value ?? -1));
    still = Math.abs(v - last) < 1e-4 && v > 0.05 ? still + 1 : 0;
    last = v;
    if (v >= 0.999 && still >= 3) break;
    if (still >= STILL_S) break;
  }
  const secs = Math.round((Date.now() - t0) / 1000);
  const video = page.video();
  await ctx.close();
  await browser.close();
  const webm = await video.path();
  const mp4 = join(out, `${id}.mp4`);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    webm,
    '-c:v',
    'libx264',
    '-crf',
    '18',
    '-preset',
    'slow',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    mp4,
  ]);
  rmSync(raw, { recursive: true, force: true });
  // end < 0.999 means the cap or the stall stopped it before the flight's end.
  console.log(id, `${secs}s`, `end=${last.toFixed(3)}`, mp4);
}
