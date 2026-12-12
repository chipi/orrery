import { expect, test, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * /science scrolls inside `.science-root`, not the window, and SvelteKit resets only the window
 * on a navigation: a section or topic opened from far down a page opened as far down (operator
 * 2026-12-07: a navigation always shows the page from its start).
 */
const scrollTop = (page: Page) =>
  page.locator('.science-root').evaluate((el) => (el as HTMLElement).scrollTop);

async function scrollDown(page: Page): Promise<void> {
  await page.locator('.science-root').evaluate((el) => el.scrollTo(0, 1500));
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(500);
}

test('a section link opens the next section at its start', async ({ page }) => {
  await page.goto('/science/planets/axial-tilt-and-seasons');
  await waitForHydration(page);
  await scrollDown(page);
  const next = page.locator('a[href$="/science/planets/magnetic-fields"]').first();
  await next.evaluate((a) => (a as HTMLAnchorElement).click());
  await expect(page).toHaveURL(/magnetic-fields/);
  await expect.poll(() => scrollTop(page)).toBe(0);
});

test('a topic link opens the topic at its start', async ({ page }) => {
  await page.goto('/science/planets/axial-tilt-and-seasons');
  await waitForHydration(page);
  await scrollDown(page);
  const topic = page.locator('a[href$="/science/orbits"]').first();
  await topic.evaluate((a) => (a as HTMLAnchorElement).click());
  await expect(page).toHaveURL(/\/science\/orbits/);
  await expect.poll(() => scrollTop(page)).toBe(0);
});
