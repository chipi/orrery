import { test, expect, type Page } from '@playwright/test';
import { expandFlyHud } from './_helpers/hud-expand';
import { MISSION_COUNT } from './_helpers/mission-index';
import { waitForHydration } from './_helpers/hydration';

/**
 * /fly — Mission Arc.
 *
 * Covers:
 *   - default ORRERY DEMO free-return loads with the HUDs populated
 *   - 3D/2D toggle works (both views render the trajectory)
 *   - timeline scrubber drives spacecraft position
 *   - speed pills change selection
 *   - ?mission=curiosity loads Curiosity's mission identity
 *   - CAPCOM toggle opens/closes the panel
 *   - mission library → fly end-to-end (RFC-004 contract)
 */

/**
 * `/fly` navigation that also expands the default-collapsed HUD on
 * touch viewports (#342 Phase 25). Every spec in this file that
 * touches the HUD cluster (mission-name aside, capcom-panel, speed
 * pills, fly-toggle-rows, fly-bottom-strips) needs the HUD visible
 * before asserting — going through this helper keeps the test bodies
 * focused on what they're actually testing.
 */
async function gotoFly(page: Page, url = '/fly'): Promise<void> {
  await page.goto(url);
  // /fly is server-rendered: its pills and toggles are visible before their handlers exist, and in
  // dev the page hydrates ~3 s after load, so an early click is dropped.
  await waitForHydration(page);
  await expandFlyHud(page);
}

test.describe('/fly — default mission', () => {
  test('default loads with ORRERY DEMO in the identity HUD', async ({ page }) => {
    await gotoFly(page);
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toBeVisible();
    await expect(id).toContainText(/ORRERY DEMO/);
    await expect(id).toContainText(/Falcon Heavy/);
  });

  test('3D/2D toggle switches the active layer', async ({ page, isMobile }) => {
    await gotoFly(page);
    // Use the stable test-id over the role+name regex — the latter
    // races on mobile-chromium because the button label reactively
    // flips between '2D' and '3D' on Svelte's microtask flush, but
    // Playwright's locator-resolution can land mid-flush and miss the
    // new name. Was flaky retry-pass in v0.6.2 rehearsal (issue #222).
    // On mobile the view toggle is the dedicated always-visible top-cluster
    // button (fly-view-toggle-mobile); desktop uses the inline fly-view-toggle.
    const toggle = isMobile
      ? page.getByTestId('fly-view-toggle-mobile')
      : page.getByTestId('fly-view-toggle');
    await expect(toggle).toBeVisible({ timeout: 10_000 });
    // Capture initial label, click, assert it flipped.
    const initialLabel = (await toggle.textContent())?.trim() ?? '';
    await toggle.click();
    // The button text flips between '2D' and '3D' on toggle. Wait for
    // the new label rather than `getByRole(...)` racing the flush.
    await expect(toggle).not.toHaveText(initialLabel, { timeout: 5_000 });
  });

  test('2D mode renders non-blank pixels (regression test)', async ({ page }) => {
    await gotoFly(page);
    await page.getByRole('button', { name: /^2d$/i }).click();
    await expect(page.getByRole('button', { name: /^3d$/i })).toBeVisible();
    const canvas2d = page.locator('canvas.layer');
    await expect(canvas2d).toBeVisible({ timeout: 5_000 });
    // Wait until the 2D draw loop has painted at least one frame —
    // mirror the /explore pattern: poll a region near the canvas
    // centre (Sun glow) for any non-background pixel.
    await page.waitForFunction(
      () => {
        const c = document.querySelector('canvas.layer') as HTMLCanvasElement | null;
        if (!c || c.width === 0 || c.height === 0) return false;
        const ctx = c.getContext('2d');
        if (!ctx) return false;
        const cx = Math.floor(c.width / 2);
        const cy = Math.floor(c.height / 2);
        const data = ctx.getImageData(cx - 4, cy - 4, 9, 9).data;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const isBg = Math.abs(r - 4) < 6 && Math.abs(g - 4) < 6 && Math.abs(b - 12) < 8;
          if (!isBg) return true;
        }
        return false;
      },
      { timeout: 7_000 },
    );
  });

  test('timeline scrubber moves simDay forward', async ({ page }) => {
    await gotoFly(page);
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toBeVisible();
    // Pause first so the scrubber value isn't fighting the play loop.
    await page.getByRole('button', { name: /pause/i }).click();
    const scrub = page.locator('input[type="range"][aria-label*="timeline" i]');
    await expect(scrub).toBeVisible();
    await scrub.fill('0.5');
    // After scrubbing to mid-mission, the MET should reflect roughly
    // half of the total (~250 days for ORRERY DEMO → render shows DAY ~254).
    await expect(id).toContainText(/DAY \d{2,}/);
  });

  test('speed pills change active selection', async ({ page, isMobile }) => {
    await gotoFly(page);
    if (isMobile) {
      // Mobile: speeds collapse into a popover behind the .speed-slot trigger
      // (which shows the current N×). Selecting a pill closes it and updates the
      // trigger label to the chosen speed.
      const trigger = page.locator('.speed-slot button[aria-expanded]').first();
      await expect(trigger).toBeVisible();
      await trigger.click();
      // By accessible name: the chip's label sits in markup with whitespace around it.
      await page.locator('.speed-popover').getByRole('radio', { name: /^30×$/ }).click();
      await expect(page.locator('.speed-popover')).toHaveCount(0);
      await expect(trigger).toHaveText(/^\s*30×\s*$/);
    } else {
      const speed30 = page.getByRole('radio', { name: /^30×$/ });
      await expect(speed30).toBeVisible();
      await speed30.click();
      await expect(speed30).toHaveAttribute('aria-checked', 'true');
    }
  });
});

test.describe('/fly — URL mission loading (RFC-004)', () => {
  test('?mission=curiosity populates the identity HUD with Curiosity', async ({ page }) => {
    await gotoFly(page, '/fly?mission=curiosity');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toBeVisible();
    await expect(id).toContainText(/Curiosity/i, { timeout: 10_000 });
    await expect(id).toContainText(/Atlas V/i);
  });

  test('the ACTIVE event note stays a short note inside the HUD panel', async ({ page }) => {
    // Curiosity at mid-cruise: TCM-2 is active and its description is four sentences long. It
    // was set at the lead size with no limit and ran out of the panel under the scrubber.
    await gotoFly(page, '/fly?mission=curiosity');
    await page.getByRole('button', { name: /pause/i }).click();
    await page.locator('input[type="range"][aria-label*="timeline" i]').fill('0.5');
    const desc = page.getByTestId('fly-active-event').locator('.active-event-description');
    await expect(desc).toBeVisible({ timeout: 10_000 });
    const m = await desc.evaluate((el) => {
      const cs = getComputedStyle(el);
      const key = el.closest('.hud-row')!.querySelector('.hud-key')!;
      return {
        lines: el.getBoundingClientRect().height / parseFloat(cs.lineHeight),
        size: parseFloat(cs.fontSize),
        keySize: parseFloat(getComputedStyle(key).fontSize),
      };
    });
    expect(m.lines).toBeLessThanOrEqual(3.05);
    expect(m.size).toBeLessThanOrEqual(m.keySize + 2);
  });

  test('?mission=apollo11 loads a Moon mission via the moon-dest fallback', async ({ page }) => {
    await gotoFly(page, '/fly?mission=apollo11');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/Apollo 11/i, { timeout: 10_000 });
  });

  test('a craft in two roles (Starship launcher + spacecraft) renders without page errors', async ({
    page,
    isMobile,
  }) => {
    // The opening fleet strip keyed its cards by fleet id; Starship's two cards (launcher,
    // spacecraft) threw Svelte each_key_duplicate on every render of the strip. Mobile /fly
    // starts mid-cruise without the opening, so the strip exists on desktop only.
    test.skip(isMobile, 'the opening fleet strip is desktop-only');
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await gotoFly(page, '/fly?mission=starship-mars-crew');
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Starship/i, {
      timeout: 10_000,
    });
    // The strip fades in 3 s into the opening.
    await expect(page.locator('[data-testid="fly-opening-fleet"]')).toBeAttached({
      timeout: 20_000,
    });
    await page.waitForTimeout(1500);
    expect(errors.filter((e) => /each_key_duplicate/.test(e))).toEqual([]);
  });

  test('?mission=does-not-exist surfaces the load-failed banner', async ({ page }) => {
    await gotoFly(page, '/fly?mission=does-not-exist');
    const banner = page.getByRole('alert');
    await expect(banner).toBeVisible({ timeout: 10_000 });
    await expect(banner).toContainText(/Failed to load/i);
  });
});

/** The wall shows over the cruise, not the opening card: proceed past it on every device. */
async function enterCruise(page: Page): Promise<void> {
  const skip = page.locator('[data-testid="fly-opening-skip"]').first();
  await skip.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
  if (await skip.isVisible().catch(() => false)) {
    await skip.click();
    await skip.waitFor({ state: 'detached', timeout: 10_000 });
  }
}

test.describe('/fly — CAPCOM mode', () => {
  test('the CAPCOM wall shows over the cruise: LED, map and flight plan (0.9.14)', async ({
    page,
    isMobile,
  }) => {
    await gotoFly(page);
    await enterCruise(page);
    // Desktop: a column on the right. Mobile: the CAPCOM tab of the bottom bar.
    if (isMobile) {
      await page
        .locator('.fly-mtab')
        .filter({ hasText: /^\s*CAP\s*$/ })
        .first()
        .click();
      await page.waitForTimeout(250);
    }
    const panel = page.getByRole('complementary', { name: /CAPCOM monitoring/i });
    await expect(panel).toBeVisible();
    const wall = panel.locator('[data-testid="capcom-wall"]');
    await expect(wall.locator('[data-testid="capcom-met"]')).toHaveText(
      /^(\d{3}:\d{2}|D\d+ \d{2}:\d{2})$/,
    );
    // The demo flight has no date: no launch instant, so no UTC — never a guessed one.
    await expect(wall.locator('[data-testid="capcom-utc"]')).toHaveText('—');
    // By attribute: a landscape phone hides the map (UXD-059 §6), and a role query skips it.
    await expect(wall.locator('[role="img"][aria-label^="Flight map"]')).toBeAttached();
    await expect(panel).toContainText(/FLIGHT PLAN/i);
  });

  test('the CAPCOM plan marks the ORRERY DEMO events flown as the clock passes them', async ({
    page,
    isMobile,
  }) => {
    await gotoFly(page);
    await enterCruise(page);
    if (isMobile) {
      // The MISSION scrubber and the EVENTS (CAPCOM) panel are mutually
      // exclusive on mobile, so advance the clock via the MISSION scrubber
      // first (events fire), then switch to EVENTS to read the CAPCOM log.
      await page.getByRole('button', { name: /pause/i }).click();
      await page.locator('input[type="range"][aria-label*="timeline" i]').fill('0.3');
      await page
        .locator('.fly-mtab')
        .filter({ hasText: /^\s*CAP\s*$/ })
        .first()
        .click();
      await page.waitForTimeout(250);
      const panel = page.getByRole('complementary', { name: /CAPCOM monitoring/i });
      await expect(panel).toBeVisible();
      await expect(panel.locator('[data-n="1"]')).toHaveAttribute('data-state', 'past', {
        timeout: 5_000,
      });
      await expect(panel).toContainText(/TMI BURN/i);
    } else {
      const panel = page.getByRole('complementary', { name: /CAPCOM monitoring/i });
      await expect(panel).toBeVisible();
      // Skip ahead so events have flown: the plan marks them, and NEXT moves on.
      await page.getByRole('button', { name: /pause/i }).click();
      await page.locator('input[type="range"][aria-label*="timeline" i]').fill('0.3');
      await expect(panel.locator('[data-n="1"]')).toHaveAttribute('data-state', 'past', {
        timeout: 5_000,
      });
      await expect(panel).toContainText(/TMI BURN/i);
      await expect(panel.locator('li[data-state="next"]')).toHaveCount(1);
    }
  });
});

test.describe('/missions → /fly end-to-end (RFC-004)', () => {
  test('library card → FLY → fly screen loads correct mission', async ({ page }) => {
    await page.goto('/missions');
    await expect(page.locator('[data-testid^="mission-card-"]')).toHaveCount(MISSION_COUNT, {
      timeout: 10_000,
    });
    await page.locator('[data-testid="mission-card-curiosity"]').click();
    await page.locator('[data-testid="fly-mission-btn"]').click();
    await expect(page).toHaveURL(/\/fly\?mission=curiosity/);
    // Navigation landed on /fly — expand the default-collapsed HUD on
    // touch before the mission-name visibility check (#342 Phase 25).
    await expandFlyHud(page);
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/Curiosity/i, { timeout: 10_000 });
  });
});

test.describe('/fly — 3D scene actually renders (regression for black-screen bug)', () => {
  test('?mission=curiosity renders non-bg pixels in 3D mode', async ({ page }) => {
    await gotoFly(page, '/fly?mission=curiosity');
    // Wait for HUD to confirm load.
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Curiosity/i, {
      timeout: 10_000,
    });
    // Wait for the render-state hook to publish data-sim-day — proves
    // the Three.js animate loop has run at least once and the arc /
    // spacecraft / planet meshes are in their initial positions.
    await expect(page.locator('[data-testid="fly-render-state"]')).toHaveAttribute(
      'data-sim-day',
      /\d/,
      { timeout: 10_000 },
    );
    // The 3D layer is a div with a child WebGL canvas. Sample several
    // pixels from the centre region — at least one should be non-bg.
    const hasContent = await page.evaluate(() => {
      const layers = document.querySelectorAll<HTMLElement>('.layer');
      const threeLayer = Array.from(layers).find((l) => l.tagName === 'DIV');
      const canvas = threeLayer?.querySelector('canvas') as HTMLCanvasElement | null;
      if (!canvas || canvas.width === 0) return false;
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
      if (!gl) return false;
      const w = canvas.width;
      const h = canvas.height;
      const px = new Uint8Array(4);
      // Sample 20 random points; if any has non-bg colour, scene is rendering.
      for (let i = 0; i < 20; i++) {
        const x = Math.floor(Math.random() * w);
        const y = Math.floor(Math.random() * h);
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        // bg = #04040c. Allow 6 unit tolerance for anti-aliasing.
        const isBg = Math.abs(px[0] - 4) < 6 && Math.abs(px[1] - 4) < 6 && Math.abs(px[2] - 12) < 8;
        if (!isBg) return true;
      }
      return false;
    });
    expect(hasContent).toBe(true);
  });
});

test.describe('/fly — /plan default-Mars selection (v0.1.9 regression)', () => {
  test('?type=landing&dep=N&tof=N (no explicit dest) loads Mars selection, not the demo', async ({
    page,
  }) => {
    // /plan omits ?dest= when the user picked Mars (the default),
    // so /fly's /plan-driven branch must coalesce missing dest to mars.
    // Previous bug: the branch required a non-empty dest param and
    // fell through to the ORRERY DEMO scenario.
    await gotoFly(page, '/fly?type=landing&dep=200&tof=250');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).not.toContainText(/ORRERY DEMO/i, { timeout: 10_000 });
    // The synthesised mission name follows the EARTH → MARS · LANDING
    // template from applyPlanSelection.
    await expect(id).toContainText(/MARS/i);
    await expect(id).toContainText(/LANDING/i);
  });
});

test.describe('/fly — Moon-mission mode (v0.1.8)', () => {
  test('?mission=apollo11 renders Earth-Moon scene (not Earth-Mars)', async ({ page }) => {
    await gotoFly(page, '/fly?mission=apollo11');
    // HUD identifies Apollo 11.
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/Apollo 11/i, { timeout: 10_000 });
    // Wait for the render-state hook to publish data-sim-day — proves
    // the Three.js animate loop has painted at least one frame.
    await expect(page.locator('[data-testid="fly-render-state"]')).toHaveAttribute(
      'data-sim-day',
      /\d/,
      { timeout: 10_000 },
    );
    // Verify the canvas isn't black — i.e. Moon-mode actually renders
    // something (Moon mesh + arc + markers).
    const hasContent = await page.evaluate(() => {
      const layers = document.querySelectorAll<HTMLElement>('.layer');
      const threeLayer = Array.from(layers).find((l) => l.tagName === 'DIV');
      const canvas = threeLayer?.querySelector('canvas') as HTMLCanvasElement | null;
      if (!canvas || canvas.width === 0) return false;
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
      if (!gl) return false;
      const px = new Uint8Array(4);
      for (let i = 0; i < 20; i++) {
        const x = Math.floor(Math.random() * canvas.width);
        const y = Math.floor(Math.random() * canvas.height);
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const isBg = Math.abs(px[0] - 4) < 6 && Math.abs(px[1] - 4) < 6 && Math.abs(px[2] - 12) < 8;
        if (!isBg) return true;
      }
      return false;
    });
    expect(hasContent).toBe(true);
  });
});

test.describe('/fly — multi-destination (v0.1.6 / ADR-026)', () => {
  test('?dest=jupiter&type=flyby&dep=N&tof=N renders a Jupiter trajectory', async ({ page }) => {
    // Synthesised /plan → /fly path: dest + dep + tof, no mission.
    await gotoFly(page, '/fly?dest=jupiter&type=flyby&dep=200&tof=900');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/JUPITER/i, { timeout: 10_000 });
    await expect(id).toContainText(/FLYBY/i);
    // Canvas painted (basic sanity).
    const threeCanvas = page.locator('.layer:not(canvas) canvas').first();
    await expect(threeCanvas).toBeVisible({ timeout: 5_000 });
  });

  test('?dest=mercury&type=landing identifies Mercury + LANDING in HUD', async ({ page }) => {
    await gotoFly(page, '/fly?dest=mercury&type=landing&dep=400&tof=180');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/MERCURY/i, { timeout: 10_000 });
    await expect(id).toContainText(/LANDING/i);
  });

  test('?dest=neptune&type=flyby shows ADR-028 direct-trajectory caveat in identity HUD', async ({
    page,
  }) => {
    await gotoFly(page, '/fly?dest=neptune&type=flyby&dep=100&tof=12000');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/NEPTUNE/i, { timeout: 10_000 });
    await expect(page.locator('.hud-trajectory-caveat')).toContainText(/Direct trajectory shown/i);
  });

  test('?mission=galileo loads Jupiter mission from index (3.0a-5)', async ({ page }) => {
    await gotoFly(page, '/fly?mission=galileo');
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/Galileo/i, { timeout: 15_000 });
  });

  test('default /fly (no params) still loads ORRERY DEMO scenario', async ({ page }) => {
    await gotoFly(page);
    const id = page.locator('[data-testid="mission-name"]');
    await expect(id).toContainText(/ORRERY DEMO/, { timeout: 10_000 });
  });
});

test.describe('/fly — flight params HUD readout (v0.1.7 / ADR-027)', () => {
  // The .hud-flight-params + NEXT EVENT row are desktop-only —
  // CLAUDE.md mobile-first rules + the @media (max-width: 767px)
  // CSS rule in +page.svelte hide both on mobile to keep the bottom-
  // sheet panel layout uncluttered. Skip the whole block on mobile
  // viewports so CI doesn't flag the by-design hidden state.
  test.beforeEach(async ({ viewport }) => {
    test.skip(
      !!viewport && viewport.width < 768,
      'FLIGHT PARAMS HUD is desktop-only (mobile uses bottom-sheet panel)',
    );
  });

  test('?mission=curiosity surfaces real C3 and total ∆v in the HUD', async ({ page }) => {
    await gotoFly(page, '/fly?mission=curiosity');
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Curiosity/i, {
      timeout: 10_000,
    });
    // FLIGHT PARAMS section title shows on desktop viewport.
    const flightHud = page.locator('.hud-flight-params');
    await expect(flightHud).toBeVisible();
    await expect(flightHud).toContainText(/FLIGHT PARAMS/);
    await expect(flightHud).toContainText(/11\.40 km²\/s²/);
    await expect(flightHud).toContainText(/6\.10 km\/s/);
  });

  test('?mission=mars3 shows sparse-data caveat banner in HUD', async ({ page }) => {
    await gotoFly(page, '/fly?mission=mars3');
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Mars 3/i, {
      timeout: 10_000,
    });
    const flightHud = page.locator('.hud-flight-params');
    await expect(flightHud).toBeVisible();
    await expect(flightHud).toContainText(/SPARSE PUBLIC RECORDS/i);
  });

  test('default ORRERY DEMO has no FLIGHT PARAMS group (no regression)', async ({ page }) => {
    await gotoFly(page);
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/ORRERY DEMO/, {
      timeout: 10_000,
    });
    // The demo scenario carries no flight sub-object, so the FLIGHT
    // PARAMS HUD group should not render.
    const flightHud = page.locator('.hud-flight-params');
    await expect(flightHud).toHaveCount(0);
  });

  /* ── v0.1.13 — NEXT EVENT row in /fly HUD ──────────────────────── */
  test('?mission=curiosity surfaces a NEXT EVENT row', async ({ page }) => {
    await gotoFly(page, '/fly?mission=curiosity');
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Curiosity/i, {
      timeout: 10_000,
    });
    const nextEvent = page.locator('[data-testid="fly-next-event"]');
    await expect(nextEvent).toBeVisible();
    // At simDay = dep_day, the next event is the launch or TLI burn
    // (both very early). The label should match one of the canonical
    // mission events.
    // A countdown on the wall's clock: Curiosity flies 254 days, so days and hours.
    await expect(nextEvent).toContainText(/T\u2212D\d+ \d{2}:\d{2}/);
  });

  test('Mars 3 (sparse-data) surfaces structural events in the ticker', async ({ page }) => {
    await gotoFly(page, '/fly?mission=mars3');
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Mars 3/i, {
      timeout: 10_000,
    });
    // Mars 3's editorial overlay is sparse but its flight.events has
    // structural TCMs + EDL + anomaly. The merged ticker shows them.
    const nextEvent = page.locator('[data-testid="fly-next-event"]');
    await expect(nextEvent).toBeVisible();
  });

  /* ── C.6 — Why popover on flight-caveat banner ─────────────────── */
  test('flight caveat exposes Why popover on reconstructed missions', async ({ page }) => {
    // Mars 3 is sparse-quality, so the FLIGHT PARAMS HUD shows the
    // caveat banner. The WhyPopover trigger renders alongside.
    await gotoFly(page, '/fly?mission=mars3');
    await expect(page.locator('[data-testid="mission-name"]')).toContainText(/Mars 3/i, {
      timeout: 10_000,
    });
    const caveat = page.locator('.flight-caveat-banner');
    await expect(caveat).toBeVisible();
    const trigger = caveat.locator('button.trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();
    const popover = page.locator('[data-testid="why-popover"]');
    await expect(popover).toBeVisible();
    // ESC closes.
    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);
  });

  /* ── C.5 — Flight Director narration banner ────────────────────── */
  test('Flight Director banner is hidden until Science Lens is enabled', async ({
    page,
  }, testInfo) => {
    await gotoFly(page);
    const banner = page.locator('[data-testid="flight-director-banner"]');
    await expect(banner).toHaveCount(0);

    // Toggle the Science Lens via the nav button.
    await page.locator('button[aria-label="Toggle science lens"]').click();
    // Landscape folds the banner into a tab-revealed bottom sheet
    // (`.fly-bottom-strips:not(.m-open){display:none}`) — it's attached but not
    // visible until its tab opens; assert presence there, visibility inline.
    if (testInfo.project.name === 'mobile-landscape-chromium') {
      await expect(banner).toBeAttached();
    } else {
      await expect(banner).toBeVisible();
    }

    // The banner carries the current phase as a data-attribute. One of
    // the five known phases; departure/injection/cruise/approach/arrival.
    await expect(banner).toHaveAttribute(
      'data-phase',
      /^(departure|injection|cruise|approach|arrival)$/,
    );
    // The /science deep-link lives on the inner anchor — the outer
    // <section> got a sibling collapse button when the banner became
    // collapsible, so the href moved one level in.
    const linkHref = await banner.locator('a.banner-body-link').getAttribute('href');
    expect(linkHref).toMatch(/\/science\/[^/]+\/[^/]+$/);

    // Toggle off — banner should disappear again.
    await page.locator('button[aria-label="Toggle science lens"]').click();
    await expect(banner).toHaveCount(0);
  });
});

/**
 * /fly — narrow layout: chrome never covers other chrome. The layout split used to
 * be pointer-only, so a 390 px window with a mouse got the desktop HUD rail and the
 * 320 px CAPCOM column on top of each other, and the performance toast sat over the
 * play bar. Runs in its own contexts (touch and non-touch) whatever the project is.
 */
type Box = { x: number; y: number; w: number; h: number };
const NARROW_MODES = [
  { name: 'touch', touch: true },
  { name: 'non-touch', touch: false },
];
const boxesIntersect = (a: Box | null, b: Box | null) =>
  !!a &&
  !!b &&
  a.x < b.x + b.w - 1 &&
  b.x < a.x + a.w - 1 &&
  a.y < b.y + b.h - 1 &&
  b.y < a.y + a.h - 1;

async function visibleBox(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = el.getBoundingClientRect();
    return r.width && r.height ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
  }, selector);
}

test.describe('/fly — narrow layout never overlaps chrome', () => {
  for (const mode of NARROW_MODES) {
    test(`390 px ${mode.name}: HUD and CAPCOM never intersect, toast clears the play bar`, async ({
      browser,
    }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: mode.touch,
        isMobile: mode.touch,
      });
      const page = await ctx.newPage();
      try {
        await page.goto('/fly?mission=mariner2');
        await expect(page.locator('.scrubber')).toBeVisible();
        const proceed = page.getByRole('button', { name: /proceed to simulation/i });
        // Wait for the card rather than look once: on a slow runner it mounts after the play bar,
        // a one-shot check missed it, and a card left alone plays the launch, whose full-screen
        // act covers the tab bar. The mission JSON landing can arm a fresh card, so look again.
        for (let i = 0; i < 3; i++) {
          const shown = await proceed
            .first()
            .waitFor({ state: 'visible', timeout: i ? 2_000 : 15_000 })
            .then(() => true)
            .catch(() => false);
          if (!shown) break;
          await proceed.first().click();
          await proceed
            .first()
            .waitFor({ state: 'detached', timeout: 5_000 })
            .catch(() => {});
        }
        await expect(page.locator('[data-testid="mission-name"]').first()).toContainText(
          /Mariner 2/,
          { timeout: 30_000 },
        );

        const tabs = page.locator('.fly-mtab');
        // Narrow always folds the panels into the tab accordion: one open at a time.
        await expect(page.locator('.fly-mtabs')).toBeVisible();
        const states: Array<[string, number]> = [
          ['closed', -1],
          ['mission', 0],
          ['events', 1],
        ];
        for (const [label, idx] of states) {
          if (idx >= 0) await tabs.nth(idx).click();
          const hud = await visibleBox(page, '.hud-stack');
          const cap = await visibleBox(page, '.capcom-panel');
          expect(boxesIntersect(hud, cap), `HUD x CAPCOM with tab ${label}`).toBe(false);
          expect(!!hud && !!cap, `only one panel open with tab ${label}`).toBe(false);
        }

        // The toast only appears when the frame monitor struggles, so mount a copy that carries
        // the page's scoped class: that is the same CSS the real toast gets.
        await page.evaluate(() => {
          const sc = document.querySelector('.scrubber')!;
          const scoped = [...sc.classList].filter((c) => c.startsWith('svelte-'));
          const toast = document.createElement('div');
          toast.className = ['perf-toast', ...scoped].join(' ');
          toast.dataset.testid = 'perf-toast-probe';
          toast.innerHTML =
            '<div class="perf-toast-title">PERFORMANCE</div><div class="perf-toast-body">Frame time averaging 66 ms. Drop to low?</div><div class="perf-toast-actions"><button class="perf-toast-apply">Apply</button><button class="perf-toast-dismiss">Dismiss</button></div>';
          toast.querySelectorAll('*').forEach((e) => e.classList.add(...scoped));
          sc.parentElement!.appendChild(toast);
        });
        const toast = await visibleBox(page, '[data-testid="perf-toast-probe"]');
        expect(toast, 'toast mounted').not.toBeNull();
        expect(boxesIntersect(toast, await visibleBox(page, '.scrubber')), 'toast x play bar').toBe(
          false,
        );
        expect(boxesIntersect(toast, await visibleBox(page, '.fly-mtabs')), 'toast x tabs').toBe(
          false,
        );
      } finally {
        await ctx.close();
      }
    });

    test(`390 px ${mode.name}: the launch title never covers the clock`, async ({ browser }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: mode.touch,
        isMobile: mode.touch,
      });
      const page = await ctx.newPage();
      try {
        await page.goto('/fly?mission=mro&launch=1');
        await expect(page.locator('[data-testid="launch-mission"]')).toBeVisible({
          timeout: 60_000,
        });
        const head = await page.evaluate(() => {
          const r = document
            .querySelector('[data-testid="launch-mission"]')!
            .parentElement!.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        });
        const clock = await visibleBox(page, '.launch .act-met');
        const clockBox = await page.evaluate(() => {
          const r = document
            .querySelector('.launch .act-met')!
            .parentElement!.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        });
        expect(clock).not.toBeNull();
        expect(boxesIntersect(head, clockBox), 'launch title x clock').toBe(false);
        expect(head.x + head.w, 'title inside the viewport').toBeLessThanOrEqual(390);
      } finally {
        await ctx.close();
      }
    });
  }
});
