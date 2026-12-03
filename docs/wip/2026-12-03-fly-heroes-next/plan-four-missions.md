# /fly heroes: the next five missions (plan, 2026-12-03)

Runbook: [fly-mission-hero-runbook.md](../../guides/fly-mission-hero-runbook.md). One mission at
a time, in posting order. Each goes through step 1 (pick the moment, below), then step 2 (the board,
rendered on the GPU), then the operator's approval, and only then step 3 (build). Nothing below is
built or approved yet.

Times marked *verify* are from memory and must be checked against the named primary source before
they go on a board or into a `source` line; the science review checks them again.

| Order | Mission | Post date | Why now | Biggest unknown |
|---|---|---|---|---|
| 1 | BepiColombo | 9–10 Dec | Mercury orbit 21 Nov; MPO and Mio separate 9–10 Dec | the whole story (nine flybys and the arrival); captions over interplanetary flybys may be new work |
| 2 | Gemini 7 / 6A | 15 Dec | 61 years since the first crewed rendezvous | neither mission has flight events, and there is no rendezvous profile |
| 3 | JWST | 25 Dec | 5 years since launch | how the L2 flight looks on /fly today |
| 4 | Voyager 1 | any time | one light-day from Earth, 18 Nov | the /fly flight ends at Saturn in 1980 |
| 5 | Chang'e 3 | 14 Dec | 13 years since the landing | the descent and the landed hold today |

## 1. BepiColombo (`static/data/missions/mercury/bepicolombo.json`)

**The whole story, one hero per encounter** (operator, 2026-12-03). This is an exception to the
runbook's "one or two heroes": BepiColombo's film is its nine flybys and the arrival, each a short
beat where the clock slows, the shared flyby shot plays and a caption tells the moment, then the
cruise speeds on. The flight's event METs already match the dates below (launch 2018-10-20).

| # | Moment | Date (MET) | What the caption tells | Source |
|---|---|---|---|---|
| 1 | Launch, Ariane 5 from Kourou | 2018-10-20 (0 d) | two orbiters stacked on one transfer module, a 7-year trip to the innermost planet | ESA launch release |
| 2 | Earth flyby | 2020-04-10 (538 d) | the M-CAM selfie of Earth falling behind; flown while the team worked from home in the first lockdown (*verify*) | ESA flyby release |
| 3 | Venus flyby 1 | 2020-10-15 (726 d) | about 10,700 km (*verify*) | ESA |
| 4 | Venus flyby 2 | 2021-08-10 (1025 d) | about 550 km, the closest of the cruise (*verify*) | ESA |
| 5 | **Mercury flyby 1** | 2021-10-01 (1077 d) | first sight of Mercury, 199 km (*verify*) | ESA |
| 6 | Mercury flyby 2 | 2022-06-23 (1342 d) | about 200 km (*verify*) | ESA |
| 7 | Mercury flyby 3 | 2023-06-19 (1703 d) | about 236 km (*verify*) | ESA |
| 8 | **Mercury flyby 4** | 2024-09-04 (2146 d) | the closest, about 165 km, the first view of the south pole; after the April 2024 thruster power fault that moved arrival from Dec 2025 to Nov 2026 (*verify*) | ESA |
| 9 | Mercury flyby 5 | 2024-12-01 (2234 d) | north-pole craters in permanent shadow (*verify*) | ESA |
| 10 | Mercury flyby 6 | 2025-01-08 (2272 d) | the last flyby, about 295 km (*verify*) | ESA |
| 11 | **Mercury orbit insertion** | 2026-11-21 18:27 UTC (2954 d) | the transfer module gone, captured; the burn ran short (software glitch), a longer first orbit | ESA arrival updates (primary) |
| 12 | Epilogue | 9–10 Dec 2026 | MPO and Mio separate; science from April 2027 | ESA arrival updates |

The bold rows are the three to make the strongest (first sight, closest, arrival); the rest are
caption beats over the shared flyby shot.

Before the board:

- Check what the flight plays like today: render each flyby's minutes on the GPU. Do the shared
  flyby shots (`flyby-shots.ts`, `flyby-shot-schedule.ts`) play for all nine encounters, including
  the two Venus flybys, or only some?
- Caption beats in `FLIGHT_BEATS` are built for crewed Earth-orbit, cislunar and descent views;
  a caption over an interplanetary flyby may be new work. Price it on the board's card.
- The event label "Mercury orbit insertion + spacecraft separation" puts separation on 21 Nov; ESA
  gives 9–10 Dec. Fix the label and description (14 locales, science review), and decide whether
  the epilogue (row 12) is a caption after arrival or only post text.
- Every *verify* figure goes through the science review against ESA's flyby releases before it
  goes in a caption.

## 2. Gemini 7 / 6A (`static/data/missions/earth/gemini7.json`, `gemini6a.json`)

Neither file has flight events (`met_days` count 0), so there is no caption source, no milestone
row and no beat hook today. Two Earth-orbit flights; the hero is a single moment shared by both.

| Candidate | Time | Source | Stages it |
|---|---|---|---|
| **The rendezvous**: Gemini 6A station-keeps with Gemini 7, as close as about 30 cm, on 1965-12-15 (*verify* time, about 5 h 50 min after 6A's launch at 13:37 UTC) | 6A GET | NASA Gemini 6A/7 mission report; Spacelog transcript | the Gemini 8 docking scene (`fly-docking-scene.ts`), with Gemini 7 as the partner and no contact |
| The "Beat Army" / "Beat Navy" window signs | same pass | mission report and photos | a caption only (no figures) |

Recommendation: one hero, the rendezvous, on the Gemini 6A flight (the chaser), with Gemini 7 as the
partner model. Reusing the Gemini capsule model and the docking scene is the cheap path; the profile
needs a station-keeping end instead of contact.

Before the board:

- Write the flight events (launch, insertion, rendezvous, re-entry) for both missions from the
  mission report: content work in all 14 locales plus a science review.
- Check that `fly-docking-scene.ts` can hold off at a distance without docking; if not, price it.

## 3. JWST (`static/data/missions/l2/jwst.json`)

The flight has the launch from ELA-3, booster separation, Webb's separation, the deployments and L2
insertion (2022-01-24).

| Candidate | Time | Source | Stages it |
|---|---|---|---|
| **Webb separates from the Ariane 5**, filmed by the upper stage's camera, about 27 min after the 2021-12-25 12:20 UTC launch (*verify*) | about T+27 min | ESA/Arianespace launch coverage; NASA Webb blog | the craft beam view after the launch; a real onboard camera |
| Sunshield tensioned, 2022-01-04 (*verify*) | about day 10 | NASA Webb blog | caption |
| Primary mirror wing latched, deployment complete, 2022-01-08 (*verify*) | about day 14 | NASA Webb blog | caption |

Recommendation: hero 1 is the separation; hero 2 is the mirror latching ("fully deployed").

Before the board: check how the L2 flight looks today (launch from Kourou, the coast, any L2 view),
and whether the separation can use the existing launch-to-coast hand-off.

## 4. Voyager 1 (`static/data/missions/saturn/voyager-1.json`)

The /fly flight ends at Saturn (arrival 1980-11-12, `transit_days` 1164). The news, one light-day
on 2026-11-18, and the Pale Blue Dot (1990-02-14) are both after that arrival, so neither can be
shown without extending the flight past Saturn. That is a scope decision for the operator.

| Candidate | Time | Source | In today's flight? |
|---|---|---|---|
| Io's volcanoes found at the Jupiter flyby, 1979-03-05 (Morabito's image, 1979-03-09) | 546 d | JPL | yes |
| Titan at 6,500 km, then Saturn, 1980-11-12 | 1164 d | JPL | yes |
| The Pale Blue Dot, 1990-02-14, about 6 billion km | about 4,545 d | JPL / Sagan | no, after arrival |
| Heliopause, 2012-08-25 | about 12,775 d | JPL | no |
| **One light-day from Earth**, 2026-11-18 | about 17,970 d | NASA release (two sources disagree by 2 h on the time) | no |

Recommendation: decide first whether the flight goes on past Saturn. If it does, the light-day is
the hero and the Pale Blue Dot the second; if not, Io's volcanoes and Titan are the heroes, and the
light-day goes in the post's text instead of the film.

## 5. Chang'e 3 (`static/data/missions/moon/change3.json`)

The flight has the launch, TLI, LOI at MET 5 d, the powered descent and landing in Mare Imbrium at
MET 13 d (2013-12-14), and Yutu's surface operations. It has its own descent profile
(`static/data/descent-profiles/change3.json`) and models of the lander and of Yutu, so the heroes
fit the shared descent scene and its landed hold, as Apollo 11's did.

| Candidate | Time | Source | Stages it |
|---|---|---|---|
| **The landing**: the hover about 100 m up while the lander picks a clear spot (hazard avoidance), then touchdown in Mare Imbrium, 2013-12-14 about 13:11 UTC (*verify*); the first soft landing on the Moon since Luna 24 in 1976 | MET 13 d | CNSA / Xinhua landing release; the mission's published descent papers | the descent scene; the caption over the `landed` hold |
| Yutu rolls off the lander onto the surface, about 7 h after landing (*verify*) | MET about 13.3 d | CNSA release | a landed-hold shot with the rover (needs the Yutu model in the descent scene: price it on the board) |
| Lander and rover photograph each other, 2013-12-15 (*verify*) | MET about 14 d | CNSA release | caption only |

Recommendation: hero 1 is the landing with the hover in shot; hero 2 is Yutu rolling off, if
the board prices the rover in the descent scene as small.

Before the board: render the descent and the landed hold as they are today, and check the descent
profile's hover against the source.

## Per mission, the same steps

1. Render the flight as it is on the GPU (the flags in [handover.md](handover.md)): the fixed
   fractions plus each candidate's minutes.
2. Make the board: the frames, one card per hero, the defects underneath. Save it under
   `docs/guides/fly-storyboards/`.
3. Operator approval, then build, truth checks, text in 14 locales, science review, gates, a
   checkpoint commit (runbook steps 3–6).
4. Record the mission's video with `zz-rec.tmp.mjs` for the post.
