// Screenshots of a station route (or any route) at desktop and phone sizes, on the host GPU.
// Run: node docs/wip/2026-11-27-station-lod/shot.mjs <outDir> <route> [hook] [waitMs]
import { chromium } from 'playwright';
const [out, route, hook, wait = '3000'] = process.argv.slice(2);
const BASE = process.env.DEV_URL ?? 'http://localhost:5199';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'],
});
for (const [name, vp] of [
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
]) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: name === 'phone' ? 2 : 1 });
  await page.goto(BASE + route, { waitUntil: 'load', timeout: 120000 });
  if (hook) await page.waitForFunction((h) => typeof window[h] === 'function', hook, { timeout: 60000 });
  await page.waitForTimeout(Number(wait));
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
}
await browser.close();
console.log('shots in', out);
