import { test, expect } from '@playwright/test';

/**
 * The cruise does not rebuild its trajectory tubes while a Moon mission plays. Their $effect called
 * the apsides update, which reads the film's day on a Moon mission, so every frame the clock moved
 * rebuilt both 601-point tubes (Apollo 11, ~30 rebuilds a second; 29-33 ms of script a frame on
 * the phone profile against 13-14 ms without). Counted through the test hook, never timed.
 */
test('the Moon cruise does not rebuild its tubes while it plays (Apollo 11)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=apollo11');
  await page.waitForFunction(() => window.__flyMissionId?.() === 'apollo11');
  const skip = page.getByTestId('fly-opening-skip');
  await expect(skip).toBeVisible({ timeout: 30_000 });
  await skip.click();
  const day = () =>
    page
      .getByTestId('fly-render-state')
      .evaluate((el) => Number((el as HTMLElement).dataset.simDay));
  const start = await day();
  await expect.poll(day, { timeout: 30_000 }).not.toBe(start);
  const before = await page.evaluate(() => window.__flyTubeBuilds?.() ?? -1);
  const from = await day();
  await page.waitForTimeout(3_000);
  const after = await page.evaluate(() => window.__flyTubeBuilds?.() ?? -1);
  expect(await day(), 'the film played while counting').not.toBe(from);
  expect(before, 'the hook reports the tubes built at load').toBeGreaterThan(0);
  expect(after - before, 'tube rebuilds in 3 s of play').toBe(0);
});
