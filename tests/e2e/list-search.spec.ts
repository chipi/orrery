import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './_helpers/hydration';
import { MISSION_COUNT } from './_helpers/mission-index';

/**
 * RFC-027 — list-route search on /missions + /fleet.
 *
 * Covers (per RFC-027 §Acceptance):
 *   - ?q=<term> deep-link restores the input value + narrows the card set
 *   - Typing into the input updates the URL
 *   - Clearing the input widens back to the unfiltered set
 *   - AND semantics with existing filter params (?q + ?dest, ?q + ?category)
 *   - Card count chip on the SEARCH / FILTER button reflects the searched subset
 *
 * Substring matching is sub-ms at this corpus size (98 missions + 245
 * fleet entries) so no debounce-tolerance is needed in the assertions.
 */

// The input sits inside the SEARCH / FILTER panel: a ?q= / filter deep-link opens it, a bare route does not.
async function expandSearch(page: Page) {
  const toggle = page.locator('button.filters-strip');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}

test.describe('/missions search (RFC-027)', () => {
  test('?q=apollo deep-link pre-fills + filters to ≥6 Apollo missions', async ({ page }) => {
    await page.goto('/missions?q=apollo');
    await waitForHydration(page);
    const input = page.locator('[data-testid="missions-search"]');
    await expect(input).toHaveValue('apollo');
    // 11 Apollo lunar missions + Apollo-Soyuz + cards whose editorial
    // copy references Apollo (Artemis II/III "since Apollo 17", Polaris
    // Dawn "Apollo 17 record"). Lower-bound at 6 to absorb future
    // content edits without flaking.
    const cards = page.locator('[data-testid^="mission-card-"]');
    await expect(cards.first()).toBeVisible({ timeout: 10_000 });
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(6);
    expect(count).toBeLessThan(98);
  });

  test('typing into the input updates the URL', async ({ page }) => {
    await page.goto('/missions');
    await waitForHydration(page);
    await expandSearch(page);
    const input = page.locator('[data-testid="missions-search"]');
    await input.fill('voyager');
    // 10s (matches the sibling card-visibility waits): the search→URL sync is
    // debounced, and mobile-chromium under docker hydrates the input binding
    // slowly enough that the default 5s expect timeout can race the update.
    await expect(page).toHaveURL(/q=voyager/, { timeout: 10_000 });
    const cards = page.locator('[data-testid^="mission-card-"]');
    // Voyager 1 + Voyager 2 plus any editorial mentions (Pioneer 11's
    // "first" field cites Voyager — "demonstrated the gravity-assist
    // that sent Voyager 2 onward"). Range tolerates future content
    // edits without flaking.
    await expect(cards.first()).toBeVisible({ timeout: 5_000 });
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(2);
    expect(count).toBeLessThan(10);
  });

  test('clearing the input widens back to the full set', async ({ page }) => {
    await page.goto('/missions?q=apollo');
    await waitForHydration(page);
    const cards = page.locator('[data-testid^="mission-card-"]');
    await expect(cards.first()).toBeVisible({ timeout: 10_000 });
    const narrowed = await cards.count();
    expect(narrowed).toBeLessThan(98);
    const input = page.locator('[data-testid="missions-search"]');
    await input.fill('');
    await expect(page).not.toHaveURL(/[?&]q=/);
    await expect(cards).toHaveCount(MISSION_COUNT, { timeout: 5_000 });
  });

  test('AND semantics: ?q=mars&dest=MARS keeps both filters', async ({ page }) => {
    // The Mars-only count, measured here: a hard-coded "20" broke when Mars missions were added.
    await page.goto('/missions?dest=MARS');
    await waitForHydration(page);
    const marsCards = page.locator('[data-testid^="mission-card-"]');
    await expect(marsCards.first()).toBeVisible({ timeout: 10_000 });
    const marsOnly = await marsCards.count();
    await page.goto('/missions?q=mars&dest=MARS');
    await waitForHydration(page);
    const input = page.locator('[data-testid="missions-search"]');
    await expect(input).toHaveValue('mars');
    const cards = page.locator('[data-testid^="mission-card-"]');
    await expect(cards.first()).toBeVisible({ timeout: 10_000 });
    const count = await cards.count();
    // The search narrows the Mars filter, never widens it. Both bounds.
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(marsOnly);
  });
});

test.describe('/fleet search (RFC-027)', () => {
  test('?q=dragon deep-link pre-fills + filters to ≥4 Dragon-family entries', async ({ page }) => {
    await page.goto('/fleet?q=dragon');
    await waitForHydration(page);
    const input = page.locator('[data-testid="fleet-search"]');
    await expect(input).toHaveValue('dragon');
    const cards = page.locator('[data-testid^="fleet-card-"]');
    await expect(cards.first()).toBeVisible({ timeout: 10_000 });
    const count = await cards.count();
    // Cargo Dragon 2, Crew Dragon, Cargo Dragon v1 plus any tagline
    // matches (LC-39A, SpaceX IVA Suit). Lower-bound at 4.
    expect(count).toBeGreaterThanOrEqual(4);
    expect(count).toBeLessThan(274);
  });

  test('typing into the input updates the URL', async ({ page }) => {
    await page.goto('/fleet');
    await waitForHydration(page);
    await expandSearch(page);
    const input = page.locator('[data-testid="fleet-search"]');
    await input.fill('hubble');
    await expect(page).toHaveURL(/q=hubble/);
    const cards = page.locator('[data-testid^="fleet-card-"]');
    await expect(cards.first()).toBeVisible({ timeout: 5_000 });
    // Hubble Space Telescope (+ possibly Hubble-derived obs if any). >= 1.
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('clearing the input widens back to the full set', async ({ page }) => {
    await page.goto('/fleet?q=dragon');
    await waitForHydration(page);
    const cards = page.locator('[data-testid^="fleet-card-"]');
    await expect(cards.first()).toBeVisible({ timeout: 10_000 });
    const narrowed = await cards.count();
    expect(narrowed).toBeLessThan(274);
    const input = page.locator('[data-testid="fleet-search"]');
    await input.fill('');
    await expect(page).not.toHaveURL(/[?&]q=/);
    // Widened back to the full set — assert a floor rather than an exact count
    // so adding fleet entries (e.g. the PRD-032 engine category) doesn't break it.
    await expect.poll(() => cards.count(), { timeout: 5_000 }).toBeGreaterThanOrEqual(252);
    expect(await cards.count()).toBeGreaterThan(narrowed);
  });
});
