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
