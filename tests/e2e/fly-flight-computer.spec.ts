import { test, expect, type Page } from '@playwright/test';

/**
 * "Who's flying" (the flight-computer tag): /fly names the computer flying each moment and links
 * its theory in /science and its goal in the Lab. Which mode flies when is unit-tested in the
 * kernel (systems/flight-computer-modes.test.ts); this spec covers the wired UI.
 */

const tag = (page: Page) => page.locator('[data-testid="flight-computer-tag"]').first();

async function openTag(page: Page): Promise<void> {
  await tag(page).locator('button').first().click();
  await expect(page.getByTestId('why-popover')).toBeVisible();
}

test('the landing names its throttle computer and links the theory and the Lab', async ({
  page,
}) => {
  await page.goto('/fly?mission=apollo11&descent=1');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', 'landing-throttle', {
    timeout: 20_000,
  });
  await openTag(page);
  const pop = page.getByTestId('why-popover');
  await expect(pop.locator('a[href$="/science/mission-phases/propulsive-landing"]')).toBeVisible();
  await expect(page.getByTestId('why-popover-lab')).toHaveAttribute(
    'href',
    /\/lab\?goal=landing-computer$/,
  );
});

test('a lunar-return entry opens on the lift-up hold', async ({ page }) => {
  await page.goto('/fly?mission=apollo8&descent=1');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', 'entry-lift-up', { timeout: 20_000 });
  await openTag(page);
  await expect(page.getByTestId('why-popover-lab')).toHaveAttribute(
    'href',
    /\/lab\?goal=entry-computer$/,
  );
});

test("a lunar-return entry hands over to the CMC's constant drag (ADR-104)", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=apollo8&descent=1');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  // The drag passes KA about 51 s after entry: about 17 s at the default 3× playback.
  await expect(tag(page)).toHaveAttribute('data-computer', 'cmc-constant-drag', {
    timeout: 60_000,
  });
});

test('the ascent names its guidance', async ({ page }) => {
  await page.goto('/fly?mission=apollo11&launch=1');
  await expect(page.locator('[data-testid="launch-scene"]')).toBeVisible({ timeout: 20_000 });
  // Before lift-off no computer flies; the pitch table takes over at T+0.
  await expect(tag(page)).toHaveAttribute('data-computer', /pitch-table|closed-loop/, {
    timeout: 60_000,
  });
  await openTag(page);
  await expect(page.getByTestId('why-popover-lab')).toHaveAttribute(
    'href',
    /\/lab\?goal=flying-computer$/,
  );
});

test('a sample capsule falls home with no computer to name', async ({ page }) => {
  await page.goto('/fly?mission=osiris-rex&descent=1&leg=return');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', 'ballistic', { timeout: 20_000 });
  await openTag(page);
  const pop = page.getByTestId('why-popover');
  await expect(
    pop.locator('a[href$="/science/mission-phases/ballistic-coefficient"]'),
  ).toBeVisible();
});
