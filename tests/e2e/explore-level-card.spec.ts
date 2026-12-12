import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * /explore "what you are looking at" card (C8, E9, UXD-027). Operator 2026-12-07: its ⓘ fold chip
 * split the phone's top row in two, so the level's line (three lines at most) sits at the foot of
 * the level picker's ladder, and its Read more opens the whole card (the home-grid text, the
 * story, up to five /science sections) in a side panel that closes on its ×, as the INDEX does.
 * Follows the level; gone in 2D and in a takeover. The picker chip and the nav dropdown draw the
 * same glyphs (E10).
 */

const LEVELS: Array<{ id: string; name: RegExp }> = [
  { id: 'solar-system', name: /^Solar System$/i },
  { id: 'neighborhood', name: /^Stellar Neighborhood$/i },
  { id: 'milky-way', name: /^Milky Way$/i },
  { id: 'local-group', name: /^Local Group$/i },
  { id: 'local-sheet', name: /^Local Sheet$/i },
  { id: 'virgo', name: /^Virgo Supercluster$/i },
  { id: 'laniakea', name: /^Laniakea$/i },
  { id: 'cosmic-web', name: /^Cosmic Web$/i },
];

const card = (p: Page) => p.getByTestId('explore-level-card');
const picker = (p: Page) => p.getByTestId('explore-scale-toggle');

async function gotoLevel(page: Page, id: string): Promise<void> {
  await page.goto(`/explore?context=${id}`);
  await waitForHydration(page);
  await expect(page.getByTestId(`explore-scale-rung-${id}`)).toHaveAttribute(
    'aria-current',
    'true',
    { timeout: 30_000 },
  );
  await expect(picker(page)).toBeVisible({ timeout: 15_000 });
}

/** Open the picker's ladder, then the card's panel from its Read more. */
async function open(page: Page): Promise<void> {
  if ((await picker(page).getAttribute('aria-expanded')) !== 'true') await picker(page).click();
  await expect(picker(page)).toHaveAttribute('aria-expanded', 'true');
  await page.getByTestId('explore-level-more').click();
  await expect(card(page)).toBeVisible();
}

test.describe.configure({ timeout: 90_000 });

test.describe('/explore — level card (C8)', () => {
  for (const lv of LEVELS) {
    test(`${lv.id}: the panel names the level, says what it is and links up to five /science sections`, async ({
      page,
    }) => {
      await gotoLevel(page, lv.id);
      await expect(card(page)).toHaveCount(0);
      await open(page);
      await expect(picker(page)).toHaveAttribute('aria-expanded', 'false');
      await expect(picker(page).locator('.toggle-label')).toHaveText(lv.name);
      await expect(card(page).locator('.name')).toHaveText(lv.name);
      await expect(page.getByTestId('explore-level-card-lead')).not.toBeEmpty();
      const links = page.getByTestId('explore-level-card-links').locator('a');
      await expect(links.first()).toBeVisible({ timeout: 15_000 });
      const n = await links.count();
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(5);
      for (let i = 0; i < n; i++)
        await expect(links.nth(i)).toHaveAttribute('href', /\/science\/[a-z-]+\/[a-z0-9-]+$/);
      await expect(card(page).locator('svg.scale-glyph-icon')).toHaveCount(0);
    });
  }

  test('the links read as the sections’ titles, not their slugs', async ({ page }) => {
    await gotoLevel(page, 'milky-way');
    await open(page);
    await expect(page.getByTestId('explore-level-card-links').locator('a').first()).toContainText(
      /Our galaxy/i,
      { timeout: 20_000 },
    );
  });

  test('no fold chip in the row; the summary is at most three lines; the × closes the panel', async ({
    page,
  }) => {
    await gotoLevel(page, 'virgo');
    await expect(page.getByTestId('explore-level-card-toggle')).toHaveCount(0);
    await picker(page).click();
    const lead = page.getByTestId('explore-level-summary').locator('.summary-lead');
    await expect(lead).toBeVisible();
    const lines = await lead.evaluate(
      (e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight),
    );
    expect(lines).toBeLessThanOrEqual(3.05);
    await page.getByTestId('explore-level-more').click();
    await expect(card(page)).toBeVisible();
    await page.getByTestId('explore-level-card-close').click();
    await expect(card(page)).toHaveCount(0);
  });

  test('the card follows the level: jumping out through the picker changes its name', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === 'mobile-landscape-chromium',
      'multi-scene walk starves the 2-CPU landscape shard',
    );
    await gotoLevel(page, 'solar-system');
    await open(page);
    await picker(page).click();
    await page.getByTestId('explore-scale-rung-neighborhood').click();
    await expect(card(page)).toHaveAttribute('aria-label', /Stellar Neighborhood/i, {
      timeout: 40_000,
    });
  });

  test('gone in 2D and in a black-hole takeover', async ({ page, isMobile }) => {
    await gotoLevel(page, 'solar-system');
    await open(page);
    const viewToggle = isMobile
      ? page.getByTestId('explore-view-toggle-mobile')
      : page.getByTestId('explore-view-toggle');
    await viewToggle.click();
    await expect(picker(page)).toBeHidden();
    await expect(card(page)).toHaveCount(0);
    await viewToggle.click();
    await expect(picker(page)).toBeVisible();

    await page.goto('/explore?bh=sagittarius-a-star');
    await waitForHydration(page);
    await expect(page.getByTestId('explore-scale-picker')).toBeHidden({ timeout: 40_000 });
    await expect(card(page)).toHaveCount(0);
  });
});
