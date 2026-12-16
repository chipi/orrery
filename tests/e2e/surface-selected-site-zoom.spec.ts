import { test, expect, type Page } from '@playwright/test';

/**
 * Zooming onto a selected site with the panel closed must never leave a dead
 * zone: at every camera distance something visible stands for the site and a
 * click on it opens the panel, while a click on empty ground does nothing.
 *
 * Before the fix the site tag left at camR 60 -> 50 and the 3D models at ~46,
 * and the route / landing ring only arrive at ~33: in between only a crosshair
 * showed, yet a click under it still opened the panel through an invisible
 * 3D hit target.
 */

// emptyFrom: the first step (camR, going in) where the regional photo no longer covers the click point.
const CASES = [
  { path: '/mars', id: 'perseverance', lat: 18.44, lon: 77.45, emptyFrom: 60 },
  { path: '/moon', id: 'apollo11', lat: 0.674, lon: 23.473, emptyFrom: 36 },
];
const STEPS = [60, 50, 45, 40, 36, 33, 32, 31];

async function panelOpen(page: Page): Promise<boolean> {
  return (await page.locator('aside.panel').count()) > 0;
}

async function closePanel(page: Page): Promise<void> {
  // On a phone the panel opens under the finger and the emulated click that follows the tap
  // lands on its hero image (a gallery preview): dismiss that first.
  const preview = page.getByRole('button', { name: /close gallery preview/i });
  if (await preview.count()) await preview.last().click();
  const close = page.locator('aside.panel button[aria-label*="lose" i]').first();
  if (await close.count()) await close.click();
  await expect(page.locator('aside.panel')).toHaveCount(0, { timeout: 5000 });
}

/** Centre of whatever is visibly standing for the site right now, or null. */
async function visibleTarget(
  page: Page,
  id: string,
): Promise<{ x: number; y: number; tag: boolean } | null> {
  return page.evaluate((siteId) => {
    const ok = (e: Element) => {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const anchor = e.classList.contains('site-tag');
      return (
        cs.display !== 'none' &&
        cs.visibility !== 'hidden' &&
        +cs.opacity > 0.3 &&
        (anchor || r.width > 0)
      );
    };
    const tag = [...document.querySelectorAll(`.site-tag[data-tag="site:${siteId}"]`)].find(ok);
    const el =
      tag ??
      [
        ...document.querySelectorAll(
          '[data-testid="annotation-ring"][data-annotation-id="landing"]',
        ),
      ].find(ok);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const isTag = el === tag;
    // A tag element is a 0x0 anchor at the icon's centre; card and leader hang off it.
    const x = isTag ? r.left : r.left + r.width / 2;
    const y = isTag ? r.top : r.top + r.height / 2;
    // Drawn under a HUD bar (a landscape phone's bottom bar) it is not there to tap.
    const hit = document.elementFromPoint(x, y);
    if (isTag ? hit?.tagName !== 'CANVAS' : !hit || !el.contains(hit)) return null;
    return { x, y, tag: isTag };
  }, id);
}

/** The canvas point farthest from every drawn tag, on the bare canvas (no HUD over it). */
async function emptyGround(page: Page): Promise<{ x: number; y: number } | null> {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas.layer');
    if (!canvas) return null;
    const cr = canvas.getBoundingClientRect();
    const tags = [...document.querySelectorAll('.site-tag')]
      .filter((e) => getComputedStyle(e).display !== 'none')
      .map((e) => e.getBoundingClientRect());
    let best: { x: number; y: number } | null = null;
    let bestD = 80;
    for (let fx = 0.1; fx < 0.95; fx += 0.1) {
      for (let fy = 0.1; fy < 0.95; fy += 0.1) {
        const x = Math.round(cr.left + cr.width * fx);
        const y = Math.round(cr.top + cr.height * fy);
        if (document.elementFromPoint(x, y) !== canvas) continue;
        const d = Math.min(...tags.map((t) => Math.hypot(t.left - x, t.top - y)), 1e9);
        if (d > bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best;
  });
}

async function crosshair(page: Page): Promise<{ x: number; y: number } | null> {
  return page.evaluate(() => {
    const e = document.querySelector('[data-testid="site-crosshair"]');
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
}

/**
 * The crosshair once the view has stopped moving. A docked panel shifts the view beside it
 * (UXD-030) and closing it eases the view back, so a position read before the close is stale.
 */
async function settledCrosshair(page: Page): Promise<{ x: number; y: number } | null> {
  let last = await crosshair(page);
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(150);
    const now = await crosshair(page);
    if (!now || !last) return now;
    if (Math.hypot(now.x - last.x, now.y - last.y) < 1) return now;
    last = now;
  }
  return last;
}

/**
 * The surface camera at rest: four reads 150 ms apart with the same radius, angles and focus (the
 * face move eases over ~1.5 s; the old fixed waits were 3.5 s and 1.5 s).
 */
async function cameraAtRest(page: Page): Promise<void> {
  const read = () =>
    page.evaluate(() => {
      const c = window.__surfaceSceneCamera?.();
      return c ? [c.camR, c.camT, c.camP, ...c.focus] : null;
    });
  let last = await read();
  let still = 0;
  for (let i = 0; i < 60 && still < 3; i++) {
    await page.waitForTimeout(150);
    const now = await read();
    const same = !!now && !!last && now.every((v, k) => Math.abs(v - last![k]) < 1e-6);
    still = same ? still + 1 : 0;
    last = now;
  }
  expect(still, 'the surface camera came to rest').toBe(3);
}

async function click(page: Page, isMobile: boolean, x: number, y: number): Promise<void> {
  if (isMobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

for (const c of CASES) {
  test(`${c.path} / ${c.id} — closed panel: a visible click target at every zoom step, empty ground inert`, async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(180_000);
    await page.goto(c.path);
    await page.waitForSelector('html[data-hydrated]', { timeout: 60_000 }).catch(() => {});
    await page.waitForFunction(
      () =>
        typeof (window as unknown as Record<string, unknown>).__surfaceSceneFaceLatLon ===
        'function',
      null,
      { timeout: 60_000 },
    );
    await expect(page.locator('canvas.layer')).not.toHaveAttribute('data-sites-count', '0', {
      timeout: 30_000,
    });
    await page.evaluate(
      (id) =>
        (
          window as unknown as { __surfaceSceneSelectSite: (s: string) => void }
        ).__surfaceSceneSelectSite(id),
      c.id,
    );
    await expect(page.locator('aside.panel')).toBeVisible({ timeout: 10_000 });
    await closePanel(page);

    const failures: string[] = [];
    for (const r of STEPS) {
      // Centred as selecting the site centres it (a rover: on its route's magnified centre).
      await page.evaluate(
        ([id, rr]) =>
          (
            window as unknown as { __surfaceSceneFaceSite: (id: string, r: number) => void }
          ).__surfaceSceneFaceSite(id, rr),
        [c.id, r] as [string, number],
      );
      await cameraAtRest(page);
      if (await panelOpen(page)) await closePanel(page);

      // Empty ground: a canvas point at least 80 px from every tag, away from any HUD.
      const empty = await emptyGround(page);
      if (r >= c.emptyFrom && empty) {
        await click(page, isMobile, empty.x, empty.y);
        await page.waitForTimeout(600);
        if (await panelOpen(page)) {
          failures.push(`camR ${r}: empty ground at ${empty.x},${empty.y} opened the panel`);
          await closePanel(page);
        }
      }

      // The site's visible stand-in: its tag icon, then (close in) the landing
      // ring, which sits under the crosshair.
      let target = await visibleTarget(page, c.id);
      let what = 'tag/ring';
      if (!target && r <= 33) {
        const ch = await crosshair(page);
        target = ch && { ...ch, tag: false };
        what = 'landing ring under the crosshair';
      }
      // While the route is magnified (camR 36 down to 32) the icon stands where the photo shows
      // the site: its drawn spot (through the route's magnified frame, not an offset from it).
      // Off the view (a long route on a phone) the crosshair stands in instead. At 31 the icon
      // has mostly handed over (below the tap floor), so it is not checked.
      if (r >= 32 && r <= 36) {
        const spot = await page.evaluate(
          (id) =>
            (
              window as unknown as {
                __surfaceSceneDrawnSiteXY: (i: string) => { x: number; y: number } | null;
              }
            ).__surfaceSceneDrawnSiteXY(id),
          c.id,
        );
        const vp = page.viewportSize()!;
        // Not drawn under a HUD bar either (a landscape phone's bottom bar).
        const bare =
          !!spot &&
          (await page.evaluate(
            ([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS',
            [spot.x, spot.y],
          ));
        const inView =
          bare &&
          spot!.x > 60 &&
          spot!.x < vp.width - 60 &&
          spot!.y > 90 &&
          spot!.y < vp.height - 60;
        if (inView && !target?.tag)
          failures.push(
            `camR ${r}: no icon at the drawn landing ${Math.round(spot!.x)},${Math.round(spot!.y)}`,
          );
        else if (inView && Math.hypot(spot!.x - target!.x, spot!.y - target!.y) > 30)
          failures.push(
            `camR ${r}: icon at ${Math.round(target!.x)},${Math.round(target!.y)} is ${Math.round(Math.hypot(spot!.x - target!.x, spot!.y - target!.y))} px from the drawn landing`,
          );
      }
      // The crosshair (the route centre) stays a tap target too.
      if (r <= 32) {
        const ch = await crosshair(page);
        if (ch) {
          await click(page, isMobile, ch.x, ch.y);
          await page.waitForTimeout(800);
          if (!(await panelOpen(page)))
            failures.push(`camR ${r}: the crosshair did not reopen the panel`);
          else await closePanel(page);
          // The close eases the view back from beside the panel: the target (tag, ring or the
          // crosshair stand-in) is found again where the view comes to rest.
          const rest = await settledCrosshair(page);
          target = await visibleTarget(page, c.id);
          if (!target && r <= 33) target = rest && { ...rest, tag: false };
        }
      }
      if (!target) {
        failures.push(`camR ${r}: nothing visible to click`);
        continue;
      }
      await click(page, isMobile, target.x, target.y);
      await page.waitForTimeout(800);
      if (!(await panelOpen(page)))
        failures.push(`camR ${r}: clicking ${what} did not open the panel`);
      else await closePanel(page);
    }

    // Flat true-scale view: the site's own mark reopens the panel too.
    await page.evaluate(
      ([a, o]) =>
        (
          window as unknown as {
            __surfaceSceneFaceLatLon: (a: number, o: number, r: number) => void;
          }
        ).__surfaceSceneFaceLatLon(a, o, 30.05),
      [c.lat, c.lon],
    );
    await expect(page.locator('.flat-patch canvas')).toBeVisible({ timeout: 15_000 });
    await cameraAtRest(page);
    if (await panelOpen(page)) await closePanel(page);
    const cv = (await page.locator('.flat-patch canvas').boundingBox())!;
    // The site is the view centre (a touch portrait, not a landscape phone, offsets it to 34 % of the height).
    await click(
      page,
      isMobile,
      cv.x + cv.width / 2,
      cv.y + cv.height * (isMobile && cv.height > cv.width ? 0.34 : 0.5),
    );
    await page.waitForTimeout(800);
    if (!(await panelOpen(page)))
      failures.push('flat view: the site mark did not reopen the panel');
    expect(failures, failures.join('\n')).toEqual([]);
  });
}
