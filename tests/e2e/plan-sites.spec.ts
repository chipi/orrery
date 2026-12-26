import { test, expect, type Page } from '@playwright/test';
import { openPlanSheet } from './_helpers/plan-sheet';

/**
 * /plan's Moon chart from a launch site (RFC-046, round 1): the LAUNCH SITE select (its own row on
 * a phone, unlabelled in the controls row on a short landscape phone), the site's own grid, the
 * chart title, `site=` in the URL and the FLY IT hand-over; Kennedy is the default and stays out
 * of the URL.
 */

const canvasReady = (page: Page) =>
  expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });

test.describe('/plan Moon launch sites (RFC-046)', () => {
  test('picking Sriharikota loads its grid and writes site= to the URL', async ({ page }) => {
    const grids: string[] = [];
    page.on('request', (r) => {
      const u = r.url();
      if (u.includes('/porkchop/')) grids.push(u.split('/porkchop/')[1]);
    });
    await page.goto('/plan?dest=moon');
    await canvasReady(page);
    const select = page.getByTestId('plan-site-select');
    await expect(select).toHaveValue('kennedy');
    await expect(select.locator('option')).toHaveCount(6);
    await expect(select.locator('option[value="wenchang"]')).toContainText('2nd-hand');
    await select.selectOption('sriharikota');
    await expect(page).toHaveURL(/[?&]site=sriharikota(&|$)/);
    await canvasReady(page);
    expect(grids).toContain('earth-to-moon-sriharikota.json');
    await select.selectOption('kennedy');
    await expect(page).not.toHaveURL(/site=/);
  });

  test('a deep link opens its site; another destination drops it', async ({ page }) => {
    await page.goto('/plan?dest=moon&site=baikonur');
    await canvasReady(page);
    await expect(page.getByTestId('plan-site-select')).toHaveValue('baikonur');
    await page.locator('select.dest-select').selectOption('mars');
    await expect(page).toHaveURL(/dest=mars|\/plan(\?|$)/);
    await expect(page).not.toHaveURL(/site=/);
    await expect(page.getByTestId('plan-site')).toHaveCount(0);
  });

  test("References: Apollo 11 beside Kennedy's chart, nothing flown from Sriharikota", async ({
    page,
  }) => {
    await page.goto('/plan?dest=moon');
    await canvasReady(page);
    await openPlanSheet(page);
    await page.getByTestId('plan-tab-refs').click();
    const lunar = page.getByTestId('plan-refs-lunar');
    await expect(lunar).toContainText('Apollo 11');
    // Apollo 8 and 10-17 but 13 (1968-72), before the chart's years: listed and compared, not
    // pickable on the chart
    await expect(lunar.locator('tbody')).toHaveCount(8);
    await expect(lunar.getByTestId('plan-ref-row')).toHaveCount(0);
    await expect(lunar).toContainText(/TLI Δv/);
    await expect(page.getByTestId('plan-refs-lunar-listed')).toContainText('Chandrayaan-3');
    await page.goto('/plan?dest=moon&site=sriharikota');
    await canvasReady(page);
    await openPlanSheet(page);
    await page.getByTestId('plan-tab-refs').click();
    await expect(page.getByTestId('plan-refs-empty')).toBeVisible();
  });

  test("exact dates off the chart's years (2050) load their Moon and are costed (review M2)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/plan?dest=moon&dep=9000.3&tof=5');
    await canvasReady(page);
    await openPlanSheet(page);
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await expect(panel).toContainText(/km\/s/, { timeout: 20_000 });
    expect(errors.filter((m) => /MoonNotLoaded|Moon not loaded/.test(m))).toEqual([]);
  });

  test('switching the site keeps the picked cell (the sites compared at one cell)', async ({
    page,
  }) => {
    await page.goto('/plan?dest=moon&dep=100&tof=5');
    await canvasReady(page);
    await page.getByTestId('plan-site-select').selectOption('baikonur');
    await expect(page).toHaveURL(/[?&]site=baikonur(&|$)/);
    await canvasReady(page);
    // the Moon chart writes its coordinates to two decimals (planCoord)
    await expect(page).toHaveURL(/[?&]dep=100(\.00)?(&|$)/);
    await expect(page).toHaveURL(/[?&]tof=5(\.00)?(&|$)/);
  });

  test('FLY IT carries the site to /fly', async ({ page }) => {
    await page.goto('/plan?dest=moon&site=tanegashima&dep=100&tof=5');
    await canvasReady(page);
    await openPlanSheet(page);
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await panel
      .getByRole('button', { name: /FLY IT/i })
      .first()
      .click({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/fly\?.*site=tanegashima/);
  });
});
