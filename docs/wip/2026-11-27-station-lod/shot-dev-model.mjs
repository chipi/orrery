// One card of /dev/models, enlarged: the model's card scrolled into view and shot.
// Run: node docs/wip/2026-11-27-station-lod/shot-dev-model.mjs <out.png> <family-id> [<family-id> …]
import { chromium } from 'playwright';
const [out, ...ids] = process.argv.slice(2);
const BASE = process.env.DEV_URL ?? 'http://localhost:5199';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await page.goto(BASE + '/dev/models', { waitUntil: 'load', timeout: 180000 });
for (const id of ids) {
  const card = page.locator(`[data-model-id="${id}"]`);
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await card.screenshot({ path: out.replace('.png', `-${id}.png`) });
}
await browser.close();
