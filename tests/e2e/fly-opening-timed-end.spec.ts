import { test, expect } from '@playwright/test';

/**
 * A flight left on its opening card plays from its start when the card ends on its own, as a press
 * of play does: the launch, for every flight that has one (operator, 2026-12-12). The timed end
 * went to the cruise: an Earth-orbit flight then sat at DAY 0, "playing" at 0.4x with nothing
 * moving, the "stuck after I press play" the operator saw on their phone; an interplanetary
 * flight left out its own launch (Apollo 11 never left the pad unless the visitor pressed).
 */
for (const mission of ['sts-1', 'apollo11', 'voyager-1']) {
  test(`a flight (${mission}) left on its opening card plays its launch`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(`/fly?mission=${mission}`);
    const skip = page.getByTestId('fly-opening-skip');
    await expect(skip).toBeVisible({ timeout: 30_000 });
    // No tap: the card ends on its own.
    await expect(skip).toHaveCount(0, { timeout: 45_000 });
    await expect(page.getByTestId('launch-scene')).toBeVisible({ timeout: 15_000 });
  });
}
