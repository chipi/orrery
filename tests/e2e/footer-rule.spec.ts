import { expect, test } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * One footer rule (UXD-041): the full-screen scene pages have no footer at all; their footer
 * links live in the top bar's More menu. A text page keeps its real footer at the end of the page.
 * A pointer window: touch has no footer anywhere (the nav drawer carries the links).
 */
test.describe('one footer rule — 1280x800 non-touch', () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

  test('/explore has no footer; the More menu lists Credits and Privacy', async ({ page }) => {
    test.slow();
    await page.goto('/explore', { waitUntil: 'networkidle' });
    await waitForHydration(page);
    await expect(page.locator('.footer-menu')).toHaveCount(0);
    await expect(page.locator('.site-footer')).toHaveCount(0);

    await page.locator('nav[aria-label] .nav-more-trigger').click();
    const menu = page.locator('#nav-more-menu');
    await expect(menu).toBeVisible();
    await expect(menu.locator('a[href$="/credits"]')).toBeVisible();
    await expect(menu.locator('a[href$="/privacy"]')).toBeVisible();
    await expect(menu.locator('a[href$="/gallery"]')).toBeVisible();
    await expect(menu.locator('a[href$="/colophon"]')).toBeVisible();
    await expect(menu.locator('a[href$="/library"]')).toBeVisible();
    await expect(menu.locator('a[href$="/science/glossary"]')).toBeVisible();

    await menu.locator('a[href$="/credits"]').click();
    await expect(page).toHaveURL(/\/credits$/);
    await expect(page.locator('#nav-more-menu')).toHaveCount(0);
  });

  test('a world scene has no footer either', async ({ page }) => {
    test.slow();
    await page.goto('/moon', { waitUntil: 'networkidle' });
    await expect(page.locator('.site-footer')).toHaveCount(0);
  });

  test('/credits, a text page, ends with the real footer', async ({ page }) => {
    await page.goto('/credits', { waitUntil: 'networkidle' });
    const footer = page.locator('.site-footer');
    await expect(footer).toHaveCount(1);
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.locator('a[href$="/privacy"]')).toHaveCount(1);
    await expect(footer.locator('a[href$="/credits"]')).toHaveCount(1);
  });
});
