import { test, expect, type Page } from '@playwright/test';

/**
 * The arrival act (RFC-044 step 6): a /plan Orbit flight's cruise cuts, at the destination, to the
 * planet-centred act instead of the Sun-centred epilogue; its three shots, the insertion callout
 * with the capture burn /plan priced, and the act ending on the first orbit. `?debug=1` exposes
 * the act's seek (`__flyArrivalU`) on a production build. The geometry and the shot rules are
 * unit-tested (arrival-path, arrival-director); this covers the wiring.
 */

const MARS_ORBIT = '/fly?type=orbit&dep=303&tof=292&debug=1';

async function flyIntoArrival(page: Page): Promise<void> {
  await page.goto(MARS_ORBIT);
  // The wall's first arrival pip jumps to the sphere-of-influence crossing, where the act starts
  // (both projects: the phone has no 90× pill).
  await page
    .getByRole('button', { name: /SOI ENTRY/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
}

const seek = (page: Page, u: number) =>
  page.evaluate(
    (v) => (window as unknown as { __flyArrivalU: (u: number) => void }).__flyArrivalU(v),
    u,
  );

test('a Mars Orbit plan flight arrives in the planet-centred act, not the epilogue', async ({
  page,
}) => {
  await flyIntoArrival(page);
  await expect(page.locator('[data-testid="fly-epilogue-caption"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="arrival-mission"]')).toHaveText(/MARS/i);
  await seek(page, 0.1);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveAttribute('data-shot', 'wide');
});

test("the burn: the close shot, MOI and /plan's 0.77 km/s capture", async ({ page }) => {
  await flyIntoArrival(page);
  await seek(page, 0.52);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveAttribute('data-shot', 'close');
  const callout = page.locator('[data-testid="oi-callout"]');
  await expect(callout).toContainText('MOI');
  await expect(callout).toContainText('0.77');
});

test('the act ends on the first orbit, still in the planet frame', async ({ page }) => {
  await flyIntoArrival(page);
  await seek(page, 0.9);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveAttribute(
    'data-shot',
    'wide-out',
  );
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText('10.8');
});

test('the bar carries an ARRIVAL band: scrubbing into it seeks the act, out of it leaves', async ({
  page,
}) => {
  await flyIntoArrival(page);
  await expect(page.locator('[data-testid="arrival-band"]')).toBeVisible();
  const bar = await page.locator('input.scrub').boundingBox();
  if (!bar) throw new Error('no scrubber');
  await page.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveCount(0);
  await page.mouse.click(bar.x + bar.width * 0.9, bar.y + bar.height / 2);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveAttribute('data-shot', 'close');
});

test('a Jupiter flyby: no burn, the closest approach and the turn, then it leaves (6b)', async ({
  page,
}) => {
  await page.goto('/fly?dest=jupiter&type=flyby&dep=1092&tof=1100&debug=1');
  await page
    .getByRole('button', { name: /SOI ENTRY/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.52);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveAttribute('data-shot', 'close');
  await expect(page.locator('[data-testid="oi-callout"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText('157');
  await seek(page, 0.9);
  await expect(page.locator('[data-testid="arrival-status"]')).toContainText(/DEPARTING/i);
});

test("Europa: Jupiter's frame, then Europa's, with the 5.42 km/s insertion /plan prices (6c)", async ({
  page,
}) => {
  await page.goto('/fly?dest=europa&type=orbit&dep=1092&tof=1000&debug=1');
  await page
    .getByRole('button', { name: /SOI ENTRY/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.2);
  await expect(page.locator('.act-sub')).toContainText(/JUPITER/);
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText(/Europa/);
  await seek(page, 0.71);
  await expect(page.locator('.act-sub')).toContainText(/EUROPA/);
  const callout = page.locator('[data-testid="oi-callout"]');
  await expect(callout).toContainText('EOI');
  await expect(callout).toContainText('5.42');
});

test("a Mars landing ends at the entry interface and flies Curiosity's descent at the trip's speed (6d)", async ({
  page,
}) => {
  await page.goto('/fly?type=landing&dep=303&tof=292&debug=1');
  await page
    .getByRole('button', { name: /SOI ENTRY/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.97);
  await expect(page.locator('[data-testid="arrival-status"]')).toContainText(/ENTRY INTERFACE/i);
  await expect(page.locator('[data-testid="oi-callout"]')).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Play$/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="descent-scene"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('.descent .act-sub')).toContainText('Curiosity');
  await expect(page.locator('.descent .act-dossier')).toContainText('5.64 km/s');
});

test("Phobos: Mars's leg, a rendezvous, then Hayabusa2's touch-and-go at Phobos (6d)", async ({
  page,
}) => {
  await page.goto('/fly?dest=phobos&type=landing&dep=303&tof=307&debug=1');
  await page
    .getByRole('button', { name: /SOI ENTRY/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.97);
  await expect(page.locator('[data-testid="arrival-status"]')).toContainText(/STATION-KEEPING/i);
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText('Hayabusa2');
  await page
    .getByRole('button', { name: /^Play$/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="descent-scene"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('.descent .act-sub')).toContainText('Hayabusa2');
  await expect(page.locator('.descent .act-dossier')).toContainText('Phobos');
});

test('Bennu: the station is where OSIRIS-REx first orbited, 1.5 km up', async ({ page }) => {
  await page.goto('/fly?dest=bennu&type=orbit&dep=1050&tof=280&debug=1');
  await page
    .getByRole('button', { name: /APPROACH at MET/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.97);
  await expect(page.locator('[data-testid="arrival-status"]')).toContainText(/STATION-KEEPING/i);
  const caption = page.locator('[data-testid="fly-beat-caption"]');
  await expect(caption).toContainText('OSIRIS-REx');
  await expect(caption).toContainText('1.5 km');
  await expect(page.locator('[data-testid="arrival-telemetry"]')).toContainText(/1\.5 km/i);
});

test("the Moon: ?type is the flight's (a flyby the free return), a landing Chandrayaan-3's descent", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?dest=moon&type=orbit&dep=9000&tof=4');
  await expect.poll(() => page.evaluate(() => window.__flyMissionId?.())).toBe('plan-moon-ORBIT');
  await page.goto('/fly?dest=moon&type=flyby&dep=9000&tof=4');
  await expect.poll(() => page.evaluate(() => window.__flyMissionId?.())).toBe('plan-moon-FLYBY');
  await expect(page.locator('body')).toContainText(/free-return/i);
  await page.goto('/fly?dest=moon&type=landing&dep=9000&tof=4');
  await expect.poll(() => page.evaluate(() => window.__flyMissionId?.())).toBe('plan-moon-LANDING');
  const play = page.getByRole('button', { name: /^Play$/ }).first();
  if (await play.isVisible().catch(() => false)) await play.click();
  await expect(page.locator('[data-testid="descent-scene"]')).toBeAttached({ timeout: 60_000 });
  await expect(page.locator('.descent .act-sub')).toContainText('Chandrayaan-3');
  await expect(page.locator('.descent .act-dossier')).toContainText('Moon');
});

test("a catalog orbiter: MAVEN's arrival from JPL Horizons' conics, the burn as flown (6e)", async ({
  page,
}) => {
  await page.goto('/fly?mission=maven&debug=1');
  const band = page.locator('[data-testid="arrival-band"]');
  await expect(band).toBeVisible({ timeout: 30_000 });
  const b = await band.boundingBox();
  const bar = await page.locator('input.scrub').boundingBox();
  if (!b || !bar) throw new Error('no band');
  await page.mouse.click(b.x + b.width * 0.6, bar.y + bar.height / 2);
  const act = page.locator('[data-testid="arrival-scene"]');
  await expect(act).toBeAttached({ timeout: 20_000 });
  const dossier = page.locator('.fly-act .act-dossier');
  // Horizons' first orbit, as altitudes (published: about 380 x 44,600 km, 35 h)
  await expect(dossier).toContainText('375 × 44,500 km');
  await expect(dossier).toContainText('1.22 km/s');
  await expect(page.locator('.fly-act .source')).toContainText('JPL Horizons');
});

test('Juno: the arrival band mid-bar; after the first orbit the film flies on (6e, decision 16)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=juno&debug=1');
  const band = page.locator('[data-testid="arrival-band"]');
  await expect(band).toBeVisible({ timeout: 30_000 });
  const b = (await band.boundingBox())!;
  const bar = (await page.locator('input.scrub').boundingBox())!;
  // mid-bar: cruise on both sides
  expect(b.x).toBeGreaterThan(bar.x + bar.width * 0.2);
  expect(b.x + b.width).toBeLessThan(bar.x + bar.width * 0.8);
  // JOI's pip sits inside the band: it opens the act at that moment
  await page
    .getByRole('button', { name: /JUPITER ORBIT INSERTION/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('.fly-act .act-dossier')).toContainText('53.5 d');
  // past the band: the cruise, not the act
  await page.mouse.click(b.x + b.width + bar.width * 0.05, bar.y + bar.height / 2);
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveCount(0, { timeout: 20_000 });
});

test("Mars Express: the orbiter's arrival act, then Beagle 2's descent (6e)", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=mars-express&debug=1');
  const band = page.locator('[data-testid="arrival-band"]');
  await expect(band).toBeVisible({ timeout: 30_000 });
  const b = (await band.boundingBox())!;
  const bar = (await page.locator('input.scrub').boundingBox())!;
  await page.mouse.click(b.x + b.width * 0.5, bar.y + bar.height / 2);
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.97);
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText('Beagle 2');
  await page
    .getByRole('button', { name: /^Play$/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="descent-scene"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('.descent .act-dossier')).toContainText('Mars');
});

test("Galileo: to Io, Io's pass, JOI as flown, then the probe's descent (6e, decision 17)", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=galileo&debug=1');
  const band = page.locator('[data-testid="arrival-band"]');
  await expect(band).toBeVisible({ timeout: 30_000 });
  const b = (await band.boundingBox())!;
  const bar = (await page.locator('input.scrub').boundingBox())!;
  // Scrub into the band's start (on a phone its pips crowd the band: a tap lands on one).
  const u = (b.x - bar.x) / bar.width + 0.01;
  await page.locator('input.scrub').evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, u);
  await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
  await page.waitForFunction(
    () => typeof (window as unknown as { __flyArrivalU?: unknown }).__flyArrivalU === 'function',
  );
  await seek(page, 0.3);
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText('892 km');
  const dossier = page.locator('.fly-act .act-dossier');
  await expect(dossier).toContainText('4.65 km/s');
  await expect(dossier).toContainText('0.63 km/s');
  await seek(page, 0.97);
  await expect(page.locator('[data-testid="fly-beat-caption"]')).toContainText('Galileo Probe');
  await page
    .getByRole('button', { name: /^Play$/ })
    .first()
    .click();
  await expect(page.locator('[data-testid="descent-scene"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('.descent .act-dossier')).toContainText('Jupiter');
});

test("Dawn: two acts flown from Horizons' positions, Vesta mid-film and Ceres at the end (decision 18)", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/fly?mission=dawn&debug=1');
  const bands = page.locator('[data-testid="arrival-band"]');
  await expect(bands).toHaveCount(2, { timeout: 30_000 });
  const bar = (await page.locator('input.scrub').boundingBox())!;
  for (const [k, body, km] of [
    [0, 'Vesta', '16,181 km'],
    [1, 'Ceres', '61,321 km'],
  ] as const) {
    const b = (await bands.nth(k).boundingBox())!;
    await page.locator('input.scrub').evaluate(
      (el, v) => {
        const input = el as HTMLInputElement;
        input.value = String(v);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      },
      (b.x - bar.x) / bar.width + 0.02,
    );
    await expect(page.locator('[data-testid="arrival-scene"]')).toBeAttached({ timeout: 20_000 });
    const dossier = page.locator('.fly-act .act-dossier');
    await expect(dossier).toContainText(body);
    await expect(dossier).toContainText(km);
    await expect(page.locator('.fly-act .source')).toContainText('as flown');
  }
});

test("Juno after its act: the planet-centred tour from JPL Horizons, the cruise's markers gone (6g)", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(90_000);
  const tour = page.waitForResponse((r) => r.url().includes('fly-tours/juno.json') && r.ok());
  await page.goto('/fly?mission=juno&debug=1');
  await tour;
  const band = page.locator('[data-testid="arrival-band"]');
  await expect(band).toBeVisible({ timeout: 30_000 });
  const b = (await band.boundingBox())!;
  const bar = (await page.locator('input.scrub').boundingBox())!;
  // past the band: the tour, years into the orbit
  await page.locator('input.scrub').evaluate(
    (el, v) => {
      const input = el as HTMLInputElement;
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    (b.x + b.width - bar.x) / bar.width + 0.15,
  );
  await expect(page.locator('[data-testid="arrival-scene"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="fd-phase-markers-overlay"]')).toHaveCount(0);
  // the HUD says so: IN ORBIT, and on desktop the orbit it is on
  await expect(page.getByText('IN ORBIT', { exact: true }).first()).toBeVisible();
  if (!isMobile) await expect(page.locator('[data-testid="tour-orbit"]')).toContainText(' of ');
});
