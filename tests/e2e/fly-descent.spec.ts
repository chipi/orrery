import { test, expect, type Page } from '@playwright/test';

/**
 * Descent & Landing smoke (RFC-034 §12) — the closing bookend of /fly. Asserts
 * the EDL act mounts via the `?descent=1` deep-link, shows honest telemetry, and
 * (the "close the circle" proof) hands off to the destination body's
 * SurfaceScene at touchdown.
 *
 * Desktop-only: the descent HUD is display:none under the /fly mobile declutter
 * (same as the launch HUD), and touch-emulated pointers race the rAF commit —
 * the phase-marker suites make the same call. The descent *physics + registry*
 * are exhaustively unit-tested (descent-physics.test.ts, descent-profiles.test.ts
 * = all 37 land per their honest outcome); this spec covers the wired UI.
 */

async function enterDescent(page: Page, mission: string): Promise<void> {
  await page.goto(`/fly?mission=${mission}&descent=1`);
  await expect(page.locator('[data-testid="descent-scene"]')).toBeVisible({ timeout: 20_000 });
}

// Mobile coverage: the full HUD is decluttered on touch (like launch), so this
// asserts the scene mounts + the compact mobile telemetry strip carries the key
// readouts. Runs on every project (desktop + mobile).
test('descent mounts + the mobile telemetry strip carries phase/alt/velocity', async ({
  page,
}, testInfo) => {
  await enterDescent(page, 'apollo11');
  await expect(page.locator('.descent .stage canvas')).toBeAttached();
  const strip = page.locator('[data-testid="descent-mstrip"]');
  await expect(strip).toBeAttached();
  await expect(strip).toContainText(/M|KM/); // altitude unit
  // The strip is display:flex only on touch viewports.
  if (testInfo.project.name.startsWith('mobile')) {
    await expect(strip).toBeVisible();
  }
});

// The full-HUD reference assertions are desktop-only (the HUD is display:none
// under the mobile declutter; touch pointers race the rAF commit).
test.describe('descent EDL HUD (desktop)', () => {
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop-only EDL HUD reference');
  });

  test('Apollo 11 descent mounts with honest EDL telemetry', async ({ page }) => {
    await enterDescent(page, 'apollo11');
    await expect(page.locator('[data-testid="descent-mission"]')).toHaveText('Apollo 11');
    // The status is one of the EDL phase labels (ENTRY / POWERED DESCENT / TOUCHDOWN…).
    const status = page.locator('[data-testid="descent-status"]');
    await expect(status).toBeVisible();
    await expect(status).not.toBeEmpty();
    // The three EDL readouts render with numeric values.
    const readouts = page.locator('.descent .readouts .ro');
    await expect(readouts).toHaveCount(3);
    await expect(page.locator('.descent .readouts')).toContainText(/ALTITUDE/);
    await expect(page.locator('.descent .readouts')).toContainText(/VELOCITY/);
    await expect(page.locator('.descent .readouts')).toContainText(/DECEL/);
  });

  // The descent link's play bar runs in the descent's band (the last fifth), as a viewer's film
  // does; it stood at 0 for the whole descent until 0.9.17 (the launch profile never loaded).
  test('the play bar runs in the descent band', async ({ page }) => {
    await enterDescent(page, 'apollo11');
    await expect
      .poll(async () => Number(await page.locator('input.scrub').inputValue()), { timeout: 20_000 })
      .toBeGreaterThanOrEqual(0.79);
  });

  // The CAPCOM wall is for the cruise and the coast: over the descent CAP read pressed and opened
  // nothing (operator 2026-12-17: unavailable there).
  test('CAP is disabled and unpressed over the descent', async ({ page }) => {
    await enterDescent(page, 'apollo11');
    const cap = page.locator('.ui-chip', { hasText: /^\s*CAP\s*$/ });
    await expect(cap).toBeDisabled();
    await expect(cap).not.toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('capcom-wall')).toHaveCount(0);
  });

  test('Curiosity descent dossier names the sky-crane EDL system', async ({ page }) => {
    await enterDescent(page, 'curiosity');
    await expect(page.locator('[data-testid="descent-mission"]')).toHaveText('Curiosity');
    const dossier = page.locator('.descent .act-dossier');
    await expect(dossier).toContainText('Mars');
    await expect(dossier).toContainText('Sky-crane');
    await expect(dossier).toContainText('km/s'); // entry velocity
  });

  test('the CHUTE lamp only where there is air for a parachute (plan L64)', async ({ page }) => {
    const lamps = page.locator('.descent .lamps .lamp');
    await enterDescent(page, 'apollo11'); // LUNAR_POWERED, the Chandrayaan-2 and -3 archetype
    await expect(lamps.filter({ hasText: /RETRO/ })).toHaveCount(1);
    await expect(lamps.filter({ hasText: /CHUTE/ })).toHaveCount(0);
    await enterDescent(page, 'curiosity');
    await expect(lamps.filter({ hasText: /CHUTE/ })).toHaveCount(1);
  });

  test('touchdown hands off to the destination body SurfaceScene', async ({ page }) => {
    // Beresheet is the shortest descent (~19 s → a few wall-seconds at 3×), so the
    // full pad→surface handoff completes fast + deterministically. It closes the
    // circle onto /moon with the landing site pre-focused.
    // This is the single heaviest end-to-end flow in the suite: it plays the full
    // DescentScene EDL then mounts the destination SurfaceScene — two 3D scenes
    // back to back. On the GPU-less CI runner (SwiftShader, per-frame IBL + a
    // 3-pass composer) it measured ~47 s; the handoff DOES complete, the runner
    // is just slow. Budget generously so it fits (was 30 s → 40 s, both too
    // tight). The deeper /fly IBL/composer perf is a tracked cinematic-vs-perf
    // decision (2026-07-21 latent bug-class sweep).
    // 0.9.12: the 12 s landed hold (landed-hold.ts) now plays before the hand-off, and a runner
    // 1.5x slower than usual took the whole flow past 65 s at 3x. The test is about the hand-off,
    // not the descent's pace: play it at 10x, as a reader can.
    test.setTimeout(75_000);
    await enterDescent(page, 'beresheet');
    await page.locator('.speed-desktop-group').getByRole('radio', { name: /^10×$/ }).click();
    await page.waitForURL(/\/moon\?.*site=beresheet/, { timeout: 65_000 });
    expect(page.url()).toContain('from=descent');
  });

  // One mission per descent archetype beyond the two above: each mounts its EDL act with a
  // live status and no page error. Covers the stacks the Apollo / Curiosity specs never load.
  for (const mission of [
    'luna9', // LUNA_DIRECT_IMPACT
    'spirit', // MARS_AIRBAG
    'mars-express', // MARS_CHUTE_AIRBAG (Beagle 2)
    'insight', // MARS_PARACHUTE_RETRO
    'starship-demo', // MARS_PROPULSIVE
    'venera-13', // VENUS_AEROSHELL
    'hayabusa2', // ASTEROID_TOUCH_AND_GO
    'rosetta', // COMET_HARPOON
    'huygens', // TITAN_PARACHUTE
    'galileo', // JUPITER_PROBE
  ]) {
    test(`${mission} descent mounts with a live EDL status`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await enterDescent(page, mission);
      await expect(page.locator('[data-testid="descent-mission"]')).not.toBeEmpty();
      await expect(page.locator('[data-testid="descent-status"]')).not.toBeEmpty();
      await expect(page.locator('.descent .stage canvas')).toBeAttached();
      expect(errors).toEqual([]);
    });
  }

  test('an Earth re-entry descent loads its body texture (no 404)', async ({ page }) => {
    // The scene built `2k_<body>.jpg`; Earth's map is 2k_earth_daymap.jpg, so all 32 Earth
    // re-entry descents requested a missing 2k_earth.jpg.
    const missing: string[] = [];
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().includes('/textures/')) missing.push(r.url());
    });
    await enterDescent(page, 'apollo8');
    await expect(page.locator('.descent .stage canvas')).toBeAttached();
    await page.waitForTimeout(1500);
    expect(missing).toEqual([]);
  });
});
