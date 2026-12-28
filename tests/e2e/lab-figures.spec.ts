import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * /lab converted figures (v0.9.13 Phase 1: force-diagram, dv-waterfall, moon-phase on the
 * resolution-independent canvas path). What the screenshots cannot prove: the accessible
 * names and the slider's value attributes, the keyboard handle, one assumptions line per
 * figure (the Card row, or the footer where no Card hosts it), reduced motion (the final
 * frame, no pump), the Ask transcript being read-only, and Arabic mirroring.
 */

// A built site talks to the prod lab-api; the dev server to localhost:8093 (src/lib/lab/ask/config.ts).
const API = process.env.LAB_API_URL ?? 'https://lab-api.orrerylearn.com';

test.describe.configure({ timeout: 90_000 }); // dev-server hydration can take tens of seconds

const forceCard = (page: Page, n = 0): Locator => page.locator('.card:has(.fd-canvas)').nth(n);

async function openLab(page: Page, path = '/lab'): Promise<void> {
  await page.goto(path, { waitUntil: 'load' });
  await expect(page.locator('.card').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('figure.ff canvas').first()).toBeVisible({ timeout: 20_000 });
  // The page is prerendered: the canvas exists before hydration. Wait until a scene has sized it.
  await page.waitForFunction(
    () => {
      const c = document.querySelector<HTMLCanvasElement>('figure.ff canvas');
      return !!c && (c.width !== 300 || c.height !== 150);
    },
    undefined,
    { timeout: 60_000 },
  );
}

test.describe('/lab figures — screen reader', () => {
  test('the force diagram is an image with its values and a slider with value, range and name', async ({
    page,
  }) => {
    await openLab(page);
    const card = forceCard(page);
    await card.scrollIntoViewIfNeeded();
    const img = card.locator('figure.ff [role="img"]');
    // The text alternative states the numbers, not just "a figure".
    await expect(img).toHaveAttribute('aria-label', /Applied force 100 N/);
    await expect(img).toHaveAttribute('aria-label', /Mass 100 kg/);
    await expect(img).toHaveAttribute('aria-label', /Acceleration 1 m\/s²/);

    const slider = card.getByRole('slider');
    await expect(slider).toHaveCount(1);
    await expect(slider).toHaveAccessibleName(/Adjust Applied force/);
    await expect(slider).toHaveAttribute('aria-valuenow', '100');
    await expect(slider).toHaveAttribute('aria-valuemin', '0');
    await expect(slider).toHaveAttribute('aria-valuetext', '100 N');
    expect(Number(await slider.getAttribute('aria-valuemax'))).toBeGreaterThanOrEqual(100);
    await expect(slider).toHaveAttribute('aria-orientation', 'horizontal');
  });

  test('the slider is keyboard operable and writes the Card input', async ({ page }) => {
    await openLab(page);
    const card = forceCard(page);
    await card.scrollIntoViewIfNeeded();
    const slider = card.getByRole('slider');
    const input = card.locator('.card__number').first();
    await expect(input).toHaveValue('100');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(input).toHaveValue('105');
    await expect(slider).toHaveAttribute('aria-valuenow', '105');
    await page.keyboard.press('Shift+ArrowLeft');
    expect(Number(await slider.getAttribute('aria-valuenow'))).toBeLessThan(105);
  });

  test('dv-waterfall and moon-phase are images with their values in the name', async ({ page }) => {
    await openLab(page);
    const dv = page.locator('.card:has(.wf-canvas)').last(); // the reach-orbit verdict
    await dv.scrollIntoViewIfNeeded();
    const dvImg = dv.locator('figure.ff [role="img"]');
    await expect(dvImg).toHaveAttribute('aria-label', /Delta-v capacity \d/);
    await expect(dvImg).toHaveAttribute('aria-label', /Net -?\d/);
    await expect(dv.getByRole('slider')).toHaveCount(0);

    await openLab(page, '/lab?goal=moon-phases');
    const moon = page.locator('.card:has(.mp-canvas)').first();
    await moon.scrollIntoViewIfNeeded();
    await expect(moon.locator('figure.ff [role="img"]')).toHaveAttribute(
      'aria-label',
      /Illuminated \d+%/,
    );
    // its one control is the date slider (step 7: the month under the reader's hand)
    await expect(moon.getByRole('slider')).toHaveCount(1);
    await expect(moon.getByRole('slider', { name: 'Date' })).toHaveCount(1);
  });

  test('the figure carries no live region (the Card announces results once)', async ({ page }) => {
    await openLab(page);
    await expect(page.locator('figure.ff [aria-live]')).toHaveCount(0);
  });
});

test.describe('/lab figures — one assumptions line', () => {
  test('inside a Card the footer drops the assumptions the Card row already shows', async ({
    page,
  }) => {
    await openLab(page);
    const card = forceCard(page);
    await expect(card.locator('.card__assumptions')).toHaveCount(1);
    await expect(card.locator('.ff__assume')).toHaveCount(0);
    // the footer still names the register and module
    await expect(card.locator('.ff__prov')).toContainText('mechanics/dynamics');
  });
});

test.describe('/lab figures — reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('draws the final frame with no figure loop, and a drag still writes the input', async ({
    page,
  }) => {
    // Each animate loop re-arms the same `tick` closure, so distinct callbacks = distinct loops.
    await page.addInitScript(() => {
      const w = window as unknown as { __loops: Map<unknown, number> };
      w.__loops = new Map();
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => {
        w.__loops.set(cb, (w.__loops.get(cb) ?? 0) + 1);
        return raf(cb);
      };
    });
    await openLab(page);
    const card = forceCard(page);
    await card.scrollIntoViewIfNeeded();
    const canvas = card.locator('canvas.fd-canvas');
    await canvas.scrollIntoViewIfNeeded(); // an off-screen canvas is only repainted once it is seen

    const inkAt = (): Promise<number> =>
      canvas.evaluate((c: HTMLCanvasElement) => {
        const px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i + 2] > 150) n += 1; // blue-ish arrow ink
        return n;
      });
    // the final frame is on screen, and it is stable: wait out any size settling, then compare
    const settledInk = async (): Promise<number> => {
      let prev = -1;
      for (let i = 0; i < 12; i += 1) {
        const now = await inkAt();
        if (now === prev) return now;
        prev = now;
        await page.waitForTimeout(400);
      }
      return prev;
    };
    await expect.poll(inkAt, { timeout: 20_000 }).toBeGreaterThan(50);
    expect(await settledInk()).toBeGreaterThan(50);

    const snapshot = (): Promise<[unknown, number][]> =>
      page.evaluate(() => [
        ...(window as unknown as { __loops: Map<unknown, number> }).__loops.entries(),
      ]);
    // ids are per page-callback, so compare by position in insertion order
    const known = (await snapshot()).length;
    const slider = card.getByRole('slider');
    await slider.scrollIntoViewIfNeeded(); // a short landscape viewport may hold only part of the card
    const box = (await slider.boundingBox())!;
    const input = card.locator('.card__number').first();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 80, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect(input).not.toHaveValue('100');
    // The drag's one-shot frame callback may exist; nothing NEW keeps asking for frames after it.
    const settled = (await snapshot()).slice(known).map(([, n]) => n);
    await page.waitForTimeout(700);
    const later = (await snapshot()).slice(known).map(([, n]) => n);
    expect(later).toEqual(settled);
  });
});

test.describe('/lab figures — Ask transcript is read-only', () => {
  test.beforeEach(() => test.slow());
  const stubAuth = async (page: Page): Promise<void> => {
    await page.route(`${API}/authorize**`, (route) => {
      const url = new URL(route.request().url());
      const back = new URL(url.searchParams.get('redirect_uri')!);
      back.searchParams.set('code', 'e2e-code');
      back.searchParams.set('state', url.searchParams.get('state') ?? '');
      back.searchParams.set('iss', API);
      void route.fulfill({ status: 302, headers: { location: back.toString() } });
    });
    await page.route(`${API}/token`, (route) => {
      void route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'stub-access',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'stub-refresh',
          scope: 'physics:ask',
        }),
      });
    });
  };

  const SCENARIO_ASK = JSON.stringify({
    answer: 'A 250 N push on 100 kg gives 2.5 m/s².',
    model: 'orrery-ask',
    requestId: 'e2e-fig',
    toolCalls: [{ tool: 'compose_scenario', args: {}, result: {} }],
    scenario: {
      v: 1,
      cells: [
        { formulaId: 'newton-second-law', inputs: { massKg: 100, forceN: 250 } },
        { formulaId: 'moon-phase', inputs: { dateIso: '2026-08-30' } },
      ],
    },
  });

  // A bare tool call (no scenario): the figure is the only place its assumptions can show.
  const TOOL_ASK = JSON.stringify({
    answer: 'Weight is mass times g.',
    model: 'orrery-ask',
    requestId: 'e2e-fig-2',
    toolCalls: [
      {
        tool: 'weight',
        args: {},
        result: {
          values: { weightN: { value: 981, units: 'N' } },
          status: { ok: true },
          assumptions: ['lab.assume.point-mass'],
          figure: {
            kind: 'force-diagram',
            bodyLabelKey: 'lab.body.payload',
            vectors: [{ labelKey: 'lab.vec.weight', dir: { x: 0, y: -1 }, magN: 981 }],
            massKg: 100,
            accelMs2: 9.81,
            drag: { vectorIndex: 0, inputKey: 'massKg', perUnit: 9.80665 },
            provenance: { fidelity: 'computed', module: 'mechanics/dynamics' },
            assumptions: ['lab.assume.point-mass'],
          },
        },
      },
    ],
  });

  async function askWith(page: Page, body: string): Promise<void> {
    await page.addInitScript(() => localStorage.setItem('orrery.ask', '1'));
    await stubAuth(page);
    await page.route(`${API}/ask`, (route) => {
      void route.fulfill({ status: 200, contentType: 'application/json', body });
    });
    await page.goto('/lab', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: /ask/i }).click();
    await page.locator('.ask__gate .ask__primary').click();
    await page.waitForURL('**/lab', { timeout: 45_000 });
    await page.getByRole('tab', { name: /ask/i }).click();
    await page.locator('.ask__input').fill('figure check');
    await page.locator('.ask__form .ask__primary').click();
    await expect(page.locator('.ask__answer-text')).toBeVisible();
  }

  test('a scenario ladder shows figures with no handle, no slider and one assumptions line', async ({
    page,
  }) => {
    await askWith(page, SCENARIO_ASK);
    const figs = page.locator('.ask-scenario figure.ff');
    await expect(figs).toHaveCount(2);
    await expect(figs.first().locator('canvas')).toBeVisible();
    await expect(page.locator('.ask-scenario [role="slider"]')).toHaveCount(0);
    await expect(page.locator('.ask-scenario .fd-handle')).toHaveCount(0);
    await expect(figs.first()).not.toContainText(/drag the ring/i);
    // the ladder's own row carries the assumptions; the footers do not repeat them
    await expect(page.locator('.ask-scenario .ff__assume')).toHaveCount(0);
    await expect(page.locator('.ask-scenario__assume').first()).toBeVisible();
    await expect(figs.first().locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Applied force 250 N/,
    );
  });

  test('a bare tool result with no assumptions row keeps them in the figure footer', async ({
    page,
  }) => {
    await askWith(page, TOOL_ASK);
    const fig = page.locator('.ask-tool figure.ff');
    await expect(fig).toBeVisible();
    await expect(page.locator('.ask-tool [role="slider"]')).toHaveCount(0);
    await expect(fig.locator('.ff__assume')).toHaveCount(1);
  });
});

test.describe('/lab figures — Arabic (RTL)', () => {
  test('title, readouts and footer mirror; numbers and the plot stay LTR; nothing clips', async ({
    page,
  }) => {
    await openLab(page, '/ar/lab');
    const card = forceCard(page);
    await card.scrollIntoViewIfNeeded();
    const fig = card.locator('figure.ff');
    const dirs = await fig.evaluate((el) => ({
      title: getComputedStyle(el.querySelector('.ff__title')!).direction,
      titleAlign: getComputedStyle(el.querySelector('.ff__title')!).textAlign,
      plot: getComputedStyle(el.querySelector('.ff__plot')!).direction,
      foot: getComputedStyle(el.querySelector('.ff__foot')!).direction,
    }));
    expect(dirs.title).toBe('rtl');
    expect(dirs.foot).toBe('rtl');
    expect(dirs.plot).toBe('ltr');
    // numbers are isolated LTR runs so "100 kg" never reads "kg 100"
    const values = await fig.locator('.ff__readout dd').allTextContents();
    expect(values.length).toBeGreaterThan(0);
    for (const v of values) expect(v).toMatch(/⁦[^⁩]+⁩/);
    // the title sits at the inline start (right edge) of the figure, the focus button at the left
    const f = (await fig.boundingBox())!;
    const t = (await fig.locator('.ff__title').boundingBox())!;
    expect(t.x + t.width).toBeGreaterThan(f.x + f.width - 24);
    const btn = (await card
      .locator('xpath=ancestor::*[contains(@class,"nb__card")]//button')
      .first()
      .boundingBox())!;
    const c = (await card.boundingBox())!;
    expect(btn.x - c.x).toBeLessThan(c.width / 2);
    // nothing in the figure pokes outside it
    const stray = await fig.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [...el.querySelectorAll('*')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          return b.width > 0 && (b.right > r.right + 1 || b.left < r.left - 1);
        })
        .map((e) => e.className);
    });
    expect(stray).toEqual([]);
  });
});

test.describe('/lab cards — Arabic (RTL) equations and readouts', () => {
  test('the equation reads F = ma, not mirrored, and a readout is number then unit', async ({
    page,
  }) => {
    await openLab(page, '/ar/lab');
    const card = forceCard(page);
    await card.scrollIntoViewIfNeeded();
    const order = await card.locator('.card__equation .katex-html').evaluate((el) => {
      const parts = [...el.querySelectorAll('.mord, .mrel')].filter((e) => e.textContent?.trim());
      return parts
        .map((e) => ({ t: e.textContent!.trim(), x: e.getBoundingClientRect().left }))
        .sort((a, b) => a.x - b.x)
        .map((p) => p.t)
        .join('');
    });
    expect(order.startsWith('F=')).toBe(true);
    const value = card.locator('.card__readout-value').first();
    const [v, u] = await value.evaluate((el) => {
      const unit = el.querySelector('.card__readout-unit')!.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return [box.left, unit.left];
    });
    expect(u).toBeGreaterThan(v);
  });
});

test.describe('/lab step 1 fixes (2026-12-07)', () => {
  test('the gravity-assist tour names its four flybys and reports speeds a tour can have', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=plan-a-mission');
    const card = page.locator('.card:has(.as-canvas)').first();
    await card.scrollIntoViewIfNeeded();
    const alt = (await card.locator('figure.ff [role="img"]').getAttribute('aria-label')) ?? '';
    for (const planet of ['Jupiter', 'Saturn', 'Uranus', 'Neptune']) expect(alt).toContain(planet);
    const final = await card
      .locator('.card__readout-row', { hasText: 'after the last flyby' })
      .locator('.card__readout-value')
      .innerText();
    const kms = parseFloat(final);
    // the old "4 × 2 v∞" staircase reported 80 km/s; a real tour ends near 20
    expect(kms).toBeGreaterThan(12);
    expect(kms).toBeLessThan(30);
  });

  test('the porkchop reports launch energy C3 in km²/s²', async ({ page }) => {
    await openLab(page, '/lab?goal=get-to-mars');
    const row = page.locator('.card__readout-row', { hasText: 'C3' }).first();
    await row.scrollIntoViewIfNeeded();
    await expect(row.locator('.card__readout-unit')).toHaveText('km²/s²');
  });
});

test.describe('/lab step 4 porkchop (2026-12-07)', () => {
  test('the 2020 Mars window marks the flown Mars 2020 launch on the date axes', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=get-to-mars');
    await page.locator('#field-porkchop-window').selectOption('2020');
    const fig = page.locator('figure.ff:has(.pc-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Mars 2020: 2020-07-30 → 2021-02-18, C3 14\.5/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('Atlas V Mars 2020');
  });

  test('the 2026 window names its best departure and arrival dates and marks no mission', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=get-to-mars');
    const fig = page.locator('figure.ff:has(.pc-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    const alt = (await fig.locator('[role="img"]').getAttribute('aria-label')) ?? '';
    expect(alt).toMatch(/Leave 2026-\d\d-\d\d\. Arrive 2027-\d\d-\d\d/);
    expect(alt).not.toContain('Mars 2020');
  });
  test('one loop round the Sun (RFC-045): the loop chart, its dates, and /plan with the loops', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=get-to-mars');
    await page.locator('#field-porkchop-loops').selectOption('1');
    const fig = page.locator('figure.ff:has(.pc-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute('aria-label', /Arrive 2028-/);
    await expect(page.locator('a.pc-plan').first()).toHaveAttribute('href', /loops=1/);
  });
});

test.describe('/lab step 5 orbit (2026-12-08)', () => {
  test('the orbit is drawn to scale beside the ISS, Apollo 11, GPS and geostationary, each sourced', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=choose-an-orbit');
    const fig = page.locator('figure.ff:has(.od-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /ISS 370–460 km · .*\. GPS 20,200 km · 12 h · .*\. Geostationary 35,786 km/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('International Space Station');
    await expect(fig.locator('.ff__foot')).toContainText(/inset ×\d+/);
  });

  test('the orbit ring is a slider: an arrow key raises the altitude 5% and writes the field', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=choose-an-orbit');
    const card = page.locator('.card:has(#field-orbit-regime-altitudeKm)').first();
    const input = card.locator('#field-orbit-regime-altitudeKm');
    await input.scrollIntoViewIfNeeded();
    const before = Number(await input.inputValue());
    const handle = card.locator('.od-handle');
    await handle.focus();
    await page.keyboard.press('ArrowUp');
    await expect(input).toHaveValue(String(Math.round(before * 1.05)));
    await expect(handle).toHaveAttribute('aria-valuenow', await input.inputValue());
  });
});

test.describe('/lab step 5 transfer (2026-12-08)', () => {
  test('Earth to Mars: to scale, Mars 44° ahead at departure, and the scrub moves the craft', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=get-to-mars');
    const fig = page.locator('figure.ff:has(.te-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /1 AU → 1\.52 AU, 259 d\. .*Target ahead at departure 44\.3°/,
    );
    const scrub = fig.locator('.te-scrub');
    await scrub.fill('0');
    await expect(fig.locator('.ff__readouts')).toContainText('0 d');
    await scrub.fill('1');
    await expect(fig.locator('.ff__readouts')).toContainText('259 d');
    await expect(fig.locator('.ff__readouts')).toContainText('1.52 AU');
  });
});

test.describe('/lab step 5 cislunar (2026-12-08)', () => {
  test('Earth to the Moon: the Moon moves 70° during the coast (Moon model), Apollo 11 beside it, and the scrub meets the Moon', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=reach-the-moon');
    const fig = page.locator('figure.ff:has(.ci-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /6,578 km → 371,88\d km, 4\.74 d\. .*70°\. Apollo 11 3\.04 d · Δv 3\.18 km\/s/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('Apollo 11 timeline');
    const scrub = fig.locator('.ci-scrub');
    await scrub.fill('0');
    await expect(fig.locator('.ff__readouts')).toContainText('6,578 km');
    await scrub.fill('1');
    await expect(fig.locator('.ff__readouts')).toContainText('4.74 d');
    await expect(fig.locator('.ff__readouts')).toContainText(/371,88\d km/);
    // single-digit km: the kernel converges the Moon distance and the coast time to a few km
    await expect(fig.locator('.ff__readouts')).toContainText(/Distance from Moon \D*\d(\.\d+)? km/);
  });
});

test.describe('/lab step 5 launch window (2026-12-08)', () => {
  test("Earth to Mars: the windows on real dates, Mars 2020's launch period, and the date slider", async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=get-to-mars');
    const fig = page.locator('figure.ff:has(.lw-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Windows Jun 4, 2020, Aug 27, 2022, Oct 24, 2024, Dec 4, 2026, Jan 6, 2029\. Mars 2020 launch period Jul 20, 2020 – Aug 11, 2020/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('Mars 2020 press kit');
    // 2020-07-20 is day 201 of the axis (from 2020-01-01)
    await fig.locator('.lw-scrub').fill('201');
    await expect(fig.locator('.ff__readouts')).toContainText('Jul 20, 2020');
    await expect(fig.locator('.ff__readouts')).toContainText('Aug 27, 2022');
  });
});

test.describe('/lab step 6 ascent strip chart (2026-12-08)', () => {
  test("the climb against time: target orbit, the Δv bill, Apollo 11's insertion, and the T+ slider", async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=reach-orbit');
    const fig = page.locator('figure.ff:has(.as-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Target orbit 200 km, 7\.79 km\/s\. .*Apollo 11: Orbit insertion T\+11:49, 191 km, 7\.79 km\/s/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('Apollo 11 ascent phase');
    await fig.locator('.as-scrub').fill('0');
    await expect(fig.locator('.ff__readouts')).toContainText('0:00');
    await fig.locator('.as-scrub').fill('83');
    await expect(fig.locator('.ff__readouts')).toContainText('1:23');
  });

  test('the guidance figure: the handoff time, the loft peak, and which steers when', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=flying-computer');
    const fig = page.locator('figure.ff:has(.as-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Open→closed handoff T\+2:22\. Loft peak altitude 248 km/,
    );
    await fig.locator('.as-scrub').fill('60');
    await expect(fig.locator('.ff__readouts')).toContainText('Pitch table (open loop)');
    await fig.locator('.as-scrub').fill('400');
    await expect(fig.locator('.ff__readouts')).toContainText('Guidance computer (closed loop)');
  });
});

test.describe('/lab step 7 lit sphere (2026-12-08)', () => {
  test('the Moon on its date: the phase angle, the next full and new Moon, and a date slider that writes the card', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=moon-phases');
    const fig = page.locator('figure.ff:has(.mp-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Illuminated 96%\. Sun–Moon–Earth angle 22°\. Next full Moon Sep 26, 2026\. Next new Moon Sep 11, 2026/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('IAU gazetteer');
    // 13 days back: a waxing crescent
    await fig.locator('.mp-scrub').fill('-13');
    await expect(page.locator('#field-moon-phase-dateIso')).toHaveValue('2026-08-17');
    await expect(fig.locator('.ff__readouts')).toContainText('4.46 d');
  });
});

test.describe('/lab step 7 elongation (2026-12-08)', () => {
  test('Venus where it is on the date (JPL elements): the angle, the side of the Sun, the phase, the next widest swing', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=observe-the-sky');
    const fig = page.locator('figure.ff:has(.el-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Angle from the Sun 44\.9°\. Evening star: east of the Sun\. Illuminated 40%\. Next greatest elongation Jan 3, 2027, 46\.9°/,
    );
    await expect(fig.locator('.ff__foot')).toContainText('JPL elements');
    // 16 days back: the evening swing at its widest, Aug 14
    await fig.locator('.el-scrub').fill('-16');
    await expect(page.locator('#field-planet-elongation-dateIso')).toHaveValue('2026-08-14');
    await expect(fig.locator('.ff__readouts')).toContainText('45.9°');
  });
});

test.describe('/lab step 8 flyby (2026-12-08)', () => {
  test('the gravity assist: the turn from the closest approach, the gain under the 2·v∞ ceiling, a log slider', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=leave-the-solar-system');
    const fig = page.locator('figure.ff:has(.fb-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Turn 148°\. Speed gained around the Sun 11\.4 km\/s\. Ceiling \(a 180° turn\) 12 km\/s\. Closest approach \(planet radii\) 2/,
    );
    await expect(fig.locator('.ff__foot')).toContainText("JPL's GM");
    // the far end of the scale: 100 radii, a gentle turn
    await fig.locator('.fb-scrub').fill('1000');
    await expect(fig.locator('.ff__readouts')).toContainText('100');
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Turn (\d|[1-3]\d)(\.\d)?°/,
    );
  });
});

test.describe('/lab step 8 entry corridor (2026-12-08)', () => {
  test('a lunar return has a ballistic corridor under a degree; Apollo 11 and Artemis I flew with lift; the slider sets the angle', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=land-on-earth');
    const fig = page.locator('figure.ff:has(.ec-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    const img = fig.locator('[role="img"]');
    await expect(img).toHaveAttribute(
      'aria-label',
      // flown through US 1976 air by the kernel (audit C8): the analytic card said none; 0.795° before
      // the Apollo CM's drag area from TN D-5399 (Cd·A 15.0 m², BC 366 kg/m2)
      /Corridor width 0\.773°/,
    );
    await expect(img).toHaveAttribute(
      'aria-label',
      /Skips out < 5\.44°\. Over the g limit > 6\.21°/,
    );
    await fig.locator('.ec-scrub').fill('3');
    await expect(fig.locator('.ff__readouts')).toContainText('3°');
  });

  test('Jupiter: a corridor 6.21° wide', async ({ page }) => {
    await openLab(page, '/lab?goal=probe-jupiter');
    const fig = page.locator('figure.ff:has(.ec-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    // 8.12° with the old unsourced 122 km entry height; cbd071508ca moved Jupiter's interface to
    // the Galileo probe's 450 km above 1 bar (R32), which narrows the corridor; 6.43° before the card's
    // capsule took TN D-5399's drag area
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Corridor width 6\.21°/,
    );
  });
});

test.describe('/lab step 8 entry range (2026-12-08)', () => {
  test('the target, the solved bank and its g; past the band, unreachable', async ({ page }) => {
    await openLab(page, '/lab?goal=entry-computer');
    const fig = page.locator('figure.ff:has(.er-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    const img = fig.locator('[role="img"]');
    await expect(img).toHaveAttribute(
      'aria-label',
      // the Apollo CM's 366 kg/m2 from TN D-5399 (was 310, and 400 before audit C8)
      /Commanded bank 79\.7°\. Peak deceleration 6\.18 g/,
    );
    await expect(img).toHaveAttribute('aria-label', /Reachable 2,462 km–4,343 km/);
    await fig.locator('.er-scrub').fill('4500');
    await expect(img).toHaveAttribute('aria-label', /Unreachable/);
  });
});

test.describe('/lab step 8 entry steering (2026-12-08)', () => {
  test('the corridors with and without lift, and a time scrub through the whole entry', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=entry-computer');
    const fig = page.locator('figure.ff:has(.st-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Lifting corridor width 2\.69°\. Ballistic corridor width 0\.768°\. Peak deceleration 8\.28 g/,
    );
    await expect(fig.locator('.ff__readouts')).toContainText('512 s'); // 366 kg/m2 from TN D-5399 (507 s at 310, 515 s at 400)
    await fig.locator('.st-scrub').fill('80');
    await expect(fig.locator('.ff__readouts')).toContainText('80 s');
  });
});

test.describe('/lab step 8 descent guidance (2026-12-08)', () => {
  test('the landing computer: a soft touchdown, the whole descent on a time scrub', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=landing-computer');
    const fig = page.locator('figure.ff:has(.dg-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Touchdown speed 1 m\/s/,
    );
    await expect(fig.locator('.ff__readouts')).toContainText('71 s');
    await fig.locator('.dg-scrub').fill('20');
    await expect(fig.locator('.ff__readouts')).toContainText('20 s');
  });
});

test.describe('/lab step 8 ground track (2026-12-08)', () => {
  test('three laps on a map, each crossing north farther west; the scrub moves the station', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=catch-the-iss');
    const fig = page.locator('figure.ff:has(.gt-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Lap 2 crosses north at 2\d\.\d° W/,
    );
    await fig.locator('.gt-scrub').fill('23');
    await expect(fig.locator('.ff__readouts')).toContainText('° N');
    await fig.locator('.gt-scrub').fill('70');
    await expect(fig.locator('.ff__readouts')).toContainText('° S');
  });
});

test.describe("/lab escape verdict in the Sun's frame (2026-12-08)", () => {
  test('8.5 km/s from low orbit and one Jupiter flyby: the margin over the escape speed there', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=leave-the-solar-system');
    const card = page.locator('.nb__step').last();
    await card.scrollIntoViewIfNeeded();
    const margin = card
      .locator('.card__readout-row', { hasText: 'Margin' })
      .locator('.card__readout-value');
    expect(parseFloat(await margin.innerText())).toBeCloseTo(11.07, 1);
    await expect(card.locator('figure.ff:has(.as-canvas) [role="img"]')).toHaveAttribute(
      'aria-label',
      /Jupiter/,
    );
  });
});

test.describe('/lab step 4 curves (2026-12-08)', () => {
  test("the rocket equation carries Apollo 11's three burns, on the plot and in the readouts", async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=launch-a-rocket');
    const fig = page.locator('figure.ff:has(.cv-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Apollo 11 TLI 3\.18 km\/s\. Apollo 11 LOI-1 0\.889 km\/s\. Apollo 11 TEI 0\.999 km\/s/,
    );
    await expect(fig).toContainText('Apollo 11 TEI');
    await expect(fig.locator('.ff__foot')).toContainText('Apollo 11 Adventure');
  });

  test('the operating point is a slider: an arrow key moves it along the curve and writes the field', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=reach-orbit');
    const card = page.locator('.card:has(#field-orbital-velocity-altitudeKm)').first();
    const input = card.locator('#field-orbital-velocity-altitudeKm');
    await input.scrollIntoViewIfNeeded();
    const before = Number(await input.inputValue());
    const handle = card.locator('.cv-handle');
    await handle.focus();
    await page.keyboard.press('End');
    await expect(input).not.toHaveValue(String(before));
    await expect(handle).toHaveAttribute('aria-valuenow', await input.inputValue());
  });

  test('thrust below weight is a named, ruled-out band', async ({ page }) => {
    await openLab(page, '/lab?goal=scale-a-rocket');
    const fig = page.locator('.card:has(#field-liftoff-thrust-liftoffTwr) figure.ff');
    await fig.scrollIntoViewIfNeeded();
    await expect(fig.locator('[role="img"]')).toHaveAttribute(
      'aria-label',
      /Thrust below weight: no liftoff/,
    );
  });
});

test.describe('/lab step 3 figures (2026-12-07)', () => {
  test("reach-the-moon's budget draws Apollo 11's burns on the same axis", async ({ page }) => {
    await openLab(page, '/lab?goal=reach-the-moon');
    const fig = page.locator('figure.ff:has(.wf-canvas)').last();
    await fig.scrollIntoViewIfNeeded();
    const alt = (await fig.locator('[role="img"]').getAttribute('aria-label')) ?? '';
    expect(alt).toContain('Apollo 11');
    expect(alt).toContain('Trans-lunar injection 3.18 km/s');
    expect(alt).toMatch(/Margin|Short by/);
    await expect(fig.locator('.ff__foot')).toContainText('Apollo 11 Adventure');
  });

  test('a landing check reads in m/s, not km/s', async ({ page }) => {
    await openLab(page, '/lab?goal=land-on-mars');
    const fig = page.locator('figure.ff:has(.wf-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    const alt = (await fig.locator('[role="img"]').getAttribute('aria-label')) ?? '';
    expect(alt).toMatch(/\d m\/s/);
    expect(alt).not.toContain('km/s');
  });

  test('on the pad, a thrust below the weight is met by a ground reaction', async ({ page }) => {
    await openLab(page, '/lab?goal=launch-a-rocket');
    const input = page.locator('#field-twr-thrustN');
    await input.scrollIntoViewIfNeeded();
    await input.fill('5000000');
    await input.blur();
    const card = page.locator('.card:has(#field-twr-thrustN)');
    await expect(card.locator('figure.ff [role="img"]')).toHaveAttribute(
      'aria-label',
      /Ground reaction 4\.8 MN/, // Earth's g, mu/R_eq^2 = 9.798 (audit C7)
    );
  });
});

test.describe('/lab step 8 fixed bank against closed loop (ADR-104)', () => {
  test('a shallow entry: the fixed bank lands long, the Apollo computer on target', async ({
    page,
  }) => {
    await openLab(page, '/lab?goal=entry-computer');
    const fig = page.locator('figure.ff:has(.el-canvas)').first();
    await fig.scrollIntoViewIfNeeded();
    const img = fig.locator('[role="img"]');
    // the default error, a quarter degree shallow: 4,841 km long against 1.4 km (3,391 and 1.58
    // before TN D-5399's drag area)
    await expect(img).toHaveAttribute('aria-label', /Fixed bank: miss \+4,841 km/);
    await expect(img).toHaveAttribute('aria-label', /Apollo computer: miss \+1\.4 km/);
    // half a degree shallow: the fixed bank skips out
    await fig.locator('.el-scrub').fill('-0.5');
    await expect(img).toHaveAttribute('aria-label', /Fixed bank: miss Skips out/);
  });
});
