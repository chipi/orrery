import { test, expect } from '@playwright/test';

/**
 * Until the ?mission= JSON lands, /fly holds the default scenario, and that scenario armed an
 * opening of its own. A SKIP pressed in that window skipped the default's opening; the mission
 * then applied, re-armed its own and played it in full (up to 22 s). On a slow link a reader saw
 * their SKIP ignored, and on the landscape e2e runner every /fly?mission= test paid the full
 * opening (Curiosity's phase-marker tests: ~21 s each, one past the 30 s limit on main 33ec4685927).
 *
 * The mission JSON is held here so the window is wide on any machine.
 */

test('no opening shows while a ?mission= link loads, and one SKIP then ends the opening', async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/data/missions/mars/curiosity.json', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/fly?mission=curiosity');
  const skip = page.getByTestId('fly-opening-skip');
  await page.waitForTimeout(2_000);
  await expect(skip).toHaveCount(0);

  const landed = page.waitForResponse('**/data/missions/mars/curiosity.json');
  release();
  await landed;
  await expect(skip).toBeVisible({ timeout: 10_000 });
  await skip.click();
  await expect(skip).toHaveCount(0);
  await page.waitForTimeout(2_000);
  await expect(skip).toHaveCount(0);
});
