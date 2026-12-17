import { test, expect } from '@playwright/test';
import { isExpectedNoise } from './_helpers/console-errors';
import { expandFlyHud } from './_helpers/hud-expand';

/**
 * Layers 3 + 4 of the /fly rendering validation strategy.
 *
 * The /fly screen exposes a hidden DOM element (`data-testid="fly-render-state"`)
 * that mirrors the live spacecraft + arc + HUD state into data-* attributes.
 * Playwright reads those attributes and asserts:
 *
 *   Layer 3 (arc-as-drawn):
 *     - The outbound arc has the expected vertex count (201 points).
 *     - The vertex-sample hash is non-empty + stable across 3D ↔ 2D toggle.
 *     - The hash does NOT change when the simDay scrubber moves (geometry
 *       is constant; only the spacecraft slides along it).
 *
 *   Layer 4 (HUD-matches-arc):
 *     - heliocentricKms matches vis-viva on the spacecraft's heliocentric
 *       radius on the HUD's transfer ellipse (data-transfer-a-au).
 *     - signalDelayMin matches distFromEarthAu × AU_TO_LMIN.
 *     - All readouts are finite numbers (no NaN, no ±∞).
 *
 * Six representative missions covering the major shape classes:
 *   curiosity (energetic Mars), perseverance (energetic Mars),
 *   mariner4 (high-V∞ flyby), mars3 (sparse data),
 *   apollo11 (Moon, short transit), apollo17 (Moon round-trip).
 *
 * The test file is deliberately self-contained — it does not import
 * from src/lib because the e2e harness runs without Vite's JSON loader.
 * Inlined constants match the canonical values in fly-physics-constants.ts.
 */

// Constants (mirror src/lib/fly-physics-constants.ts) ----------------------
const MU_SUN_AU3_YR2 = 4 * Math.PI * Math.PI;
const AU_PER_YR_TO_KMS = 4.7404;
const AU_TO_KM = 149_597_870.7;
const C_LIGHT_KM_S = 299_792.458;
const R_EARTH_AU = 1.0;

// Tolerances ---------------------------------------------------------------
const HELIO_TOL_KMS = 0.02; // hud rounds to 0.0001, our compute also; gap is float drift
const SIGNAL_TOL_MIN = 0.05;

interface MissionCase {
  id: string;
  destDir: 'mars' | 'moon';
  isMoon: boolean;
}

const CASES: MissionCase[] = [
  { id: 'curiosity', destDir: 'mars', isMoon: false },
  { id: 'perseverance', destDir: 'mars', isMoon: false },
  { id: 'mariner4', destDir: 'mars', isMoon: false },
  { id: 'mars3', destDir: 'mars', isMoon: false },
  { id: 'apollo11', destDir: 'moon', isMoon: true },
  { id: 'apollo17', destDir: 'moon', isMoon: true },
];

interface RenderState {
  scX: number;
  scZ: number;
  scProgress: number;
  scPhase: string;
  outLen: number;
  retLen: number;
  outVertexHash: string;
  helioKms: number;
  /** The HUD's transfer-ellipse semi-major axis: Earth to the target's real radius at arrival. */
  transferAAu: number;
  distEarthAu: number;
  distMarsAu: number;
  signalDelayMin: number;
  met: number;
  simDay: number;
  view: string;
}

/** Pause the cruise. The opening card holds the film (no Pause button) until its ~20 s timer
 *  ends, which put these tests at 20 s of their 30 s limit (Mars 3 timed out on docker-e2e,
 *  66ce9effd87); its Proceed starts the cruise at once. */
async function pauseCruise(page: import('@playwright/test').Page): Promise<void> {
  const proceed = page.getByRole('button', { name: 'Proceed to simulation' });
  if (await proceed.isVisible().catch(() => false)) await proceed.click();
  await page.getByRole('button', { name: /pause/i }).click();
}

async function readRenderState(page: import('@playwright/test').Page): Promise<RenderState> {
  const hook = page.locator('[data-testid="fly-render-state"]');
  await expect(hook).toBeAttached({ timeout: 10_000 });
  const attrs = await hook.evaluate((el) => ({
    scX: el.getAttribute('data-sc-x'),
    scZ: el.getAttribute('data-sc-z'),
    scProgress: el.getAttribute('data-sc-progress'),
    scPhase: el.getAttribute('data-sc-phase'),
    outLen: el.getAttribute('data-out-len'),
    retLen: el.getAttribute('data-ret-len'),
    outVertexHash: el.getAttribute('data-out-vertex-hash'),
    helioKms: el.getAttribute('data-helio-kms'),
    transferAAu: el.getAttribute('data-transfer-a-au'),
    distEarthAu: el.getAttribute('data-dist-earth-au'),
    distMarsAu: el.getAttribute('data-dist-mars-au'),
    signalDelayMin: el.getAttribute('data-signal-delay-min'),
    met: el.getAttribute('data-met'),
    simDay: el.getAttribute('data-sim-day'),
    view: el.getAttribute('data-view'),
  }));
  return {
    scX: Number(attrs.scX),
    scZ: Number(attrs.scZ),
    scProgress: Number(attrs.scProgress),
    scPhase: attrs.scPhase ?? '',
    outLen: Number(attrs.outLen),
    retLen: Number(attrs.retLen),
    outVertexHash: attrs.outVertexHash ?? '',
    helioKms: Number(attrs.helioKms),
    transferAAu: Number(attrs.transferAAu),
    distEarthAu: Number(attrs.distEarthAu),
    distMarsAu: Number(attrs.distMarsAu),
    signalDelayMin: Number(attrs.signalDelayMin),
    met: Number(attrs.met),
    simDay: Number(attrs.simDay),
    view: attrs.view ?? '',
  };
}

function visViva(rAu: number, aAu: number): number {
  return Math.sqrt(MU_SUN_AU3_YR2 * (2 / rAu - 1 / aAu)) * AU_PER_YR_TO_KMS;
}

function signalDelayFromDistAu(distAu: number): number {
  return (distAu * AU_TO_KM) / C_LIGHT_KM_S / 60;
}

// Skip Layer 3-5 on mobile-chromium. These tests assert /fly arc geometry,
// 3D↔2D math invariance, HUD numerical readouts, and visual-screenshot
// capture — all view-independent properties of the render pipeline. On
// desktop they pass cleanly in 2-5 s each. On mobile-chromium they
// repeatedly time out scrubbing the timeline range (the touch-emulating
// `pointerdown`/`pointerup` interaction races the rAF commit; `data-sim-
// day` never updates within the 5 s waitForFunction budget — apollo11 /
// apollo17 / mars3 / curiosity all fail the same way in mobile-1-of-2,
// blow the 45 min job timeout, and cancel the shard). Mobile coverage of
// /fly is preserved by /fly's own mobile e2e specs (fly-cislunar /
// fly-curiosity-phase-markers / fly-apollo11-phase-markers) which test
// the touch UX directly; this file's job is the math invariants. Same
// pattern as perf-explore-iconic-clicks.spec.ts's mobile skip.
test.beforeEach(({ page: _page }, testInfo) => {
  // The 3D↔2D view-toggle these invariants exercise is desktop-only chrome
  // (touch viewports render 3D-only + fold controls into drawers); the touch UX
  // is covered by fly-cislunar / *-phase-markers. Skip on ALL non-desktop
  // projects (mobile-chromium AND mobile-landscape-chromium).
  test.skip(testInfo.project.name !== 'desktop-chromium', 'desktop-only math invariants');
});

test.describe('/fly render validation — Layer 3 (arc geometry)', () => {
  for (const c of CASES) {
    test(`${c.id}: outbound arc hash is stable + non-empty`, async ({ page }) => {
      await page.goto(`/fly?mission=${c.id}`);
      await expandFlyHud(page);
      // Wait for hydration: mission name HUD text settles.
      await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({
        timeout: 10_000,
      });
      const s = await readRenderState(page);
      // ARC_STEPS in src/routes/fly/+page.svelte was bumped to 600 in
      // v0.3 (transferEllipse ships at higher resolution so the
      // spacecraft sits visually on the splined tube). outPts has
      // ARC_STEPS + 1 vertices.
      expect(s.outLen).toBe(601);
      expect(s.outVertexHash.length).toBeGreaterThan(0);
      // Hash format: 11 vertices (5 + 1 + 5) separated by '|', each
      // "x,z" with 6-decimal floats. So 10 separators.
      expect(s.outVertexHash.split('|').length).toBe(11);
      // All position + HUD numbers finite.
      for (const v of [
        s.scX,
        s.scZ,
        s.helioKms,
        s.distEarthAu,
        s.distMarsAu,
        s.signalDelayMin,
        s.met,
      ]) {
        expect(Number.isFinite(v)).toBe(true);
      }
    });

    test(`${c.id}: 3D ↔ 2D toggle keeps hash identical (math invariant across views)`, async ({
      page,
    }) => {
      await page.goto(`/fly?mission=${c.id}`);
      await expandFlyHud(page);
      await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({
        timeout: 10_000,
      });
      const hook = page.locator('[data-testid="fly-render-state"]');
      // Wait for hydration — initial 3D view attribute set.
      await expect(hook).toHaveAttribute('data-view', '3d', { timeout: 10_000 });
      // Wait for the URL-requested mission to be APPLIED to page
      // state — not just for the static default scenario to finish
      // hydrating. ADR-056 readiness hooks (issue #133):
      //   • `__flyMissionId()` returns the id last committed to page
      //     $state by an apply* function.
      //   • `__flyArcHash()` returns the stable 11-vertex hash, or
      //     null if no mission has been applied yet.
      // Gating on `__flyMissionId() === c.id` distinguishes "page
      // hydrated with default scenario" from "URL mission load
      // resolved", the race that bit the v0.6.1 outVertexHash
      // stability poll.
      await page.waitForFunction(
        (expectedId) => {
          const w = window as unknown as {
            __flyArcHash?: () => string | null;
            __flyMissionId?: () => string | null;
          };
          return w.__flyMissionId?.() === expectedId && w.__flyArcHash?.() != null;
        },
        c.id,
        { timeout: 10_000, polling: 50 },
      );
      const s3d = await readRenderState(page);
      expect(s3d.view).toBe('3d');
      // Toggle to 2D via the stable test id (the 2D button shares its
      // row with five panel toggles since v0.6.1; label regex would be
      // ambiguous on locales where 2D is translated).
      await page.locator('[data-testid="fly-view-toggle"]').click();
      await expect(hook).toHaveAttribute('data-view', '2d', { timeout: 10_000 });
      // The 2D-side hook reflects the same `outPts` reactive source,
      // so once the view attribute flips we can immediately read.
      await page.waitForFunction(
        () =>
          (window as unknown as { __fly2DArcHash?: () => string | null }).__fly2DArcHash?.() !=
          null,
        undefined,
        { timeout: 5_000, polling: 50 },
      );
      const s2d = await readRenderState(page);
      expect(s2d.view).toBe('2d');
      // Same arc geometry across views.
      expect(s2d.outVertexHash).toBe(s3d.outVertexHash);
      expect(s2d.outLen).toBe(s3d.outLen);
    });

    test(`${c.id}: scrubbing simDay leaves arc hash unchanged (only spacecraft slides)`, async ({
      page,
    }) => {
      await page.goto(`/fly?mission=${c.id}`);
      await expandFlyHud(page);
      await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({
        timeout: 10_000,
      });
      const hook = page.locator('[data-testid="fly-render-state"]');
      // Wait for the render-state hook to publish a sim-day before
      // capturing the "before" snapshot — slow CI hydration sometimes
      // leaves the attribute unset for >1 second after page load.
      await expect(hook).toHaveAttribute('data-sim-day', /\d/, { timeout: 10_000 });
      // Pause first so the play loop isn't fighting the scrubber value.
      await pauseCruise(page);
      const before = await readRenderState(page);
      // Move the scrubber to mid-mission.
      const scrub = page.locator('input[type="range"][aria-label*="timeline" i]');
      await scrub.fill('0.5');
      // Allow the rAF loop to commit the new derived state to the hook.
      // Use a small absolute threshold (0.05 days = ~1 hour) so this
      // works for short-transit Moon missions (Apollo 11 ≈ 3 days)
      // and long Mars cruises alike.
      await page.waitForFunction(
        (prevSimDay) => {
          const el = document.querySelector('[data-testid="fly-render-state"]');
          const cur = Number(el?.getAttribute('data-sim-day'));
          return Number.isFinite(cur) && Math.abs(cur - prevSimDay) > 0.05;
        },
        before.simDay,
        { timeout: 5_000 },
      );
      const after = await readRenderState(page);
      // Geometry hash unchanged.
      expect(after.outVertexHash).toBe(before.outVertexHash);
      expect(after.outLen).toBe(before.outLen);
      // Spacecraft moved.
      const scMoved = Math.hypot(after.scX - before.scX, after.scZ - before.scZ);
      expect(scMoved).toBeGreaterThan(0);
    });
  }
});

test.describe('/fly render validation — Layer 4 (HUD matches arc)', () => {
  for (const c of CASES) {
    test(`${c.id}: HUD readouts derive consistently from spacecraft position`, async ({ page }) => {
      await page.goto(`/fly?mission=${c.id}`);
      await expandFlyHud(page);
      await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({
        timeout: 10_000,
      });
      const hook = page.locator('[data-testid="fly-render-state"]');
      // Wait for hook to publish initial state — guards against
      // reading attributes before the rAF loop has populated them.
      await expect(hook).toHaveAttribute('data-sim-day', /\d/, { timeout: 10_000 });
      // Pause + scrub to a known mid-mission point so values are
      // stable when read.
      await pauseCruise(page);
      // A Moon round trip plays to its recorded splashdown (plan A12: Apollo 17 12.6 d, not
      // 2 x 4), so 40 % is past its day-4 arrival; 20 % is mid-outbound for every Moon case.
      await page
        .locator('input[type="range"][aria-label*="timeline" i]')
        .fill(c.isMoon ? '0.2' : '0.4');
      // Wait for sc-phase to flip to outbound — proves the scrub took
      // effect and the rAF loop has propagated the new sim time.
      await expect(hook).toHaveAttribute('data-sc-phase', 'outbound', { timeout: 5_000 });
      const s = await readRenderState(page);

      // Layer 4a: heliocentric speed.
      //   Mars-bound: vis-viva on the local arc radius using the
      //               Earth-Mars Hohmann semi-major axis.
      //   Moon-mode:  the spacecraft co-orbits with Earth around the
      //               Sun; /fly evaluates vis-viva at r=a=R_EARTH_AU
      //               so HELIO ΔV reads ~29.78 km/s consistently
      //               throughout the cislunar transit (real Apollo
      //               heliocentric speed varied by ~1 km/s).
      const scR = c.isMoon ? R_EARTH_AU : Math.hypot(s.scX, s.scZ);
      // The ellipse the HUD uses (Mars is eccentric: its radius at arrival, not 1.524 AU).
      const aTransfer = c.isMoon ? R_EARTH_AU : s.transferAAu;
      expect(s.transferAAu).toBeGreaterThan((R_EARTH_AU + 1.38) / 2);
      expect(s.transferAAu).toBeLessThan((R_EARTH_AU + 1.67) / 2);
      const predictedHelio = visViva(scR, aTransfer);
      expect(Math.abs(s.helioKms - predictedHelio)).toBeLessThan(HELIO_TOL_KMS);

      // Layer 4b: signal delay derives from dist-from-Earth.
      const predictedDelay = signalDelayFromDistAu(s.distEarthAu);
      expect(Math.abs(s.signalDelayMin - predictedDelay)).toBeLessThan(SIGNAL_TOL_MIN);

      // Layer 4c: dist-from-Earth is non-negative + bounded.
      //   Mars-bound caps at ~1.5 AU (Earth-Mars Hohmann reach).
      //   Moon-mode caps at ~0.003 AU (real Earth-Moon distance).
      expect(s.distEarthAu).toBeGreaterThanOrEqual(0);
      const distEarthCap = c.isMoon ? 0.005 : 3.0;
      expect(s.distEarthAu).toBeLessThan(distEarthCap);
    });
  }
});

test.describe('/fly render validation — Layer 5 (visual screenshot pass)', () => {
  // Saves PNGs under /tmp/fly-render-validation/ for human review. The
  // test itself only asserts that no console errors fire during capture
  // — visual regression is judged by eyeballing the saved images.
  const SHOTS_DIR = '/tmp/fly-render-validation';

  for (const c of CASES) {
    test(`${c.id}: capture 3D at dep / mid / late + 2D at mid (4 shots)`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        // isExpectedNoise narrows the 404 pass to overlay-probe URLs
        // (`/data/i18n/...`) so real patch / portrait / gallery 404s
        // still fail this sanity gate. The data-loader probes
        // scenarios/ → mars/ → moon/ overlays — those 404s are expected.
        if (isExpectedNoise(msg)) return;
        consoleErrors.push(msg.text());
      });
      await page.goto(`/fly?mission=${c.id}`);
      await expandFlyHud(page);
      await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({
        timeout: 10_000,
      });
      // These shots are of the cruise: PROCEED to it. Left alone, the opening card ends into the
      // launch, which took over the page mid-scrub.
      const proceed = page.getByTestId('fly-opening-skip');
      await proceed.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
      for (let i = 0; i < 3 && (await proceed.isVisible().catch(() => false)); i++) {
        await proceed.click().catch(() => {});
        await proceed.waitFor({ state: 'detached', timeout: 3_000 }).catch(() => {});
        await page.waitForTimeout(1_000);
      }
      await expect(proceed).toHaveCount(0);
      const hook = page.locator('[data-testid="fly-render-state"]');
      const scrub = page.locator('input[type="range"][aria-label*="timeline" i]');
      const viewToggle = page.locator('[data-testid="fly-view-toggle"]');

      // The render-state hook publishes data-sim-day (in days, not 0..1
      // progress). After scrub.fill() we wait for the attribute to
      // *change* from its previous value — proves the rAF loop has
      // committed the new sim time, replacing the older fixed
      // waitForTimeout(400) that raced slow CI hardware.
      const waitForScrubCommit = async (prev: string | null) => {
        await page.waitForFunction(
          (was) => {
            const el = document.querySelector('[data-testid="fly-render-state"]');
            const cur = el?.getAttribute('data-sim-day');
            return cur != null && cur !== was;
          },
          prev,
          { timeout: 5_000 },
        );
      };
      const readSimDay = () => hook.getAttribute('data-sim-day');

      // Capture 2D first (before pausing/scrubbing) so the view-toggle
      // click happens while the page is in its fresh post-hydration
      // state — heavy scrubbing before a toggle click was racing the
      // rAF loop and the click sometimes didn't register.
      await viewToggle.click();
      await expect(hook).toHaveAttribute('data-view', '2d', { timeout: 5_000 });
      await pauseCruise(page);
      let prev = await readSimDay();
      await scrub.fill('0.5');
      await waitForScrubCommit(prev);
      await page.screenshot({ path: `${SHOTS_DIR}/${c.id}-2d-mid.png`, fullPage: false });

      // Toggle back to 3D for the three timestamps.
      await viewToggle.click();
      await expect(hook).toHaveAttribute('data-view', '3d', { timeout: 5_000 });

      // 3D depDay (arcProgress = 0).
      prev = await readSimDay();
      await scrub.fill('0');
      await waitForScrubCommit(prev);
      await page.screenshot({ path: `${SHOTS_DIR}/${c.id}-3d-dep.png`, fullPage: false });

      // 3D midTransit.
      prev = await readSimDay();
      await scrub.fill('0.5');
      await waitForScrubCommit(prev);
      await page.screenshot({ path: `${SHOTS_DIR}/${c.id}-3d-mid.png`, fullPage: false });

      // 3D late (just before arrival so the trail + spacecraft are
      // both visible).
      prev = await readSimDay();
      await scrub.fill('0.95');
      await waitForScrubCommit(prev);
      await page.screenshot({ path: `${SHOTS_DIR}/${c.id}-3d-late.png`, fullPage: false });

      // No console errors during capture (sanity).
      expect(consoleErrors, `console errors during ${c.id} capture`).toEqual([]);
    });
  }
});

test.describe('/fly render validation — meta', () => {
  test('hook exists on default /fly with finite values', async ({ page }) => {
    await page.goto('/fly');
    await expandFlyHud(page);
    await expect(page.locator('[data-testid="mission-name"]')).toBeVisible({
      timeout: 10_000,
    });
    const s = await readRenderState(page);
    expect(s.outLen).toBeGreaterThan(0);
    expect(s.outVertexHash.length).toBeGreaterThan(0);
    expect(Number.isFinite(s.helioKms)).toBe(true);
  });
});
