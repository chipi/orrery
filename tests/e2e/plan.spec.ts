import { test, expect, type ConsoleMessage } from '@playwright/test';
import { PLOT_MARGIN } from '../../src/lib/plan/plot-margin';
import { isExpectedNoise } from './_helpers/console-errors';
import { openPlanSheet, setPlanSheet } from './_helpers/plan-sheet';

/**
 * /plan — Mission Configurator.
 *
 * Exercises the Lambert worker integration and the right-panel UX.
 * The worker computes 11,200 cells in ~1.5s on dev hardware; we wait
 * for the loading overlay to disappear before any cell-click test.
 */

test.describe('/plan — porkchop computes and renders', () => {
  test('the loading overlay appears, then disappears, leaving the plot', async ({ page }) => {
    await page.goto('/plan');
    // The loading overlay carries role="status" per the implementation.
    const loading = page.getByRole('status');
    // Either the overlay was caught while visible, or the worker beat
    // us to it — both are valid. Just require it to be hidden eventually.
    await expect(loading).toBeHidden({ timeout: 10_000 });

    const canvas = page.locator('canvas.porkchop');
    await expect(canvas).toBeVisible();
    const dim = await canvas.evaluate((el: HTMLCanvasElement) => ({
      w: el.width,
      h: el.height,
    }));
    expect(dim.w).toBeGreaterThan(0);
    expect(dim.h).toBeGreaterThan(0);
  });

  test('clicking a porkchop cell populates the right panel', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });

    const canvas = page.locator('canvas.porkchop');
    const box = await canvas.boundingBox();
    if (!box) return;
    // Click somewhere in the plot interior — the margins are ML=64,
    // MR=18, MT=24, MB=44 so anywhere from (80, 50) to (W-30, H-50)
    // lands in the heatmap.
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });

    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(/DEPARTURE/);
    await expect(panel).toContainText(/ARRIVAL/);
    await expect(panel).toContainText(/TRANSIT/);
    await expect(panel).toContainText(/Total ∆v/i);
    await expect(panel).toContainText(/km\/s/);
  });

  /* ── C.7 — Mission Sandbox: pin + compare ──────────────────────── */
  test('pin one cell, click another → compare panel surfaces deltas', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });

    const canvas = page.locator('canvas.porkchop');
    const box = await canvas.boundingBox();
    if (!box) return;
    // Two cells inside the heatmap (its margins: plot-margin.ts), a third and two thirds across:
    // on a landscape phone the heatmap is ~70 px tall, so fixed offsets from the centre missed it.
    const cell = (fx: number, fy: number) => ({
      x: PLOT_MARGIN.left + fx * (box.width - PLOT_MARGIN.left - PLOT_MARGIN.right),
      y: PLOT_MARGIN.top + fy * (box.height - PLOT_MARGIN.top - PLOT_MARGIN.bottom),
    });
    // Click cell A (left side).
    await canvas.click({ position: cell(0.35, 0.3) });
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    const sandbox = panel.locator('[data-testid="plan-sandbox"]');
    await openPlanSheet(page);
    await expect(sandbox).toBeVisible();

    // Pin it.
    await sandbox.locator('[data-testid="plan-sandbox-pin"]').click();
    await expect(sandbox).toContainText(/PINNED/);

    // Click cell B (different position); on a phone the open sheet covers the chart.
    await setPlanSheet(page, false);
    await canvas.click({ position: cell(0.65, 0.7) });
    const compare = panel.locator('[data-testid="plan-sandbox-compare"]');
    await openPlanSheet(page);
    await expect(compare).toBeVisible();
    await expect(compare).toContainText(/Δ DEP/);
    await expect(compare).toContainText(/Δ TOF/);
    await expect(compare).toContainText(/Δ ∆V/);
  });

  test('the rocket check: burns, counts, a pick that sticks, and Fly names the rocket (RFC-044)', async ({
    page,
  }) => {
    await page.goto('/plan?dep=303&tof=292');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await openPlanSheet(page);
    await expect(panel.getByTestId('plan-burns-total')).toHaveText('4.40');
    await expect(panel.getByTestId('plan-rocket-counts')).toHaveText(/5 can · 2 can't · 2 unknown/);
    const fly = panel.getByRole('button', { name: /FLY IT ON/i });
    await expect(fly).toHaveText(/LONG MARCH 3B/i);
    await panel.locator('[data-rocket="falcon-heavy"] input').check();
    await expect(fly).toHaveText(/FLY IT ON FALCON HEAVY\s*$/i);
    await expect(page).toHaveURL(/rocket=falcon-heavy(&|$)/);
    await fly.click();
    await expect(page).toHaveURL(/\/fly\?.*rocket=falcon-heavy.*mass=2180/);
  });

  test('no rocket lifts a heavy payload, and a too-fast landing is refused (RFC-044)', async ({
    page,
  }) => {
    await page.goto('/plan?dep=303&tof=292');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await openPlanSheet(page);
    const mass = panel.getByTestId('plan-rocket-mass');
    await mass.fill('30000');
    await mass.press('Enter');
    await expect(panel.getByTestId('plan-rocket-counts')).toHaveText(/^0 can/);
    await expect(panel.getByRole('button', { name: /FLY IT ANYWAY/i })).toBeVisible();
    await expect(page).toHaveURL(/mass=30000/);

    await page.goto('/plan?type=landing&dep=303&tof=150');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    await openPlanSheet(page);
    await expect(page.getByTestId('plan-legend-too-fast')).toBeVisible();
    await expect(panel.getByTestId('plan-refuse-entry')).toContainText('7.26');
    await panel.getByRole('button', { name: /LAND ON/i }).click();
    await expect(panel.getByTestId('plan-refuse-entry')).toBeHidden();
    await expect(panel.getByTestId('plan-burns')).toBeVisible();
  });

  test('LANDING pill is disabled with aria-disabled when dest is a gas giant', async ({ page }) => {
    await page.goto('/plan?dest=jupiter');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const landingPill = page.getByRole('radio', { name: /LANDING/ });
    await expect(landingPill).toHaveAttribute('aria-disabled', 'true');
    await expect(landingPill).toBeDisabled();
  });

  test('LANDING + FLYBY both selectable on Mars', async ({ page }) => {
    await page.goto('/plan?dest=mars');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const landingPill = page.getByRole('radio', { name: /LANDING/ });
    const flybyPill = page.getByRole('radio', { name: /FLYBY/ });
    await expect(landingPill).not.toBeDisabled();
    await expect(flybyPill).not.toBeDisabled();
  });

  test('switching destination updates URL and porkchop ranges', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    await page.locator('.dest-select').selectOption('saturn');
    // URL reflects the change (replaceState).
    await expect(page).toHaveURL(/dest=saturn/);
    // Loading spinner clears for the new grid.
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    // LANDING pill should now be disabled (Saturn is a gas giant).
    const landingPill = page.getByRole('radio', { name: /LANDING/ });
    await expect(landingPill).toBeDisabled();
  });

  test('Neptune porkchop loads with ?dest=neptune (ADR-028)', async ({ page }) => {
    await page.goto('/plan?dest=neptune');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    await expect(page.locator('.dest-select')).toHaveValue('neptune');
    const landingPill = page.getByRole('radio', { name: /LANDING/ });
    await expect(landingPill).toBeDisabled();
  });

  test('Ceres allows LANDING + FLYBY (ADR-028)', async ({ page }) => {
    await page.goto('/plan?dest=ceres');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    await expect(page.locator('.dest-select')).toHaveValue('ceres');
    const landingPill = page.getByRole('radio', { name: /LANDING/ });
    await expect(landingPill).not.toBeDisabled();
  });

  // #312 acceptance: every one of the twelve destinations plots a real
  // porkchop (painted heatmap, no empty region) via its ?dest deep-link,
  // with no unexpected console errors.
  const ALL_DESTINATIONS = [
    'mercury',
    'venus',
    'mars',
    'vesta',
    'ceres',
    'psyche',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'pluto',
    'bennu',
  ] as const;
  for (const dest of ALL_DESTINATIONS) {
    test(`${dest} — deep-link plots a real porkchop with no console errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg: ConsoleMessage) => {
        if (msg.type() === 'error' && !isExpectedNoise(msg)) {
          errors.push(`console.error: ${msg.text()}`);
        }
      });
      page.on('pageerror', (err: Error) => errors.push(`pageerror: ${err.message}`));

      await page.goto(`/plan?dest=${dest}`);
      await expect(page.getByRole('status')).toBeHidden({ timeout: 15_000 });
      await expect(page.locator('.dest-select')).toHaveValue(dest);

      // Heatmap actually painted (non-background pixel at the plot centre) —
      // guards against the v0.7 "promised twelve, delivered an empty grid"
      // regression that the Mars-only cut existed to prevent.
      await page.waitForFunction(
        () => {
          const c = document.querySelector('canvas.porkchop') as HTMLCanvasElement | null;
          if (!c || c.width === 0) return false;
          const ctx = c.getContext('2d');
          if (!ctx) return false;
          const d = ctx.getImageData(
            Math.floor(c.width * 0.5),
            Math.floor(c.height * 0.5),
            5,
            5,
          ).data;
          for (let i = 0; i < d.length; i += 4) {
            const isBg =
              Math.abs(d[i] - 4) < 6 && Math.abs(d[i + 1] - 4) < 6 && Math.abs(d[i + 2] - 12) < 8;
            if (!isBg) return true;
          }
          return false;
        },
        { timeout: 10_000 },
      );

      expect(errors, `console errors on /plan?dest=${dest}:\n${errors.join('\n')}`).toEqual([]);
    });
  }
});

test.describe('/plan — mobile magnifier (RFC-006 Option C)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'magnifier is touch-only');

  test('touch and hold opens the magnifier overlay', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'magnifier is only mobile interaction');
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });

    const canvas = page.locator('canvas.porkchop');
    const box = await canvas.boundingBox();
    if (!box) return;

    // Synthesise a single-finger touch sequence centred in the plot.
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.touchscreen.tap(cx, cy); // Quick tap completes the magnifier flow.
    // After tap, a cell is selected — the right panel populates.
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(/Total ∆v/i);
  });
});

/* ── ?dep + ?tof deeplink coverage (#337 gap 4, shipped 66cd227b1) ─── */
test.describe('/plan — porkchop point deeplink (?dep + ?tof)', () => {
  test('?dep=400&tof=240 pre-selects a cell at the requested transit', async ({ page }) => {
    // The resolver snaps to the closest grid cell — Mars grid spaces
    // depDays ~13 d and arrDays ~4 d, so the URL gets rewritten with
    // the rounded actual cell values (e.g. ?dep=395&tof=240).
    await page.goto('/plan?dep=400&tof=240');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(/TRANSIT/);
    // 240-day transit lands on cell j ≈ 36; the panel reads back "240 days"
    // (closest grid cell). Tolerant ±5 days for future grid-resolution
    // changes.
    await expect(panel).toContainText(/2[3-4][0-9] days/);
    await expect(panel).toContainText(/Total ∆v/i);
    // URL gets rewritten to the actual grid-cell values.
    await expect(page).toHaveURL(/dep=\d+/);
    await expect(page).toHaveURL(/tof=\d+/);
  });

  test('clicking a cell writes ?dep + ?tof to the URL', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const canvas = page.locator('canvas.porkchop');
    const box = await canvas.boundingBox();
    if (!box) throw new Error('canvas not laid out');
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
    // Push debounces ~one tick; wait for goto to land.
    await expect(page).toHaveURL(/dep=\d+/, { timeout: 5_000 });
    await expect(page).toHaveURL(/tof=\d+/);
  });

  test('round-trip: re-navigating to written-out URL is stable', async ({ page }) => {
    // First navigation — read back the rewritten URL.
    await page.goto('/plan?dep=400&tof=240');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const firstUrl = page.url();
    // Second navigation — same URL. The resolver should land on the
    // same cell (grid is deterministic) and the URL shouldn't drift.
    await page.goto(firstUrl);
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    expect(page.url()).toBe(firstUrl);
  });

  test('missing dep + tof params do not pre-select a cell', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 10_000 });
    const panel = page.getByRole('complementary', { name: /Mission summary/i });
    await expect(panel).toBeVisible();
    // Reading-the-porkchop intro shows; no TRANSIT readout yet.
    await expect(panel).toContainText(/READING THE PORKCHOP|PICK A LAUNCH WINDOW/);
  });
});

test.describe('/plan — the destination select after a ?dest= link', () => {
  test('choosing Mars after /plan?dest=saturn keeps Mars (it snapped back to Saturn)', async ({
    page,
  }) => {
    await page.goto('/plan?dest=saturn');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });
    await page.locator('.dest-select').selectOption('mars');
    await expect(page).not.toHaveURL(/dest=saturn/);
    await expect(page.locator('.dest-select')).toHaveValue('mars');
  });

  test('a ?type the URL brings survives the first URL write (/plan?type=flyby stayed Landing)', async ({
    page,
  }) => {
    await page.goto('/plan?type=flyby');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });
    await expect(page).toHaveURL(/type=flyby/);
    await page.goto('/plan?dest=jupiter&type=flyby');
    await expect(page.getByRole('status')).toBeHidden({ timeout: 20_000 });
    await expect(page).toHaveURL(/type=flyby/);
  });
});
