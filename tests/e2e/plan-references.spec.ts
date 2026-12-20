import { test, expect, type Page } from '@playwright/test';
import { openPlanSheet } from './_helpers/plan-sheet';

/**
 * /plan's references (RFC-043 §6.1): the References tab sets NASA Glenn's handbook beside Orrery's
 * 3D solution, a picked row marks the chart, "Use these dates" selects them exactly (the readout,
 * the URL and Fly use them), the colour switch shows launch energy C3, and the credit line names
 * whose numbers they are.
 */

async function openReferences(page: Page, url = '/plan'): Promise<void> {
  await page.goto(url);
  await expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });
  await openPlanSheet(page);
  await page.getByTestId('plan-tab-refs').click();
}

test.describe('/plan references', () => {
  test('NASA’s 2026 Type II window: picked, marked, then selected on its exact dates', async ({
    page,
  }) => {
    await openReferences(page);
    const handbook = page.getByTestId('plan-refs-handbook');
    await expect(handbook).toContainText('NASA/TM-2010-216764');
    const first = handbook.getByTestId('plan-ref-row').first();
    await expect(first).toContainText('2026 · Type II · lowest C3');
    // A real table: the transfer heads its row group, each quantity its row.
    await expect(handbook.locator('table th[scope="rowgroup"]').first()).toBeVisible();
    await expect(handbook.locator('tbody').first()).toContainText('9.144');

    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('plan-ref-callout')).toContainText('NASA · 2026 · Type II');

    await page.getByTestId('plan-ref-use').click();
    await expect(page).toHaveURL(/dep=303&tof=292/);
    const banner = page.getByTestId('plan-exact');
    await expect(banner).toContainText('NASA · 2026 · Type II');
    await expect(page.getByTestId('plan-readout-c3')).toContainText('9.15');

    await banner.getByRole('button').click();
    await expect(banner).toBeHidden();
  });

  test('“Fly it” flies the reference’s exact dates', async ({ page }) => {
    await openReferences(page);
    await page.getByTestId('plan-ref-row').first().click();
    await page.getByTestId('plan-ref-fly').click();
    await expect(page).toHaveURL(/\/fly\?.*dep=303&tof=292/);
  });

  test('the C3 view is a switch, carried in the URL', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });
    await page.getByTestId('plan-view-c3').click();
    await expect(page.getByTestId('plan-view-c3')).toHaveAttribute('aria-checked', 'true');
    await expect(page).toHaveURL(/view=c3/);
    await expect(page.getByTestId('plan-chart-bar')).toContainText('Launch energy C3');
    await page.reload();
    await expect(page.getByTestId('plan-view-c3')).toHaveAttribute('aria-checked', 'true');
  });

  test('the credit line names JPL and each reference source, linking to the credits', async ({
    page,
  }) => {
    await page.goto('/plan');
    const credit = page.getByTestId('plan-credit');
    await expect(credit.getByRole('link', { name: 'NASA JPL' })).toHaveAttribute(
      'href',
      /\/credits#src-data-catalogues/,
    );
    await expect(credit.getByRole('link', { name: 'NASA Glenn' })).toBeVisible();
    await expect(credit.getByRole('link', { name: 'ULA' })).toBeVisible();
  });

  test('a small body lists JPL’s tool, and an off-grid URL selects exact dates', async ({
    page,
  }) => {
    await openReferences(page, '/plan?dest=bennu&dep=1050&tof=280');
    await expect(page.getByTestId('plan-refs-tool')).toContainText('Mission Design API');
    await expect(page.getByTestId('plan-refs-tool')).toContainText('Not compared');
    await page.getByTestId('plan-tab-window').click();
    await expect(page.getByTestId('plan-exact')).toBeVisible();
  });

  test('a destination no source covers says so and offers Mars', async ({ page }) => {
    await openReferences(page, '/plan?dest=saturn');
    await expect(page.getByTestId('plan-refs-empty')).toContainText('Saturn');
    await page.getByTestId('plan-refs-empty').getByRole('button').click();
    await expect(page.locator('.dest-select')).toHaveValue('mars');
  });
});
