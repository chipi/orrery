import { chromium } from '/work/orrery/worktrees/0.9.5/node_modules/playwright/index.mjs';
import fs from 'node:fs';
// node launch-shot.mjs <outDir> <mission> <t,t,...> [WxH]: /fly launch frames at scene times t (s).
const [out, id, ts, vp = '1280x800'] = process.argv.slice(2);
const [w, h] = vp.split('x').map(Number);
const DEV = process.env.DEV_URL ?? 'http://localhost:5180';
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
page.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text().slice(0, 300)));
await page.goto(`${DEV}/fly?mission=${id}&launch=1&debug=1`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => typeof window.__flyLaunchT === 'function', null, { timeout: 90000 });
await page.waitForTimeout(4000);
for (const t of ts.split(',').map(Number)) {
  await page.evaluate((t) => window.__flyLaunchT(t), t);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${id}-${String(t).padStart(5, '0')}.png` });
}
console.log('errors:', errs.length ? errs.join('\n') : 'none');
await b.close();
