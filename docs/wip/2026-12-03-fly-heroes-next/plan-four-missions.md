# /fly heroes: the next five missions (plan, 2026-12-03)

Runbook: [fly-mission-hero-runbook.md](../../guides/fly-mission-hero-runbook.md). One mission at
a time, in posting order. Each goes through step 1 (pick the moment, below), then step 2 (the board,
rendered on the GPU), then the operator's approval, and only then step 3 (build). Nothing below is
built or approved yet.

Times marked *verify* are from memory and must be checked against the named primary source before
they go on a board or into a `source` line; the science review checks them again.

| Order | Mission | Post date | Why now | Biggest unknown |
|---|---|---|---|---|
| 1 | BepiColombo | 9–10 Dec | Mercury orbit 21 Nov; MPO and Mio separate 9–10 Dec | four beats (Earth, Venus, Mercury, arrival), the other flybys fast; captions over interplanetary flybys may be new work |
| 2 | Gemini 7 / 6A | 15 Dec | 61 years since the first crewed rendezvous | neither mission has flight events, and there is no rendezvous profile |
| 3 | JWST | 25 Dec | 5 years since launch | how the L2 flight looks on /fly today |
| 4 | Voyager 1 | any time | one light-day from Earth, 18 Nov | extending the flight past Saturn; the Pale Blue Dot view |
| 5 | Chang'e 3 | 14 Dec | 13 years since the landing | the descent and the landed hold today |

## 1. BepiColombo (`static/data/missions/mercury/bepicolombo.json`)

**The whole story, paced** (operator, 2026-12-03). The film covers every encounter, but only one
beat per group: the two Venus flybys get one beat, the six Mercury flybys get one beat, and the
rest fly past fast and back to the cruise. The fast flybys vary their shot (approach from behind,
side pass, look-back as the planet falls away) so no two in a row look the same; the clock slows
only at the beats. The flight's event METs already match the dates below (launch 2018-10-20).

| # | Moment | Date (MET) | Treatment | What it shows or tells | Source |
|---|---|---|---|---|---|
| 1 | Launch, Ariane 5 from Kourou | 2018-10-20 (0 d) | shared launch | two orbiters stacked on one transfer module | ESA launch release |
| 2 | Earth flyby | 2020-04-10 (538 d) | **beat** | the M-CAM selfie of Earth falling behind; flown while the team worked from home in the first lockdown (*verify*) | ESA flyby release |
| 3 | Venus flyby 1 | 2020-10-15 (726 d) | fast, side pass | | ESA |
| 4 | Venus flyby 2 | 2021-08-10 (1025 d) | **beat** (the Venus beat) | about 550 km, the closest of the cruise (*verify*) | ESA |
| 5 | Mercury flyby 1 | 2021-10-01 (1077 d) | **beat** (the Mercury beat) | first sight of Mercury, 199 km (*verify*) | ESA |
| 6 | Mercury flyby 2 | 2022-06-23 (1342 d) | fast, from behind | | ESA |
| 7 | Mercury flyby 3 | 2023-06-19 (1703 d) | fast, look-back | | ESA |
| 8 | Mercury flyby 4 | 2024-09-04 (2146 d) | fast, side pass | | ESA |
| 9 | Mercury flyby 5 | 2024-12-01 (2234 d) | fast, from behind | | ESA |
| 10 | Mercury flyby 6 | 2025-01-08 (2272 d) | fast, look-back | | ESA |
| 11 | Mercury orbit insertion | 2026-11-21 18:27 UTC (2954 d) | **beat** (the ending) | captured after 8 years, about 11 months later than planned after the April 2024 thruster power fault (*verify*); the burn ran short (software glitch), a longer first orbit | ESA arrival updates (primary) |
| 12 | Epilogue | 9–10 Dec 2026 | post text, or one caption after arrival | MPO and Mio separate; science from April 2027 | ESA arrival updates |

Four beats in all (Earth, Venus, Mercury, arrival). Which Venus and Mercury flyby carries the beat
can change on the board if another looks better in the render.

Before the board:

- Check what the flight plays like today: render each flyby's minutes on the GPU. Do the shared
  flyby shots (`flyby-shots.ts`, `flyby-shot-schedule.ts`) play at all nine encounters, and can a
  flyby be given a different shot and a fast clock?
- Caption beats in `FLIGHT_BEATS` are built for crewed Earth-orbit, cislunar and descent views;
  a caption over an interplanetary flyby may be new work. Price it on the board's card.
- The event label "Mercury orbit insertion + spacecraft separation" puts separation on 21 Nov; ESA
  gives 9–10 Dec. Fix the label and description (14 locales, science review).
- Every *verify* figure goes through the science review against ESA's releases before it goes in
  a caption.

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

**Decided (operator, 2026-12-03): the flight goes on past Saturn, and the Pale Blue Dot is the key
shot.** Today the /fly flight ends at Saturn (arrival 1980-11-12, `transit_days` 1164); the
extension is the main build cost and is priced on the board.

| # | Moment | Date (MET from 1977-09-05) | What the frame and caption show | Source |
|---|---|---|---|---|
| 1 | Jupiter, Io's volcanoes | 1979-03-05 (546 d) | the flyby; the plume Morabito found in an image on 1979-03-09 | JPL |
| 2 | Titan, then Saturn | 1980-11-12 (1164 d) | Titan at about 6,500 km bends the path out of the ecliptic: no more planets, the way out begins | JPL; the event's own description |
| 3 | **The Pale Blue Dot** (key shot) | 1990-02-14 (about 4,545 d; *verify* the time of the Earth frame) | from about 6 billion km (about 40 AU), the narrow-angle camera turned back toward the Sun: Earth a speck of less than a pixel inside a band of scattered sunlight; part of the 60-frame Family Portrait, the last images Voyager 1 ever took (the cameras were switched off afterwards) | JPL Photojournal PIA00452; NASA; Sagan, *Pale Blue Dot* (1994) |
| 4 | Heliopause | 2012-08-25 (about 12,773 d) | out of the Sun's bubble into interstellar space | JPL / NASA 2013 |
| 5 | **One light-day** (the ending) | 2026-11-18 (about 17,971 d) | about 25.9 billion km; a signal takes 24 h to arrive | NASA release (check the time: two outlets differ by 2 h) |

How the key shot is staged: from behind the craft, the camera turns with the scan platform toward
the inner Solar System, then cuts to the narrow-angle camera's view (its real focal length, as
Apollo 17's Blue Marble uses the crew's 250 mm lens: *verify* 1,500 mm for the NAC). The Sun is a
glare, scattered light makes the band, and the Earth is the one dot in it. No caption over the dot;
the caption comes after, with Sagan's line only if a source gives it exactly.

Build cost to price on the board:

- **Extending the flight**: a post-Saturn leg in the interplanetary profile out to 2026 (about
  160 AU), the events for rows 3–5 in 14 locales, and how the master clock carries 46 years of
  cruise without the film dragging (the beats slow the clock, the cruise between them runs fast).
- **The Pale Blue Dot view**: a new beat view, looking back sunward from 40 AU with the Earth,
  Venus and the Sun's glare where they really were on 1990-02-14. Check first whether the
  `whole_earth` lens view or the helio cruise shot (`helio-cruise-shot.ts`) can be reused before
  building one (the runbook's "reuse before building").
- Science review of every figure, the PIA00452 time and any Sagan quote.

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
