import { expect, test, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * /science navigation, direction C (UXD-058).
 *   Phone: a topic banner under the nav opens a full-screen topic sheet; the sections are an
 *   underline tab strip with the current one in view.
 *   Desktop (fine pointer, wide): a 64 px icon rail (tooltips, expands on a hover that stays or on
 *   keyboard focus) on the left, an "On this topic" card on the right.
 * The scroll-to-top on a navigation is science-nav-scroll-top.spec.ts's.
 */
const PAGE = '/science/propulsion/tsiolkovsky';
const phoneOnly = () =>
  test.skip(test.info().project.name !== 'mobile-chromium', 'a phone-layout test');
const desktopOnly = () =>
  test.skip(test.info().project.name !== 'desktop-chromium', 'a desktop-layout test');

const scrollTop = (page: Page) =>
  page.locator('.science-root').evaluate((el) => (el as HTMLElement).scrollTop);

test.describe('/science nav, phone', () => {
  test.beforeEach(async ({ page }) => {
    phoneOnly();
    await page.goto(PAGE);
    await waitForHydration(page);
  });

  test('the banner names the topic and opens the topic sheet; × and Escape close it', async ({
    page,
  }) => {
    const banner = page.getByTestId('topic-banner');
    await expect(banner).toBeVisible();
    await expect(banner.locator('.banner-name')).toHaveText(/propulsion/i);
    await expect(banner.locator('.banner-meta')).toContainText(/\d+ sections/i);
    await expect(page.locator('.tab-list')).toBeHidden();

    const chip = page.getByTestId('topics-chip');
    await expect(page.getByTestId('topic-sheet')).toHaveCount(0);
    await chip.click();
    const sheet = page.getByTestId('topic-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('aria-modal', 'true');
    await expect(sheet.locator('.topic-tile')).toHaveCount(16);
    await expect(sheet.locator('.topic-tile.active')).toHaveAttribute('aria-current', 'page');
    await expect(sheet.locator('.topic-tile.active .tile-name')).toHaveText(/propulsion/i);
    // The current topic takes focus on open.
    await expect(sheet.locator('.topic-tile.active')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(chip).toBeFocused();

    await chip.click();
    await page.getByTestId('topic-sheet-close').click();
    await expect(page.getByTestId('topic-sheet')).toHaveCount(0);
  });

  test('focus stays inside the open sheet', async ({ page }) => {
    await page.getByTestId('topics-chip').click();
    const sheet = page.getByTestId('topic-sheet');
    await expect(sheet).toBeVisible();
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('.topic-sheet'))).toBe(
        true,
      );
    }
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.topic-sheet'))).toBe(true);
  });

  test('a tile opens its topic and closes the sheet', async ({ page }) => {
    await page.getByTestId('topics-chip').click();
    await page.locator('.topic-tile[href$="/science/orbits"]').click();
    await expect(page).toHaveURL(/\/science\/orbits\/?$/);
    await expect(page.getByTestId('topic-sheet')).toHaveCount(0);
    await expect(page.getByTestId('topic-banner').locator('.banner-name')).toHaveText(/orbits/i);
  });

  test('the tab strip shows the current section, numbered, in view', async ({ page }) => {
    const strip = page.locator('.section-list');
    const current = strip.locator('.section-row.active');
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(current.locator('.section-num')).toHaveText('02');
    await expect(current).toBeInViewport({ ratio: 0.9 });
    const [s, c] = await Promise.all([strip.boundingBox(), current.boundingBox()]);
    expect(c!.x).toBeGreaterThanOrEqual(s!.x - 1);
    expect(c!.x + c!.width).toBeLessThanOrEqual(s!.x + s!.width + 1);
    // The strip scrolls sideways (the first tab is off its start edge, so 02 was scrolled to).
    expect(await strip.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });

  test('a section tab opens at the top of the page', async ({ page }) => {
    await page.locator('.science-root').evaluate((el) => el.scrollTo(0, 1200));
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(300);
    await page
      .locator('.section-row')
      .nth(2)
      .evaluate((a) => (a as HTMLAnchorElement).click());
    await expect(page).toHaveURL(/\/science\/propulsion\/(?!tsiolkovsky)[^/]+\/?$/);
    await expect.poll(() => scrollTop(page)).toBe(0);
  });

  test('the touch targets are 44 px', async ({ page }) => {
    for (const sel of ['.topics-chip', '.search-button', '.section-row.active']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box!.height, sel).toBeGreaterThanOrEqual(43.5);
      expect(box!.width, sel).toBeGreaterThanOrEqual(43.5);
    }
  });
});

test.describe('/science nav, desktop', () => {
  test.beforeEach(async ({ page }) => {
    desktopOnly();
    await page.goto(PAGE);
    await waitForHydration(page);
  });

  test('the rail is 64 px with icons only; a tooltip names the topic and counts its sections', async ({
    page,
  }) => {
    const rail = page.locator('.rail-left .rail-panel');
    await expect(page.getByTestId('topic-banner')).toBeHidden();
    expect((await rail.boundingBox())!.width).toBeCloseTo(64, 0);
    await expect(page.locator('.rail-left .tab-card')).toHaveCount(16);
    await expect(page.locator('.rail-left .tab-name').first()).toBeHidden();

    const orbits = page.locator('.rail-left .tab-card[href$="/science/orbits"]');
    await orbits.hover();
    const tip = orbits.locator('.tip');
    await expect(tip).toBeVisible();
    await expect(tip.locator('.tip-name')).toHaveText(/orbits/i);
    await expect(tip.locator('.tip-meta')).toContainText(/\d+ sections/i);
  });

  test('resting on the rail expands it to labels, leaving it collapses it', async ({ page }) => {
    const rail = page.locator('.rail-left');
    const panel = rail.locator('.rail-panel');
    await page.locator('.rail-left .tab-card').nth(1).hover();
    await expect(rail).toHaveClass(/open/);
    expect((await panel.boundingBox())!.width).toBeGreaterThan(200);
    await expect(rail.locator('.tab-name').first()).toBeVisible();
    await expect(rail.locator('.tab-card.active .tab-count')).toBeVisible();
    // The page does not move: the content column keeps its place.
    await page.mouse.move(900, 400);
    await expect(rail).not.toHaveClass(/open/);
    expect((await panel.boundingBox())!.width).toBeCloseTo(64, 0);
  });

  test('keyboard focus expands the rail; Escape collapses it', async ({ page }) => {
    const rail = page.locator('.rail-left');
    await page.locator('.rail-left .tab-card.active').focus();
    await page.keyboard.press('ArrowDown');
    await expect(rail).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(rail).not.toHaveClass(/open/);
  });

  test('the "On this topic" card sits right of the article, numbered, current one marked', async ({
    page,
  }) => {
    const card = page.locator('.rail-right');
    const content = page.locator('.content');
    await expect(card.locator('.card-title')).toBeVisible();
    await expect(card.locator('.card-meta')).toContainText(/propulsion/i);
    const [c, a] = await Promise.all([card.boundingBox(), content.boundingBox()]);
    expect(c!.x).toBeGreaterThanOrEqual(a!.x + a!.width - 1);
    await expect(card.locator('.section-num').first()).toHaveText('01');
    const current = card.locator('.section-row.active');
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(current.locator('.section-num')).toHaveText('02');
    await page.locator('.science-root').evaluate((el) => el.scrollTo(0, 900));
    await expect.poll(async () => (await card.boundingBox())!.y).toBeLessThan(120);
  });

  test('a section in the card opens at the top of the page', async ({ page }) => {
    await page.locator('.science-root').evaluate((el) => el.scrollTo(0, 1200));
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(300);
    await page.locator('.rail-right .section-row').nth(3).click();
    await expect(page).toHaveURL(/\/science\/propulsion\/(?!tsiolkovsky)[^/]+\/?$/);
    await expect.poll(() => scrollTop(page)).toBe(0);
  });
});

test.describe('/science nav, RTL (ar)', () => {
  test('the rail is on the right, the card on the left, the numbers stay left-to-right', async ({
    page,
  }) => {
    desktopOnly();
    await page.goto(`/ar${PAGE}`);
    await waitForHydration(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const [rail, card, content] = await Promise.all([
      page.locator('.rail-left .rail-panel').boundingBox(),
      page.locator('.rail-right').boundingBox(),
      page.locator('.content').boundingBox(),
    ]);
    const vw = page.viewportSize()!.width;
    expect(rail!.x + rail!.width / 2).toBeGreaterThan(vw / 2);
    expect(card!.x + card!.width / 2).toBeLessThan(vw / 2);
    expect(card!.x + card!.width).toBeLessThanOrEqual(content!.x + 1);
    const num = page.locator('.rail-right .section-num').first();
    await expect(num).toHaveAttribute('dir', 'ltr');
    await expect(num).toHaveText('01');
  });

  test('the phone banner and strip start at the right edge', async ({ page }) => {
    phoneOnly();
    await page.goto(`/ar${PAGE}`);
    await waitForHydration(page);
    const [glyph, search] = await Promise.all([
      page.locator('.banner-glyph').boundingBox(),
      page.locator('.search-button').boundingBox(),
    ]);
    expect(glyph!.x).toBeGreaterThan(search!.x);
    await expect(page.locator('.section-row.active')).toBeInViewport({ ratio: 0.9 });
  });
});

test.describe('/science nav, long names', () => {
  for (const lang of ['de', 'ru']) {
    test(`${lang}: the sheet tiles and banner stay inside the screen`, async ({ page }) => {
      phoneOnly();
      await page.goto(`/${lang}/science/mission-phases`);
      await waitForHydration(page);
      await page.getByTestId('topics-chip').click();
      const vw = page.viewportSize()!.width;
      for (const tile of await page.locator('.topic-tile').all()) {
        const b = await tile.boundingBox();
        expect(b!.x).toBeGreaterThanOrEqual(0);
        expect(b!.x + b!.width).toBeLessThanOrEqual(vw + 0.5);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    });
  }
});

test.describe('/science nav, accessibility', () => {
  test('phone: the banner is a labelled landmark, the sheet a modal dialog with a name', async ({
    page,
  }) => {
    phoneOnly();
    await page.goto(PAGE);
    await waitForHydration(page);
    const nav = page.getByRole('complementary', { name: 'Encyclopedia tabs' });
    const chip = nav.getByRole('button', { name: 'Topics' });
    await expect(chip).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(chip).toHaveAttribute('aria-expanded', 'false');
    await expect(nav.getByRole('button', { name: /^Search the encyclopedia/ })).toBeVisible();
    // The hidden rail list is not in the accessibility tree on a phone.
    await expect(nav.getByRole('link')).toHaveCount(0);

    await chip.click();
    await expect(chip).toHaveAttribute('aria-expanded', 'true');
    const sheet = page.getByRole('dialog', { name: 'Science topics' });
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('aria-modal', 'true');
    // The page behind is inert while it is open.
    await expect(page.locator('.page')).toHaveAttribute('inert', '');
    await expect(sheet.getByRole('heading', { level: 2, name: 'Science topics' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: /close/i })).toBeVisible();
    await expect(sheet.getByRole('link')).toHaveCount(16);
    const current = sheet.locator('a[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText(/propulsion/i);
    await expect(current).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.page')).not.toHaveAttribute('inert', '');
    await expect(chip).toHaveAttribute('aria-expanded', 'false');
  });

  test('the section list names each link by its title and marks the current one', async ({
    page,
  }) => {
    await page.goto(PAGE);
    await waitForHydration(page);
    const sections = page.getByRole('complementary', { name: 'Sections in this tab' });
    // The 01/02 numbers are decoration: the name is the title alone.
    const current = sections.getByRole('link', {
      name: 'Tsiolkovsky Rocket Equation',
      exact: true,
    });
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(sections.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(sections.getByRole('list')).toHaveCount(1);
    expect(await sections.getByRole('link').count()).toBeGreaterThan(5);
  });

  test('desktop: the rail names every topic, marks the current one; the card follows the article', async ({
    page,
  }) => {
    desktopOnly();
    await page.goto(PAGE);
    await waitForHydration(page);
    const rail = page.getByRole('complementary', { name: 'Encyclopedia tabs' });
    await expect(rail.getByRole('button', { name: /^Search the encyclopedia/ })).toBeVisible();
    const topics = rail.getByRole('list').getByRole('link');
    await expect(topics).toHaveCount(16);
    // Icon-only while collapsed: every link still has a name, the tooltip is not announced.
    for (const l of await topics.all()) {
      expect(((await l.getAttribute('aria-label')) ?? '').length).toBeGreaterThan(0);
    }
    await expect(rail.locator('.tip').first()).toHaveAttribute('aria-hidden', 'true');
    await expect(rail.locator('a[aria-current="page"]')).toHaveAttribute(
      'href',
      /\/science\/propulsion$/,
    );
    // Expanding does not change names or the current marker.
    await rail.locator('.tab-card').nth(1).hover();
    await expect(page.locator('.rail-left')).toHaveClass(/open/);
    await expect(rail.getByRole('link', { name: 'PROPULSION', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // DOM (so tab) order: rail, article, then the section card.
    const order = await page.evaluate(() => {
      const pos = (s: string) => {
        const el = document.querySelector(s)!;
        return Array.from(document.querySelectorAll('*')).indexOf(el);
      };
      return [pos('.rail-left'), pos('.content'), pos('.rail-right')];
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
    await expect(page.getByRole('heading', { level: 2, name: 'On this topic' })).toBeVisible();
  });
});

test.describe('/science nav, audio tour highlight', () => {
  // The vis-viva tour flashes science-tab-orbits at 1 s. On a phone the topics live in the sheet,
  // so the highlight must land on the banner; on desktop on the rail item itself.
  test('the flash on a topic lands on a visible element', async ({ page }) => {
    test.skip(
      !['mobile-chromium', 'desktop-chromium'].includes(test.info().project.name),
      'phone and desktop layouts',
    );
    await page.goto('/science/propulsion');
    await waitForHydration(page);
    await page.locator('button.audio-toggle').click();
    await expect(page.locator('#audio-overlay')).toBeVisible();
    type Hook = {
      state: { loadEpisode: (e: unknown) => void };
      registry: { episodes: unknown[]; byId: (id: string) => unknown };
      setPosition: (n: number) => void;
    };
    await page.waitForFunction(() => {
      const a = (window as unknown as { __orreryAudio?: Hook }).__orreryAudio;
      return !!a && a.registry.episodes.length > 0;
    });
    await page.evaluate(() => {
      const a = (window as unknown as { __orreryAudio: Hook }).__orreryAudio;
      a.state.loadEpisode(a.registry.byId('vis-viva'));
      a.setPosition(1);
    });
    const flashed = page.locator('.audio-stage-flash');
    await expect(flashed).toHaveCount(1, { timeout: 3000 });
    await expect(flashed).toBeVisible();
    const box = (await flashed.boundingBox())!;
    expect(box.width).toBeGreaterThan(20);
    expect(box.height).toBeGreaterThan(20);
    if (test.info().project.name === 'mobile-chromium') {
      await expect(flashed).toHaveAttribute('data-testid', 'topic-banner');
    } else {
      await expect(flashed).toHaveAttribute('data-audio-stage', 'science-tab-orbits');
    }
  });
});
