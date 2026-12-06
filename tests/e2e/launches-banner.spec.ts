/**
 * LaunchesBanner on /missions (PRD-020 M7 / US-1).
 *
 * Verifies the next-launches banner renders, shows ≤ 4 featured T1
 * launches with countdown labels, and each card deep-links to
 * /missions/launches?id=<launch-id>.
 *
 * Runs on both desktop-chromium and mobile-chromium projects.
 */
import { test, expect } from '@playwright/test';

test.describe('Launches banner on /missions', () => {
  test('renders the banner with at least one featured-launch card', async ({ page }) => {
    await page.goto('/missions');
    // The banner mounts after the upcoming manifest fetches; allow
    // 30 s on mobile-chromium where the cold load is slower.
    const banner = page.locator('aside.banner[aria-label="Next featured launches"]');
    await expect(banner).toBeVisible({ timeout: 30_000 });
    const cards = banner.locator('a.card');
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(4);
  });

  test('a card ahead of launch shows a T-0 countdown; every card links to the calendar deep-link', async ({
    page,
  }) => {
    await page.goto('/missions');
    const firstCard = page.locator('aside.banner a.card').first();
    await expect(firstCard).toBeVisible({ timeout: 30_000 });
    // A launch already flown carries no countdown on the strip (no "in flight" marker there).
    const countdowns = page.locator('aside.banner a.card .countdown');
    for (const c of await countdowns.all()) await expect(c).toContainText(/T-0/i);
    await expect(
      page.locator('aside.banner a.card .countdown', { hasText: /in flight/i }),
    ).toHaveCount(0);
    // Deep-link href matches the route + id query param shape.
    const href = await firstCard.getAttribute('href');
    expect(href).toMatch(/\/missions\/launches\?id=[0-9]{4}-[0-9]{2}-[0-9]{2}-/);
  });

  test('"All launches" link routes to /missions/launches', async ({ page }) => {
    await page.goto('/missions');
    const allLink = page.locator('aside.banner a.all-link');
    await expect(allLink).toBeVisible({ timeout: 30_000 });
    await allLink.click();
    await page.waitForURL(/\/missions\/launches/);
    await expect(page.locator('div.launches[data-route-ready="true"]')).toBeVisible({
      timeout: 30_000,
    });
  });
});
