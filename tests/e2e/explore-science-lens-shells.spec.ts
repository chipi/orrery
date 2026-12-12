import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * /explore science lens on every scale shell (WS-3, RFC-039 Contract D). The
 * former bespoke chip rows (neighbourhood constellations/deep-sky/HR/light-cones,
 * Milky Way rotation/dark-matter/populations) are retired: every shell now surfaces
 * its teaching layers through the one ScienceLayersPanel; the lens-story moved to the
 * level card, opened from the level picker's ladder (C8, UXD-027). Each shell is
 * reached with the build-safe ?context=<shell> deep-link; the master lens is turned
 * on by setting the same attribute the Nav toggle writes, then the panel is expanded.
 */

/** Cross out to `shell` and wait until it's genuinely the active scale before
 * touching the lens — on mobile the multi-shell cross-out settles slower, so
 * asserting too early reads the still-active inner shell's lens. */
async function gotoShell(page: Page, shell: string): Promise<void> {
  await page.goto(`/explore?context=${shell}`);
  await expect(page.getByTestId(`explore-scale-rung-${shell}`)).toHaveAttribute(
    'aria-current',
    'true',
    { timeout: 15_000 },
  );
}

async function openLens(page: Page): Promise<void> {
  await page.evaluate(() => document.documentElement.setAttribute('data-science-lens', 'on'));
  const head = page.locator('[data-testid="science-lens-panel"] .panel-head');
  await expect(head).toBeVisible({ timeout: 15_000 });
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}

/** The level card's panel opens from Read more at the foot of the level picker's ladder. */
async function openLevelCard(page: Page): Promise<void> {
  const picker = page.getByTestId('explore-scale-toggle');
  if ((await picker.getAttribute('aria-expanded')) !== 'true') await picker.click();
  await page.getByTestId('explore-level-more').click();
  await expect(page.getByTestId('explore-level-card')).toBeVisible();
}

test.describe('/explore — per-shell science lens (WS-3)', () => {
  test('the neighbourhood lens surfaces its teaching layers', async ({ page }) => {
    await gotoShell(page, 'neighborhood');
    await openLens(page);
    const panel = page.locator('[data-testid="science-lens-panel"]');
    // At least one promoted teaching layer is present; the story is the level card's (C8).
    await expect(panel).toContainText(/Constellations/);
    await expect(panel).toContainText(/HR Diagram/);
    await expect(panel.locator('a.lens-story')).toHaveCount(0);
    await openLevelCard(page);
    await expect(page.getByTestId('explore-level-card')).toContainText(/nearest stars/i);
  });

  test('the Milky Way lens surfaces its overlays', async ({ page }) => {
    await gotoShell(page, 'milky-way');
    await openLens(page);
    const panel = page.locator('[data-testid="science-lens-panel"]');
    await expect(panel).toContainText(/Rotation curve/i);
    await expect(panel).toContainText(/Dark-matter halo/i);
  });

  test('the Local Group story and its learn links live in the level card, not the lens', async ({
    page,
  }) => {
    await gotoShell(page, 'local-group');
    await page.evaluate(() => document.documentElement.setAttribute('data-science-lens', 'on'));
    // The story (C8, UXD-027) is the level card, opened from the level picker's ladder: lens on
    // or off, with its /science sections. A shell with no layers has no lens panel.
    const card = page.getByTestId('explore-level-card');
    await openLevelCard(page);
    await expect(card).toContainText(/Andromeda/i);
    await expect(card.locator('a[href$="/science/observation/local-group"]')).toBeVisible();
    await expect(page.locator('[data-testid="science-lens-panel"]')).toHaveCount(0);
  });

  test('a shell with no overlays yet has a card and no lens panel', async ({ page }) => {
    await gotoShell(page, 'local-sheet');
    await page.evaluate(() => document.documentElement.setAttribute('data-science-lens', 'on'));
    await openLevelCard(page);
    await expect(page.getByTestId('explore-level-card')).toHaveAttribute(
      'aria-label',
      /Local Sheet/i,
    );
    await expect(page.locator('[data-testid="science-lens-panel"]')).toHaveCount(0);
  });

  test('the nav Science Lens toggle is disabled on a level with no layers and enabled where there are some', async ({
    page,
  }) => {
    await gotoShell(page, 'local-group');
    const toggle = page.locator('.lens-toggle').first();
    await expect(toggle).toBeDisabled();
    await expect(toggle).toHaveAttribute('aria-disabled', 'true');
    await gotoShell(page, 'milky-way');
    await expect(toggle).toBeEnabled();
  });
});

// The lens panel sat under the page's top control row on /explore and the world scenes at laptop
// widths ("SCIENCE LENS" hidden behind the chips). It now drops below the row.
for (const path of ['/explore', '/earth']) {
  test(`${path}: the lens panel sits below the top control row, not under it`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'the phone layout has its own drawer and offset');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    await waitForHydration(page);
    await page.evaluate(() => document.documentElement.setAttribute('data-science-lens', 'on'));
    const panel = page.locator('[data-testid="science-lens-panel"]');
    await expect(panel).toBeVisible({ timeout: 15_000 });
    const rowBottom = await page
      .locator('.hud-controls')
      .first()
      .evaluate((el) => el.getBoundingClientRect().bottom);
    const panelTop = await panel.evaluate((el) => el.getBoundingClientRect().top);
    expect(panelTop).toBeGreaterThanOrEqual(rowBottom);
  });
}
