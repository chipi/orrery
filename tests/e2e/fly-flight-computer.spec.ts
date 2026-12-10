import { test, expect, type Page } from '@playwright/test';

/**
 * "Who's flying": /fly names the computer flying each moment. On desktop it is a HUD panel under
 * the flight plan with its line of theory and plain links to /science and the Lab; on a phone, a
 * line of text in the bottom strip (no links). Nothing opens on a click. Which mode flies when is
 * unit-tested in the kernel (systems/flight-computer-modes.test.ts); this spec covers the wired UI.
 */

const tag = (page: Page) =>
  page
    .locator(
      '[data-testid="flight-computer-panel"]:visible, [data-testid="flight-computer-tag"]:visible',
    )
    .first();

/** The panel's links, where the panel is shown (desktop). */
async function expectLinks(page: Page, science: RegExp, lab: RegExp): Promise<void> {
  const panel = page.getByTestId('flight-computer-panel');
  if (!(await panel.isVisible())) return;
  await expect(panel.getByTestId('flight-computer-science')).toHaveAttribute('href', science);
  await expect(panel.getByTestId('flight-computer-lab')).toHaveAttribute('href', lab);
}

test('the landing names its throttle computer and links the theory and the Lab', async ({
  page,
}) => {
  await page.goto('/fly?mission=apollo11&descent=1');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', 'landing-throttle', {
    timeout: 20_000,
  });
  await expectLinks(
    page,
    /\/science\/mission-phases\/propulsive-landing$/,
    /\/lab\?goal=landing-computer$/,
  );
});

test('a lunar-return entry opens on the lift-up hold', async ({ page }) => {
  await page.goto('/fly?mission=apollo8&descent=1');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', 'entry-lift-up', { timeout: 20_000 });
  await expectLinks(
    page,
    /\/science\/mission-phases\/lifting-entry$/,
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
  await expectLinks(page, /\/science\/mission-phases\//, /\/lab\?goal=flying-computer$/);
});

test('a sample capsule falls home with no computer to name', async ({ page }) => {
  await page.goto('/fly?mission=osiris-rex&descent=1&leg=return');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', 'ballistic', { timeout: 20_000 });
  await expectLinks(
    page,
    /\/science\/mission-phases\/ballistic-coefficient$/,
    /\/lab\?goal=entry-computer$/,
  );
});

// The skip entries (ADR-105): the Apollo CMC port flies them, named as Orion's PredGuid phases and
// Chang'e's skip phases.
test("Artemis I's Orion names its PredGuid phases on the way home", async ({ page }) => {
  // Artemis I has no landing: the opening offers its return leg.
  await page.goto('/fly?mission=artemis1');
  await page.getByTestId('fly-opening-return-leg').click({ timeout: 30_000 });
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', /^orion-/, { timeout: 20_000 });
  await expectLinks(page, /\/science\/mission-phases\/skip-entry$/, /\/lab\?goal=entry-computer$/);
});

test("Chang'e 5's returner names its skip phases", async ({ page }) => {
  await page.goto('/fly?mission=change5&descent=1&leg=return');
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', /^change-/, { timeout: 20_000 });
});

test("Artemis II's Orion comes home on the range computer, no skip", async ({ page }) => {
  await page.goto('/fly?mission=artemis2');
  await page.getByTestId('fly-opening-return-leg').click({ timeout: 30_000 });
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
  await expect(tag(page)).toHaveAttribute('data-computer', /^entry-(lift-up|range)$/, {
    timeout: 20_000,
  });
});
