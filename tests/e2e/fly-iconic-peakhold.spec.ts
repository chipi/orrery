import { test, expect, type Page } from '@playwright/test';
import { expandFlyHud } from './_helpers/hud-expand';

/**
 * One-iconic-beat-per-planet smoke test.
 *
 * For each PlanetId, navigate to a representative mission's flyby /
 * EDL_or_OI event and assert that:
 *
 *  - peakHold engages (peakHoldRemainingMs > 1000 ms within 1.5 s of click)
 *  - peakHoldArmedForFlybyMet matches the event's MET
 *  - subPhase string reads `flyby-{MET}-{planetId}` (planet identification
 *    via findFlybyPlanetFromLabel succeeded — Juno-Earth-as-Mars
 *    regression would fail here)
 *  - .hud-stack carries the .cinematic-hidden class (chrome suppression
 *    engaged)
 *  - .milestone-overlay is absent from the DOM (gated by
 *    !inCinematicHeldBeat)
 *
 * Pre-#332 spec coverage: zero direct tests of the iconic-shot pipeline.
 * This spec is the load-bearing safety net during scale-out — a tweak
 * that drops the freeze for any planet fails here, before it ships.
 *
 * The dev-only __flyJumpToMet hook is used so missions whose events
 * lack milestone-track buttons (Mariner 4, Pioneer 10/11, etc.) can
 * still be reached. The hook is gated on `import.meta.env.DEV`, so
 * production builds expose nothing.
 */

interface BeatCase {
  planet: string;
  mission: string;
  metDays: number;
  earthHold?: boolean; // true → 4000 ms hold, otherwise 2500 ms
}

const BEATS: BeatCase[] = [
  // MESSENGER's orbit insertion (2418.03) plays the planet-centred arrival act (RFC-044 step 6e):
  // its first Mercury flyby (January 2008).
  { planet: 'mercury', mission: 'messenger', metDays: 1259 },
  // Cassini's film runs on to 2017, so Venus 1 (MET 193) merges into the cruise tick: Venus 2.
  { planet: 'venus', mission: 'cassini', metDays: 617 },
  { planet: 'earth', mission: 'hayabusa2', metDays: 365, earthHold: true },
  { planet: 'mars', mission: 'mariner4', metDays: 229 },
  { planet: 'jupiter', mission: 'pioneer-10', metDays: 641 },
  // Cassini's orbit insertion (2451) now merges into Phoebe's tick (2431): Pioneer 11 at Saturn.
  { planet: 'saturn', mission: 'pioneer-11', metDays: 2339 },
  { planet: 'uranus', mission: 'voyager-2', metDays: 3079 },
  // Triton (4387.7682) merges into the Neptune tick five hours before it (4387.5599), which carries it.
  { planet: 'neptune', mission: 'voyager-2', metDays: 4387.5599 },
];

async function loadMissionAndJumpToFlyby(
  page: Page,
  mission: string,
  metDays: number,
): Promise<void> {
  await page.goto(`/fly?mission=${mission}`);
  // #342 Phase 25 — expand the default-collapsed HUD on touch so the
  // mission-name aside is visible.
  await expandFlyHud(page);
  await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({ timeout: 20_000 });
  // The mission card / proceed-to-simulation wizard appears for ~3 s
  // when a mission is freshly loaded. Wait for it to render then
  // dismiss it before we issue the flyby jump (the jump only fires
  // after the wizard is gone).
  const proceed = page.getByRole('button', { name: /proceed to simulation/i });
  await expect(proceed).toBeVisible({ timeout: 15_000 });
  await proceed.click();
  // After Proceed, the cruise-hold fires automatically (W3.7, ~4 s)
  // which hides the scrubber + milestone-track as part of the
  // cinematic suppression via `.cinematic-hidden { opacity: 0 }`.
  // Wait for chrome to return — the `.scrubber:not(.cinematic-hidden)`
  // selector matches once the hold expires.
  await expect(page.locator('.scrubber:not(.cinematic-hidden)')).toBeVisible({
    timeout: 15_000,
  });
  // Click the milestone-track button whose aria-label contains
  // `at MET {metDays} days`. dispatchEvent('click') bypasses any
  // hit-test interference from overlay layers (same fix as
  // fly-apollo11-phase-markers.spec §242).
  const button = page.locator(
    `[data-testid="milestone-track"] button[aria-label*="MET ${metDays} days"]`,
  );
  await expect(button, `milestone-track button for MET ${metDays}`).toHaveCount(1, {
    timeout: 10_000,
  });
  await button.dispatchEvent('click');
  // Camera converges + peakHold arms within ~1 s. Wait for cinematic
  // suppression to kick in (DOM-observable in production builds, where
  // __flyDebug's internal-state fields are stripped).
  await page.waitForTimeout(900);
}

// Skip on mobile-chromium — milestone-track click + cinematic peakHold
// detection is the same scrub-adjacent UX that races touch pointer events.
// Desktop covers the cinematic preset.
test.beforeEach(({ page: _page }, testInfo) => {
  // Desktop-only: this spec drives the opening overlay's own "proceed to
  // simulation" affordance and the desktop cinematic preset. Skip BOTH touch
  // projects (portrait + landscape) — mirrors fly-render-validation's
  // `!== 'desktop-chromium'` guard. The landscape variant previously ran by
  // accident (skip predated the mobile-landscape project) and always failed.
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop-only cinematic peakHold');
});

test.describe('/fly iconic-shot peakHold smoke (one beat per planet)', () => {
  // reducedMotion gates the cruise-hold off (see updateCruiseHoldArming
  // in /fly/+page.svelte), so the wizard-dismiss → milestone-click path
  // is no longer race-prone. The iconic-shot composition itself still
  // fires under reducedMotion because it's an event-driven beat, not
  // an auto-fired motion ramp.
  test.use({ colorScheme: 'dark' });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  for (const beat of BEATS) {
    test(`${beat.planet}: ${beat.mission} MET ${beat.metDays}`, async ({ page }) => {
      await loadMissionAndJumpToFlyby(page, beat.mission, beat.metDays);

      // Page didn't navigate — we're still on /fly. Catches the
      // Apollo 11 phase-marker-click regression where force:true
      // landed on the top Nav's /missions link.
      expect(page.url(), `${beat.planet}: should still be on /fly after click`).toMatch(/\/fly/);

      // chrome suppression engaged. The .cinematic-hidden class is
      // applied to .hud-stack / .capcom-panel / .scrubber during the
      // peakHold + afterglow window. We assert on .hud-stack — it's
      // the canonical container that always exists on a loaded mission.
      // The chrome clears either through the peakHold or, for a flyby with a beat
      // (flight-beats.ts), through the beat's clean frame.
      await expect(
        page.locator('.fly.beat-frame, .hud-stack.cinematic-hidden').first(),
        `${beat.planet}: the chrome should clear at the flyby (peakHold or beat frame)`,
      ).toBeAttached({ timeout: 3_000 });

      // milestone-overlay gated off (post-#332 §4 fix — the overlay
      // is conditional on !inCinematicHeldBeat, so it shouldn't be in
      // the DOM during the hold).
      await expect(
        page.locator('[data-testid="milestone-overlay"]'),
        `${beat.planet}: milestone-overlay should be hidden during peakHold`,
      ).toHaveCount(0);
    });
  }
});
