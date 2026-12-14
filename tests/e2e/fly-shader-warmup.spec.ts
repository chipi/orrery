import { test, expect, type Page } from '@playwright/test';

/**
 * RFC-042: no shader program links while an act is in view. Each link blocks the main thread
 * (WebKit links on it even with KHR_parallel_shader_compile); on the operator's iPhone the first
 * launch linked 32 programs in view, 3.6 s in all, the longest 379 ms, and the film froze at
 * PROCEED and again at ignition. An act now links everything out of sight and shows after.
 *
 * Every linkProgram on the act's canvas is recorded with whether the canvas could be seen.
 */
async function recordLinks(page: Page, act: string): Promise<void> {
  await page.addInitScript((act) => {
    const links: { visible: boolean }[] = [];
    (window as unknown as { __actLinks: typeof links }).__actLinks = links;
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const link = proto.linkProgram;
      proto.linkProgram = function (this: WebGLRenderingContext, p: WebGLProgram) {
        const c = this.canvas as HTMLCanvasElement;
        if (c.closest?.(`[data-testid="${act}"]`))
          links.push({ visible: c.checkVisibility({ opacityProperty: true }) });
        return link.call(this, p);
      };
    }
  }, act);
}

async function expectNoLinksInView(page: Page): Promise<void> {
  const links = await page.evaluate(
    () => (window as unknown as { __actLinks: { visible: boolean }[] }).__actLinks,
  );
  expect(links.length, 'the act linked its programs').toBeGreaterThan(0);
  expect(links.filter((l) => l.visible).length, 'links while the act was in view').toBe(0);
}

test('the launch links no shader program while it is in view (STS-1)', async ({ page }) => {
  test.setTimeout(120_000);
  await recordLinks(page, 'launch-scene');
  await page.goto('/fly?mission=sts-1');
  const skip = page.getByTestId('fly-opening-skip');
  await expect(skip).toBeVisible({ timeout: 30_000 });
  await skip.click();
  await expect(page.getByTestId('launch-scene')).toBeVisible({ timeout: 15_000 });
  // Past ignition and liftoff, where the plumes, the fire and the smoke first draw.
  await page.waitForTimeout(15_000);
  await expectNoLinksInView(page);
});

for (const mission of ['apollo11', 'curiosity']) {
  test(`the descent links no shader program while it is in view (${mission})`, async ({ page }) => {
    test.setTimeout(90_000);
    await recordLinks(page, 'descent-scene');
    await page.goto(`/fly?mission=${mission}&descent=1`);
    await expect(page.getByTestId('descent-scene')).not.toHaveAttribute('data-warm', 'pending', {
      timeout: 30_000,
    });
    await page.waitForTimeout(10_000);
    await expectNoLinksInView(page);
  });
}

test('a SKIP before the cruise warm-up ends holds the film until it has linked (Voyager 1)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  // ADR-106: the cruise links its programs while the opening card is up, about 2 s on SwiftShader.
  // A SKIP inside that window started the film with programs still to link, all in its first
  // frame (~1 s on the desktop profile). The clocks now hold while the warm-up runs; every
  // cruise-canvas link after the tap must come while the page says it is holding.
  await page.addInitScript(() => {
    const held: boolean[] = [];
    (window as unknown as { __cruiseLinksHeld: boolean[] }).__cruiseLinksHeld = held;
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const link = proto.linkProgram;
      proto.linkProgram = function (this: WebGLRenderingContext, p: WebGLProgram) {
        const c = this.canvas as HTMLCanvasElement;
        const tapped = (window as unknown as { __skipped?: boolean }).__skipped;
        if (tapped && c.isConnected && !c.closest?.('[data-testid$="-scene"]')) {
          const rs = document.querySelector<HTMLElement>('[data-testid="fly-render-state"]');
          held.push(rs?.dataset.shadersWarming === 'true');
        }
        return link.call(this, p);
      };
    }
  });
  await page.goto('/fly?mission=voyager-1');
  await page.waitForFunction(
    () =>
      (window as unknown as { __flyMissionId?: () => string }).__flyMissionId?.() === 'voyager-1',
  );
  const skip = page.getByTestId('fly-opening-skip');
  await expect(skip).toBeVisible({ timeout: 30_000 });
  const day = () =>
    page
      .getByTestId('fly-render-state')
      .evaluate((el) => Number((el as HTMLElement).dataset.simDay));
  const start = await day();
  await page.evaluate(() => ((window as unknown as { __skipped: boolean }).__skipped = true));
  await skip.click();
  await expect.poll(day, { timeout: 30_000 }).not.toBe(start);
  await page.waitForTimeout(5_000);
  const held = await page.evaluate(
    () => (window as unknown as { __cruiseLinksHeld: boolean[] }).__cruiseLinksHeld,
  );
  expect(held.filter((h) => !h).length, 'cruise links while the film ran').toBe(0);
});
