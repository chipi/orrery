# /fly heroes: handover (2026-12-03)

For the next session. Branch `tech-debt/0.9.12`, checkpoint commits only, nothing pushed. The plan
for the next five missions is in [plan-four-missions.md](plan-four-missions.md); the method is the
[runbook](../../guides/fly-mission-hero-runbook.md).

## Goal

From 2026-12-04 the operator posts videos, cards and links to the site on social media, after the
work below is deployed. Posts follow the news and anniversaries listed at the end.

## Done this session

| Item | State | Commit |
|---|---|---|
| Legendary-flights heroes (boards 1–9) | built and checked | see `git log` on the branch |
| Point 1: Vostok 1 pit fire, every pit pad | done | `fdb6c89c2e9` |
| Point 3: boards 3 and 4 frame by frame | done | `e3d92d813de`, `7b0928892be` |
| Point 6: Apollo 17 LOI empty frames, black cut into the descent | done | `79472b55f34` |
| Point 7: Apollo 11 touchdown (no flag, caption shows) | checked, no change needed | none |
| Storyboards kept with the runbook | done | `224a44cd18e` |

## Not done before deploy

- `npm run typecheck` and `npm run preflight:coverage` were not run after the last commits.
- e2e was not run (operator's go needed).
- One unit test (`lineup-catalog.test.ts`) failed once on a stale cache and passed 10/10 with
  `--fsModuleCache=false`.

## Found, not on the boards (needs the operator's yes)

- **Launch-to-coast cut shows one empty frame.** `79472b55f34` stopped act swaps from snapping to
  black (the fade played inside the descent's load stall, so the descent opened on up to 0.8 s of
  black). At the launch-to-coast cut, the black used to cover the cruise's first frame: on Apollo
  17 one 400 ms sample shows the cruise HUD over empty space before the Earth appears. Fix in the
  same way as the descent (keep the outgoing frame until the cruise has drawn), or accept.

## Videos for social media

- `~/Videos/orrery-flights/<id>.mp4`: the nine tuned flights, 1920 x 1080, 25 fps, H.264, from the
  launch click to the end of the flight (cap 10 min). HUD on, as the site shows it.
- Recorder: `zz-rec.tmp.mjs <outDir> <id…>` (untracked scratch; `CAP_S` env for the cap).
- They were recorded from the dev server before deploy; re-record from prod if anything changes.

## Rendering checks: use the GPU

Headless Chromium defaults to SwiftShader (software) at about 7 fps, which made every screenshot pass
this session about nine times slower than needed. With
`--enable-gpu --ignore-gpu-blocklist --use-angle=vulkan --enable-features=Vulkan` it uses the AMD
Radeon 8060S at 60 fps (`zz-fps.tmp.mjs` measures it). Put these flags in every render script, and
check a cut with a few screenshots around it, not long playbacks.

## News and anniversaries for posts (next weeks)

News (sourced 2026-12-03):

- Voyager 1 reached one light-day from Earth on 2026-11-18 (about 25.9 billion km). Sources give
  the time as 12:16 a.m. CST and as 2:16 a.m. PST, which differ by two hours: check NASA's release
  before quoting a time. [NASA](https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/?linkId=1041005715)
- BepiColombo entered Mercury orbit on 2026-11-21 at 18:27 UTC; MPO and Mio separate on
  9–10 December. [ESA](https://www.esa.int/Science_Exploration/Space_Science/BepiColombo/Latest_updates_BepiColombo_s_arrival_at_Mercury)
- Europa Clipper Earth flyby 2026-12-01; Hera reaches Didymos January–February 2027.
  [Planetary Society calendar](https://planetary.org/articles/calendar-of-space-events-2026)
- Artemis II flew around the Moon in April 2026 (a year-in-review post).

Anniversaries (well-known dates, not re-checked against sources this session):

| Date | Mission | On the site | Tuned |
|---|---|---|---|
| 4 Dec | Mars Pathfinder launch, 30 years | yes | no |
| 7 Dec | Apollo 17 launch, 54 years | yes | **yes** |
| 7 Dec | Galileo at Jupiter, 1995 | yes | no |
| 14 Dec | Mariner 2 at Venus, 1962 (first planetary flyby) | yes | no |
| 14 Dec | Chang'e 3 landing, 2013 | yes | planned |
| 15 Dec | Gemini 7 / 6A, first crewed rendezvous, 1965 | yes | planned |
| 24 Dec | Apollo 8 Earthrise | yes | **yes** |
| 25 Dec | JWST launch, 5 years | yes | planned |
| 25 Dec | Huygens released from Cassini, 2004 | yes | no |
| 1 Jan | New Horizons at Arrokoth, 2019 | yes | no |
| 3 Jan | Chang'e 4 far-side landing, 2019 | yes | no |

## Scratch files

`zz-*.tmp.*` in the worktree root are untracked scratch scripts (render, sheet, record). Never
stage them, nor `.impeccable/`, `docs/wip/2026-11-29-w12-closeout/` or
`static/images/missions/mars2/02-640.webp`.
