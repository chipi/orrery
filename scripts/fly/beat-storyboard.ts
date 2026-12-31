/**
 * A storyboard of every signature beat (flight-beats.ts, ADR-101): each beat opened by its public
 * `/fly?mission=<id>&beat=<n>` link, on desktop (1280 x 800) and a phone (Pixel 5), three frames
 * a beat (when it shows, then 4 s and 8 s on), with a line per beat in index.jsonl and contact
 * sheets to read by eye. Given --against (an earlier run's folder), the sheets set each frame
 * beside the earlier one: the "as it once was" check of beat-check-learnings.md, without a second
 * server.
 *
 *   npx tsx scripts/fly/beat-storyboard.ts --base <url> --out <abs dir> [--against <abs dir>]
 *     [--vp desktop|phone|both] [--missions a,b] [--frames 3]
 *
 *   --base     a running site: a preview build (as e2e serves it) or a dev server, e.g.
 *              http://localhost:4173, or scripts/baseline-worktree.mjs's server for an older ref
 *   --out      where the frames, index.jsonl and sheets/ go (kept out of git; the operator decides
 *              where a release's set is stored)
 *
 * Every link carries ?quality=low, the tier a software renderer starts on, so the frames are the
 * same as without it, and a chosen tier keeps the performance toast away (offersDemotion). A beat
 * that does not show within 150 s is retried once (a dev server under load drops imports).
 * Exit 1 when any beat failed; the failures are listed last.
 */
import { mkdirSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices, type Browser, type Page } from '@playwright/test';
import { FLIGHT_BEATS, type FlightBeat } from '../../src/lib/fly/flight-beats';

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const base = arg('--base');
const out = arg('--out');
const against = arg('--against');
if (!base || !out) {
  console.error(
    'usage: --base <url> --out <abs dir> [--against <abs dir>] [--vp both] [--missions a,b]',
  );
  process.exit(2);
}
const vpArg = arg('--vp') ?? 'both';
if (!['both', 'desktop', 'phone'].includes(vpArg)) {
  console.error(`--vp must be desktop, phone or both, not ${vpArg}`);
  process.exit(2);
}
const vps = vpArg === 'both' ? ['desktop', 'phone'] : [vpArg];
if (against && resolve(against) === resolve(out)) {
  console.error('--against must be an earlier run, not the --out folder (it would be emptied)');
  process.exit(2);
}
const only = arg('--missions')?.split(',');
const frames = Number(arg('--frames') ?? 3);
mkdirSync(resolve(out, 'frames'), { recursive: true });
const index = resolve(out, 'index.jsonl');
writeFileSync(index, '');

interface Shot {
  mission: string;
  n: number;
  view: FlightBeat['view'];
  vp: string;
  ok: boolean;
  secs: number;
  /** The page's clean-frame state when the beat showed (a second after its caption). */
  frame: boolean;
  caption: string | null;
  errors: string[];
  files: string[];
}

async function open(page: Page, b: FlightBeat): Promise<boolean> {
  // A beat without an event has no caption: its clean frame shows instead.
  const shown =
    b.event == null
      ? page.locator('.fly.beat-frame, .descent.beat-clean').first()
      : page.locator('[data-testid$="beat-caption"]:visible').first();
  try {
    await shown.waitFor({ state: b.event == null ? 'attached' : 'visible', timeout: 150_000 });
    return true;
  } catch {
    return false;
  }
}

async function shoot(browser: Browser, mission: string, n: number, b: FlightBeat, vp: string) {
  const name = `${mission}-${String(n).padStart(2, '0')}-${vp}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctx = await browser.newContext(
      vp === 'phone' ? { ...devices['Pixel 5'] } : { viewport: { width: 1280, height: 800 } },
    );
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    const t0 = Date.now();
    await page.goto(`${base}/fly?mission=${mission}&beat=${n}&quality=low`, {
      waitUntil: 'domcontentloaded',
    });
    const ok = await open(page, b);
    const secs = Math.round((Date.now() - t0) / 1000);
    const files: string[] = [];
    let frame = false;
    let caption: string | null = null;
    if (ok) {
      await page.waitForTimeout(1000);
      frame = await page.evaluate(
        () => !!document.querySelector('.fly.beat-frame, .descent.beat-clean'),
      );
      caption = await page.evaluate(
        () => document.querySelector('.beat-caption')?.textContent?.trim().slice(0, 80) ?? null,
      );
      for (let k = 0; k < frames; k++) {
        if (k) await page.waitForTimeout(4000);
        const f = `frames/${name}-${k}.png`;
        await page.screenshot({ path: resolve(out!, f) });
        files.push(f);
      }
    }
    const shot: Shot = {
      mission,
      n,
      view: b.view,
      vp,
      ok,
      secs,
      frame,
      caption,
      errors,
      files,
    };
    await ctx.close();
    if (ok || attempt === 1) return shot;
  }
  throw new Error('unreachable');
}

function sheet(vp: string, shots: Shot[], k: number): string {
  // A phone frame is tall: a landscape cell would show it 138 px wide.
  const [w, h] = vp === 'phone' ? [240, 520] : [480, 300];
  const cell = (src: string | null, label: string) =>
    `<figure style="margin:0;width:${w}px"><div style="height:${h}px;background:#000">${
      src
        ? `<img src="${pathToFileURL(src).href}" style="width:${w}px;height:${h}px;object-fit:contain">`
        : ''
    }</div><figcaption style="color:#ff0;font:12px sans-serif">${label}</figcaption></figure>`;
  const rows = shots
    .filter((s) => s.files.length)
    .map((s) =>
      s.files
        .map((f) => {
          const now = cell(resolve(out!, f), `${f.replace('frames/', '')}${s.ok ? '' : ' FAIL'}`);
          if (!against) return now;
          const was = resolve(against, f);
          return (
            cell(existsSync(was) ? was : null, `was: ${existsSync(was) ? 'yes' : 'none'}`) + now
          );
        })
        .join(''),
    );
  const cols = (against ? 2 : 1) * frames;
  return `<html><body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px">${rows.join('')}</body></html><!-- ${vp} ${k} -->`;
}

const browser = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const shots: Shot[] = [];
for (const [mission, beats] of Object.entries(FLIGHT_BEATS)) {
  if (only && !only.includes(mission)) continue;
  for (const [n, b] of beats.entries())
    for (const vp of vps) {
      const s = await shoot(browser, mission, n, b, vp);
      shots.push(s);
      appendFileSync(index, JSON.stringify(s) + '\n');
      console.log(
        `${s.ok ? 'ok  ' : 'FAIL'} ${mission} ${n} ${b.view} ${vp} ${s.secs}s frame=${s.frame}` +
          (s.errors.length ? ` errors=${s.errors.length}` : ''),
      );
    }
}

// Contact sheets: eight beats a sheet, one sheet set per viewport.
mkdirSync(resolve(out, 'sheets'), { recursive: true });
const page = await browser.newPage();
for (const vp of vps) {
  const mine = shots.filter((s) => s.vp === vp);
  for (let k = 0; k * 8 < mine.length; k++) {
    const html = resolve(out, `sheets/${vp}-${String(k).padStart(2, '0')}.html`);
    writeFileSync(html, sheet(vp, mine.slice(k * 8, k * 8 + 8), k));
    await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    await page.screenshot({ path: html.replace(/\.html$/, '.png'), fullPage: true });
  }
}
await browser.close();

const failed = shots.filter((s) => !s.ok);
console.log(
  `${shots.length - failed.length} of ${shots.length} beats shown; sheets in ${out}/sheets`,
);
for (const s of failed) console.log(`FAILED ${s.mission} ${s.n} ${s.view} ${s.vp}`);
process.exit(failed.length ? 1 : 0);
