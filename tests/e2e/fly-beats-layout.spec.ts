import { expect, test, type Locator, type Page } from '@playwright/test';
import { FLIGHT_BEATS, type FlightBeat } from '../../src/lib/fly/flight-beats';

/**
 * Twelve key beats (beat-check-learnings.md, operator 2026-12-29), each opened by its public
 * `?beat=` link on the production build: the beat's caption must be on screen with nothing laid
 * over it (play bar, phone tabs, the performance toast, the touchdown buttons), and on desktop
 * the JPL credit must sit clear of the HUD cards. Boxes only: the canvas is not compared.
 * Desktop and phone portrait (operator's choice); phone landscape is not covered.
 */

interface KeyBeat {
  name: string;
  mission: string;
  pick: (b: FlightBeat) => boolean;
  /** A beat without an event has no caption: its clean frame is checked instead. */
  uncaptioned?: true;
}

const KEY_BEATS: KeyBeat[] = [
  { name: 'Pale Blue Dot', mission: 'voyager-1', pick: (b) => !!b.narrowAngleFovDeg },
  { name: 'Neptune', mission: 'voyager-2', pick: (b) => b.event === 'flyby-4' },
  { name: 'Huygens on Titan', mission: 'cassini', pick: (b) => b.view === 'landed' },
  { name: 'Ceres', mission: 'dawn', pick: (b) => b.moon === 'ceres' },
  { name: 'Venus balloon', mission: 'vega-1', pick: (b) => b.sight === 'balloon' },
  { name: 'Vostok 1 liftoff', mission: 'vostok-1', pick: (b) => b.view === 'liftoff' },
  { name: 'first docking', mission: 'gemini8', pick: (b) => b.event === 'first-docking' },
  { name: 'fireflies', mission: 'friendship-7', pick: (b) => b.sight === 'fireflies' },
  { name: 'first spacewalk', mission: 'voskhod-2', pick: (b) => b.view === 'craft_beam' },
  { name: 'Webb separation', mission: 'jwst', pick: (b) => b.view === 'separation' },
  { name: 'Webb unfolding', mission: 'jwst', pick: (b) => b.event === 'phasing-2' },
  { name: 'Apollo 11 touchdown', mission: 'apollo11', pick: (b) => b.view === 'landed' },
  // The second landed beat, hours after touchdown but drawn seconds after it in the descent: its
  // link stood paused before touchdown until 0.9.17's storyboard found it.
  {
    name: "Yutu's roll-off",
    mission: 'change3',
    pick: (b) => b.view === 'landed' && b.event == null,
  },
  {
    name: 'whole Earth',
    mission: 'apollo17',
    pick: (b) => b.view === 'whole_earth',
    uncaptioned: true,
  },
];

// Checked by a hit test: each has clickable children, and an act's full-frame scene (z 200)
// legitimately covers it. The test relies on the caption being `pointer-events: none`.
const OVER_CAPTION = [
  '.scrubber',
  '.fly-mtabs',
  '.perf-toast',
  '[data-testid="descent-landed-actions"]',
];
// A note's card (top of the screen, `pointer-events: none`, so no hit test sees it) stays back
// while a beat is on screen: Gemini 8's docking is a note and a beat, and showed its lines twice.
const NOTE_CARD = '[data-testid="fly-note-caption"] .note-caption';

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function visibleBoxes(page: Page, selector: string): Promise<Box[]> {
  const out: Box[] = [];
  for (const el of await page.locator(selector).all()) {
    if (!(await el.isVisible())) continue;
    const box = await el.boundingBox();
    if (box && box.width > 0 && box.height > 0) out.push(box);
  }
  return out;
}

/** Whether an element matching `selector` is the topmost one at the middle of its overlap with
 *  `box` (the caption has `pointer-events: none`, so the hit test sees what lies over it). */
async function drawnOver(page: Page, selector: string, box: Box): Promise<boolean> {
  return page.evaluate(
    ({ selector, box }) =>
      [...document.querySelectorAll(selector)].some((el) => {
        const r = el.getBoundingClientRect();
        const x0 = Math.max(r.left, box.x);
        const x1 = Math.min(r.right, box.x + box.width);
        const y0 = Math.max(r.top, box.y);
        const y1 = Math.min(r.bottom, box.y + box.height);
        if (x1 <= x0 || y1 <= y0) return false;
        const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
        return !!hit && el.contains(hit);
      }),
    { selector, box },
  );
}

async function shownCaption(page: Page): Promise<Locator> {
  const caption = page.locator('[data-testid$="beat-caption"]:visible').first();
  await expect(caption).toBeVisible({ timeout: 120_000 });
  // A caption fades in: measure it once it has settled.
  await page.waitForTimeout(1000);
  return caption;
}

test.describe('fly beats: layout of the key beats', () => {
  test.describe.configure({ timeout: 180_000 });

  for (const k of KEY_BEATS) {
    test(`${k.mission}: ${k.name}`, async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name === 'mobile-landscape-chromium',
        'desktop and phone portrait only (operator, 2026-12-29)',
      );
      const n = (FLIGHT_BEATS[k.mission] ?? []).findIndex(k.pick);
      expect(n, `${k.name} is a beat of ${k.mission}`).toBeGreaterThanOrEqual(0);

      await page.goto(`/fly?mission=${k.mission}&beat=${n}`);
      if (k.uncaptioned) {
        await expect(page.locator('.fly.beat-frame')).toBeAttached({ timeout: 120_000 });
        for (const sel of ['.perf-toast', NOTE_CARD])
          expect(await visibleBoxes(page, sel), `${sel} over the frame`).toEqual([]);
        return;
      }
      const caption = await shownCaption(page);
      // A beat clears the frame to its picture: the page's (beat-frame) or, at a landing, the
      // descent's own (beat-clean).
      await expect(page.locator('.fly.beat-frame, .descent.beat-clean').first()).toBeAttached();
      const cap = (await caption.boundingBox())!;
      const vp = page.viewportSize()!;
      expect(cap.y, 'caption top on screen').toBeGreaterThanOrEqual(0);
      expect(cap.y + cap.height, 'caption bottom on screen').toBeLessThanOrEqual(vp.height);
      expect(cap.x).toBeGreaterThanOrEqual(0);
      expect(cap.x + cap.width).toBeLessThanOrEqual(vp.width);

      // An element over the caption's box counts only where it is drawn on top: an act's
      // full-frame scene covers the page's tabs and toast beneath it.
      for (const sel of OVER_CAPTION)
        expect(await drawnOver(page, sel, cap), `${sel} over the caption`).toBe(false);
      expect(await visibleBoxes(page, NOTE_CARD), 'a note card beside the beat caption').toEqual(
        [],
      );

      if (testInfo.project.name === 'desktop-chromium') {
        const credit = await visibleBoxes(page, '.fly-source-col');
        const cards = await visibleBoxes(page, '.hud-stack > :not(.fly-source-col)');
        for (const c of credit)
          for (const card of cards) expect(overlaps(c, card), 'credit over a HUD card').toBe(false);
      }
    });
  }
});
