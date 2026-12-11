import { expect, test, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';
import { openScalePanel } from './_helpers/scale-panel';

/**
 * The /explore scale panel (bottom right) is one layout on all eight levels: unit ladder, distance
 * row, light row, [scale bar where the view is to scale], level name, data credit, and, on the six
 * schematic levels, a last "not to scale" row. Same box width everywhere (UXD-021).
 */

const stripWidthFor = (viewportW: number) => (viewportW < 600 ? 190 : 232);

const LEVELS = [
  { id: 'solar-system', schematic: false, size: null, credit: /NASA JPL/ },
  { id: 'neighborhood', schematic: false, size: null, credit: /HYG/ },
  { id: 'milky-way', schematic: true, size: '100,000 ly', credit: /Baumgardt/ },
  { id: 'local-group', schematic: true, size: '6.9M ly', credit: /McConnachie/ },
  { id: 'local-sheet', schematic: true, size: '33M ly', credit: /Karachentsev/ },
  { id: 'virgo', schematic: true, size: '100M ly', credit: /Mei et al/ },
  { id: 'laniakea', schematic: true, size: '520M ly', credit: /Tully/ },
  { id: 'cosmic-web', schematic: true, size: '1.96B ly', credit: /Gott/ },
] as const;

test.describe.configure({ timeout: 90_000 });

test.describe('/explore scale panel — one layout on every level', () => {
  // Each ?context= cold-load builds its scene; the 2-CPU landscape shard cannot do eight in budget.
  test.beforeEach(() => {
    test.skip(
      test.info().project.name === 'mobile-landscape-chromium',
      'eight sequential scene cold-loads starve the 2-CPU landscape shard',
    );
  });

  for (const level of LEVELS) {
    test(`${level.id}: same box width, unit ladder, ${level.schematic ? 'size across and a last not-to-scale row' : 'to-scale rows'}`, async ({
      page,
    }: {
      page: Page;
    }) => {
      await page.goto(`/explore?context=${level.id}`);
      await waitForHydration(page);
      await openScalePanel(page);
      const strip = page.locator('.scale-strip');
      await expect(strip).toBeVisible({ timeout: 45_000 });
      // A ?context= load passes through the levels on its way: wait for this level's strip.
      if (level.schematic) await expect(strip).toHaveClass(/\bschematic\b/, { timeout: 45_000 });
      else if (level.id === 'neighborhood')
        await expect(strip).toHaveClass(/\bneighborhood\b/, { timeout: 45_000 });
      else await expect(strip).not.toHaveClass(/\b(schematic|neighborhood)\b/, { timeout: 45_000 });
      if (level.size)
        await expect(strip.locator('.scale-readout .primary')).toHaveText(level.size, {
          timeout: 45_000,
        });

      const vw = page.viewportSize()!.width;
      expect(Math.abs((await strip.boundingBox())!.width - stripWidthFor(vw))).toBeLessThanOrEqual(
        1,
      );
      await expect(strip.locator('.scale-ladder .rung')).toHaveCount(4);
      await expect(strip.locator('.scale-ladder .rung.active').first()).toBeVisible();
      // One number per panel: no scale bar (its length was a second distance).
      await expect(strip.getByTestId('scale-bar')).toHaveCount(0);

      if (level.credit) {
        const credit = strip.locator('a.scale-source');
        await expect(credit).toHaveAttribute('href', /\/credits#src-data-catalogues$/);
        await expect(credit).toContainText(level.credit);
      } else {
        await expect(strip.locator('a.scale-source')).toHaveCount(0);
      }

      // One structure everywhere (operator 2026-12-07): units, distance ≈ companion, light time,
      // level name, [Data], then a smaller last row — "to scale" where the view is,
      // "not to scale" where it is schematic.
      await expect(strip.locator('.scale-readout .primary')).toBeVisible();
      await expect(strip.locator('.scale-light')).toBeVisible();
      const order = await strip.evaluate((el) =>
        [...el.children].map((c) => c.className.split(' ')[0]),
      );
      // A schematic level may add its comparison line right after the light time.
      expect(order.filter((c) => c !== 'scale-light-line').slice(0, 4)).toEqual([
        'scale-ladder',
        'scale-readout',
        'scale-light',
        'scale-context',
      ]);
      if (order.includes('scale-light-line'))
        expect(order.indexOf('scale-light-line')).toBe(order.indexOf('scale-light') + 1);
      expect(order.at(-1)).toBe('scale-schematic-note');
      if (level.schematic) {
        await expect(strip.locator('.scale-readout .primary')).toHaveText(level.size!);
        await expect(strip.locator('.scale-readout .companion')).toContainText('≈');
        await expect(strip.locator('.scale-light')).toContainText('light-years');
        await expect(strip.locator('.scale-schematic-note')).toContainText('not to scale');
        // Quieter than the level name by case, never below the 11 px type floor.
        const fonts = await strip.evaluate((el) => {
          const note = getComputedStyle(el.querySelector('.scale-schematic-note')!);
          const context = getComputedStyle(el.querySelector('.scale-context')!);
          return {
            note: parseFloat(note.fontSize),
            noteCase: note.textTransform,
            contextCase: context.textTransform,
          };
        });
        expect(fonts.note).toBeGreaterThanOrEqual(11);
        expect(fonts.noteCase).toBe('none');
        expect(fonts.contextCase).toBe('uppercase');
      } else {
        await expect(strip.locator('.scale-schematic-note')).toContainText('to scale');
        await expect(strip.locator('.scale-schematic-note')).not.toContainText('not to scale');
      }
      // No Learn more on the panel: the level's article is the scale picker's Read more.
      await expect(strip.locator('a.mw-badge-link')).toHaveCount(0);
    });
  }
});

test.describe('/explore scale panel on a touch phone', () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test('the Data link is a 44 px row that overlaps none of the rows around it', async ({
    page,
  }: {
    page: Page;
  }) => {
    test.skip(
      test.info().project.name === 'mobile-landscape-chromium',
      'the landscape shard is 2-CPU; the 360x780 portrait run covers this',
    );
    await page.goto('/explore');
    await waitForHydration(page);
    await openScalePanel(page);
    const strip = page.locator('.scale-strip');
    await expect(strip).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('html')).toHaveAttribute('data-touch', /.*/);
    const link = await strip.locator('a.scale-source').boundingBox();
    const above = await strip.locator('.scale-context').boundingBox();
    const below = await strip.locator('.scale-schematic-note').boundingBox();
    expect(link!.height).toBeGreaterThanOrEqual(43.5);
    expect(link!.y).toBeGreaterThanOrEqual(above!.y + above!.height - 0.5);
    expect(link!.y + link!.height).toBeLessThanOrEqual(below!.y + 0.5);
  });
});

test('at 360 px the unit ladder fits inside the panel in the longest-unit locales', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'a phone-width check');
  await page.setViewportSize({ width: 360, height: 780 });
  for (const locale of ['de', 'it', 'nl']) {
    await page.goto(`/${locale}/explore`);
    await waitForHydration(page);
    await openScalePanel(page);
    const ladder = page.locator('.scale-strip .scale-ladder');
    await expect(ladder).toBeVisible({ timeout: 45_000 });
    const fit = await ladder.evaluate((el) => {
      const strip = el.closest('.scale-strip')!;
      const s = strip.getBoundingClientRect();
      const last = el.lastElementChild!.getBoundingClientRect();
      return { overflow: el.scrollWidth - el.clientWidth, past: last.right - s.right };
    });
    expect(fit.overflow, `${locale}: ladder scrolls`).toBeLessThanOrEqual(0);
    expect(fit.past, `${locale}: last rung past the panel edge`).toBeLessThan(0);
  }
});
