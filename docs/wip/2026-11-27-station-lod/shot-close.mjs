// A closer look at /tiangong: the modules panel closed, the camera pulled in (wheel), desktop only.
// Run: node docs/wip/2026-11-27-station-lod/shot-close.mjs <out.png> [wheelSteps]
import { chromium } from 'playwright';
const [out, steps = '6'] = process.argv.slice(2);
const BASE = process.env.DEV_URL ?? 'http://localhost:5199';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(BASE + '/tiangong', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => typeof window.__tiangongPickAt === 'function', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.locator('button[aria-label*="lose"]').first().click().catch(() => {});
await page.mouse.move(720, 420);
for (let i = 0; i < Number(steps); i++) {
  await page.mouse.wheel(0, -240);
  await page.waitForTimeout(120);
}
await page.waitForTimeout(1500);
await page.screenshot({ path: out });
await browser.close();
