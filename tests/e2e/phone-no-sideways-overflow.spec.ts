import { expect, test } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';

/**
 * 0.9.13 mobile feedback item 5 (the route audit): at 360 px no text page has an element past the
 * screen's right edge, outside a scroller made for it. The page's own scrollWidth hides this when
 * the body clips sideways (the /credits Blue Origin entries ran 74 px past the edge with
 * scrollWidth at 360), so every visible element is measured.
 */
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

const ROUTES = [
  '/credits',
  '/library',
  '/library/episodes',
  '/colophon',
  '/sourcing',
  '/privacy',
  '/learn',
  '/patches',
  '/posters',
  '/programs',
  '/fleet',
  '/missions',
  '/missions/launches',
  '/gallery',
  '/gallery/deep-sky',
];

for (const route of ROUTES) {
  test(`${route}: nothing runs past the right edge at 360 px`, async ({ page }) => {
    await page.goto(route);
    await waitForHydration(page);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    const past = await page.evaluate(() => {
      const vw = window.innerWidth;
      const scrolls = (el: Element) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
        }
        return false;
      };
      const out: string[] = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || r.right <= vw + 1) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed')
          continue;
        if (el.closest('.sr-only, [aria-hidden="true"], [inert]') || scrolls(el)) continue;
        out.push(
          `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} ${Math.round(r.right)}`,
        );
        if (out.length >= 5) break;
      }
      return out;
    });
    expect(past, `past 360 px: ${past.join(' | ')}`).toEqual([]);
  });
}

/**
 * 0.9.13 route audit: /credits rows used to wrap with a "·" at the start or end of a line (the
 * separators were spans or text inside a wrapping flex row). Separators are now drawn by the item
 * after them and a dot inside one string is glued to both neighbours.
 */
test('/credits: a wrapped line never starts or ends with a "·"', async ({ page }) => {
  await page.goto('/credits');
  await waitForHydration(page);
  await page.waitForLoadState('networkidle');
  const r = await page.evaluate(() => {
    const literal: string[] = [];
    const w = document.createTreeWalker(
      document.querySelector('section.credits')!,
      NodeFilter.SHOW_TEXT,
    );
    const rect = (n: Text, i: number) => {
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      return range.getClientRects()[0];
    };
    while (w.nextNode()) {
      const n = w.currentNode as Text;
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i++) {
        if (t[i] !== '·') continue;
        const d = rect(n, i);
        if (!d || d.width === 0) continue;
        let j = i - 1;
        while (j >= 0 && /\s/.test(t[j])) j--;
        let k = i + 1;
        while (k < t.length && /\s/.test(t[k])) k++;
        const before = j >= 0 ? rect(n, j) : null;
        const after = k < t.length ? rect(n, k) : null;
        if (
          (before && Math.abs(before.top - d.top) > 4) ||
          (after && Math.abs(after.top - d.top) > 4)
        )
          literal.push(t.trim().slice(0, 50));
      }
    }
    // Drawn separators: an item after one either starts its row (the dot is clipped at the row's
    // left edge) or has the item before it on the same line; no separator leads or ends a row.
    const drawn: string[] = [];
    let rows = 0;
    for (const row of document.querySelectorAll('.dots')) {
      const kids = [...row.children];
      if (kids.length > 1) rows++;
      if (kids[0]?.classList.contains('sep') || kids.at(-1)?.classList.contains('sep'))
        drawn.push('sep at an end of ' + row.className);
      if (getComputedStyle(row).overflowX !== 'clip') drawn.push('row does not clip');
      const rowLeft = row.getBoundingClientRect().left;
      kids.forEach((el, i) => {
        if (!el.classList.contains('sep') || !kids[i + 1] || !kids[i - 1]) return;
        const next = kids[i + 1].getBoundingClientRect();
        const prev = kids[i - 1].getBoundingClientRect();
        const startsRow = next.left - rowLeft < 1;
        const sameLine = Math.abs(next.top - prev.top) < 4 && next.left >= prev.right;
        if (!startsRow && !sameLine) drawn.push('dot between lines in ' + row.className);
      });
    }
    return { literal, drawn, rows };
  });
  expect(r.rows).toBeGreaterThan(50);
  expect(r.literal, `literal dots at a line end: ${r.literal.join(' | ')}`).toEqual([]);
  expect(r.drawn, r.drawn.join(' | ')).toEqual([]);
});

/**
 * 0.9.13 route audit, lab and science: rows wrapped intentionally and tap areas of 44 px on touch.
 * A control's tap size is its own box or, where it keeps its look and gets the area from a
 * ::before / ::after strip, that strip.
 */
const TAP_FN = `(e) => {
  const b = e.getBoundingClientRect();
  let w = b.width, h = b.height;
  for (const ps of ['::before', '::after']) {
    const cs = getComputedStyle(e, ps);
    if (cs.content !== 'none' && cs.position === 'absolute') {
      w = Math.max(w, parseFloat(cs.width) || 0);
      h = Math.max(h, parseFloat(cs.height) || 0);
    }
  }
  return { w, h };
}`;

type Rows = { rows: number; flush: boolean };

for (const [label, prefix] of [
  ['en', ''],
  ['de', '/de'],
] as const) {
  test(`/lab (${label}): the add-cell and tool rows are neat and every control has a 44 px tap area`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/lab`);
    await waitForHydration(page);
    await expect(page.locator('.nb__add')).toBeVisible({ timeout: 30_000 });
    const r = await page.evaluate((tapSrc) => {
      const tap = new Function(`return ${tapSrc}`)() as (e: Element) => { w: number; h: number };
      const rowsOf = (box: Element, sel: string): Rows => {
        const kids = [...box.querySelectorAll(sel)].filter(
          (k) => k.getBoundingClientRect().width > 2,
        );
        const lines = new Map<number, Element[]>();
        for (const k of kids) {
          const y = Math.round(k.getBoundingClientRect().top);
          lines.set(y, [...(lines.get(y) ?? []), k]);
        }
        const bb = box.getBoundingClientRect();
        const flush = [...lines.values()].every((l) => {
          const first = l[0].getBoundingClientRect();
          const last = l[l.length - 1].getBoundingClientRect();
          return Math.abs(first.left - bb.left) < 1.5 && Math.abs(last.right - bb.right) < 1.5;
        });
        return { rows: lines.size, flush };
      };
      const small = (sel: string) =>
        [...document.querySelectorAll(sel)]
          .map((e) => ({ n: sel, ...tap(e) }))
          .filter((t) => t.h < 43.5 || t.w < 43.5)
          .map((t) => `${t.n} ${Math.round(t.w)}x${Math.round(t.h)}`);
      const learn = [...document.querySelectorAll('footer.card__learn')].map((f) => {
        const label = f.querySelector('.card__learn-label')!.getBoundingClientRect();
        const tops = [...f.querySelectorAll('a')].map((a) => a.getBoundingClientRect().top);
        return {
          labelFirst: tops.every((t) => t >= label.bottom - 1),
          ownLines: new Set(tops.map(Math.round)).size === tops.length,
          flushLeft: [...f.querySelectorAll('a')].every(
            (a) => Math.abs(a.getBoundingClientRect().left - label.left) < 1.5,
          ),
        };
      });
      return {
        add: rowsOf(document.querySelector('.nb__add')!, '.nb__add-select, .nb__add-btn'),
        tools: rowsOf(document.querySelector('.nb__tools')!, '.nb__tool'),
        learn,
        small: [
          ...small('.lab__view-btn'),
          ...small('.nb__act'),
          ...small('.nb__tool'),
          ...small('.nb__add-btn'),
          ...small('footer.card__learn a'),
        ],
      };
    }, TAP_FN);
    expect(r.add.rows, '.nb__add rows').toBeLessThanOrEqual(2);
    expect(r.add.flush, '.nb__add rows run edge to edge').toBe(true);
    expect(r.tools.rows, '.nb__tools rows').toBeLessThanOrEqual(2);
    expect(r.tools.flush, '.nb__tools rows run edge to edge').toBe(true);
    if (label === 'en') expect(r.tools.rows).toBe(1);
    expect(r.learn.length).toBeGreaterThan(5);
    for (const l of r.learn)
      expect(l).toEqual({ labelFirst: true, ownLines: true, flushLeft: true });
    expect(r.small, `under 44 px: ${r.small.join(' | ')}`).toEqual([]);
  });
}

test('/lab/vis-viva: the Learn more line is a label over a list, each link 44 px tall', async ({
  page,
}) => {
  await page.goto('/lab/vis-viva');
  await waitForHydration(page);
  const r = await page.evaluate((tapSrc) => {
    const tap = new Function(`return ${tapSrc}`)() as (e: Element) => { w: number; h: number };
    const p = document.querySelector('p.learn')!;
    const label = p.querySelector('span')!.getBoundingClientRect();
    const links = [...p.querySelectorAll('a')];
    return {
      n: links.length,
      labelFirst: links.every((a) => a.getBoundingClientRect().top >= label.bottom - 1),
      ownLines:
        new Set(links.map((a) => Math.round(a.getBoundingClientRect().top))).size === links.length,
      minH: Math.min(...links.map((a) => tap(a).h)),
    };
  }, TAP_FN);
  expect(r.n).toBeGreaterThan(1);
  expect(r.labelFirst).toBe(true);
  expect(r.ownLines).toBe(true);
  expect(r.minH).toBeGreaterThanOrEqual(43.5);
});

test('/science: glossary letters and crumb links are 44 px, the banner shows its count and a short title in full', async ({
  page,
}) => {
  await page.goto('/science/glossary');
  await waitForHydration(page);
  const az = await page.evaluate((tapSrc) => {
    const tap = new Function(`return ${tapSrc}`)() as (e: Element) => { w: number; h: number };
    return [...document.querySelectorAll('.az a')]
      .map((a) => tap(a))
      .filter((t) => t.w < 43.5 || t.h < 43.5).length;
  }, TAP_FN);
  expect(az).toBe(0);

  for (const route of ['/science/orbits/vis-viva', '/de/science/orbits/vis-viva']) {
    await page.goto(route);
    await waitForHydration(page);
    const m = await page.evaluate((tapSrc) => {
      const tap = new Function(`return ${tapSrc}`)() as (e: Element) => { w: number; h: number };
      const meta = document.querySelector('.banner-meta') as HTMLElement | null;
      return {
        crumbs: [...document.querySelectorAll('nav.crumb a')].map((a) => tap(a).h),
        // the count is whole: it wraps, never an ellipsis, and nothing is cut at the box's edge
        metaEllipsis: meta ? getComputedStyle(meta).textOverflow : 'none',
        metaCut: meta ? meta.scrollWidth > meta.clientWidth + 1 : false,
      };
    }, TAP_FN);
    expect(m.crumbs.length, route).toBe(2);
    for (const h of m.crumbs) expect(h, `${route} crumb`).toBeGreaterThanOrEqual(43.5);
    expect(m.metaEllipsis, route).not.toBe('ellipsis');
    expect(m.metaCut, route).toBe(false);
  }

  await page.goto('/science/reading-list');
  await waitForHydration(page);
  // READING LIST is one line beside the TOPICS chip, not two squeezed lines
  await expect
    .poll(() =>
      page.evaluate(() => {
        const n = document.querySelector('.banner-name') as HTMLElement;
        return Math.round(
          n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).fontSize),
        );
      }),
    )
    .toBe(1);
});

test('/library/episodes: the route links have a 44 px tap strip that stops short of the transcript button', async ({
  page,
}) => {
  await page.goto('/library/episodes');
  await waitForHydration(page);
  const r = await page.evaluate((tapSrc) => {
    const tap = new Function(`return ${tapSrc}`)() as (e: Element) => { w: number; h: number };
    const links = [...document.querySelectorAll('a.ep-route')];
    let reach = 0;
    let checked = 0;
    for (const a of links) {
      const strip = getComputedStyle(a, '::after');
      const b = a.getBoundingClientRect();
      const stripBottom = b.bottom + (parseFloat(strip.height) - b.height) / 2;
      const read = a.closest('li.ep-card')?.querySelector('.ep-read');
      if (!read) continue;
      checked++;
      if (stripBottom > read.getBoundingClientRect().top + 0.5) reach++;
    }
    return { n: links.length, checked, minH: Math.min(...links.map((a) => tap(a).h)), reach };
  }, TAP_FN);
  expect(r.n).toBeGreaterThan(5);
  expect(r.checked).toBe(r.n);
  expect(r.minH).toBeGreaterThanOrEqual(43.5);
  expect(r.reach, 'strips that reach the transcript button').toBe(0);
});

test('/lab: no card title runs under the focus / remove buttons (en, de)', async ({ page }) => {
  for (const path of ['/lab', '/de/lab']) {
    await page.goto(path);
    await waitForHydration(page);
    await expect(page.locator('.nb__card .card__title').first()).toBeVisible({ timeout: 45_000 });
    const hits = await page.evaluate(() =>
      [...document.querySelectorAll('.nb__card')]
        .map((c) => {
          const t = c.querySelector('.card__title');
          if (!t) return null;
          const r = document.createRange();
          r.selectNodeContents(t);
          const acts = [...c.querySelectorAll('.nb__act')].map((a) => a.getBoundingClientRect());
          const over = [...r.getClientRects()].some((tr) =>
            acts.some(
              (a) =>
                tr.right > a.left && tr.left < a.right && tr.bottom > a.top && tr.top < a.bottom,
            ),
          );
          return over ? t.textContent!.trim() : null;
        })
        .filter(Boolean),
    );
    expect(hits, path).toEqual([]);
  }
});
