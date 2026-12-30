# Checking every signature beat: what it took, and what to unify

2026-12-29. The operator asked for every mission with moments (the signature beats of
`src/lib/fly/flight-beats.ts`, ADR-101) to be played and checked on desktop and phone, against how
they looked before. The check was meant to be easy. It needed four techniques, because /fly
has no one way to reach a beat.

## What exists today

| Beat views (count of 109) | Act | How a script can reach it |
| --- | --- | --- |
| flyby (37), milestone (42) | cruise, arrival | `window.__flyJumpToMet(days)` (dev only): cruise only, it sets `simDay` and pauses |
| liftoff (1), separation (1) | ascent | `window.__flyLaunchT(s)`, paused |
| caption (3), craft_beam (1), window_sunrise (1), whole_earth (1) | Earth-orbit coast | `window.__flyCoastDays(days)`, paused; no specs use it |
| landed (9) | descent | `?descent=1` plus `window.__flyDescentT(s)`; landed captions come from `landedBeatEvents`, matched to events by time |
| craft_close (13) | L2 coast (JWST) | coast days from insertion (`coastBeatAt`) |

Existing tools that reach some of them:

- `scripts/record-flights.mjs --iconic` records whole films of the missions with beats (slow, video).
- `tests/e2e/fly-iconic-peakhold.spec.ts` checks the flyby hold on one mission per planet.
- The play bar's pips (`.event-pip`, `data-met-days`) seek through the app's own phase targets
  (`seekPip`) into any act. This was the one path that works for every act.

## What went wrong on the way (the learnings)

1. **A paused seek is not what a viewer sees.** `__flyJumpToMet` to a beat's exact day, paused, showed
   the bare page header with no caption, title or play bar for 20 beats in arrival and orbit tours
   (Dawn at Ceres, Galileo, Cassini, Juno, Rosetta, Vega 1). The 0.9.16 baseline showed the same
   frames. Played into from the start of the beat's window, the same beat shows its caption. A check
   must play into a beat, not land on it.
2. **Each act has its own seek hook, with its own units** (days in the cruise, seconds in the ascent,
   coast days from insertion, seconds from the start of the descent) and its own way to enter the act.
   Nothing maps a beat to "the act and time to seek". The pip click does, but only by the nearest
   event before the beat, and merged pips (`2-5`) carry only their first event's day.
3. **A beat's window has no one definition for scripts.** Milestones use `beatSpan` (spanS),
   flybys `FLYBY_SLOWMO_FROM_DAYS`/`TO_DAYS` from `flyby-shot-schedule.ts` (spanS is 0), coast beats
   `insertMetS`. A script has to know all three to start before the beat.
4. **"As it once was" needs a baseline, and there was none.** No stored storyboard of the beats
   exists, so the comparison needed a second dev server on a detached worktree at the branch point
   (with node_modules linked and the ignored generated data copied in). The visual specs cover
   only a few routes.
5. **The dev server under load drops requests** (`net::ERR_NETWORK_CHANGED`, failed dynamic
   imports): 10 of 79 captures in one run. Retries, or a preview build, are needed for a long run.
6. **The performance toast** ("Frame time averaging ... Drop to minimal?") sits in every
   SwiftShader frame. A check has to dismiss it or ignore its corner.

7. **Harness traps that cost a re-run each:** a pip row lays out late and merges pips as it does,
   so a script must wait until the pip count has settled (and is above 0) before choosing one; a
   descent seek before the descent act has mounted is lost, so enter the act first; a jump to day
   0 restarts the opening; a beat without an event (Apollo 17's whole Earth) has no caption to
   wait for, and waiting lets the film play on past it; an effect that waits on a later stage must
   read that stage's inputs on its first run, or it never runs again.
8. **A production build breaks a dev server running from the same checkout** (2026-12-30):
   `npm run build` recompiles `src/lib/paraglide`, and the running dev server then answers 404 for
   the message modules and fails its route imports, so every beat after that times out. Run the
   storyboard on a preview build (`npx vite preview`), or restart the dev server after a build.

## What to unify (all built: the first two 2026-12-29, the rest 2026-12-30)

Built: the seek hook became the public `?beat=` link (ADR-101 amendment), and `beatWindow()` is
the one window, used by `flybyBeatAt` and the link. On 2026-12-30 (operator's go):

- the storyboard is `scripts/fly/beat-storyboard.ts` (through the `?beat=` link, so it compares
  0.9.17 and later only; a release's frames live in `~/.cache/orrery/storyboards/<tag>/` with one
  zip on its GitHub Release, never in git: operator, 2026-12-30);
- the baseline helper is `scripts/baseline-worktree.mjs` (refuses a different lockfile);
- the toast flag is the comment's own promise, made true: the toast is offered only when the
  tier was not chosen (`offersDemotion`), so a viewer's Settings pick or a `?quality=` link keeps
  it away; the storyboard passes `?quality=low`, the tier a software renderer starts on.

Usage of both scripts: `scripts/README.md`, "Flight films". The original proposals follow.


- **One dev hook for beats:** `window.__flySeekBeat(index, { lead })` that enters the beat's act,
  seeks to the start of its window (the one definition, from `flight-beats.ts`) and plays. Built on
  the same phase targets `seekPip` uses, so it follows the viewer's path.
- **One window function:** `beatWindow(b)` in `flight-beats.ts` returning the act and the start and
  end for every view, used by the page and by scripts, so flybys stop needing the shot-schedule
  constants.
- **One storyboard script:** `scripts/fly/beat-storyboard.mjs` (desktop and Pixel 5, every beat, three
  frames each, errors logged, retries, contact sheets), run against a preview build. Its output for a
  release becomes the baseline for the next, so "as it once was" is a stored set of images, not a second
  server.
- **A baseline helper:** a detached worktree at a ref, dependencies linked, generated data built, a
  server on its own port: the steps above in one command, for any visual comparison.
- **A test flag that silences the performance toast** in automated runs.

## Not covered here

The storyboard compares frames by eye (contact sheets), not by pixel diff; animation differences
between two runs on a loaded machine make a pixel diff noisy. Phone landscape was not captured.

## Plan: visual specs that keep an eye on the beats (proposal, for the operator)

### What the suite can and cannot do today

- e2e runs on `vite preview` of a production build (`playwright.config.ts` webServer). The seek hooks
  (`__flyJumpToMet`, `__flyLaunchT`, `__flyCoastDays`, `__flyDescentT`) are `import.meta.env.DEV`
  only, so no spec can use them. The /fly specs reach a beat by clicking its pip
  (`fly-iconic-peakhold.spec.ts`: `button[aria-label*="MET … days"]`, `dispatchEvent('click')`).
- `visual.spec.ts` keeps 3D canvas frames out on purpose (font, GPU and timing drift; SwiftShader on
  the CI runner), and snapshots only motion-free DOM elements, element-scoped, `maxDiffPixelRatio:
  0.02`, baselines regenerated by the "Regenerate visual snapshots" workflow (75 PNGs, three
  projects). Its only /fly baseline is `fly-mobile-tabs`.
- `fly-iconic-peakhold` checks the hold on 8 flyby beats, desktop only, by DOM state, not pixels.

### Proposal, in three layers

1. **A deep link to a beat, in production:** `/fly?mission=<id>&beat=<n>` enters the beat's act and
   starts the film at the start of its window (the one `beatWindow()` of the section above). Useful to
   viewers (share a moment), and the only way a spec on a production build can reach every beat
   without the dev hooks. It replaces the pip-click path in new specs.
2. **A beat layout spec (`fly-beats-layout.spec.ts`), DOM only, no pixels:** for a set of key beats on
   the three projects, play into the beat and assert, from bounding boxes:
   - the beat's caption is visible and inside the viewport;
   - the caption does not overlap the play bar, the tabs, the start card, the performance toast or a
     button (Apollo 11's touchdown buttons);
   - the JPL credit does not overlap the HUD columns (the desktop overlap found today);
   - the page chrome is in the beat state (`.fly.beat-frame`, HUD hidden) and the site header is not.
   These hold across renderers, so they can gate.
3. **Element screenshots of the beat chrome (`visual.spec.ts` entries):** the caption box at 4 beats
   (one each of milestone, flyby, Earth-orbit caption, landed), element-scoped with the canvas
   masked, same 0.02 tolerance, baselines from the regen workflow. Not the 3D frame.

The full-frame storyboard (every beat, desktop and phone, contact sheets, the next release's image
baseline) stays a script run by eye before a release, not a gate.

### Key beats (12, every view and act)

Voyager 1 Pale Blue Dot (milestone), Voyager 2 Neptune (flyby), Cassini Huygens release (landed in
the cruise), Dawn Ceres (milestone at the end card), Vega 1 balloon (own scene), Vostok 1 (liftoff),
Gemini 8 docking (Earth-orbit caption), Friendship 7 sunrise (window_sunrise), Voskhod 2 (craft_beam),
JWST separation and one craft_close (L2), Apollo 11 touchdown (descent, with its buttons), Apollo 17
(whole_earth).

### Cost

About 40 s a beat on a busy SwiftShader host. 12 beats on three projects are about 36 runs, roughly
20 min of runner time, spread over docker-e2e's 20 shards (already at its 20-job cap: a shard's time
grows, no new job). Locally the spec runs only when /fly or the beats change.

### Decisions for the operator

- The `?beat=` deep link in production (a public URL parameter), or a test-only build flag instead.
- Layer 2 as a gate on all three projects, or desktop and phone portrait only.
- Layer 3 now, or after layer 2 has run green for a release.
- Whether to fix the two layout faults found today (the credit overlap, the touchdown buttons) in
  0.9.17 first, so the new checks start green.

### Decided (operator, 2026-12-29)

- The public `?beat=` deep link: yes.
- The beat layout spec gates on desktop and phone portrait (not phone landscape).
- The caption-box screenshots come after the layout spec has run green for a release.
- Both layout faults are fixed in 0.9.17 first: the desktop JPL credit over a tall left HUD column, and
  Apollo 11's touchdown buttons over the caption's last line (both on 0.9.16 too: same frames on the
  branch-point baseline).
