import { chromium } from '/work/orrery/worktrees/0.9.5/node_modules/playwright/index.mjs';
import fs from 'node:fs';
// node winged-shot.mjs <outDir> <mission> <t,...> [WxH]: open /fly?mission=<id>&winged=1, seek the
// winged return to each scene time and shoot it.
const [out, id, ts, vp = '1280x800'] = process.argv.slice(2);
const [w, h] = vp.split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://localhost:5180/fly?mission=${id}&winged=1`, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(6000);
const go = page.getByRole('button', { name: /proceed to simulation/i });
if (await go.count()) await go.first().click();
await page.waitForFunction(() => typeof window.__flyWingedT === 'function', null, { timeout: 120000 });
for (const t of ts.split(',').map(Number)) {
  await page.evaluate((v) => window.__flyWingedT(v), t);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${id}-${t}-${w}.png` });
}
console.log('errors:', errs.length ? errs.join(' | ') : 'none');
await b.close();
