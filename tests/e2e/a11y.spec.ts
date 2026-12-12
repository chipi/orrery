import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * Accessibility pilot (S7 / ADR-025 tier-1 surface).
 *
 * **Pilot mode — does NOT fail CI on axe violations.** Per the
 * test-coverage gap-closure plan, this slice ships as a diagnostic
 * spec: it logs every violation it finds and asserts only that the
 * axe scanner itself ran. The threshold gate (fail-on-violations)
 * lands behind an ADR-supplement to ADR-025 once we have baseline
 * data and the tier-2 (canvas keyboard nav, screen reader) work is
 * on deck.
 *
 * Covers ADR-025 tier-1 routes that should be honest about a11y:
 *   - `/`          landing (no canvas; pure DOM)
 *   - `/missions`  catalog list (filter chips + cards)
 *   - `/fly`       canvas with HUD chrome (canvas itself is opaque
 *                  to axe; this checks the surrounding HUD)
 *   - `/science`   encyclopedia landing (no canvas; pure DOM + SVG)
 *   - `/library`   outbound link bill (the disclosure surface; ADR-051)
 */

/* v0.7.0 raised the floor to `0 critical violations` on 11 routes; 1.0 raises it
 * to `0 critical or serious` (2026-10-21: the last serious ones, contrast on
 * landing headings, accent links and agency badges, were fixed). */
const GATED_ROUTES: { path: string; label: string; exclude?: string }[] = [
  { path: '/', label: 'landing' },
  { path: '/missions', label: 'mission catalog' },
  { path: '/fly', label: 'fly (HUD chrome only — canvas is opaque to axe)' },
  { path: '/science', label: 'science encyclopedia' },
  { path: '/library', label: 'library / outbound-link disclosure' },
  { path: '/explore', label: 'explore (planet bodies)' },
  { path: '/explore?context=milky-way', label: 'explore level card and welcome hint' },
  { path: '/earth', label: 'earth (orbit bodies)' },
  { path: '/moon', label: 'moon (landing sites)' },
  { path: '/mars', label: 'mars (landing sites)' },
  { path: '/iss', label: 'ISS (modules)' },
  { path: '/tiangong', label: 'Tiangong (modules)' },
  { path: '/mir', label: 'Mir (modules)' },
  // Phase 6 (2026-10-31): every other static route. Surveyed first; the serious
  // findings (muted text below 4.5:1, links told apart by colour only, aria-label on
  // a role-less div, the fixed footer over /fleet cards) were fixed, not excluded.
  { path: '/catalog', label: 'catalog' },
  { path: '/colophon', label: 'colophon' },
  // /credits lists 2,760 photos, each a row of identical markup: scanning all of them
  // took ~60 s locally and timed out on CI (2026-10-31). The first 5 rows per source
  // exercise every rule and style the rest repeat.
  { path: '/credits', label: 'credits', exclude: '.photo-list > .photo:nth-child(n+6)' },
  { path: '/essays', label: 'essays' },
  { path: '/explore/hub', label: 'explore hub' },
  { path: '/fleet', label: 'fleet' },
  { path: '/gallery', label: 'gallery' },
  { path: '/gallery/deep-sky', label: 'deep-sky gallery' },
  { path: '/lab', label: 'lab' },
  { path: '/learn', label: 'learn' },
  { path: '/library/episodes', label: 'library episodes' },
  { path: '/live', label: 'live' },
  { path: '/missions/launches', label: 'launches' },
  { path: '/patches', label: 'patches' },
  { path: '/plan', label: 'plan' },
  { path: '/posters', label: 'posters' },
  { path: '/privacy', label: 'privacy' },
  { path: '/programs', label: 'programs' },
  { path: '/science/reading-list', label: 'reading list' },
  { path: '/science/watch-list', label: 'watch list' },
  { path: '/science/glossary', label: 'glossary' },
  { path: '/sourcing', label: 'sourcing' },
  { path: '/venus', label: 'venus' },
  { path: '/worlds', label: 'worlds' },
  { path: '/stations', label: 'stations' },
  // Dynamic routes and panel states (0.9.4): one representative of each, since every page
  // of a kind renders the same component.
  { path: '/missions?id=apollo11', label: 'mission panel open' },
  { path: '/fleet?id=saturn-v', label: 'fleet panel open' },
  { path: '/programs/apollo', label: 'program page' },
  { path: '/programs/sputnik', label: 'program page, no hardware' },
  { path: '/programs/cassini', label: 'program page, missions and milestones' },
  { path: '/programs/jwst', label: 'program page, milestones only' },
  { path: '/essays/delta-v', label: 'essay page' },
  { path: '/science/orbits/keplerian-orbit', label: 'science section' },
  { path: '/science/history/apollo-11-1969', label: 'science history page' },
  { path: '/c/mission/apollo11', label: 'share card' },
  { path: '/moon?site=lro', label: 'moon orbiter selected' },
  { path: '/venus?site=vega-1', label: 'venus site selected, hero and gallery' },
];

test.describe('a11y gate (ADR-025 — 0 critical or serious violations)', () => {
  for (const { path, label, exclude } of GATED_ROUTES) {
    test(`${label} (${path}) — 0 critical or serious axe violations`, async ({ page }) => {
      // /library carries 678 outbound-link rows; axe scans every rule
      // against every node, so the per-test 30 s playwright budget
      // isn't enough on cold CI Ubuntu runners (35–43 s on the last
      // failing runs). Other routes finish in <5 s and stay on the
      // default.
      if (path === '/library' || path === '/credits') {
        test.setTimeout(90_000);
      }
      await page.goto(path, { waitUntil: 'networkidle' });
      // content-visibility:auto blocks (/library, /credits) are skipped by the
      // renderer until scrolled near, and axe then reads their text against
      // made-up backgrounds: 46 false contrast failures on mobile /library. The
      // property only defers rendering, so making it visible changes no colour.
      await page.addStyleTag({ content: '* { content-visibility: visible !important; }' });

      // Skip rules that don't apply to a single-page-app shell scanned in
      // isolation: `region` requires every block of content under a
      // landmark, which the canvas pages can't satisfy because the canvas
      // itself isn't a landmark.
      // playwright-core typed-Page mismatch — AxeBuilder imports
      // Page from `playwright-core` (whose root hoist can land on
      // 1.61+ via @vitest/browser-playwright transitives), while
      // `@playwright/test` pins 1.60. Both expose the same runtime
      // surface; the 1.61 type adds localStorage/sessionStorage that
      // the 1.60 test Page doesn't carry. `as never` defers the
      // structural check so the test stays version-resilient.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let builder = new AxeBuilder({ page: page as any })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .disableRules(['region']);
      if (exclude) builder = builder.exclude(exclude);
      const results = await builder.analyze();

      // Surface ALL violations to the console for triage visibility.
      if (results.violations.length > 0) {
        console.log(`\n  ⚠️  ${path} — ${results.violations.length} a11y violation(s):`);
        for (const v of results.violations) {
          console.log(
            `      [${v.impact ?? 'unknown'}] ${v.id}: ${v.help} (${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'})`,
          );
        }
      } else {
        console.log(`\n  ✓ ${path} — 0 a11y violations`);
      }

      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(
        blocking,
        `${path} has ${blocking.length} critical/serious a11y violation(s) — see console output above.`,
      ).toHaveLength(0);
    });
  }
});
