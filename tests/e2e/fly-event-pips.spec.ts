import { test, expect } from '@playwright/test';

/**
 * The play bar's numbered event pips and the note caption (round 6, operator 2026-12-16): every
 * event of the mission's one list (ADR-107) is a pip numbered as the CAPCOM wall numbers it, a
 * note's pip is hollow, and a click on a note shows its text. On desktop HUD, CAP and 2D sit in
 * the play bar, which out-stacks the launch and coast films. The pip layout is unit-tested
 * (journey-markers.test.ts); this spec covers the wiring.
 */

test('Apollo 9: seven pips, all notes; a note pip shows its caption', async ({ page }) => {
  await page.goto('/fly?mission=apollo9&launch=1');
  await expect(page.locator('[data-testid="launch-scene"]')).toBeVisible({ timeout: 30_000 });
  const pips = page.locator('[data-testid="milestone-track"] .event-pip');
  await expect(pips.first()).toBeAttached({ timeout: 15_000 });
  const numbers = await pips.evaluateAll((els) =>
    els.map((e) => (e as HTMLElement).dataset.eventN ?? ''),
  );
  // Seven notes; the bar groups the close ones, so the numbers run 1..7 with no gap.
  const covered = numbers.flatMap((s) => {
    const [a, b] = s.split('–').map(Number);
    return Array.from({ length: (b ?? a) - a + 1 }, (_, k) => a + k);
  });
  expect(covered).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(await page.locator('.event-pip:not(.note)').count()).toBe(0);

  // A slow renderer can hold a click past the caption's 6 s, so record what the region shows.
  await page.getByTestId('fly-note-caption').evaluate((el) => {
    const w = window as unknown as { __captions: string[] };
    w.__captions = [];
    new MutationObserver(() => {
      const t = el.textContent?.trim();
      if (t) w.__captions.push(t);
    }).observe(el, { childList: true, subtree: true, characterData: true });
  });
  // On a phone the close notes share a pip ("2–3"): find the one that holds note 3.
  await page.locator('.event-pip[aria-label*="3 · EVA"]').dispatchEvent('click');
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __captions: string[] }).__captions.join(' | ')),
    )
    .toContain('3 · EVA');
});

test('Voyager 2: the wall numbers the pips, NEXT is ringed', async ({ page }) => {
  await page.goto('/fly?mission=voyager-2&launch=1');
  await expect(page.locator('[data-testid="launch-scene"]')).toBeVisible({ timeout: 30_000 });
  const next = page.locator('.event-pip.next');
  await expect(next).toHaveCount(1, { timeout: 15_000 });
  // The launch is flown a moment after liftoff; the next event is the first after it.
  await expect(next).toHaveAttribute('data-event-n', /^2/);
});

test('desktop: HUD, CAP and 2D sit in the play bar over the launch film', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'touch layouts use the tab bar');
  await page.goto('/fly?mission=voyager-2&launch=1');
  await expect(page.locator('[data-testid="launch-scene"]')).toBeVisible({ timeout: 30_000 });
  const toggle = page.locator('.scrubber [data-testid="fly-view-toggle"]');
  await expect(toggle).toBeVisible();
  // Reachable: the film does not cover it (the top-right row sat under the films at z 35). A hit
  // test, not a trial click: the click waited on /fly's URL updates while the launch loads and
  // timed out after its trial had passed (docker-e2e on 66ce9effd87, desktop 4-of-8).
  const box = (await toggle.boundingBox())!;
  await expect
    .poll(() =>
      page.evaluate(
        ([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-testid="fly-view-toggle"]'),
        [box.x + box.width / 2, box.y + box.height / 2],
      ),
    )
    .toBe(true);
});
