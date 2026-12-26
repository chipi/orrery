# 0.9.12 handover (end of session 2026-11-29, read this first)

Release 0.9.12, branch `tech-debt/0.9.12`, worktree `/work/orrery/worktrees/0.9.5`. Nothing is pushed
(checkpoint commits only). Tracker: https://claude.ai/artifact/26wPfumc7Xij97DesRTzzt (version 2;
local copy `ref/orrery-0912-tracker.html`; republish by publishing that file path, passing `url`
from a new session). The old tracker `WDCEGjp1URUgGkotBNmU8V` is retired (shared from another org,
not writable from here). Plan and order: `docs/wip/2026-11-21-0.9.12-plan.md` (section "Order").

## Done this session (commits, newest last)

- `5a9e03d49d7` W12 drag chutes (Shuttle from STS-49 on: STS-71, STS-93; Buran measured from the
  1K1 film), Yubileyniy runway marks and sky colours measured. Also fixed a stray argument in
  `launch-profile-registry.test.ts` that `c5f7d6a3a16` left (typecheck was red).
- `36117d5e3b0` Baikonur Site 110 launch-site card (14 locales, 3 images, Tier-2 tiles, sidecar,
  pad/rocket mapping, curation link of the 1988 launch to buran-1k1; 6 launch records changed by an
  offline re-resolve, 0 others). Science review applied (3 July 1969 N1: about 200 m up, back on the
  pad at about 23 s). All 458 cards re-rendered. Gates: check 0 errors, validate-data 0, coverage
  614 files passed, build 0, e2e fly-winged + earth-tier-ladder both projects 120 passed.
- `a373cd2b413` route lastmod /fleet/baikonur-110.
- `0ba306f6a47` Web Vitals through Umami's own tracker (`data-performance="true"` in
  `initAnalytics`; Umami 3.3.1 writes `website_event` rows with `event_type = 5` and
  lcp/inp/cls/fcp/ttfb; its bounce and visit-time queries skip type 5). No new dependency (the
  `web-vitals` package was tried and removed). Privacy page line `privacy_collect_performance` in
  14 locales. `docs/guides/analytics-consuming-events.md` documents it. Verified on the dev Umami
  (read-only SQL): page kept open and page left after 4 s both wrote type-5 rows. Gates: check 0,
  validate-data 0, analytics tests 59 passed. NOT run for it: build, e2e (the release gates will).
- `53ca17b158d` route lastmod /privacy.

## Operator decisions this session

- Web Vitals: use Umami's own version, remove everything custom (done).
- Analytics goal: pages clicked through is the measure; time on a single page does not matter
  ("not going forward is the same as 0"). Most single-page visits are bots; a bot audit is later,
  not now. Do not add finer engaged marks.
- Tracker: a new copy (done); the cut-line stands: groups 1-5 in 0.9.12; A11Y, D9, W7, W4 are 0.9.13.

## Next (0.9.12, in plan order)

1. **W8 cinematic match.** Not started. The operator said "no" to my first step (a sonnet survey of
   existing /fly shots against the references; stopped before it reported). Ask the operator how
   they want W8 started before doing anything. References: `docs/wip/2026-11-25-cinematic-references.md`.
2. ~~C7 leftover: page headings~~ done 2026-11-29 (see the plan). The operator chose to skip W8
   for now (2026-11-29); next is W14's open details.
3. W14 open details: coast scrubber band linear in days; ~~Roman side-booster cutoff~~ (done
   2026-11-29, `65b2ec711b5`); ~~black dashes on the Earth~~ (done, `b60b47f7a57`: the cloud
   deck lost the depth test to the Earth; polygon offset on the Earth). Operator-reported
   stutter in orbit on every flight: fixed `47d6a44675a` (frame runner timed by
   performance.now() inside its callback; now the loop's vsync dt). Coast scrubber band: done
   (`157d10fbcf0`). W14's open details are all closed; next is F12 or release prep.
   Note: this worktree's node_modules was reinstalled 2026-11-29 12:05 without native builds;
   `npm rebuild canvas gdal-async` (operator's go) fixed 106 unit-test failures.
4. F12 /explore look pass: built 2026-11-29 (steps 1-3, cinematic batches 1-2, two HUD fixes;
   see the plan's F12 row). Closed on the operator's look the same day.
5. Release prep last: full e2e desktop + mobile + landscape, preflight with coverage, PR, then the
   operator's go for merge, deploy, tag, IndexNow. After the deploy, tell the homelab session
   (Web Vitals data starts then; it asked to be told).

## Open questions for the operator

- A Polyus page (Energia's other flight, 1987, Site 250): offered, no answer.
- F8: their look at the adaptive clock.
- C4, R2, C6, L60, A2, A4: see the tracker's Waiting section.

## Facts worth keeping

- Umami 3.3.1 on the mini, pinned by digest in homelab `infra/umami/docker-compose.yml:29`;
  Orrery pins `script.js` by SRI, so a digest bump needs a new `UMAMI_SCRIPT_INTEGRITY`.
- Umami 3.x visit duration counts page views only; custom events (incl. `engaged`) do not lengthen
  a visit. Bounce = one page view and no custom event.
- Read-only Umami SQL from the workstation: `ssh -i ~/.ssh/homelab_mini -o IdentitiesOnly=yes
  markodragoljevic@homelab`, then `export PATH=/usr/local/bin:$PATH; docker exec umami-db psql -U
  umami -d umami`. Prod site `4a25d8da…`, dev `90cbabf7…`.
- Playwright tests of anything sent on unload: set the user agent browser-wide
  (`--user-agent=` launch arg); a context override does not cover requests that outlive the page,
  and Umami drops HeadlessChrome sends as bots.
- Still estimated in W12 (say so if asked): the Yubileyniy diamond's size, centre-line dashes,
  threshold stripe count/width, fog; each chute value ±25 %.

## Tools and references from W12

`tools/` (sharp-based measurement scripts: copy to the repo root as `zz-<name>.mjs`, run, delete)
and `ref/` (the buran.ru film and photos, the STS-71 chute photo, the Site 110 Wikipedia source).
