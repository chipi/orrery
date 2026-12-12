import { test, expect } from '@playwright/test';

/**
 * Until the ?mission= JSON lands, /fly holds the default scenario, and that scenario armed an
 * opening of its own. A SKIP pressed in that window skipped the default's opening; the mission
 * then applied, re-armed its own and played it in full (up to 22 s). On a slow link a reader saw
 * their SKIP ignored, and on the landscape e2e runner every /fly?mission= test paid the full
 * opening (Curiosity's phase-marker tests: ~21 s each, one past the 30 s limit on main 33ec4685927).
 *
 * The mission JSON is held here so the window is wide on any machine.
 */

test('no opening shows while a ?mission= link loads, and one SKIP then ends the opening', async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/data/missions/mars/curiosity.json', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/fly?mission=curiosity');
  const skip = page.getByTestId('fly-opening-skip');
  await page.waitForTimeout(2_000);
  await expect(skip).toHaveCount(0);

  const landed = page.waitForResponse('**/data/missions/mars/curiosity.json');
  release();
  await landed;
  await expect(skip).toBeVisible({ timeout: 10_000 });
  await skip.click();
  await expect(skip).toHaveCount(0);
  await page.waitForTimeout(2_000);
  await expect(skip).toHaveCount(0);
});

test.describe('the opening on a 360 px phone', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test('the actions are one column of equal-width 44 px buttons', async ({ page }) => {
    await page.goto('/fly');
    await expect(page.getByTestId('fly-opening-skip')).toBeVisible({ timeout: 15_000 });
    const boxes = await page
      .locator('.opening-actions > button')
      .evaluateAll((els) =>
        els.map((e) => e.getBoundingClientRect()).map((r) => ({ y: r.y, w: r.width, h: r.height })),
      );
    expect(boxes.length).toBeGreaterThanOrEqual(1);
    for (const b of boxes) expect(b.h).toBeGreaterThanOrEqual(43.5);
    expect(Math.max(...boxes.map((b) => b.w)) - Math.min(...boxes.map((b) => b.w))).toBeLessThan(1);
    expect(boxes.map((b) => b.y)).toEqual([...boxes.map((b) => b.y)].sort((a, b) => a - b));
  });

  test('a tall briefing stops under the top bar, not over its lower half', async ({ page }) => {
    await page.goto('/fly?mission=apollo11');
    const stack = page.locator('.opening-stack');
    await expect(stack).toBeVisible({ timeout: 20_000 });
    const box = await stack.boundingBox();
    // --nav-bar-height is 52 px
    expect(box!.y).toBeGreaterThanOrEqual(52);
    expect(box!.y + box!.height).toBeLessThanOrEqual(780 - 52);
  });
});

test.describe('a mission briefing on a 360 px phone', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test('the launch and skip buttons are on screen without scrolling the story', async ({
    page,
  }) => {
    await page.goto('/fly?mission=apollo11');
    const stack = page.locator('.opening-stack');
    await expect(stack).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('fly-opening-launch')).toBeVisible();
    // the story and fleet sections fade in after the title; wait until the card is taller than its box
    await expect
      .poll(() => stack.evaluate((el) => el.scrollHeight > el.clientHeight + 1), {
        timeout: 20_000,
      })
      .toBe(true);
    const m = await stack.evaluate((el) => {
      const s = el.getBoundingClientRect();
      return {
        scrollTop: el.scrollTop,
        overflows: el.scrollHeight > el.clientHeight + 1,
        top: s.top,
        bottom: s.bottom,
      };
    });
    // the story is longer than the card (that is the case this test is about) and unscrolled
    expect(m.overflows).toBe(true);
    expect(m.scrollTop).toBe(0);
    for (const id of ['fly-opening-launch', 'fly-opening-skip']) {
      const b = await page.getByTestId(id).boundingBox();
      expect(b!.y).toBeGreaterThanOrEqual(m.top);
      expect(b!.y + b!.height).toBeLessThanOrEqual(m.bottom + 0.5);
      expect(b!.height).toBeGreaterThanOrEqual(43.5);
    }
    // the sticky bar is the last thing in the card, so Tab reaches it after the story links
    const last = await stack.evaluate((el) => el.lastElementChild?.className ?? '');
    expect(last).toContain('opening-actions');
  });
});

test.describe('the scrubber on a touch phone', () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test('the track, its ticks and the source link have 44 px hit areas; the look stays 30 px', async ({
    page,
  }) => {
    await page.goto('/fly?mission=apollo11');
    await expect(page.getByTestId('fly-opening-skip')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('fly-opening-skip').click();
    await expect(page.locator('.opening-stack')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-touch', /.*/);
    const m = await page.evaluate(() => {
      const h = (s: string) => document.querySelector(s)!.getBoundingClientRect().height;
      const ticks = [
        ...document.querySelectorAll(
          '.scrubber .milestone-tick-button, .scrubber .fd-stage-tick-button, .scrubber .journey-tick-button',
        ),
      ].map((e) => e.getBoundingClientRect().height);
      const src = document.querySelector('.fly-source');
      return {
        input: h('input.scrub'),
        wrap: h('.scrub-track-wrap'),
        ticks,
        sourceStrip: src ? parseFloat(getComputedStyle(src, '::before').height) : 0,
      };
    });
    expect(m.input).toBeGreaterThanOrEqual(43.5);
    expect(m.wrap).toBe(30);
    expect(m.ticks.length).toBeGreaterThan(0);
    for (const t of m.ticks) expect(t).toBeGreaterThanOrEqual(43.5);
    expect(m.sourceStrip).toBeGreaterThanOrEqual(43.5);
  });
});
