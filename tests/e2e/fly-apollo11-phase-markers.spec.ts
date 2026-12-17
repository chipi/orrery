import { test, expect, type Page } from '@playwright/test';
import { isExpectedNoise } from './_helpers/console-errors';
import { expandFlyHud } from './_helpers/hud-expand';

/**
 * Apollo 11 phase-marker reference suite — GH #107.
 *
 * The "gold-standard reference" Marko called for: Apollo 11 has full
 * Tier 2 (100 waypoints), 8 event anchors, science cross-links, and
 * 14-locale labels. This spec asserts the visible UI behaviour end-
 * to-end on the desktop-chromium + mobile-chromium projects (Playwright
 * matrix takes care of running both).
 *
 * Once this stays green for Apollo 11, the same pattern applies to
 * Apollo 13/17 + Artemis II without code changes — the marker
 * machinery is parameterised on flight.events[] + cislunar_profile.
 *
 * NOT tested here (intentional):
 *  - WebGL render-fidelity of the marker dot's pixel position
 *    (covered by snapshot at the /credits level; ADR-058 / commit C10)
 *  - i18n string parity per locale (the wave23 follow-up pass)
 */

const APOLLO_EVENT_TYPES = [
  'launch',
  'tli_or_tmi',
  'tcm',
  'loi',
  'descent_start',
  'ascent',
  'tei',
  'earth_return',
] as const;

async function loadApollo11(page: Page): Promise<void> {
  await page.goto('/fly?mission=apollo11');
  // #342 Phase 25 — HUD is default-collapsed on touch. The mission-name
  // aside, hud-phase-pill, and other in-HUD affordances are display:none
  // until the user clicks .hud-collapse to expand. Expand here so the
  // subsequent visibility-based assertions can resolve.
  await expandFlyHud(page);
  // Mission identity proves the route loaded + the mission JSON resolved.
  await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({ timeout: 15_000 });
  // Phase-marker overlay only renders once the cislunar trajectory has
  // built AND the animate loop has written its first frame of screen
  // positions. Wait on the overlay before any marker query.
  const overlay = page.locator('[data-testid="phase-markers-overlay"]');
  // On touch, expandFlyHud skips the opening, and the departure shot that follows leaves no
  // marker on screen for ~10 s locally, longer on the CI runner (docker-e2e 0.9.12: flaky at 10 s).
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  // The overlay mounts with the markers, a frame before the camera has framed them: wait for
  // the first frame that projects one on screen.
  await expect
    .poll(async () => Number(await overlay.getAttribute('data-on-screen-count')), {
      timeout: 30_000,
    })
    .toBeGreaterThan(0);
  // The reduced-motion tests read the markers at the departure day. On touch expandFlyHud clears
  // the opening with PROCEED, and a press on the card plays the film, reduced motion included
  // (0.9.13): once the markers are framed, pause and go back to the start.
  if (await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const chip = page.locator('[data-audio-stage="fly-play"]');
    if (/pause/i.test((await chip.getAttribute('aria-label')) ?? '')) {
      await chip.click();
      await page.locator('input.scrub').fill('0');
    }
  }
}

// Skip on mobile-chromium — same reason as fly-render-validation: the
// touch-emulated pointer events race the rAF commit on scrub interactions,
// blowing per-test timeouts and the shard's 45-min ceiling. Phase-marker
// behaviour is view-independent (driven by flight.events[] + the cislunar
// profile); desktop covers it. Mobile /fly UX coverage stays in
// fly-cislunar.spec.ts and fly-no-cislunar.spec.ts (light smokes).
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chromium', 'desktop-only phase-marker reference');
});

test.describe('/fly Apollo 11 — phase markers (GH #107 reference)', () => {
  // Room for the load helper's departure-shot wait (up to 30 s) on top of the test itself.
  test.describe.configure({ timeout: 60_000 });
  test('all 8 flight-event markers exist in the overlay (logical count)', async ({ page }) => {
    await loadApollo11(page);
    // Authoritative count = the COMPUTED markers (phaseMarkerScreens
    // array length), exposed via `data-marker-count` on the overlay.
    // The rendered DOM count can be ≤ this depending on which markers
    // happen to project on-screen at the initial camera framing.
    const overlay = page.locator('[data-testid="phase-markers-overlay"]');
    const count = await overlay.getAttribute('data-marker-count');
    expect(Number(count)).toBe(APOLLO_EVENT_TYPES.length);
  });

  test('at least one marker projects on-screen at default framing', async ({ page }) => {
    await loadApollo11(page);
    // Default cislunar camera frames the whole Earth-Moon volume; the
    // mid-mission markers (LOI, descent, ascent, TEI near the Moon)
    // are the most reliably on-screen. Asserting "at least one" guards
    // against a projection regression where all markers flag onScreen
    // false; the exact count is camera-framing-dependent and not a
    // useful pixel-level assertion. Polled: the opening camera move can carry every marker off a
    // landscape phone's short view for a moment (docker-e2e 7d603e7b3e0, landscape 4-of-6: a single
    // read after load got 0, the retry passed); a projection regression never reaches 1.
    const overlay = page.locator('[data-testid="phase-markers-overlay"]');
    await expect
      .poll(async () => Number(await overlay.getAttribute('data-on-screen-count')), {
        timeout: 15_000,
      })
      .toBeGreaterThan(0);
  });

  test('all markers start in the ghosted state at sim-day = dep_day', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loadApollo11(page);
    // Reduced-motion freezes sim at dep_day so simMet stays at 0;
    // every event with met_days > 0 is therefore pre-event. launch
    // (met_days=0) sits exactly on the boundary — its state under
    // reducedMotion is fresh+labelVisible (intensity snaps to 1).
    // So we assert "all OTHER markers are ghosted" + "launch is
    // fresh", not "all 8 are ghosted".
    const states = await page.locator('[data-testid="phase-marker"]').evaluateAll((els) =>
      els.map((el) => ({
        state: el.getAttribute('data-phase-state'),
        title: el.querySelector('.dot')?.getAttribute('title') ?? '',
      })),
    );
    const nonLaunch = states.filter((s) => s.title.toLowerCase() !== 'launch');
    expect(nonLaunch.length).toBeGreaterThan(0);
    for (const s of nonLaunch) expect(s.state).toBe('ghosted');
  });

  test('ghosted marker has the dot visible but no label', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loadApollo11(page);
    // The first marker (launch, MET 0). With reducedMotion the simT is
    // frozen at dep_day so launch sits exactly on the boundary —
    // markerStateFor's `delta = 0` puts it in fresh-snap mode under
    // reducedMotion. To get a guaranteed ghosted, we pick the LAST
    // event (earth_return at MET 8.13d > current simMet=0).
    const ghosted = page
      .locator('[data-testid="phase-marker"][data-phase-state="ghosted"]')
      .first();
    await expect(ghosted).toBeAttached();
    // No label child rendered for a ghosted marker.
    await expect(ghosted.locator('[data-testid="phase-marker-label"]')).toHaveCount(0);
  });

  test('HUD phase pill carries a science chip', async ({ page }) => {
    await loadApollo11(page);
    const pill = page.locator('[data-testid="hud-phase-pill"]');
    await expect(pill).toBeVisible();
    // The chip is a ScienceChip — rendered as <a data-science-chip>
    await expect(pill.locator('[data-science-chip]')).toBeVisible();
  });

  test('HUD phase chip click navigates to /science encyclopedia', async ({ page }) => {
    await loadApollo11(page);
    const chip = page.locator('[data-testid="hud-phase-pill"] [data-science-chip]');
    await expect(chip).toBeVisible();
    const href = await chip.getAttribute('href');
    // Must point at /science/<tab>/<slug> per ADR-036.
    expect(href).toMatch(/\/science\/[a-z-]+\/[a-z-]+$/);
    await chip.click();
    await expect(page).toHaveURL(/\/science\//, { timeout: 10_000 });
  });

  test('phase markers preserved when toggling 3D → 2D', async ({ page }) => {
    await loadApollo11(page);
    const overlay = page.locator('[data-testid="phase-markers-overlay"]');
    // Logical count in 3D mode.
    const countBefore = await overlay.getAttribute('data-marker-count');
    expect(Number(countBefore)).toBe(APOLLO_EVENT_TYPES.length);
    // Toggle to 2D — the button label flips between "2D" / "3D".
    const toggle = page.getByRole('button', { name: /^2d$/i });
    await expect(toggle).toBeVisible();
    await toggle.click();
    // Allow the 2D draw2d frame to write phaseMarkerScreens.
    await expect(page.getByRole('button', { name: /^3d$/i })).toBeVisible();
    await page.waitForTimeout(300);
    const countAfter = await overlay.getAttribute('data-marker-count');
    expect(Number(countAfter)).toBe(APOLLO_EVENT_TYPES.length);
  });

  test('no console errors on load + 3D ⇄ 2D round trip', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      // isExpectedNoise narrows 404s to overlay-probe URLs so real
      // mission-patch / portrait 404s still fail this gate.
      if (isExpectedNoise(msg)) return;
      errors.push(msg.text());
    });
    await loadApollo11(page);
    const toggle2d = page.getByRole('button', { name: /^2d$/i });
    await toggle2d.click();
    await page.getByRole('button', { name: /^3d$/i }).click();
    await page.waitForTimeout(300);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('reduced-motion: no dot transition; the launch marker stands aside from the craft', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loadApollo11(page);
    // Sim is paused at dep_day under reduced-motion. The craft sits on the launch point, and a
    // marker never sits over the craft (clearOfCraft), so the launch marker is not drawn; the
    // instant fresh label is markerStateFor's reducedMotion snap (cislunar-marker-reveal.test.ts).
    const dots = page.locator('[data-testid="phase-marker"] .dot');
    expect(await dots.count()).toBeGreaterThan(0);
    const titles = await dots.evaluateAll((els) => els.map((e) => e.getAttribute('title') ?? ''));
    expect(titles.map((t) => t.toLowerCase())).not.toContain('launch');
    const durations = await dots.evaluateAll((els) =>
      els.map((e) => getComputedStyle(e).transitionDuration),
    );
    // The global reduced-motion rule sets 0.01ms (reads back as 1e-05s): no visible transition.
    for (const d of durations) expect(parseFloat(d)).toBeLessThan(0.001);
  });

  test('phase-marker overlay renders on Mars missions too (#107 Step 6e)', async ({ page }) => {
    // Step 6e generalised the overlay from Moon-only to any mission
    // with flight.events + a trajectory. Mariner 4 has both (its
    // interplanetary_profile carries hybrid Tier 1.5 helio
    // waypoints per Step 6d). The overlay should render in
    // heliocentric mode using the helio-AU → screen projection
    // path. Earlier the assertion was toHaveCount(0); updated for
    // the new behaviour.
    await page.goto('/fly?mission=mariner4');
    // Touch/landscape HUD is default-collapsed — reveal the identity HUD before
    // asserting the mission-name (mobile-landscape guard).
    await expandFlyHud(page);
    await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({ timeout: 10_000 });
    // The same wait as loadApollo11: after the touch PROCEED the departure shot mounts no marker
    // for ~10 s locally and longer on the CI runner (10 s failed once on main, landscape, 0.9.13).
    await expect(page.locator('[data-testid="phase-markers-overlay"]')).toBeVisible({
      timeout: 30_000,
    });
    const count = await page
      .locator('[data-testid="phase-markers-overlay"]')
      .getAttribute('data-marker-count');
    // Mariner 4 has 4 events anchored in its interplanetary_profile.
    expect(Number(count)).toBe(4);
  });

  test('every rendered marker dot has the event name in its title attribute (a11y)', async ({
    page,
  }) => {
    await loadApollo11(page);
    // Direct-child `> .dot` so the selector picks up only the marker's
    // own dot, not the ScienceChip's nested `.dot` SVG icon (the chip
    // is rendered inside the label, deeper than the marker's direct
    // dot span).
    const dots = page.locator('[data-testid="phase-marker"] > .dot');
    // Read in a frame that has markers: on touch the film plays after PROCEED, and the markers
    // framed when loadApollo11 returned could be off screen a moment later (0 dots on the first
    // attempt, landscape docker-e2e, 0fcae55d5d6).
    let titles: (string | null)[] = [];
    await expect
      .poll(
        async () =>
          (titles = await dots.evaluateAll((els) => els.map((el) => el.getAttribute('title'))))
            .length,
        { timeout: 15_000 },
      )
      .toBeGreaterThan(0);
    // Every rendered marker (≤ 8 depending on framing) carries its
    // label as hover-only milestone hint for keyboard / mouse-only
    // users. Empty title would mean a marker rendered without its
    // event label resolved — a real defect.
    for (const t of titles) {
      expect(t).toBeTruthy();
      expect(t!.length).toBeGreaterThan(0);
    }
  });

  test('marker overlay sits inside the .fly container (positioning context)', async ({ page }) => {
    await loadApollo11(page);
    // Sanity: the overlay's parent must be the .fly container so
    // absolute positioning resolves to the canvas bounds, not the
    // body. Captures regressions where the overlay accidentally lifts
    // out of the SPA container.
    const parentClass = await page
      .locator('[data-testid="phase-markers-overlay"]')
      .evaluate((el) => el.parentElement?.className ?? '');
    expect(parentClass).toMatch(/fly\b/);
  });

  test('logical marker count stays stable across sim advancement', async ({ page }) => {
    await loadApollo11(page);
    const overlay = page.locator('[data-testid="phase-markers-overlay"]');
    const before = await overlay.getAttribute('data-marker-count');
    expect(Number(before)).toBe(APOLLO_EVENT_TYPES.length);
    // Let the animate loop tick for a beat; the marker COUNT (not
    // their state) must remain constant. Reveal state can change as
    // simMet advances; this assertion guards against accidental
    // re-renders that drop or duplicate the entries.
    await page.waitForTimeout(1500);
    const after = await overlay.getAttribute('data-marker-count');
    expect(Number(after)).toBe(APOLLO_EVENT_TYPES.length);
  });

  test('clicking a phase marker dot jumps sim to that event MET (#107 Step 6g)', async ({
    page,
  }) => {
    // Step 6g — scrubber UX. reducedMotion freezes the sim so the
    // marker pixel position is stable for the click (without it,
    // Playwright sees "element is not stable" as the animate loop
    // re-projects each frame).
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loadApollo11(page);
    const renderState = page.locator('[data-testid="fly-render-state"]');
    const simDayBefore = Number(await renderState.getAttribute('data-sim-day'));
    // Find a clickable jump button (Step 6g adds data-testid on
    // PhaseMarkerLabel's <button>). Apollo 11's heliocentric phase
    // markers project to screen coordinates near (or inside) the top
    // Nav strip — `force: true` ignores element stability checks but
    // STILL clicks at the dot's screen coordinate, which under those
    // conditions lands on the Nav's `/missions` link instead of the
    // dot. Dispatching the click directly on the button element fires
    // its onclick handler regardless of what's painted on top of it.
    // Post-#332 issue §4.
    const jumpBtn = page.locator('[data-testid="phase-marker-jump"]').first();
    await expect(jumpBtn).toBeVisible({ timeout: 10_000 });
    await jumpBtn.dispatchEvent('click');
    await page.waitForTimeout(200);
    const simDayAfter = Number(await renderState.getAttribute('data-sim-day'));
    expect(Number.isFinite(simDayAfter)).toBe(true);
    const delta = simDayAfter - simDayBefore;
    expect(delta).toBeGreaterThanOrEqual(-1);
    expect(delta).toBeLessThanOrEqual(15);
  });

  test('phase marker buttons are keyboard-focusable (a11y)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loadApollo11(page);
    const jumpBtn = page.locator('[data-testid="phase-marker-jump"]').first();
    await expect(jumpBtn).toBeVisible({ timeout: 10_000 });
    // Programmatic focus from script (Playwright's keyboard tab would
    // need to walk the full document; this is a faster sanity check
    // that the element is in the focus tree at all). Focus and read in one call, retried: on
    // touch the helper's PROCEED plays the film, and a marker that leaves the screen unmounts, so a
    // button resolved a moment earlier can be gone by the focus (docker-e2e on main, 0.9.13).
    await expect
      .poll(
        () =>
          jumpBtn.evaluate((el: HTMLElement) => {
            el.focus();
            return {
              focused: document.activeElement === el,
              // The MET in the name tells a screen reader where the jump goes.
              named: /MET.*Click to jump/.test(el.getAttribute('aria-label') ?? ''),
            };
          }),
        { timeout: 10_000 },
      )
      .toEqual({ focused: true, named: true });
  });
});
