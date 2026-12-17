import { expect, test, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';
import { openScalePanel } from './_helpers/scale-panel';
import { cameraAtRest } from './_helpers/explore-walk';

/**
 * UXD-021, slice C3 (HUD fixes). One scale-bar rule: a bar of constant pixel width (120 px, 64 px
 * under 600 px wide) with the value beside it following the zoom, on Explore and on both Worlds
 * views; the strip box does not resize. The scale picker's ladder stays in the viewport, and the
 * row clears a docked side panel (top-left at every scale since F1, 2026-11-25). Reset is always in its
 * slot at all eight scales. The direction pills show only for their owner. The REFERENCES overlay
 * lists the eight planets in an aligned grid in the reader's language.
 *
 * Nothing is skipped on any project; a heavy load is test.slow(), not dropped. Reduced motion
 * freezes the sim clock so a moon or a craft holds still while the point is read.
 */

test.use({ reducedMotion: 'reduce' });
test.describe.configure({ timeout: 90_000 });

const barWidthFor = (viewportW: number) => (viewportW < 600 ? 64 : 120);
// One breakpoint for the bar and the box: both change at 600 px (the label sits under the bar).
const stripWidthFor = (viewportW: number) => (viewportW < 600 ? 190 : 232);

/** The Reset chips on screen: the HUD row's (solar system) and the navigator's (the other seven). */
const visibleResets = (page: Page) =>
  page
    .locator(
      '[data-testid="explore-reset-view"], [data-testid="explore-reset-view-mobile"], [data-testid="explore-scale-reset"]',
    )
    .filter({ visible: true });

/** Pixels of the right edge a docked side drawer covers (0 for a bottom sheet or no panel). */
const dockedCover = (page: Page) =>
  panels(page)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      const docked = r.right >= window.innerWidth - 1;
      const width = window.innerWidth - r.left;
      return docked && width <= window.innerWidth * 0.7 ? width : 0;
    });

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
const intersects = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function openExplore(page: Page, query = '', path = '/explore') {
  await page.goto(`${path}${query}`);
  await waitForHydration(page);
  await page.waitForFunction(() => typeof window.__exploreCameraState === 'function', null, {
    timeout: 45_000,
  });
  await openScalePanel(page);
}

const panels = (page: Page) => page.locator('aside.panel');

/** A point a click can use: on the 3D canvas itself, not under the HUD, a panel or the edge.
 *  `zoomOut`: each miss zooms out one step over the canvas centre (a phone's narrow view can
 *  leave the body beyond the edge). */
async function clickablePoint(
  page: Page,
  key: string,
  { zoomOut = false } = {},
): Promise<{ x: number; y: number }> {
  let found: { x: number; y: number } | null = null;
  const vp = page.viewportSize()!;
  await expect
    .poll(
      async () => {
        const p = await page.evaluate((k) => window.__exploreBodyScreen!(k), key);
        if (!p) return false;
        const onCanvas = await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS',
          p,
        );
        if (onCanvas) found = p;
        else if (zoomOut) {
          await page.mouse.move(vp.width / 2, vp.height / 2);
          await page.mouse.wheel(0, 480);
          await page.waitForTimeout(400);
        }
        return onCanvas;
      },
      { timeout: 30_000, message: `${key} has a point on the canvas to click` },
    )
    .toBe(true);
  return found!;
}

const labels = (page: Page) => page.evaluate(() => window.__exploreDirectionLabels!());

test.describe('/explore scale strip: fixed box, the number follows the zoom', () => {
  test('the strip keeps its size and its distance follows the zoom through four steps', async ({
    page,
  }) => {
    test.slow();
    await openExplore(page);
    const vw = page.viewportSize()!.width;
    const strip = page.locator('.scale-strip');
    // One number per panel (operator 2026-12-07): the live distance, no scale bar.
    const value = strip.locator('.scale-readout .primary');
    await expect(value).toBeVisible({ timeout: 20_000 });
    await expect(strip.getByTestId('scale-bar')).toHaveCount(0);
    const canvas = page.locator('canvas').first();
    const cb = (await canvas.boundingBox())!;
    await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);

    const boxes: number[] = [];
    const texts = new Set<string>();
    for (let i = 0; i < 4; i++) {
      await expect(value).toBeVisible();
      boxes.push((await strip.boundingBox())!.width);
      texts.add((await value.textContent()) ?? '');
      await page.mouse.wheel(0, i % 2 === 0 ? -700 : 1400);
      await page.waitForTimeout(700);
    }
    for (const w of boxes) expect(Math.abs(w - stripWidthFor(vw))).toBeLessThanOrEqual(1);
    expect(
      texts.size,
      `the distance changed with the zoom: ${[...texts].join(' | ')}`,
    ).toBeGreaterThan(1);
  });

  test('the strip box is the same size at the solar system and the stellar neighbourhood', async ({
    page,
  }) => {
    test.slow();
    await openExplore(page, '?goto=antares');
    const vw = page.viewportSize()!.width;
    const strip = page.locator('.scale-strip.neighborhood');
    await expect(strip).toBeVisible({ timeout: 45_000 });
    await expect(strip.locator('.scale-readout .primary')).toBeVisible();
    const b = (await strip.boundingBox())!;
    expect(Math.abs(b.width - stripWidthFor(vw))).toBeLessThanOrEqual(1);
  });

  test('the Worlds 3D bar and the flat-patch bar keep their width while the value follows the zoom', async ({
    page,
  }) => {
    test.slow();
    await page.goto('/mars?site=curiosity');
    await page.waitForLoadState('networkidle');
    const vw = page.viewportSize()!.width;
    const layer = page.locator('canvas.layer, div.layer').first();
    await expect(layer).toBeVisible({ timeout: 15_000 });
    // On a phone the site panel is a full-height sheet over the map: close it (the site stays
    // selected) so the wheel reaches the map, not the panel's scroll.
    const sheet = page.locator('aside.panel .panel-close').first();
    if (await sheet.isVisible()) {
      const lbNow = (await layer.boundingBox())!;
      const onMap = await page.evaluate(
        ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('canvas.layer, div.layer'),
        { x: lbNow.x + lbNow.width / 2, y: lbNow.y + lbNow.height / 2 },
      );
      if (!onMap) await sheet.click();
    }
    const lb = (await layer.boundingBox())!;
    await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2);

    // Zoom in until the 3D distance scale fades in (a tier-2 layer shows).
    const scale3d = page.getByTestId('distance-scale');
    for (let i = 0; i < 40 && !(await scale3d.isVisible()); i++) {
      await page.mouse.wheel(0, -60);
      await page.waitForTimeout(150);
    }
    await expect(scale3d).toBeVisible({ timeout: 15_000 });
    const w3: number[] = [];
    const t3 = new Set<string>();
    for (let i = 0; i < 4; i++) {
      if (!(await scale3d.isVisible())) break;
      w3.push((await scale3d.getByTestId('scale-bar').boundingBox())!.width);
      t3.add((await scale3d.getByTestId('scale-bar-label').textContent()) ?? '');
      await page.mouse.wheel(0, -40);
      await page.waitForTimeout(350);
    }
    expect(w3.length).toBeGreaterThanOrEqual(2);
    for (const w of w3) expect(Math.abs(w - barWidthFor(vw))).toBeLessThanOrEqual(1);
    expect(t3.size, `the 3D label changed with the zoom: ${[...t3].join(' | ')}`).toBeGreaterThan(
      1,
    );

    // On into the flat patch: its own bar, the same rule.
    const flat = page.locator('.flat-patch');
    for (let i = 0; i < 60 && !(await flat.isVisible()); i++) {
      await page.mouse.wheel(0, -100);
      await page.waitForTimeout(100);
    }
    await expect(flat).toBeVisible({ timeout: 15_000 });
    const hud = flat.locator('.hud-scale');
    const wf: number[] = [];
    const tf = new Set<string>();
    for (let i = 0; i < 4; i++) {
      await expect(hud.getByTestId('scale-bar')).toBeVisible({ timeout: 10_000 });
      wf.push((await hud.getByTestId('scale-bar').boundingBox())!.width);
      tf.add((await hud.getByTestId('scale-bar-label').textContent()) ?? '');
      // Wheel-in only: any wheel-out in the flat patch exits to the sphere (SurfaceFlatPatch.onWheel),
      // which unmounts the patch and its bar.
      await page.mouse.wheel(0, -150);
      await page.waitForTimeout(500);
    }
    for (const w of wf) expect(Math.abs(w - barWidthFor(vw))).toBeLessThanOrEqual(1);
    expect(tf.size, `the flat-patch label changed: ${[...tf].join(' | ')}`).toBeGreaterThan(1);
  });
});

test.describe('/explore scale strip: the label fits the box, and the strip clears a docked panel', () => {
  for (const locale of ['en', 'de', 'hi', 'ar']) {
    test(`the label lies inside the strip at 1280, 700 and 390 px, solar system and neighbourhood (${locale})`, async ({
      page,
    }) => {
      test.slow();
      const prefix = locale === 'en' ? '' : `/${locale}`;
      const checkInside = async (where: string) => {
        for (const width of [1280, 700, 390]) {
          await page.setViewportSize({ width, height: 800 });
          await page.waitForTimeout(500);
          await openScalePanel(page);
          const m = await page.evaluate(() => {
            const strip = document.querySelector('.scale-strip:not(.schematic)')!;
            const label = strip.querySelector('.scale-readout')!;
            const cs = getComputedStyle(strip);
            const s = strip.getBoundingClientRect();
            const l = label.getBoundingClientRect();
            return {
              stripL: s.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth),
              stripR: s.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth),
              labelL: l.left,
              labelR: l.right,
              text: label.textContent,
            };
          });
          const tag = `${locale} ${where} ${width}px "${m.text}"`;
          expect(m.labelR, `${tag}: label.right <= strip content right`).toBeLessThanOrEqual(
            m.stripR + 0.5,
          );
          expect(m.labelL, `${tag}: label.left >= strip content left`).toBeGreaterThanOrEqual(
            m.stripL - 0.5,
          );
        }
      };
      await openExplore(page, '', `${prefix}/explore`);
      await expect(page.locator('.scale-strip').locator('.scale-readout .primary')).toBeVisible({
        timeout: 20_000,
      });
      await checkInside('solar');
      await page.goto(`${prefix}/explore?goto=antares`);
      await waitForHydration(page);
      await expect(page.locator('.scale-strip.neighborhood')).toBeAttached({ timeout: 45_000 });
      await openScalePanel(page);
      await expect(
        page.locator('.scale-strip.neighborhood').locator('.scale-readout .primary'),
      ).toBeVisible({ timeout: 45_000 });
      await checkInside('neighbourhood');
    });
  }

  test('with /explore?id=mars open the strip sits left of a docked panel and is not covered by it', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 720 });
    await openExplore(page, '?id=mars');
    await expect(panels(page).filter({ hasText: /Mars/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    const strip = page.locator('.scale-strip').first();
    await expect(strip).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(800); // the drawer's fly-in and the 400 ms measure window
    const cover = await dockedCover(page);
    const sb = (await strip.boundingBox())!;
    const vw = page.viewportSize()!.width;
    if (cover > 0) {
      const pb = (await panels(page).first().boundingBox())!;
      expect(sb.x + sb.width, 'the strip ends left of the panel').toBeLessThanOrEqual(pb.x);
      expect(
        vw - (sb.x + sb.width) - cover,
        'its right offset is the cover plus 12 px',
      ).toBeCloseTo(12, 0);
      const covered = await strip.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!hit?.closest('aside.panel');
      });
      expect(covered, 'the point at the strip centre is not on the panel').toBe(false);
    } else {
      expect(vw - (sb.x + sb.width), 'a bottom sheet moves nothing: right stays 12 px').toBeCloseTo(
        12,
        0,
      );
    }
  });
});

test.describe('/explore scale picker: the ladder stays on screen', () => {
  for (const locale of ['en', 'de', 'ru', 'ar']) {
    test(`at the solar system the ladder lies inside the viewport at 1100, 1280 and 1440 px (${locale})`, async ({
      page,
    }) => {
      test.slow();
      await openExplore(page, '', locale === 'en' ? '/explore' : `/${locale}/explore`);
      const toggle = page.getByTestId('explore-scale-toggle');
      await expect(toggle).toBeVisible({ timeout: 20_000 });
      for (const width of [1100, 1280, 1440]) {
        await page.setViewportSize({ width, height: 720 });
        await page.waitForTimeout(300);
        if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
        const rail = page.locator('[data-testid="explore-scale-picker"] .rail');
        await expect(rail).toBeVisible();
        const b = (await rail.boundingBox())!;
        expect(b.x, `${locale} ${width}: left edge`).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, `${locale} ${width}: right edge`).toBeLessThanOrEqual(width);
        await toggle.click();
      }
    });
  }

  test('the ladder lies inside the viewport at the project size, at the solar system and at the Milky Way', async ({
    page,
  }) => {
    test.slow();
    await openExplore(page);
    const toggle = page.getByTestId('explore-scale-toggle');
    await expect(toggle).toBeVisible({ timeout: 20_000 });
    const vw = page.viewportSize()!.width;
    const rail = page.locator('[data-testid="explore-scale-picker"] .rail');
    await toggle.click();
    await expect(rail).toBeVisible();
    let b = (await rail.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(vw);
    await page.getByTestId('explore-scale-rung-milky-way').click();
    await expect(page.getByTestId('explore-scale-rung-milky-way')).toHaveAttribute(
      'aria-current',
      'true',
      { timeout: 60_000 },
    );
    await toggle.click();
    await expect(rail).toBeVisible();
    b = (await rail.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(vw);
  });

  test('with a side panel open the picker is the hit target at its centre, opens, and a rung changes scale', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 720 });
    await openExplore(page, '?id=mars');
    const panel = panels(page).filter({ hasText: /Mars/i }).first();
    await expect(panel).toBeVisible({ timeout: 20_000 });
    const toggle = page.getByTestId('explore-scale-toggle');
    const cover = () =>
      panel.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const docked = r.right >= window.innerWidth - 1;
        const width = window.innerWidth - r.left;
        return docked && width <= window.innerWidth * 0.7 ? width : 0;
      });
    // The same signal the camera framing uses: a docked drawer covers the right edge.
    await expect.poll(cover, { timeout: 5_000 }).toBeGreaterThan(300);
    await expect
      .poll(
        () =>
          toggle.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !!hit?.closest('[data-testid="explore-scale-toggle"]');
          }),
        { timeout: 5_000, message: 'the scale toggle is the hit target at its centre' },
      )
      .toBe(true);
    const tb = (await toggle.boundingBox())!;
    const pb = (await panel.boundingBox())!;
    expect(tb.x + tb.width, 'the row ends left of the panel').toBeLessThanOrEqual(pb.x);
    await toggle.click();
    const rail = page.locator('[data-testid="explore-scale-picker"] .rail');
    await expect(rail).toBeVisible();
    const rb = (await rail.boundingBox())!;
    expect(rb.x).toBeGreaterThanOrEqual(0);
    expect(rb.x + rb.width).toBeLessThanOrEqual(1280);
    await page.getByTestId('explore-scale-rung-neighborhood').click();
    await expect(page.getByTestId('explore-scale-rung-neighborhood')).toHaveAttribute(
      'aria-current',
      'true',
      { timeout: 45_000 },
    );
  });

  // Since F1 (2026-11-25) the navigator row is top-left at every scale: a drawer docks on the
  // right, so opening a panel never moves the row, and a docked drawer stops short of it.
  test('opening a panel never moves the row, and a docked drawer stays clear of it', async ({
    page,
  }) => {
    test.slow();
    await openExplore(page);
    const row = page.getByTestId('explore-scale-toggle');
    await expect(row).toBeVisible({ timeout: 20_000 });
    const before = (await row.boundingBox())!;
    await page.goto('/explore?id=mars');
    await waitForHydration(page);
    await expect(panels(page).filter({ hasText: /Mars/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    await page.waitForTimeout(600);
    const after = (await row.boundingBox())!;
    const cover = await dockedCover(page);
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
    if (cover > 0) {
      const vw = page.viewportSize()!.width;
      expect(after.x + after.width, 'the docked drawer stops short of the row').toBeLessThanOrEqual(
        vw - cover,
      );
    }
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  });
});

for (const locale of ['ru', 'fr', 'ar']) {
  test(`on a phone (393 and 360 px) the ladder lies inside [8, viewport - 8] at the solar system and the Milky Way (${locale})`, async ({
    page,
  }) => {
    test.slow();
    const checkLadder = async (where: string) => {
      const toggle = page.getByTestId('explore-scale-toggle');
      await expect(toggle).toBeVisible({ timeout: 45_000 });
      for (const width of [393, 360]) {
        await page.setViewportSize({ width, height: 780 });
        await page.waitForTimeout(400);
        if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
        const rail = page.locator('[data-testid="explore-scale-picker"] .rail');
        await expect(rail).toBeVisible();
        await page.waitForTimeout(100);
        const b = (await rail.boundingBox())!;
        expect(b.x, `${locale} ${where} ${width}: left edge`).toBeGreaterThanOrEqual(8 - 1);
        expect(b.x + b.width, `${locale} ${where} ${width}: right edge`).toBeLessThanOrEqual(
          width - 8 + 1,
        );
        await toggle.click();
      }
    };
    await openExplore(page, '', `/${locale}/explore`);
    await checkLadder('solar');
    await page.goto(`/${locale}/explore?context=milky-way`);
    await waitForHydration(page);
    await checkLadder('milky-way');
  });
}

// docker-e2e (0.9.12, ar Milky Way at 393 px): the ladder's right edge at 412. It was clamped once,
// on open; the row then reflowed as the scene finished loading and carried the navigator, and the
// open ladder with it, past the edge. A navigator that moves after the ladder opens must re-clamp it.
test('the open ladder stays inside [8, viewport - 8] when the navigator moves after it opened', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 393, height: 780 });
  await openExplore(page, '?context=milky-way', '/ar/explore');
  const toggle = page.getByTestId('explore-scale-toggle');
  await expect(toggle).toBeVisible({ timeout: 45_000 });
  await toggle.click();
  const rail = page.locator('[data-testid="explore-scale-picker"] .rail');
  await expect(rail).toBeVisible();
  await page.addStyleTag({
    content: '[data-testid="explore-scale-picker"] { position: relative; left: 120px; }',
  });
  await expect
    .poll(async () => {
      const b = (await rail.boundingBox())!;
      return Math.round(b.x + b.width);
    })
    .toBeLessThanOrEqual(393 - 8 + 1);
  expect((await rail.boundingBox())!.x).toBeGreaterThanOrEqual(8 - 1);
});

for (const locale of ['fr', 'de', 'ru']) {
  test(`at 360 px (${locale}) the top-left chips never meet the navigator (a long Reset wraps)`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 360, height: 780 });
    await openExplore(page, '', `/${locale}/explore`);
    await expect(page.getByTestId('explore-scale-toggle')).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(400);
    const clashes = await page.evaluate(() => {
      const visible = (sel: string) =>
        [...document.querySelectorAll<HTMLElement>(sel)]
          .filter((el) => el.offsetParent !== null)
          .map((el) => el.getBoundingClientRect());
      const left = [...visible('.hud-top-mobile .ui-chip'), ...visible('.hud-controls .ui-chip')];
      const nav = visible('.scale-nav .ui-chip, .scale-nav [data-testid="explore-scale-toggle"]');
      let n = 0;
      for (const a of left)
        for (const b of nav)
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) n++;
      return n;
    });
    expect(clashes, `${locale}: top-left chips meeting a navigator chip`).toBe(0);
  });
}

test.describe('/explore with a panel docked: the HUD row and the navigator never meet', () => {
  for (const width of [1100, 1280]) {
    test(`at ${width} px the picker is the hit target at its centre and no HUD chip meets a navigator chip`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize({ width, height: 720 });
      await openExplore(page, '?id=mars');
      await expect(panels(page).filter({ hasText: /Mars/i }).first()).toBeVisible({
        timeout: 20_000,
      });
      await page.waitForTimeout(800); // the drawer's fly-in and the 400 ms measure window
      const toggle = page.getByTestId('explore-scale-toggle');
      const hit = await toggle.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!h?.closest('[data-testid="explore-scale-toggle"]');
      });
      expect(hit, 'the scale toggle is the hit target at its centre').toBe(true);

      const rects = await page.evaluate(() => {
        const box = (el: Element) => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        };
        const visible = (el: Element) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        };
        return {
          hud: [...document.querySelectorAll('.hud-controls .ui-chip, .hud-top-mobile .ui-chip')]
            .filter(visible)
            .map(box),
          nav: [...document.querySelectorAll('.scale-nav .ui-chip')].filter(visible).map(box),
        };
      });
      expect(rects.hud.length, 'the HUD row has chips on screen').toBeGreaterThan(0);
      expect(rects.nav.length, 'the navigator has chips on screen').toBeGreaterThan(0);
      for (const h of rects.hud) {
        for (const n of rects.nav) {
          expect(
            intersects(h, n),
            `HUD chip ${JSON.stringify(h)} meets nav chip ${JSON.stringify(n)}`,
          ).toBe(false);
        }
      }
    });
  }
});

const RESET_SCALES = [
  { scale: 'solar-system', plain: '/explore', picked: '/explore?id=mars' },
  {
    scale: 'neighborhood',
    plain: '/explore?context=neighborhood',
    picked: '/explore?goto=antares',
  },
  {
    scale: 'milky-way',
    plain: '/explore?context=milky-way',
    picked: '/explore?galaxy=omega-centauri',
  },
  {
    scale: 'local-group',
    plain: '/explore?context=local-group',
    picked: '/explore?context=local-group&pick=andromeda',
  },
  {
    scale: 'local-sheet',
    plain: '/explore?context=local-sheet',
    picked: '/explore?context=local-sheet&pick=m81-group',
  },
  {
    scale: 'virgo',
    plain: '/explore?context=virgo',
    picked: '/explore?context=virgo&pick=virgo-cluster',
  },
  {
    scale: 'laniakea',
    plain: '/explore?context=laniakea',
    picked: '/explore?context=laniakea&pick=great-attractor',
  },
  {
    scale: 'cosmic-web',
    plain: '/explore?context=cosmic-web',
    picked: '/explore?context=cosmic-web&pick=shapley-concentration',
  },
];

test.describe('/explore Reset slot: always drawn, at all eight scales', () => {
  for (const s of RESET_SCALES) {
    test(`${s.scale}: Reset is in its slot, disabled with nothing to reset, enabled after a selection, and does not move`, async ({
      page,
    }) => {
      test.slow();
      const settle = async () => {
        await waitForHydration(page);
        await expect(page.getByTestId(`explore-scale-rung-${s.scale}`)).toHaveAttribute(
          'aria-current',
          'true',
          { timeout: 75_000 },
        );
        await cameraAtRest(page); // the cross-out dolly
      };
      // One RESET VIEW per scale: the HUD row's at the solar system (A5), the navigator's at the
      // other seven.
      const reset =
        s.scale === 'solar-system'
          ? page
              .locator(
                '[data-testid="explore-reset-view"], [data-testid="explore-reset-view-mobile"]',
              )
              .filter({ visible: true })
          : page.getByTestId('explore-scale-reset');

      await page.goto(s.plain);
      await settle();
      await expect(reset).toBeVisible();
      await expect(visibleResets(page), 'exactly one Reset on screen').toHaveCount(1);
      await expect(page.getByTestId('explore-scale-reset')).toHaveCount(
        s.scale === 'solar-system' ? 0 : 1,
      );
      // The stellar neighbourhood's Reset is also enabled while the Sun is out of frame.
      if (s.scale !== 'neighborhood') await expect(reset).toBeDisabled();
      const plain = (await reset.boundingBox())!;

      await page.goto(s.picked);
      await settle();
      await expect(reset).toBeEnabled({ timeout: 45_000 });
      const picked = (await reset.boundingBox())!;
      expect(Math.abs(picked.y - plain.y), 'same row').toBeLessThanOrEqual(1);
      expect(Math.abs(picked.width - plain.width), 'same size').toBeLessThanOrEqual(1);
      await expect(visibleResets(page), 'still exactly one Reset on screen').toHaveCount(1);
      // The solar HUD chip is top-left and the outer navigator flush left: neither moves.
      expect(Math.abs(picked.x - plain.x), 'same place').toBeLessThanOrEqual(1);
    });
  }
});

test.describe('/explore direction pills: only for their owner', () => {
  test("ʻOumuamua's pill is hidden at load, shown while the body is hovered and while it is selected", async ({
    page,
  }) => {
    test.slow();
    await openExplore(page);
    await expect
      .poll(async () => 'oumuamua' in (await labels(page)), { timeout: 30_000 })
      .toBe(true);
    expect((await labels(page)).oumuamua.drawn, 'hidden at load').toBe(false);

    // Turn the view first. The scene runs at today's date, and from the default camera
    // ʻOumuamua can sit straight behind the Sun (it did from 2026-11-29 on), so the click selects
    // the Sun, rightly. Orbiting the camera takes that coincidence out of the test.
    const canvas = (await page.locator('canvas').first().boundingBox())!;
    const cx = canvas.x + canvas.width * 0.3;
    const cy = canvas.y + canvas.height * 0.8;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 160, cy, { steps: 8 });
    await page.mouse.up();

    const at = await clickablePoint(page, 'small:oumuamua', { zoomOut: true });
    await page.mouse.move(at.x, at.y);
    await expect
      .poll(async () => (await labels(page)).oumuamua.drawn, { timeout: 10_000 })
      .toBe(true);
    await page.mouse.move(2, 400);
    await expect
      .poll(async () => (await labels(page)).oumuamua.drawn, { timeout: 10_000 })
      .toBe(false);

    await page.mouse.click(at.x, at.y);
    await expect(
      panels(page)
        .filter({ hasText: /umuamua/i })
        .first(),
    ).toBeVisible({
      timeout: 20_000,
    });
    await page.mouse.move(2, 400);
    await expect
      .poll(async () => (await labels(page)).oumuamua.drawn, { timeout: 10_000 })
      .toBe(true);
  });

  test('the star name on the pill is in the reader’s language (Vega in de)', async ({ page }) => {
    test.slow();
    await openExplore(page, '', '/de/explore');
    await expect
      .poll(async () => (await labels(page)).oumuamua?.text, { timeout: 30_000 })
      .toBe('← Wega');
  });

  test('a heading craft’s pill shows only while its path is highlighted', async ({ page }) => {
    test.slow();
    await openExplore(page, '?paths=1');
    const craft = ['voyager-1', 'voyager-2', 'pioneer-10', 'pioneer-11'];
    await expect
      .poll(
        async () => {
          const all = await labels(page);
          return craft.every((id) => id in all);
        },
        { timeout: 45_000 },
      )
      .toBe(true);
    for (const id of craft) {
      expect((await labels(page))[id].drawn, `${id} hidden at load`).toBe(false);
    }
    // Whichever craft's marker lies on open canvas. A phone's default zoom (about 70 AU across)
    // leaves all four beyond the edge, so each miss zooms out one step over the Sun.
    // The last milestone, far out: the first is a Jupiter or Saturn flyby, and at that zoom on a
    // landscape phone it lies within a few px of Juno's today marker, which wins the click by
    // design (0.9.12, the JPL Horizons positions).
    const found: Array<{ id: string; x: number; y: number }> = [];
    const vp = page.viewportSize()!;
    await expect
      .poll(
        async () => {
          for (const id of craft) {
            const p = await page.evaluate(
              (k) => window.__exploreBodyScreen!(k),
              `marker:${id}:last`,
            );
            if (!p) continue;
            const onCanvas = await page.evaluate(
              ({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS',
              p,
            );
            if (onCanvas) {
              found[0] = { id, ...p };
              return true;
            }
          }
          await page.mouse.move(vp.width / 2, vp.height / 2);
          await page.mouse.wheel(0, 240);
          await page.waitForTimeout(400);
          return false;
        },
        { timeout: 30_000, message: 'one craft marker has a point on the canvas to click' },
      )
      .toBe(true);
    const { id: picked, x, y } = found[0];
    const name = picked.replace(/-(\d+)$/, ' $1').replace(/^\w/, (c) => c.toUpperCase());
    await page.mouse.click(x, y);
    await expect(
      panels(page)
        .filter({ hasText: new RegExp(name, 'i') })
        .first(),
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect.poll(async () => (await labels(page))[picked].drawn).toBe(true);
    for (const other of craft.filter((c) => c !== picked))
      expect((await labels(page))[other].drawn, `${other} stays hidden`).toBe(false);
  });
});

test.describe('/explore REFERENCES overlay: bodies in the canvas, an aligned grid for the names', () => {
  async function openSizes(page: Page) {
    const toggle = page
      .locator('[data-testid="sizes-toggle-compact"], [data-testid="sizes-toggle"]')
      .filter({ visible: true })
      .first();
    await expect(toggle).toBeVisible({ timeout: 20_000 });
    // The persistent footer strip can sit over the chip on a phone; the DOM click still runs its handler.
    await toggle.evaluate((el) => (el as HTMLButtonElement).click());
    await expect(page.getByTestId('sizes-legend')).toBeVisible();
  }

  test('eight cells share one top edge (two rows of four under 620 px), the open planet is marked', async ({
    page,
  }) => {
    test.slow();
    await openExplore(page, '?id=mars');
    await expect(panels(page).filter({ hasText: /Mars/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    await openSizes(page);
    const cells = page.locator('[data-testid^="sizes-cell-"]');
    await expect(cells).toHaveCount(8);
    const tops: number[] = [];
    for (let i = 0; i < 8; i++) tops.push((await cells.nth(i).boundingBox())!.y);
    const rows = [...new Set(tops.map((y) => Math.round(y)))];
    expect(rows.length, `distinct top edges: ${rows.join(', ')}`).toBe(
      page.viewportSize()!.width < 620 ? 2 : 1,
    );
    for (const y of tops) {
      expect(rows.some((r) => Math.abs(r - y) <= 1)).toBe(true);
    }
    await expect(page.getByTestId('sizes-cell-mars')).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('sizes-cell-earth')).not.toHaveAttribute('aria-current', 'true');
    // A tap pins a cell (a phone has no hover).
    await page.getByTestId('sizes-cell-earth').evaluate((el) => (el as HTMLElement).click());
    await expect(page.getByTestId('sizes-cell-earth')).toHaveAttribute('aria-pressed', 'true');
  });

  for (const loc of ['nl', 'de', 'ru']) {
    test(`no planet name breaks mid-word or overflows its cell at 360, 393, 700 and 1280 px (${loc})`, async ({
      page,
    }) => {
      test.slow();
      await openExplore(page, '', `/${loc}/explore`);
      await openSizes(page);
      for (const width of [360, 393, 700, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        // The grid re-lays out after a resize (4 columns below 620 px, 8 above): measure until it
        // settles, and fail if a name still breaks or overflows after 5 s.
        const measure = () =>
          page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>('.sizes-name')]
              .map((el) => {
                const lines = new Set(
                  [
                    ...(() => {
                      const range = document.createRange();
                      range.selectNodeContents(el);
                      return range.getClientRects();
                    })(),
                  ].map((r) => Math.round(r.top)),
                );
                return {
                  text: el.textContent,
                  lines: lines.size,
                  over: el.scrollWidth > el.clientWidth,
                };
              })
              .filter((n) => n.lines > 1 || n.over),
          );
        await expect
          .poll(measure, {
            timeout: 5_000,
            message: `${loc} ${width}px: names on more than one line or overflowing`,
          })
          .toEqual([]);
      }
    });
  }

  const NAMES: Array<{ path: string; earth: string; diameter: string | RegExp }> = [
    { path: '/de/explore', earth: 'Erde', diameter: '12.742' },
    { path: '/ru/explore', earth: 'Земля', diameter: '12 742' },
    { path: '/ar/explore', earth: 'الأرض', diameter: '' },
    { path: '/ja/explore', earth: '地球', diameter: '12,742' },
  ];
  for (const n of NAMES) {
    test(`names and diameters are localised (${n.path})`, async ({ page }) => {
      test.slow();
      await openExplore(page, '', n.path);
      await openSizes(page);
      await expect(page.getByTestId('sizes-cell-earth').locator('.sizes-name')).toHaveText(n.earth);
      if (n.diameter) {
        await expect(page.getByTestId('sizes-cell-earth').locator('.sizes-km')).toContainText(
          n.diameter,
        );
      }
    });
  }
});
