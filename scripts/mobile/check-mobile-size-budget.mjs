#!/usr/bin/env node
/**
 * Mobile on-device size budget (ADR-079 D4 · Layer 1 of the mobile test
 * strategy, docs/guides/mobile-testing.md).
 *
 * Locks in the stream-heavy prune (ADR-078/-079): if the Capacitor build/
 * exceeds BUDGET_MB, a leak has crept back — a non-en locale HTML tree, the
 * images/audio buckets, or the 4K planet textures reappearing off their gate.
 * Fails the build so the regression surfaces here, not on a device or in a
 * bloated OTA download.
 *
 * Runs LAST in `build:mobile`, after prune + downscale. NO-OP unless MOBILE=1,
 * so the browser build (which legitimately ships everything) is never gated.
 *
 * Headroom: cumulative real-data growth (the /science + /programs + essays waves,
 * and the /explore v2 "Known Universe" catalogues — ~4 MB of minified HYG star
 * shells + exoplanet/deep-sky/black-hole/local-group JSON) took the pruned build
 * to ~67 MB. Budget raised 65 → 68 MB to fit that (a data floor, not a leak).
 *
 * v0.8.1 re-baseline 68 → 70 MB (again a data floor, not a leak): the physics-
 * audit porkchop-grid recompute (B1/S1/S2 rewrote every grid's bytes; the /plan
 * set is now ~3.6 MB) plus the 14-locale quality sweep (native-script CJK /
 * Arabic / Devanagari strings are multi-byte, so the repaired locales grew the
 * i18n bundles) took the pruned build 67 → 69 MB. Both are legitimate content.
 * Still trips on a structural re-leak (a ~20 MB 4K-texture bucket → ~87 MB ≫ 70)
 * and stays well under the iOS 200 MB cellular-OTA cap. Headroom is again thin
 * (~1 MB); re-baseline (or re-prune the outer star shells for mobile) if it trips.
 *
 * v0.9.0 re-baseline 70 → 73 MB (a data floor, not a leak): the v0.9 checkpoint
 * (S1–S3 Physics Lab — /lab route, formula registry, flight maps — plus 6 new
 * /science articles with hand-drawn diagram webps ×14 locales) took the pruned
 * build to 71.8 MB. All buckets individually sane (data 28.7 · textures 16.8 ·
 * _app 8.6 · science 6.3 · diagrams 4.8). ~1.2 MB headroom remains.
 *
 * 2026-09-10 re-baseline 73 → 75 MB (a data floor, not a leak): FB1b shipped
 * the 25 operator-approved lab goal illustrations (~2.4 MB of 1600px webp),
 * taking the pruned build to 72.9 MB — 0.1 MB under the old cap. Operator
 * raised to 75; ~2.1 MB headroom. Still far under the iOS 200 MB
 * cellular-OTA cap; a structural re-leak (a ~20 MB texture bucket) still trips.
 *
 * 2026-10-21 re-baseline 75 → 77 MB (a data floor, not a leak): the v1.0 image
 * pass — corrected credits for ~130 photos, ~1,400 rewritten alt texts, the
 * translated Artemis II–V galleries and the Artemis IV/V flight data — added
 * 0.37 MB to static/data and took the pruned build to 75.4 MB (data 32.7 ·
 * textures 14.4 · _app 10.4 · science 6.5 · diagrams 4.7). Operator chose the
 * re-baseline over cutting credits or alt text from the offline bundle.
 *
 * 2026-11-16 re-baseline 77 → 80 MB (a data floor, not a leak): the 0.9.9 arc
 * (13 missions, their galleries, deep-sky and galaxy pages) added 2.4 MB to
 * static/data, mostly image alt text in 14 locales (+0.81), link provenance
 * (+0.54), image provenance (+0.34) and universe (+0.22), and took the pruned
 * build to 77.6 MB (data 35.1 · textures 13.6 · _app 10.4 · science 7.1 ·
 * diagrams 4.9); no locale tree or texture bucket leaked. The same rule as the
 * route budgets that day (operator 2026-11-16: raise to measured).
 *
 * 2026-12-05 re-baseline 80 → 86 MB (a data floor, not a leak; operator go): the 0.9.12 arc
 * (JPL Horizons /fly paths, 22 missions, the station pages) took the pruned build to 83.7 MB
 * (data 39.7 · textures 13.6 · _app 11.6 · science 7.3 · diagrams 4.9): fly-trajectories/ is new
 * (2.85 MB), en-US alt text +1.3 and image provenance +0.3; no locale tree or texture bucket
 * leaked. ~2.3 MB headroom; still far under the iOS 200 MB cellular-OTA cap.
 *
 * 2026-12-08 re-baseline 86 → 88 MB (operator go): the 0.9.13 /science nav took the pruned build to
 * 89.8 MB (science 7.3 → 12.4, _app 11.6 → 12.2): its topic rail inlined ~20 KB of glyph SVG on
 * each of the ~194 prerendered pages. The glyphs now draw after hydration (science/+layout.svelte),
 * ~14.6 KB a page less, ~2.8 MB; the rest is the nav's markup and the Lab's 14-locale text.
 *
 * 2026-12-16 re-baseline 88 → 90 MB (operator go: "Yes!"): CI measured 88.0 MB on d916084eaf4, the
 * 0.9.14 CAPCOM wall's local maps and the ADR-107 event text (1,579 newly translated fields).
 *
 * 2026-12-23 re-baseline 90 → 92 MB (operator go: "Stream loops + 92 MB"): CI measured 91.4 MB on
 * fb0fe2dc299 and 94.7 on 52615dd4662. RFC-044's per-type /plan grids (+2.2 MB, three grids a
 * file) stay on-device so /plan works offline; RFC-045's 16 loop grids (3.4 MB) stream instead.
 */
import { statSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const BUILD = path.resolve(process.cwd(), 'build');
const BUDGET_MB = 92;

if (process.env.MOBILE !== '1') {
  console.log('[size-budget] MOBILE != 1 — skipping (browser build is not budgeted).');
  process.exit(0);
}

if (!existsSync(BUILD)) {
  console.error(`[size-budget] no build/ at ${BUILD} — run the build first.`);
  process.exit(1);
}

function sizeOf(dir) {
  let total = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    total += e.isDirectory() ? sizeOf(full) : statSync(full).size;
  }
  return total;
}

const bytes = sizeOf(BUILD);
const mb = bytes / 1024 / 1024;
const budgetBytes = BUDGET_MB * 1024 * 1024;

if (bytes > budgetBytes) {
  // Surface the biggest buckets so the leak is obvious at a glance.
  const buckets = readdirSync(BUILD, { withFileTypes: true })
    .map((e) => {
      const full = path.join(BUILD, e.name);
      return { name: e.name, mb: (e.isDirectory() ? sizeOf(full) : statSync(full).size) / 1048576 };
    })
    .sort((a, b) => b.mb - a.mb)
    .slice(0, 8);
  console.error(
    `[size-budget] ✗ mobile build/ is ${mb.toFixed(1)} MB — over the ${BUDGET_MB} MB budget.\n` +
      `  A pruned bucket likely leaked back. Largest:\n` +
      buckets.map((b) => `    ${b.mb.toFixed(1).padStart(6)} MB  ${b.name}`).join('\n'),
  );
  process.exit(1);
}

console.log(`[size-budget] ✓ mobile build/ is ${mb.toFixed(1)} MB (budget ${BUDGET_MB} MB).`);
