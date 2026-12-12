import { test, expect } from '@playwright/test';

/**
 * Over the opening card the play bar's chip offers play, and pressing it starts the film: the launch
 * where the card offers "Start with launch", else what PROCEED does.
 * It read "Pause" there and paused the card's timer, so a visitor who pressed it got a frozen card
 * (operator 2026-12-12, on their phone).
 */
test('the play chip over the opening card proceeds to the launch (STS-1)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=sts-1');
  await expect(page.getByTestId('fly-opening-skip')).toBeVisible({ timeout: 30_000 });
  const chip = page.locator('[data-audio-stage="fly-play"]');
  await expect(chip).toHaveAttribute('aria-label', /play/i);
  await chip.click({ force: true });
  await expect(page.getByTestId('fly-opening-skip')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByTestId('launch-scene')).toBeVisible({ timeout: 15_000 });
  await expect(chip).toHaveAttribute('aria-label', /pause/i);
});

test('the play chip over the opening card starts with the launch where the card offers one (Apollo 11)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=apollo11');
  await expect(page.getByTestId('fly-opening-launch')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-audio-stage="fly-play"]').click({ force: true });
  await expect(page.getByTestId('launch-scene')).toBeVisible({ timeout: 15_000 });
});
