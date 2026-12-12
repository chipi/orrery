import { test, expect } from '@playwright/test';

/**
 * An Earth-orbit flight left on its opening card plays its launch when the card ends on its own,
 * as PROCEED does. The timed end went to the interplanetary cruise view instead: Earth alone at
 * DAY 0, "playing" at 0.4x with nothing moving and no launch, the "stuck after I press play" the
 * operator saw on their phone (2026-12-12). PROCEED forked on Earth orbit; the timed end did not.
 */
test('an Earth-orbit flight (STS-1) left on its opening card plays its launch', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=sts-1');
  const skip = page.getByTestId('fly-opening-skip');
  await expect(skip).toBeVisible({ timeout: 30_000 });
  // No tap: the card ends on its own.
  await expect(skip).toHaveCount(0, { timeout: 45_000 });
  await expect(page.getByTestId('launch-scene')).toBeVisible({ timeout: 15_000 });
});

test('an interplanetary flight (Voyager 1) left on its opening card runs its cruise', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=voyager-1');
  const skip = page.getByTestId('fly-opening-skip');
  await expect(skip).toBeVisible({ timeout: 30_000 });
  await expect(skip).toHaveCount(0, { timeout: 45_000 });
  const scrub = page.locator('input.scrub');
  const at = Number(await scrub.inputValue());
  await expect
    .poll(async () => Number(await scrub.inputValue()), { timeout: 15_000 })
    .toBeGreaterThan(at);
  await expect(page.getByTestId('launch-scene')).toHaveCount(0);
});
