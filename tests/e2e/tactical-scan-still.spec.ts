import { expect, test, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * The Tactical Scan's two canvases (the atmosphere waveform and the SPIN / GRAV / AIR tiles) under
 * reduced motion draw one still frame. Opening the SCAN drawer sizes the canvases, and a resize
 * clears a canvas: the still frame was drawn once at mount and never again, so with Reduce Motion
 * on (an iPhone, operator 2026-12-07) both showed as empty boxes on every world.
 */
test.use({
  viewport: { width: 393, height: 852 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
});

/** Opaque pixels in a canvas: zero is an empty box. */
async function inked(page: Page, sel: string): Promise<number> {
  return page.locator(sel).evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
    return n;
  });
}

for (const route of ['/earth', '/mars']) {
  test(`${route}: the scan's waveform and tiles draw with reduced motion`, async ({ page }) => {
    await page.goto(route);
    await waitForHydration(page);
    await page.getByRole('button', { name: /scan/i }).last().click();
    const tiles = page.locator('canvas.tiles-canvas');
    await expect(tiles).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(() => inked(page, 'canvas.tiles-canvas'), { timeout: 5_000 })
      .toBeGreaterThan(500);
    await expect
      .poll(() => inked(page, 'canvas.wave-canvas'), { timeout: 5_000 })
      .toBeGreaterThan(500);
  });
}
