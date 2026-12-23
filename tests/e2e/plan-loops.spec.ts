import { test, expect, type Page } from '@playwright/test';
import { openPlanSheet } from './_helpers/plan-sheet';
import { expandFlyHud } from './_helpers/hud-expand';

/**
 * /plan's loop transfers (RFC-045): LOOPS (0, 1, 2) and LOWER / HIGHER for the loop destinations,
 * one select on a short landscape phone; the family's own grid, axis and title; `loops` and
 * `branch` in the URL; Magellan in the Venus References tab.
 */

async function pickFamily(page: Page, loops: 0 | 1 | 2, branch: 'lower' | 'higher' = 'lower') {
  const select = page.getByTestId('plan-family-select');
  if (await select.isVisible()) {
    await select.selectOption(loops === 0 ? '' : `${loops}${branch === 'higher' ? 'h' : 'l'}`);
    return;
  }
  await page.getByTestId(`plan-loops-${loops}`).click();
  if (loops > 0) await page.getByTestId(`plan-branch-${branch}`).click();
}

const canvasReady = (page: Page) =>
  expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });

test.describe('/plan loop transfers (RFC-045)', () => {
  test('Venus: one loop on the lower orbit loads its own grid, and the URL carries it', async ({
    page,
  }) => {
    const grids: string[] = [];
    page.on('request', (r) => {
      const u = r.url();
      if (u.includes('/porkchop/')) grids.push(u.split('/porkchop/')[1]);
    });
    await page.goto('/plan?dest=venus');
    await canvasReady(page);
    await pickFamily(page, 1);
    await expect(page).toHaveURL(/[?&]loops=1(&|$)/);
    await expect(page).not.toHaveURL(/branch=/);
    await canvasReady(page);
    expect(grids).toContain('earth-to-venus-1l.json');
    await pickFamily(page, 1, 'higher');
    await expect(page).toHaveURL(/branch=higher/);
    await pickFamily(page, 0);
    await expect(page).not.toHaveURL(/loops=/);
  });

  test('a deep link opens the family it names', async ({ page }) => {
    await page.goto('/plan?dest=mars&loops=2&branch=higher');
    await canvasReady(page);
    const select = page.getByTestId('plan-family-select');
    if (await select.isVisible()) await expect(select).toHaveValue('2h');
    else {
      await expect(page.getByTestId('plan-loops-2')).toHaveAttribute('aria-checked', 'true');
      await expect(page.getByTestId('plan-branch-higher')).toHaveAttribute('aria-checked', 'true');
    }
  });

  test('a destination without loops offers none', async ({ page }) => {
    await page.goto('/plan?dest=jupiter');
    await canvasReady(page);
    await expect(page.getByTestId('plan-loops')).toHaveCount(0);
    await expect(page.getByTestId('plan-family-select')).toHaveCount(0);
  });

  test('switching to a destination without loops drops them from the URL', async ({ page }) => {
    await page.goto('/plan?dest=venus&loops=1&branch=higher');
    await canvasReady(page);
    await page.locator('select.dest-select').selectOption('jupiter');
    await expect(page).toHaveURL(/dest=jupiter/);
    await expect(page).not.toHaveURL(/loops=|branch=/);
  });

  test('Venus references: Magellan, Type IV, its loops beside Orrery’s', async ({ page }) => {
    await page.goto('/plan?dest=venus');
    await canvasReady(page);
    // On a phone the panel is a bottom sheet: open it to reach the tabs.
    const handle = page.getByTestId('plan-sheet-handle');
    if (await handle.isVisible().catch(() => false)) await handle.click();
    await page.getByRole('tab', { name: /references/i }).click();
    const group = page.getByTestId('plan-refs-loop');
    await expect(group).toContainText('Magellan · Type IV');
    await expect(group.getByTestId('plan-ref-loops')).toContainText('1 loop · lower orbit');
  });

  test('FLY IT carries the loops, and /fly names the family under the trajectory', async ({
    page,
  }) => {
    // Venus' cheapest 1-loop window (2029, 460 days).
    await page.goto('/plan?dest=venus&loops=1&dep=1210&tof=460');
    await canvasReady(page);
    await openPlanSheet(page);
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await panel
      .getByRole('button', { name: /FLY IT/i })
      .first()
      .click({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/fly\?.*loops=1/);
    await expandFlyHud(page);
    await expect(page.getByTestId('fly-loop-family').first()).toHaveText('1 loop · lower orbit', {
      timeout: 30_000,
    });
  });
});
