import { test, expect, type Page } from '@playwright/test';
import { openDrawerTab } from './_helpers/hud-expand';
import { isExpectedNoise } from './_helpers/console-errors';
import { waitForHydration } from './_helpers/hydration';

/**
 * /explore PATHS layer — iconic spacecraft trajectories (#306).
 *
 * Coverage:
 *  - PATHS chip is rendered and starts in the OFF state (aria-pressed)
 *  - clicking the chip flips the state to ON without console errors
 *  - the 18 iconic trajectory JSON files (Voyager 1+2, Pioneer 10+11,
 *    New Horizons, Galileo, Juno, Cassini, Dawn, Vega 1+2, Venera 13, Giotto, Ulysses,
 *    Rosetta, Hayabusa2, BepiColombo, JUICE) all fetch 200
 *  - the Saturn-anchored Cassini orbiter-tour JSON (Slice D) fetches 200
 *
 * We don't try to raycast the canvas-side rendering — that requires
 * Three.js scene access from the page side, which couples this spec
 * to internal scene state. The trajectory builder + raycaster wiring
 * are exercised by unit tests; here we verify the public surface (chip
 * + fetches) so users can actually turn the layer on.
 */

const PATHS_TRAJECTORY_IDS = [
  'voyager-1',
  'voyager-2',
  'pioneer-10',
  'pioneer-11',
  'new-horizons',
  'galileo',
  'juno',
  'cassini',
  'dawn',
  'vega-1',
  'vega-2',
  'venera-13',
  'giotto',
  'ulysses',
  'rosetta',
  'hayabusa2',
  'bepicolombo',
  'juice',
] as const;

const ORBITER_TOUR_IDS = ['cassini-tour', 'galileo-tour', 'juno-tour'] as const;

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    // Precise allowlist via the shared helper — known i18n/trajectory/
    // gallery probe 404s only; any other 404 is a real failure. Replaces
    // the prior blanket `Failed to load resource` filter (the blindspot
    // per feedback_e2e_console_filter_blindspot).
    if (m.type() === 'error' && !isExpectedNoise(m)) errors.push(m.text());
  });
  return errors;
}

test.describe('/explore — PATHS layer', () => {
  test('PATHS chip toggles aria-pressed without console errors', async ({ page, isMobile }) => {
    const errors = await collectErrors(page);
    await page.goto('/explore');
    // Wait for SvelteKit hydration so onclick is bound before synthetic
    // input lands (existing pitfall called out in explore.spec.ts's
    // enterTwoDMode helper — mobile-chromium races without this).
    await page.waitForLoadState('networkidle');
    // #342 Phase 31 — the layer-paths chip lives inside the hud-controls
    // cluster that default-collapses on touch. Expand it first.
    if (isMobile) {
      // On touch the paths chip lives in the Missions drawer tab — and opening
      // that tab auto-enables the paths layer (drawer onOpen). Assert the chip
      // reflects the enabled state; the no-console-errors check below covers
      // that activating the layer logged nothing.
      await openDrawerTab(page, /missions/i);
      const chip = page.locator('.mdg-body [data-testid="layer-paths"]').first();
      await expect(chip).toBeVisible();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
    } else {
      const chip = page.getByTestId('explore-missions-tab');
      await expect(chip).toBeVisible();
      // Default OFF per #306 — the layer ships hidden so the wide-zoom view
      // stays uncluttered for new users.
      await expect(chip).toHaveAttribute('aria-pressed', 'false');
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'false');
    }
    expect(errors, `console errors during PATHS toggle: ${errors.join(' | ')}`).toEqual([]);
  });

  test('all 18 iconic trajectory JSON files are reachable', async ({ page, baseURL }) => {
    const resolvedBase = baseURL ?? 'http://localhost:4173';
    for (const id of PATHS_TRAJECTORY_IDS) {
      const res = await page.request.get(`${resolvedBase}/data/trajectories/${id}.json`);
      expect(res.status(), `trajectory ${id}`).toBe(200);
      const payload = await res.json();
      expect(payload.id, `trajectory ${id} id field`).toBe(id);
      expect(payload.waypoints.length, `trajectory ${id} waypoint count`).toBeGreaterThan(1);
    }
  });

  test('Saturn-anchored Cassini orbiter-tour JSON is reachable (Slice D)', async ({
    page,
    baseURL,
  }) => {
    const resolvedBase = baseURL ?? 'http://localhost:4173';
    for (const id of ORBITER_TOUR_IDS) {
      const res = await page.request.get(`${resolvedBase}/data/trajectories/${id}.json`);
      expect(res.status(), `orbiter-tour ${id}`).toBe(200);
      const payload = await res.json();
      expect(payload.parent_planet, `orbiter-tour ${id} anchor`).toBeTruthy();
      expect(payload.orbits.length, `orbiter-tour ${id} orbit families`).toBeGreaterThan(0);
    }
  });

  test('MissionPanel surfaces the /explore backlink with correct href', async ({ page }) => {
    // Cassini's panel — the focus=saturn variant routes to the Saturn-
    // anchored orbital tour at planet zoom.
    await page.goto('/missions?id=cassini');
    const backlink = page.locator('[data-testid="explore-backlink"]');
    await expect(backlink).toBeVisible({ timeout: 10_000 });
    const href = await backlink.getAttribute('href');
    expect(href).toContain('paths=1');
    expect(href).toContain('focus=saturn');
  });

  test('/explore?paths=1 deep-link auto-activates the PATHS layer', async ({ page, isMobile }) => {
    // Direct URL navigation exercises the same plumbing the panel
    // backlink uses, without depending on mobile-chromium synthetic-tap
    // hit-testing under tight panel layouts (the descriptive paragraph
    // above the link can intercept the tap by sub-pixel margin on
    // narrow viewports; the real-finger UX works fine).
    await page.goto('/explore?paths=1');
    await waitForHydration(page);
    // #342 Phase 31 — the layer-paths chip is in the default-collapsed
    // hud-controls cluster on touch. Expand it so .toBeVisible passes.
    // Toggle state (aria-pressed) is independent of the cluster
    // collapse — we check aria regardless of expansion.
    // The paths chip lives in the MobileDrawerGroup Missions tab on touch.
    await openDrawerTab(page, /missions/i);
    // On mobile, scope to .mdg-body to avoid dual-render strict mode violation.
    const selector = isMobile
      ? '.mdg-body [data-testid="layer-paths"]'
      : '[data-testid="explore-missions-tab"]';
    const chip = page.locator(selector);
    await expect(chip).toBeVisible();
    await expect(chip).toHaveAttribute('aria-pressed', 'true', { timeout: 5_000 });
  });

  test('non-trajectory missions do NOT show the /explore backlink', async ({ page }) => {
    // Sanity-check the gate — apollo11 has no iconic trajectory file,
    // so the backlink chip should not render in its panel.
    await page.goto('/missions?id=apollo11');
    await page.waitForLoadState('networkidle');
    const backlink = page.locator('[data-testid="explore-backlink"]');
    await expect(backlink).toHaveCount(0);
  });
});
