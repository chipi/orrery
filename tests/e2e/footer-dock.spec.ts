import { expect, test, type Locator } from '@playwright/test';

/**
 * The floating site footer must never share pixels with /explore's bottom
 * time dock or its scale panel on a non-touch window, however narrow or short.
 * Below 1000 px (1450 px on /explore) it collapses to one short line with a More button that opens
 * the full link list. Touch hides the footer, so these run with touch off.
 */
// /explore renders the 3D solar system: on the GPU-less CI runner (SwiftShader) a frame costs more the
// more pixels the window has, so the page needs 13 s at 375x812 and over 30 s at 1440x900 (CI run
// 42809273586, mobile projects). These tests only measure layout, so they get the tripled budget.
const SIZES = [
  { name: '375x812', width: 375, height: 812 },
  { name: '800x375', width: 800, height: 375 },
  { name: '1000x600', width: 1000, height: 600 },
  { name: '1100x700', width: 1100, height: 700 },
];

type Box = { x: number; y: number; width: number; height: number };
const intersects = (a: Box, b: Box) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const box = async (l: Locator) => (await l.boundingBox())!;

for (const size of SIZES) {
  test.describe(`footer vs dock — ${size.name} non-touch`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: false,
      isMobile: false,
    });

    test('/explore: footer box clears the time dock and the scale panel', async ({ page }) => {
      test.slow();
      await page.goto('/explore', { waitUntil: 'networkidle' });
      const dock = page.locator('.time-controls');
      const scale = page.locator('.scale-strip');
      await expect(dock).toBeVisible();
      await expect(scale).toBeVisible();
      const footer = page.locator('.footer-menu');
      await expect(footer).toBeVisible();
      const f = await box(footer);
      for (const [name, other] of [
        ['dock', dock],
        ['scale panel', scale],
      ] as const) {
        const o = await box(other);
        expect(
          intersects(f, o),
          `footer ${JSON.stringify(f)} vs ${name} ${JSON.stringify(o)}`,
        ).toBe(false);
      }
    });

    test('/: footer is visible inside the viewport', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      // The strip ends the home page (in the flow since F2, 2026-11-25): scrolled to, it fits.
      const menu = page.locator('.footer-menu');
      await menu.scrollIntoViewIfNeeded();
      const f = await box(menu);
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x + f.width).toBeLessThanOrEqual(size.width);
      expect(f.y + f.height).toBeLessThanOrEqual(size.height);
    });
  });
}

test.describe('footer More disclosure — 800x375 non-touch', () => {
  test.use({ viewport: { width: 800, height: 375 }, hasTouch: false, isMobile: false });

  // The More popover is the floating strip's: since F2 (2026-11-25) content pages such as /
  // end with the full strip in the flow, so the disclosure is checked on a scene route.
  test('More opens every footer link, has a 44 px target, and Escape closes it', async ({
    page,
  }) => {
    test.slow();
    await page.goto('/explore', { waitUntil: 'networkidle' });
    const more = page.locator('.footer-more-btn');
    await expect(more).toBeVisible();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    const links = page.locator('.site-footer .footer-link');
    const total = await links.count();
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    for (let i = 0; i < total; i++) await expect(links.nth(i)).toBeVisible();
    // hit area: the button's ::after stretches it to 44 px
    const hit = await more.evaluate((el) => {
      const s = getComputedStyle(el, '::after');
      return { h: parseFloat(s.height), w: parseFloat(s.width) };
    });
    expect(hit.h).toBeGreaterThanOrEqual(44);
    expect(hit.w).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
  });
});

for (const size of SIZES) {
  test.describe(`footer More popover — ${size.name} non-touch /explore`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: false,
      isMobile: false,
    });

    test('every link is visible and not covered by the dock or any panel', async ({ page }) => {
      test.slow();
      await page.goto('/explore', { waitUntil: 'networkidle' });
      const more = page.locator('.footer-more-btn');
      if (!(await more.isVisible())) return;
      await more.click();
      const links = page.locator('.site-footer .footer-link');
      const n = await links.count();
      expect(n).toBeGreaterThanOrEqual(13);
      const covered: string[] = [];
      for (let i = 0; i < n; i++) {
        const l = links.nth(i);
        await expect(l).toBeVisible();
        const ok = await l.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!top && (top === el || el.contains(top));
        });
        if (!ok) covered.push((await l.textContent())?.trim() ?? String(i));
      }
      expect(covered, `covered footer links: ${covered.join(', ')}`).toEqual([]);
    });
  });
}

/**
 * /explore HUD: the flat chip row, the orbit ruler, the bottom-left card, the
 * time dock, the INDEX tab, the footer and the scale panel own separate
 * pixels on a non-touch window.
 */
const HUD_SIZES = [
  { width: 375, height: 812 },
  { width: 667, height: 375 },
  { width: 800, height: 375 },
  { width: 1000, height: 600 },
  { width: 1100, height: 700 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1600, height: 900 },
];
const HUD_PARTS: Array<[string, string]> = [
  ['chips', '.ctrl-row.chips'],
  ['ruler', '.ruler'],
  ['earth-compare', '.scales-dock'],
  ['dock', '.time-controls'],
  ['index tab', '.scale-index-handle'],
  ['footer', '.footer-menu'],
  ['scale panel', '.scale-strip'],
  ['level card', '[data-testid="explore-level-card"]'],
  ['welcome hint', '[data-testid="explore-hint"]'],
];

for (const size of HUD_SIZES) {
  const key = `${size.width}x${size.height}`;
  test.describe(`explore HUD — ${key} non-touch`, () => {
    test.use({ viewport: size, hasTouch: false, isMobile: false });

    test('no two HUD parts intersect', async ({ page }) => {
      test.slow();
      await page.goto('/explore', { waitUntil: 'networkidle' });
      await expect(page.locator('.time-controls')).toBeVisible();
      await page.waitForTimeout(500);
      const boxes: Array<[string, Box]> = [];
      for (const [name, sel] of HUD_PARTS) {
        const l = page.locator(sel).first();
        if (!(await l.isVisible())) continue;
        // The welcome hint can fade out between the two calls. Gone from the DOM, boundingBox()
        // waits for it until the test times out (docker-e2e 0.9.12, 667x375); null was never seen.
        const b = await l.boundingBox({ timeout: 2_000 }).catch(() => null);
        if (!b) continue;
        boxes.push([name, b]);
      }
      expect(boxes.length).toBeGreaterThanOrEqual(6);
      const clashes: string[] = [];
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const id = `${boxes[i][0]}|${boxes[j][0]}`;
          // By design (operator 2026-11-12): on short windows the INDEX tab lies over the ruler's
          // left edge rather than pushing the ruler inward.
          if (id === 'ruler|index tab') continue;
          if (intersects(boxes[i][1], boxes[j][1])) clashes.push(id);
        }
      expect(clashes, `overlapping HUD parts: ${clashes.join(', ')}`).toEqual([]);
    });
  });
}

/**
 * The nation legend is faded out until the site icons arrive with zoom (#641), so the generic
 * "no two HUD parts intersect" test below never sees it. With the legend in, its chips and the
 * lower-left column (readout, locate chip, orbit ruler: HudStackBL, UXD-024) must own separate
 * pixels, and each chip must be what a click at its centre hits. Touch keeps the legend in the
 * drawer's Nations tab, so this is a non-touch contract.
 */
for (const route of ['/earth', '/moon', '/mars']) {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    test.describe(`nation legend vs lower-left column ${route} — ${size.width}x${size.height}`, () => {
      test.use({ viewport: size, hasTouch: false, isMobile: false });

      test('legend chips clear the locate chip and the ruler, and are on top at their centre', async ({
        page,
      }) => {
        test.slow();
        await page.goto(route, { waitUntil: 'networkidle' });
        await page.waitForFunction(
          () =>
            typeof (window as { __surfaceSceneSelectSite?: unknown }).__surfaceSceneSelectSite ===
            'function',
          null,
          { timeout: 20_000 },
        );
        const canvas = await page.locator('canvas').first().boundingBox();
        if (!canvas) throw new Error('no scene canvas');
        await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
        const arrived = page.locator('.legend-3d:not(.legend-3d--away)');
        for (let i = 0; i < 40 && (await arrived.count()) === 0; i++) {
          await page.mouse.wheel(0, -150);
          await page.waitForTimeout(150);
        }
        await expect(arrived).toHaveCount(1);
        await page.waitForTimeout(600);

        const chips = page.locator('.legend-3d [data-testid^="legend-nation-"]');
        const n = await chips.count();
        expect(n).toBeGreaterThan(4);
        const column: Array<[string, Box]> = [];
        for (const [name, sel] of [
          ['locate', '.locate-slot'],
          ['ruler', '.ruler'],
          ['readout', '.moon-observer'],
        ]) {
          const l = page.locator(sel).first();
          if (!(await l.isVisible())) continue;
          const b = await l.boundingBox();
          if (b) column.push([name, b]);
        }
        expect(column.length, 'the column renders at least the locate chip').toBeGreaterThan(0);

        const problems: string[] = [];
        for (let i = 0; i < n; i++) {
          const chip = chips.nth(i);
          const id = (await chip.getAttribute('data-testid')) ?? `chip ${i}`;
          const b = await chip.boundingBox();
          if (!b) continue;
          for (const [name, cb] of column)
            if (intersects(b, cb)) problems.push(`${id} under ${name}`);
          const hit = await chip.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !!top && el.contains(top);
          });
          if (!hit) problems.push(`${id} not on top at its centre`);
        }
        expect(problems, `legend chips covered: ${problems.join(', ')}`).toEqual([]);
      });
    });
  }
}

/**
 * The worlds' HUD (/earth /moon /mars /venus): the view-control row, the one flat chip
 * row, the INDEX pull tab (and its panel, opened), the orbit ruler, the distance scale,
 * the nation legend, the locate chip and the footer own separate pixels on a non-touch
 * window. The A–Z tab is gone: the INDEX panel carries the entity-page links (ADR-096 #11).
 */
const WORLD_ROUTES = ['/earth', '/moon', '/mars', '/venus'];
const WORLD_SIZES = [
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1100, height: 700 },
  { width: 800, height: 375 },
];
const WORLD_HUD_PARTS: Array<[string, string]> = [
  ['view row', '.hud-controls > .ctrl-row:not(.chips)'],
  ['chips', '.ctrl-row.chips'],
  ['ruler', '.ruler'],
  ['index tab', '.surface-index-handle'],
  ['distance scale', '.distance-scale'],
  ['nation legend', '.legend-3d'],
  ['welcome hint', '[data-testid="surface-hint"]'],
  ['locate', '.locate-slot'],
  // The column's readout (/moon, once a location is resolved): own pixels above the chip. The
  // column itself (.hud-stack-bl) holds the others, so it is not a part.
  ['readout', '.moon-observer'],
  ['footer', '.footer-menu'],
];

for (const route of WORLD_ROUTES) {
  for (const size of WORLD_SIZES) {
    const key = `${size.width}x${size.height}`;
    test.describe(`world HUD ${route} — ${key} non-touch`, () => {
      test.use({ viewport: size, hasTouch: false, isMobile: false });

      test('no two HUD parts intersect, with the INDEX panel closed and open', async ({ page }) => {
        test.slow();
        await page.goto(route, { waitUntil: 'networkidle' });
        await expect(page.locator('.ctrl-row.chips')).toBeVisible();
        await page.waitForTimeout(500);
        const measure = async (parts: Array<[string, string]>) => {
          const boxes: Array<[string, Box]> = [];
          for (const [name, sel] of parts) {
            const l = page.locator(sel).first();
            if (!(await l.isVisible())) continue;
            const b = await l.boundingBox();
            if (!b) continue;
            boxes.push([name, b]);
          }
          const clashes: string[] = [];
          for (let i = 0; i < boxes.length; i++)
            for (let j = i + 1; j < boxes.length; j++)
              if (intersects(boxes[i][1], boxes[j][1]))
                clashes.push(`${boxes[i][0]}|${boxes[j][0]}`);
          return { boxes, clashes };
        };
        const closed = await measure(WORLD_HUD_PARTS);
        expect(closed.boxes.length).toBeGreaterThanOrEqual(4);
        expect(closed.clashes, `overlapping HUD parts: ${closed.clashes.join(', ')}`).toEqual([]);

        await page.getByTestId('surface-index-toggle').click();
        await expect(page.locator('.surface-index-desktop')).toBeVisible();
        const open = await measure([
          ['view row', '.hud-controls > .ctrl-row:not(.chips)'],
          ['chips', '.ctrl-row.chips'],
          ['index panel', '.surface-index-desktop'],
        ]);
        expect(
          open.clashes,
          `overlapping with the INDEX panel: ${open.clashes.join(', ')}`,
        ).toEqual([]);
      });
    });
  }
}

/**
 * An orbiter selected with its panel open (UXD-030): the ruler stays in view beside it, so the
 * same HUD parts, plus the panel, own separate pixels.
 */
for (const [route, label] of [
  ['/moon?site=lro', '/moon LRO'],
  ['/mars?site=mro', '/mars MRO'],
] as const) {
  for (const size of WORLD_SIZES.slice(0, 4)) {
    const key = `${size.width}x${size.height}`;
    test.describe(`world HUD, orbiter selected ${label} — ${key} non-touch`, () => {
      test.use({ viewport: size, hasTouch: false, isMobile: false });

      test('no HUD part intersects another or the panel', async ({ page }) => {
        test.slow();
        await page.goto(route, { waitUntil: 'networkidle' });
        await expect(page.locator('aside.panel')).toBeVisible();
        await page.waitForTimeout(1500);
        const boxes: Array<[string, Box]> = [];
        for (const [name, sel] of [
          // The welcome hint and the footer sit under a panel by design; the rest must not.
          ...WORLD_HUD_PARTS.filter(([n]) => n !== 'welcome hint' && n !== 'footer'),
          ['panel', 'aside.panel'] as [string, string],
        ]) {
          const l = page.locator(sel).first();
          if (!(await l.isVisible())) continue;
          const b = await l.boundingBox();
          if (b) boxes.push([name, b]);
        }
        expect(
          boxes.some(([n]) => n === 'ruler'),
          'the ruler stays in view',
        ).toBe(true);
        const clashes: string[] = [];
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++)
            if (intersects(boxes[i][1], boxes[j][1])) clashes.push(`${boxes[i][0]}|${boxes[j][0]}`);
        expect(clashes, `overlapping HUD parts: ${clashes.join(', ')}`).toEqual([]);
      });
    });
  }
}

// /science and /plan scroll inside their own full-height pane: the window itself must never
// scroll (an in-flow strip below that pane made a second, 72 px scroll and hid the links below
// the fold). They keep the floating strip, inside the viewport.
test.describe('inner-scroll pages keep the floating strip — 1280x720 non-touch', () => {
  test.use({ viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false });
  for (const path of ['/science', '/science/orbits', '/plan']) {
    test(`${path}: one scroll, and the strip sits inside the viewport`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      const doc = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(doc).toBeLessThanOrEqual(720);
      const f = await box(page.locator('.footer-menu'));
      expect(f.y + f.height).toBeLessThanOrEqual(720);
    });
  }
});
