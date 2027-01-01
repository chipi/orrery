# Changelog

All notable changes to Orrery will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) once it reaches `1.0.0`. Pre-1.0 minor versions may include breaking changes.

For deep-dive engineering rationale, see [`IMPLEMENTATION.md`](IMPLEMENTATION.md). For locked architectural decisions, see [`docs/adr/`](docs/adr/).

## [Unreleased]

### Added

- A second deploy target, prod-apps-2 (arm64; chipi/infra IADR-012): `deploy-prod.yml -f
  target=prod-apps-2` deploys to `/home/deploy/orrery` there and serves only the test hostname
  `next.orrerylearn.com` until the switch; prod-podcast stays the default. The mcp and lab-api
  images now publish for amd64 and arm64.

## [0.9.17] — 2026-12-30

### Added

- Tools: `scripts/fly/beat-storyboard.ts` (every signature beat on desktop and a phone, contact sheets, `--against` an earlier run) and `scripts/baseline-worktree.mjs` (the site at an earlier commit on its own port).
- **A link to every signature beat:** `/fly?mission=<id>&beat=<n>` starts the film at that moment, in its own act, and plays into it. The e2e suite uses it to check the layout of 13 key beats on desktop and phone.
- **Itokawa's real shape:** Hayabusa flies to the Gaskell shape model (3,072 triangles, CC0, credited) instead of a stand-in rock.
- **More Earth-orbit events:** Vostok 4's retrofire and ejection; Spectrum 1's liftoff time from Isar's own account.

### Fixed

- A returning visitor whose browser still held an older build's offline copy could get "500 Internal Error" on the first load after a deploy (seen on Firefox for iOS, 2026-12-30): the old copy's code asked for its own i18n route map, which the deploy had removed. The route maps are now precached with the rest of the app shell, and the build fails if one is missing.
- /fly: the performance toast no longer asks a viewer who chose a quality tier (in Settings, or by a `?quality=` link) to drop it, as its code always said it would not. Applying its suggestion counts as a choice, so it asks once.
- /fly: Vostok 1's liftoff beat clears the frame while Gagarin's caption shows, as every other beat does.
- /fly: the `?descent=1` link's play bar runs through the descent's part of the bar instead of standing at 0.
- **Phone /fly:** HUD and CAP sit over the descent act at the top right. The pip tooltip shows only on pointers that can hover. The tabs, sheets, toast and start card clear the pip numbers, and the JPL credit hides under an open sheet.
- **Beat captions** clear the phone tabs. Apollo 11's touchdown buttons stack under the caption instead of covering it. While a beat is on screen, the performance toast and a note's card wait.
- **Desktop /fly:** a left HUD column taller than the window scrolls inside its box. The JPL credit is the column's foot instead of covering its last card. Flight-phase labels step down a line instead of overprinting, and on phones the film's end title sits under the top row.
- **Science:** the skip-entry and flight-computers sections are corrected after review, retranslated into 13 locales and stamped.
- **Phone /fly descents:** the ground shot backs the camera off when the lens would need to be wider than its limit, so a wide lander's arrays (InSight) stay in the narrow frame.
- **Load-limited entries solve faster:** a load-limit trial stops at the chute, since it needs only the entry's peak (Shenzhou's descents about twice as fast, results unchanged).

### Changed

- **Release checks:** the release e2e gate is docker-e2e green on the release PR's head, plus the touched specs run locally. The close-out's local run of every spec is opt-in (`--with-full-e2e`), and the unit suite runs once, with coverage.

- **Entry peaks are the entry's own.** The model opens a parachute at once, so its opening read above the entry pulse; the peak a flown value or a load limit is compared with is now the entry phase's. Shenzhou holds CAST's 4 g on entry.
- **Every Apollo command module flies the CMC**, Earth-orbit entries too: Apollo 7 reads 3.37 g and Apollo 9 3.25 g (flown 3.33 and 3.35); Skylab and Apollo-Soyuz follow.
- **Chang'e 5 and 6** fly their entry speed in its sourced Earth-fixed frame at L/D 0.25: pulses 5.35 / 4.10 g against 4.98 / 3.97 flown (was +18 % on the first).
- **Gemini** flies a drag area from NASA's flight-derived coefficient (TM X-58100), and Gemini III and XII their sourced entry states: VIII reads 5.89 g (flown 5.4), XII 5.35 g (6.2). Gemini III flies its flight-derived L/D (0.11) and its sourced bank sequence: 4.31 g against 4.3 flown (5.33 before).
- **Vega** flies VV12's own flown states, with sea-level ratings for P80 and Zefiro 23: Zefiro 9 separation at 214 km and about 7,440 m/s against 213 km and 7,397 m/s flown (both Earth-relative). Its AVUM's first burn now ends on VV12's near-circular orbit instead of the first stable perigee: cutoff at 995 s and 348 km against 997 s and 353 km flown (915 s before).
- **Crew Dragon** reads 4.29 g on entry against Demo-2's reported "about 4.2 Gs" (5.13 g before): its estimated range moves from 2,900 to 3,000 km.
- **Freedom 7, Liberty Bell 7 and Hayabusa 2** fly Earth's rotation, on inclinations derived from their tracks.
- **Parachutes open in reefed stages** instead of one step: Apollo's and Orion's sourced stages, Soyuz's sourced sequence (drogue to 90 m/s, a main reefed for 4 s to 35 m/s), borrowed stages for Dragon, Shenzhou, Gemini and Mercury. No capsule's chute opening reads above its entry peak any more except Shenzhou's reefed main (4.43 g against 4.00; Dragon 5.64 g and Soyuz 5.89 g before). Skylab's unsourced chute areas replaced by Apollo's; Gemini's, Chang'e's and OSIRIS-REx's drogue phases no longer fly with less drag than the bare capsule. Descents change length: Apollo splashdowns 1-4 % sooner, Soyuz and Shenzhou about 230 s longer (their mains open at 7.5 km). On Mars, Curiosity's and Perseverance's parachutes fill in MSL's reconstructed 0.635 s: Curiosity's opening load reads 124.8 kN against 153.8 reconstructed.
- **Mars landers fly their own measured atmospheres** (from their PDS entry reconstructions), Mars's rotation, and their sourced entry and chute heights: Curiosity, Phoenix, Spirit, Opportunity and Pathfinder now reach their chutes at the reconstructed time, speed and dynamic pressure (Phoenix 409 m/s against 391, was 511), and their parachute opening loads are within 35 % of NASA's reconstructions (Curiosity 155.2 kN against 153.8). Viking 1 flies its aeroshell's L/D 0.18 from its own reconstruction's entry state, InSight a trim lift fitted to its own track, Perseverance its reconstruction's entry state.
- **Proton/Briz-M** launches on its derived 63.6° azimuth (ExoMars 2016's 51.55° parking orbit) instead of due east: stage 3 separates 30 m/s slower.
- **Smaller first loads:** /lab (−8 KB) and /plan (−7 KB) load their data directly; the mobile app streams the image credits with the images (86.4 of 92 MB).

## [0.9.16] — 2026-12-28

### Changed

- **Earth entries fly Earth's rotation.** Drag, heating and dynamic pressure use the air-relative speed, with the Coriolis and centrifugal terms; 51 Earth profiles carry their entry inclination and speed frame. Lunar first pulses read 2–4 % lower; every lunar splashdown lands within 4 % of its flown time.
- **The Apollo CMC targets the rotating landing point** as Comanche 055 did (Apollo 11 splashes down at 922 s against 929 flown).
- **Chang'e 5 and 6 fly a predictor-corrector** (RFC-047), run at build time with its bank baked into the profile; /fly names the computer. Their first peak reads about 18 % above flown.
- **Orion flies PredGuid**: Apollo's guidance with a numeric predictor through the skip, as NASA describes it. Artemis I reads 4.33 / 3.75 g (flown 4.05 / 3.89); Artemis II flies its direct entry (4.30 g, planned 3.9).
- **Gemini VI-A, VII and VIII** fly their sourced 400,000 ft states and ranges to target; Gemini IV flies its rolling entry; Shenzhou carries CAST's 4 g load limit (not reachable at its L/D, flagged); Starship flight 5's estimates were refitted to SpaceX's timeline.
- **Mars and Titan** join the Lab's entry corridor (Curiosity and Huygens as flown points); the legend says lifting or ballistic.
- **The moons on /fly and /explore** sit where they really were on the sim date (a JPL Horizons fit, 1950–2100, within 2°) and drift calmly when the clock is fast.

## [0.9.15] — 2026-12-25

The porkchops in 3D, the arrival act, loop transfers, one Moon from JPL Horizons, and one home in
the kernel for every core calculation (ADR-108 to ADR-112).

### Added

- **/plan's porkchops in 3D** on Izzo's Lambert solver (ADR-108), checked against NASA Glenn, JPL's
  Small-Body Mission Design and flown missions in a **References** tab; a Δv / C3 switch, the 180°
  Type I / II line, exact dates (`?dep=&tof=`), each chart's own colour range. Ceres, Vesta, Psyche
  and Bennu join the Lab's porkchop card and MCP.
- **One mission formula** (RFC-044): one grid per mission type (Orbit, Landing, Flyby) priced by what
  the mission burns; the burns, a rocket check against each rocket's published escape curve
  (what it sends to a launch energy C3), and the refusals (no landing faster than any entry flown).
  The Lab's mission and rocket cards, the "Reach Europa" goal and their MCP tools.
- **/fly's arrival act** (ADR-109): a /plan flight's planet-centred arrival (approach, capture,
  flyby, entry or landing), an ARRIVAL band on the timeline and the CAPCOM wall; the catalog
  orbiters arrive on JPL Horizons' conics (Juno, Cassini, Galileo with Io's pass and its probe,
  Mars Express then Beagle 2, Dawn's two arrivals), and the tour stays at the planet after it.
- **Loop transfers** (ADR-110): transfers that loop the Sun once or twice first, on the lower or
  higher orbit, for Mercury, Venus, Mars and Bennu: LOOPS and LOWER / HIGHER on /plan, flown on
  /fly, on the Lab card and in MCP; Magellan in the Venus references.
- **One Moon from JPL Horizons, 1900–2100** (ADR-111) for the sky, the Lab, /plan and /fly; the
  **Earth → Moon chart in 3D from six launch sites** (Kennedy, Baikonur, Vostochny, Sriharikota,
  Wenchang, Tanegashima) with a LAUNCH SITE select (switching keeps the picked cell); /fly flies a
  /plan Moon flight from its site's launch window, in the real planes; the Apollo flights that
  orbited the Moon (8, 10–12, 14–17) compared beside the chart (NASA SP-4029).
- **The Lab's entry corridor flies the kernel's corridor** through the real atmosphere for Earth,
  Venus and Jupiter, with Allen–Eggers' estimate beside it; the Venus goal flies Venera 13's entry
  (Dutta & Smith 2012).

### Changed

- **One home in the kernel for every core calculation** (ADR-112): the constants, time and frames,
  Kepler's equation, vis-viva, the launch azimuth and Earth's rotation, the US Standard Atmosphere
  1976 (now flown by the ascent too), surface gravity μ/R², the Moon-landing price (the descent
  integrator's) and the entry corridor; /plan, /fly, the Lab and MCP read the same functions.
  Values that moved: Earth's g 9.798 m/s², the Moon's 1.624; a Moon landing 2.153 km/s; Mercury and
  Mars no longer share 0.38 g.
- The Shuttle flies the published 109.7 km MECO altitude; Falcon Heavy's landed-booster flights
  throttle the side boosters at T+20 s.
- Route budgets: /plan 77 KB, /fly 427, /lab 157; the mobile build 92 MB.

### Fixed

- The Lab's launch azimuth used acos where sin A = cos i / cos φ (Apollo 11 from Kennedy read 16°,
  not ~74°).
- Two Kepler solvers that failed to converge above e ≈ 0.8.
- The cislunar card's minimum-energy transfer follows the departure date.
- /fly's heliocentric and 2D views show the Moon at its real phase; a /plan Moon flight's coast is
  the costed transfer.
- Europa Clipper's launch mass is about 5,800 kg (JPL press kit), not 6,065.
- Observability: no request sessions or dropped-span reports from the servers; a deploy-gone route
  map reloads once.

### Known

- The Lab's ascent-guidance card: PEG's lowest pitch flips between about −12° and its −30° clamp
  every 10 kN of upper-stage thrust; first thing in 0.9.16.

## [0.9.14] — 2026-12-17

Tech debt on /fly: the stalls when an act opens, and RFC-042 closed into ADR-106.

### Added

- **/fly: Galileo's Shoemaker-Levy 9 beat draws the impacts** on Jupiter's southern hemisphere:
  21 fireballs (NASA SVS 3636, "at least 21 discernable fragments"), each fading into a dark scar.
- **/fly: Enceladus' moon pass draws the south-pole plume** Cassini's beat names.
- **/fly: Galileo's probe and Huygens leave their craft at the release beat**, drift off and stay
  gone for the rest of the film (shown again when scrubbed back).
- **/fly: 67P and Arrokoth have two lobes and a neck; Ryugu and Bennu an equatorial ridge** (ESA,
  NASA), instead of one stretched rock for every small body.
- **Sourced events for Shenzhou 5, STS-1 and Challenger** (11, in 14 locales): Shenzhou 5's orbit
  insertion, module separation, retrofire and entry; STS-1's OMS-2, payload bay doors and
  deorbit; Challenger's smoke puff, first flame, tank breach and "go at throttle up" (Rogers
  Commission, NASA).

### Changed

- **/fly: the CAPCOM wall** (UXD-059) replaces the events ticker, the communications panel and
  the anomaly monitor: an LED clock (MET, UTC from the real launch time, the next event's number
  and countdown), a flight map with the events numbered on the path, and the whole numbered
  flight plan. It shows over the cruise and the coast; on a phone the EVENTS tab is now CAP, as the desktop chip, and the coast act keeps HUD and CAP above the film.
  The HUD's NEXT row counts down (`T−003:07`) instead of `T+2d`.
- **Mission events are one list** (ADR-107): `flight.events` in the base record holds every event
  (1,139 in 174 missions) with an id, `time_precision`, `kind`, `severity` and, for 55, a source;
  each locale's overlay keys its text by id. The overlays' `events[]` / `flight_events[]` and the
  merge by MET are gone. Editorial moments are the new `note` kind: on the CAPCOM wall, not on the
  scene. Apollo 11's touchdown and powered descent are now two events, not one dropped as a
  duplicate. 1,579 event texts that showed English in a locale are translated. A new or edited
  event needs a `source` (validate-data; the migrated ones are in a shrink-only baseline).
- **The CAPCOM wall's UTC column follows each event's precision** (ADR-107): the time to the minute,
  `≈19:00` for an hour, the date alone for a day, "—" without a launch instant. A pre-launch event
  prints T−: Gemini 6A's pad shutdown is now at T−070:43 (12 December 1965, 14:54 UTC, NASA), not at
  the launch.
- **/fly: the play bar numbers the events as the CAPCOM wall does** (operator 2026-12-16): one pip
  per event of the one list, close ones grouped ("4–6"), NEXT ringed, a note hollow; ascent and
  descent beats and flight-director stages stay as faint ticks. A note shows its text in a caption
  as the film passes it, or on a click on its pip. On desktop HUD, CAP and 2D sit in the play bar,
  above the launch and coast films that covered them at the top right.
- **The CAPCOM wall's map keeps its numbered marks readable**: a group is a pill fitted to its
  numbers instead of a disc that grew with them (Rosetta's covered half the map), groups merge until
  none overlap, and no mark is drawn off the map's edge (Cassini, Dawn). Checked on 13 missions.
- **/fly: Parker Solar Probe and Solar Orbiter fly on to their last event** (Parker's 22nd
  perihelion, 2024-12-24; Solar Orbiter's first polar imaging, 2026-02-18) on JPL Horizons paths,
  instead of stopping at their first perihelion with four events "after the film".
- **The Lab's flight maps draw filled craft silhouettes in the filmstrip** (Saturn V roll pattern,
  gold Kapton on the LM, a probe with its dish and wings, an aeroshell), and Get to Mars no longer
  stacks ORBIT INSERTION on MARS or TRANS-MARS INJECTION on its path. A label above its dot takes
  its leader under its last line.
- **/fly: the coast HUD's (i) chips take a click again.**
- **/fly: a quick SKIP holds the film until the cruise has linked its shaders**, so no program
  links in view after it.
- **/fly: the Moon cruise no longer rebuilds its trajectory tubes every frame** (Apollo 11, phone
  profile: script 23.8-37.1 ms a frame, now 8.7-13.7).
- **/fly: the descent's ground texture is computed in a Web Worker.**
- **3D scenes: canvases that only feed a texture stay in CPU memory** (`TEXTURE_2D`). Phone
  profile, worst frame: Apollo 11's descent opening 450-483 ms, now 167-250; STS-1's launch
  1,083-1,100 ms, now 700-983.
- **/fly: the launch is prepared while the opening screen waits** (its data, ascent and launcher
  model). STS-1, phone profile: the launch's worst opening frame 633-750 ms, now 400-417.
- **/fly: Vega 1's balloon and Voyager 1's narrow-angle camera link their shaders with the cruise**,
  not when the film reaches them.
- **/fly: the moon-pass view links its shaders with the cruise**: built at its beat, it linked
  5-8 programs in view (Cassini at Enceladus, Galileo at Io, Juno at Europa, Rosetta at 67P); now
  0. Every act opening and the other beats measured 0 already.
- **3D scenes on a software renderer (SwiftShader, llvmpipe) do not multisample** unless a tier
  is chosen: /explore's multisampled scene target (0.9.12) drew 10 fps there, 30 without. It was
  why the /explore e2e tests ran about 1.5x longer since 0.9.12.

### Fixed

- **/fly launch on a phone:** scrubbed back from the cruise with a panel open, the launch showed
  the desktop HUD (dossier, telemetry and flight plan on each other); a phone keeps the compact
  frame.
- **/fly coast:** the coast's HUD chip sat under the play bar and could not be pressed.
- **/fly descent on a phone:** the touchdown caption no longer covers the readout strip, and a
  descent entered with the panels open keeps the compact layout (the title ran into the clock, the
  dossier over the RETRO chip).
- **/fly: the launch instant is resolved when a mission is applied**, not only when its launch
  starts, and is cleared when the next mission is applied (it was kept from the previous one).
- **Translations: a UI message whose `{placeholder}` was translated is refused**
  (`translate-quality.mjs`); the check found seven in this release's new strings.
- **Image-based lighting on every 3D scene after the first:** the environment map was shared
  across WebGL contexts, so each /fly act after the cruise drew with none. High and cinematic
  quality only.
- **/fly HUD: the ETA is the day of the ARRIVAL beside it**, not the film's end (Parker read
  ARRIVAL 2018-11-05 beside its 22nd perihelion's day).
- **/fly: a beat card's date counts its MET from the launch instant**: Cassini's Huygens release
  read 2004-12-24, the day before.
- **/fly: Rosetta's wake-up frames the craft** (it was a speck 10 million km from 67P), and its
  third Earth pass shows the lit side it flew over (ESA), not a night disc.
- **/fly: the comet tail's sheath glows and fades** instead of drawing a grey band with hard edges.
- **Lab flight maps: labels clear the Sun's label, their dots and each other's leaders** (Plan a
  deep-space mission, Leave the solar system, Apollo).
- **Mission data corrected from the sources**: Hayabusa2's first surface images came from two
  MINERVA-II1 rovers, not three (JAXA); Dawn's Ceres capture at 12:39 UTC (JPL); JUICE's Moon and
  Earth passes at 750 and 6,840 km (ESA); Vega 1's balloon 46.5 hours; Vega 2 names the Soviet
  Intercosmos; Apollo 11's touchdown at 102:45:39.9 GET, after the descent start (NASA SP-4029).
- **STS-1 flew 36 orbits** (NASA history), not 37 revolutions, in all 14 languages.
- **/fly: a flight's own sourced event replaces its launcher profile's beat**: the Shuttle profile
  is STS-68's (OMS-2 at T+35), so STS-1 showed it beside its own OMS-2 at T+44 (its mission
  report); the launch HUD and the play bar now show STS-1's.
- **/fly: CAP is disabled in the acts with no CAPCOM wall** (the opening, launch, descent and
  recovery): it read pressed there and opened nothing.
- **The CAPCOM wall's map is framed to the flight**: Giotto's and the Vegas' flights sat on the
  Sun at the centre of a map out to Halley's orbit; Voyager 1's ARRIVAL ring touched the top edge.
- **/fly: the play bar's event numbers are 11 px**, the type floor (they were 10).

### Security

- **vite 8.1.7** for GHSA-p4f5-76q4-ffq7 (critical: a network-exposed dev server permits remote
  code execution); the pin was 8.1.6.

### Docs

- **ADR-106:** no shader program links while a /fly scene is in view (closes RFC-042).

## [0.9.13] — 2026-12-12

A release about the films and the figures. /fly's iconic missions stop at their great moments,
the HUD names the flight computer flying each moment, lunar and skip returns fly their real
entries, and the film plays on a phone without the stalls it had. The Lab's figures are drawn to
scale from JPL and NASA sources, and /science gains the flight computers, Moon phases and
Newton's laws.

### Added

- **Iconic-mission beats on /fly**: the iconic missions hold at their great moments (first
  flybys, landings, orbit insertions), batches 1-4, with in-orbit and small-body scenes of their
  own (Vega 1's balloon, the moon passes and plunges of Galileo, Cassini and Juno, the stays at
  Rosetta's, Dawn's and Hayabusa2's bodies).
- **The flight computer on /fly**: a HUD panel names the computer flying each moment, with the
  entry computer's trace; every trajectory sample names the computer that flew it.
- **Real returns on /fly**: the lunar returns fly the Apollo CMC's closed-loop entry; Artemis I
  and Chang'e 5 and 6 skip home (ADR-105); Artemis II comes home on a direct entry; four more
  guided Earth entries (Apollo 10, Apollo 13, Shenzhou 5, Soyuz T-13); five sample capsules fall
  home with no computer.
- **Lab figures to scale**: orbits, transfer ellipses, the coast to the Moon, launch windows on
  real dates, the ascent strip chart, the Moon as a lit sphere with the IAU gazetteer's features,
  Venus's elongation, the flyby in two frames, the entry corridor, range and steering, the
  landing computer's phase portrait, the ground track on a map (optionally the real ISS), the
  escape verdict, and the free return on the real Moon in 3D. Planets come from JPL's elements
  and GM; Voyager 2's flyby speeds from JPL Horizons; Apollo 11's numbers from NASA sources.
  Apollo 11's entry flown both ways, fixed bank and closed loop (ADR-104).
- **/science**: the flight computers on one page; Moon phases; Newton's three laws of motion.
- **Tools**: `scripts/record-flights.mjs` records /fly flights as films.

### Changed

- **/fly on a phone (RFC-042)**: every act and the cruise link their shaders out of sight before
  they show, so no program links in view; on the phone profile the stalls once the launch shows
  fell from 291-1,371 ms to 0-114 ms. The acts draw at the quality tier's pixel ratio and post
  stack, the cruise stops drawing under an opaque act, a paused film is a still, the launch takes
  the 2k Earth map below the high tier and decodes its maps off the main thread, and the Shuttle
  stack draws in fewer calls.
- **The opening card**: play over the card, and the card left alone, play the flight from its
  launch where it has one; any press on the card plays the film, reduced motion included.
- **The play bar**: drawn play and pause icons (iOS showed ⏸ as an emoji); paused, the chip
  takes the accent.
- **A readable HUD**: legible over any ground, true at every beat, with a landing console.
- **Mobile feedback round**: the science nav, the STATIONS group, the scale panel as a chip,
  filters behind their panel, one toolbar row, routes audited at 360 and 393 px.

### Fixed

- An Earth-orbit flight left on its opening card no longer sits in an empty cruise.
- The descent no longer opens on a second of blocked main thread; the launch integrates its
  ascent once.
- The cut from the ascent into the cruise opens framed on Earth; Apollo 11's event times read
  the flown timeline; the Voyager 2 Neptune and Pioneer 11 Saturn days are the catalogue's.
- Lambert solves the minimum-energy transfer; moon phases fall within minutes of USNO.
- The debug panel no longer covers /fly's play bar.

## [0.9.12] — 2026-12-05

A release about where things are. /explore and /fly place every planet, small body and mission path
from JPL Horizons data, with real three-dimensional Lambert transfers where Horizons has no path,
and JPL is credited on both pages. Three station pages open (/mir, /skylab, /salyut-7), the
mission index grows from 141 to 175 entries, and mission records now name their crews.

### Added

- **JPL Horizons on /explore and /fly**: planets and their orbits come from JPL's Keplerian
  elements; comets, dwarf planets, asteroids, ʻOumuamua and Pluto from Horizons orbits; the 14
  iconic craft on /explore fly their Horizons paths. /fly flies 23 mission paths from Horizons
  (those 14 plus MESSENGER, OSIRIS-REx, Hera, Lucy, Europa Clipper, Psyche, NEAR, Parker and
  Solar Orbiter), timed to the hour at encounters where the mission gives one. Planets, moons,
  rings and camera targets sit at their true height above the ecliptic. A one-line JPL credit
  shows on both pages and comes first in /credits.
- **Real transfers on /fly**: every mission without a Horizons path (and Mariner 10, Giotto,
  Vega 1 and 2 and Hayabusa, which Horizons does not cover) flies a Lambert conic in 3D between
  the bodies' true positions on the real dates.
- **New missions**: 34 missions join the index, among them Skylab 1, Soyuz 19, Soyuz T-13,
  Soyuz T-15, Soyuz TM-31, Shenzhou 12, STS-71, Crew Dragon Demo-2, Falcon Heavy's first flight,
  Buran 1K1, Spectrum flights 1 and 2, IXV, LISA Pathfinder, Aeolus, Sentinel-1C, Biomass,
  Hubble, Compton, Chandra, XMM-Newton, Spektr-RG, Hitomi, JWST, Euclid, Gaia, Roman and SPHEREx,
  and the private Moon landers Peregrine, HAKUTO-R M1, ispace M2, Blue Ghost M1 and IM-2 Athena.
  Fleet entries grow from 299 to 326: the Vega, Vega C, Miura 1, RFA One, Maia, Latitude,
  Spectrum and SR75 launchers, the ICEYE constellation, Roman, SPHEREx, New Horizons, NEAR
  Shoemaker, ESCAPADE, Hera, MMX and the Tesla Roadster, most with their own model on /fly.
- **Station pages**: /mir, /skylab (with module galleries) and /salyut-7 (the October 1985
  complex), each on one dated station model shared with /fleet, AR and the docking flights. The
  Skylab and Salyut programmes link them, and Tiangong gets one merged model for its page, AR and
  the Shenzhou 12 docking.
- **Docking flights on /fly**: Skylab 2's docking to the station as its crew found it, Soyuz T-15
  to Mir and on to the Salyut 7 aft port, the Soyuz T-13 rescue docking, Soyuz TM-31 to Zvezda,
  Shenzhou 12 to Tianhe, Crew Dragon Demo-2 at the ISS with the Soyuz and two Progress ships
  that day, STS-71 to Mir, and the Apollo-Soyuz docking.
- **Crew on mission records**: 53 missions list their crew by name and role (18 role labels in
  14 languages), shown as a CREW row on the mission panel and the mission page; share cards show
  surnames. The payload field on 38 missions now names hardware only.
- **Shuttle on /fly**: the orbiter and the launch stack are rebuilt from the Library of Congress
  HAER measured drawings, with gear that swings, a payload bay that opens and carries the arm,
  and the IUS and PAM-S upper stages. The Shuttle deploy plays between launch and cruise for the
  three IUS missions, Hubble, Compton and Chandra leave the bay, and STS-1's winged return
  lands on a runway, with drag chutes as flown on the Shuttle and Buran.
- **Launch pads**: every launch stands on a pad model, with the Kourou ELS and Baikonur Site 110
  (N1 and Energia-Buran) added; pit pads show the fire boiling out of the pit. The Saturn V lifts
  off from its pedestals with the fire under the deck.
- **Mission films on /fly**: Voyager 1 flies on past Saturn to one light-day, with Io, Titan, the
  Pale Blue Dot and Saturn as beats; Webb flies a direct ascent to separation at T+27:07; Chang'e
  3 lands on its own clock with Yutu's roll-off; Apollo 8's Earthrise, Glenn's fireflies,
  Freedom 7's periscope view, Gagarin's call and Armstrong's touchdown call are beats; Voskhod 2
  flies its orbit with the airlock out. Real-camera shots carry a caption naming the camera.
- **Flights further out**: JWST, Euclid, Gaia, Roman and Spektr-RG fly to Sun-Earth L2, XMM-Newton
  flies its 48-hour ellipse, Hitomi flies to its loss, New Horizons flies on to Arrokoth, Vega 1
  and 2 on to Halley, Giotto on to Grigg-Skjellerup, and Hayabusa and Hayabusa2 leave their
  asteroids. Flybys of passing comets and asteroids and repeat passes of one body get their own
  shots.
- **Landings in their own light**: lunar landings under their real sun with Earth in the sky and
  the craft's shadow on the ground, landing engines streaming dust, and every flame burning as
  its propellant does. Super Heavy's tower catch, the sky crane from above and Blue Ghost M1's
  shadow shot are framed in full.
- **Landing sites**: the Moon page gets sites, markers and stories for the
  private landers, Chandrayaan-2, HAKUTO-R M1, ispace M2, Blue Ghost M1, IM-1 and IM-2; crashed
  sites read "Impact {date}".
- **Cutaways**: new and remastered cutaway and exploded views at 4K, among them Atlas-Agena B,
  Vega, Vega C, Spectrum, Miura 1, Hera, Roman, SPHEREx, Mariner 2, Blue Ghost and IM-2 Athena.
- **Page speed**: real-user Web Vitals (LCP, INP, CLS, FCP, TTFB) are measured through Umami's own
  tracker; /privacy says so in 14 languages.

### Changed

- **/explore declutter**: the ORBITS layer is off at first and its rings are dimmer; iconic
  mission paths show only while hovered or selected unless ALL PATHS is on; the overview is faint
  lines, each craft's Today dot and name, with small milestone dots shown in focus.
- **/explore look**: a low camera with the ecliptic below centre, an idle drift that a moving
  pointer holds, a vignette, a smooth corona, ringlets on Saturn and a deeper sky. Scenes are
  antialiased and start at the detected resolution under a pixel budget.
- **Catalogue pages**: missions, fleet and programmes open on the epochs; one SEARCH / FILTER
  panel holds the search, agencies and filters; the next-launches strip is one line.
- **Trajectory thumbnails**: the 59 heliocentric thumbnails are redrawn from the Horizons paths
  and Lambert transfers /fly flies, with planet rings on each mission's own departure date.
- **One planet model**: the mean-longitude circles are deleted; /explore, its 2D view, AR, /plan
  and /fly all place bodies from JPL data.
- **Cislunar legs** take pale tints, and the trajectory is a fine wake that is brightest at the
  craft; Earth entries fly the US Standard Atmosphere 1976; Apollo 8 flies its flown range.
- **Flybys**: the shot looks from the Sun's side, every body but the one flown past is a point of
  light, and every small body is one kind of rock. Cruises are craft-led, and twelve landers
  cruise in their real stacks.
- **Pace**: launches and landings run fast where little changes, and a liftoff beat plays its
  seconds at 1x whatever the speed pill says.
- **Performance**: the Horizons small-body table is fetched at runtime instead of bundled, so
  /plan, /lab and AR no longer carry it. Each page ships its UI messages in the reader's locale
  only (/explore 571 to 316 KB, /fly 467 to 340 KB, /moon 452 to 298 KB, brotli). Globe models,
  descent and orbit-coast scenes, and the Shuttle stacks load on demand.
- **Budgets**: the route budgets, the /missions image budget (tablet 23 MB, tv 11 MB) and the
  mobile on-device budget (80 to 86 MB) were raised for the added content.

### Fixed

- **Colour on detailed /fly craft**: the rim light no longer turns Cassini's gold foil grey; it
  takes each part's own colour on all 63 detailed craft.
- **Black sky** on heliocentric views at medium and up, and on station routes on GPU tiers; no
  red ball around the Sun.
- **Smooth flights**: flights move in even steps, and the Earth from orbit has no black dashes.
- **Saturn's rings** show on a flyby when Saturn is not the destination.
- **Landings**: Voskhod 2 lands on snow, not grass; the Apollo flag is not up at touchdown;
  orbit-only Moon flights read ARRIVED, not RETURN; Falcon Heavy side boosters that land cut off
  early with fuel for home; Starship climbs with its nose cone on.
- **Launch looks**: night launches stay night from altitude; Apollo 8 launches under its real
  cirrus sky; Vostok-K and Voskhod fly bare grey, not with a tricolour; Energia's strap-ons stand
  in two pairs and part sideways.
- **Layout**: the footer strip ends content pages instead of floating over them; /explore's scale
  navigator is top-left at every scale and a deep-sky pick no longer covers the scene with its
  photo; the top HUD ends before an open side drawer on a landscape phone.
- **Credits**: HTML entities in Commons credits are decoded, so 25 image and 2 badge credits no
  longer show "&amp;".
- **Text past its dates** corrected for BepiColombo, Hayabusa2, JUICE and Blue Moon; Roman is
  marked launched (August 2026); Voyager 1's Saturn and Titan text follows the science review.

## [0.9.11] — 2026-11-24

A release about the ends of flights: every descent flies its own craft's model under a directed
camera, boosters come back in the whole frame, and the Apollo landings continue all the way home
to the splashdown. Starship Flight 5 and NASA's ESCAPADE join the missions (141), the models
behind them are rebuilt, and phones get a round of touch fixes.

### Added

- **Apollo's way home** on /fly: after the Apollo 11, 12, 14, 15, 16 and 17 landings a **Continue**
  button (beside the /moon hand-off) plays the LM ascent, the rendezvous burns, docking
  close-ups, the LM jettison and, for Apollo 15 and 16, the subsatellite release, then the
  trans-Earth burn, the cruise home and the splashdown, with the real mission clock on the HUD.
  Each mission has its own camera; the J missions show the rover's TV camera at liftoff and the
  open SIM bay. Strings in 14 languages.
- **Boosters come back full frame**: Inspiration4's Falcon 9 on the drone ship *Just Read the
  Instructions*, IM-1's Falcon 9 back to Landing Zone 1 and ESCAPADE's New Glenn on *Jacklyn*
  play in the whole frame (entry burn, grid fins, landing burn, legs out) at the real size of
  ship and pad. Landing times that are approximate print a leading ~.
- **Booster landing inset** on the other launches: at the flight's real landing time a small
  inset shows the recovered booster coming down on a drone ship, a landing zone or into the
  tower's catch arms; Hera and Europa Clipper's expended cores tumble instead.
- **Starship Flight 5** (13 October 2024): launch with the booster's tower catch, the ship's
  suborbital coast, belly-first re-entry, the landing flip and the splashdown, with a new
  Starship model.
- **ESCAPADE**, NASA's twin Mars orbiters launched on New Glenn NG-2: the 141st mission, in 14
  languages.
- **Descents, pass 1 and 2**: every lander, rover, capsule and probe flies its own model (the
  Apollo LM, Curiosity and the rest) under a directed camera, with parachutes at their published
  sizes and drogue-then-main stages kept in frame. Per-mission beats include Vostok's hatch and
  ejection seat, Gemini's two-point suspension, Apollo's roll and apex-cover jettison, Liberty
  Bell 7's hatch, Viking's constant descent, Chang'e's hover and cutoff, Luna's landing bags and
  verniers, Philae's two bounces, Hayabusa and OSIRIS-REx's touch-and-go, Tianwen-1's ramps and
  Zhurong driving off, Starship's belly-flop and flip; crash landings tumble. Small bodies are
  at true scale, big bodies open with an establishing shot, and the ground gains procedural
  detail.
- **New and rebuilt 3D models** to a single detailed standard: Falcon 9 first stage, the drone
  ship, New Glenn's booster, *Jacklyn*, Landing Zone 1, the Apollo CSM (with the open SIM bay)
  and LM, the PFS subsatellite, and the lunar, Mars, inner-planet, outer-planet and observatory
  craft, the capsules, the Shuttle orbiters, Buran and X-37B, Skylab and Sputnik 1. Launch, cruise
  and orbit fly them too, and **/fleet and mission pages** show a true-size turntable model.
- **/colophon**: the central models in the 3D catalogue with new thumbnails; 253 model titles
  translated in 13 languages.
- **Star clusters**, a new science article in 14 languages, with a glossary entry for the
  main-sequence turn-off.
- **Photos**: Orion Spur, Sagittarius Arm and Laniakea pictured by a sourced member object;
  second images for Vega, Barnard's Star and Rigil Kentaurus.

### Changed

- **Round trips land on their descent day**: Apollo and the other Moon round trips used to land
  at the Earth return; they now land at their recorded descent time. Hayabusa, Hayabusa2 and
  OSIRIS-REx land on their recorded touchdown day.
- **Lunar-return entries** hold lift up through the first deceleration pulse, as Apollo's
  guidance did; Apollo 11 flies its published range and lift-to-drag.
- **Launchers**: H3 flies its published stage thrust and a pitch table fitted to JAXA's altitudes
  and speeds; Proton-M/Briz-M and Long March 5 fly their published thrust. The spacecraft
  separation now counts from the end of the burn, so it is no longer drawn 90 s late
  (Inspiration4: T+11:36).
- **The launch camera** frames the flying stack on every screen, and both pieces stay in frame
  at staging.
- **Phone round**: /plan's panel is a bottom sheet whose handle shows the picked window, budget
  and FLY MISSION; /fly's time bar takes /explore's look on touch, with a stacked launch HUD;
  /explore and the Worlds keep the ground under the finger on drag and pinch, with a compact
  scale ladder and drawers; the flat landing view takes one-finger pan and two-finger pinch.
- **Quality**: a first visit on a software renderer starts at low instead of medium.
- **/fly loads on demand**: the descent models, the way-home scene and the booster-return scene
  load when they are needed, not with the page.
- **Image credits**: the last 15 placeholder credits are sourced or replaced.
- **Trajectory thumbnails** refreshed; Artemis I's draws one continuous track; spiral-arm rows
  on /explore show their panel picture.
- Launch-site links added on 14 missions.

### Fixed

- Earth-orbit flights with no coast entry (Sputnik 1, STS-107, STS-51-L) read "Earth orbit"
  instead of "Cislunar transfer".
- Inspiration4's booster landed on *Just Read the Instructions*, not OCISLY; Falcon 9's legs
  deploy to their real angle.
- A surface site picked after an orbiter no longer opens the flat patch uninvited and closes its
  own panel; a pinch now zooms by altitude and no longer skips the imagery bands.
- /dev/models and the /fleet line-up threw an error on load because the model tests were bundled
  into the browser; they no longer are.
- The Apollo service module is bare polished aluminium, not white paint.
- The plan sheet's hint on phones meets the small-text contrast floor.
- Research corrections in 14 languages: the Columbia claim reworded to a dated sequence, the
  Vikram box relabelled, Russian and Simplified Chinese crater forms, Kaguya's model author.

## [0.9.10] — 2026-11-20

A follow-through release: launches fly their published timelines (the Shuttle's direct insertion,
Artemis I's real path, escape and elliptical injections, boosters that land), the deep levels of
/explore link the science library and gain two articles, and the image credits are nearly all
sourced.

### Added

- **Launch timelines from published sources** on /fly: event tables pinned for the Shuttle (direct
  insertion, OMS-2), Atlas V, Saturn IB (Apollo 7), LVM3 (Chandrayaan-3, an elliptical injection),
  Proton-M with Briz-M, New Glenn, Long March 5 and the Atlas-Centaur that sent Mariner VI
  straight onto an escape path; the spacecraft separates at its vehicle's published delay.
- **Boosters that land** (Falcon 9, Falcon Heavy's side boosters, New Glenn, Super Heavy) turn
  tail-down and drop away upright.
- **Artemis I** flies its real path (JPL Horizons); **Vikram** (Chandrayaan-2) its published
  descent; **Kaguya** its three outbound corrections.
- **Science on the deep levels**: deep-sky, galaxy and structure pages link the articles for
  their kind, and two new articles, **Nebulae** and **How stars end**, in 14 languages.
- **IN THE SKY** on the deep-sky and star pages; **second photos** for seven stars and **photos**
  for eight more INDEX rows.
- **Yutu and Pragyan routes** digitised from the published maps; 36 more launches linked to their
  missions and lit at their real time.
- `llms.txt`: an index of the docs for coding agents (llmstxt.org), with the rules by section, the
  decision indexes and the docs for each code area and service, generated and checked in
  validate-data; a generated index of the guides (GitHub #666).

### Changed

- **Image credits**: 48 placeholder credits sourced or the image replaced, 7 unsourced images
  dropped (69 → 15 left); every credited image has a /credits thumbnail and a fingerprint.
- **Best months** in the sky finder are the months an object stands opposite the Sun.
- **Universe facts** keep three columns, let a short last row fill it, and hyphenate long labels.
- **iPad**: panel list thumbnails, share alignment and the drawer close; one level control on
  /explore with an ⓘ card.
- The hamburger menu opens below 1024 px (measured across the 14 languages).
- Error reports from search-engine crawlers and automated browsers are no longer sent: their
  renderers abort loads that visitors' browsers complete.

### Fixed

- Errors seen on prod: WebGL failures fall back to a list or a notice instead of throwing;
  launch data loads survive a failed fetch.
- The CHUTE lamp only on descents with a parachute; the fleet's internal credit note is no longer
  shown.
- A landscape phone's drawer card shows two to three rows again.
- Facts in many science rows sourced and corrected in 14 languages.
- A fleet engine page (`/fleet/rd-180`, `/fleet/j-2`, …) in Hindi, Japanese and Korean never
  finished loading its interactive parts: two of its related-hardware lists had the same title in
  those languages ("Engines" and "Engine" are one word there) and the page stopped on a duplicate
  key (GitHub #657).
- /fly: LAUNCH on a mission's opening card could start before the mission had loaded and fly the
  default flight's Falcon Heavy under the mission's name (seen on Apollo 11); it now appears once
  the mission is loaded.
- /fly HUD: Earth-orbit flights (Vostok, Gemini, Shenzhou, the Shuttle) said "Cislunar transfer";
  they now say "Earth orbit" or "Suborbital flight". Their ETA shows the real time on orbit
  (Vostok 1 read DAY 500), and the HUD no longer shows the demo flight's values while a mission
  loads.
- 26 more lists that were keyed by their visible text (stats, facts, legends, reading and watch
  lists, Lab rows) now key by position as well, so two rows with the same text in some language
  can no longer stop a page; a unit test keeps new ones out.
- The era tiles on /missions/launches counted the launches of the last deploy, not of the
  6-hourly data refresh (7,645 against 7,849 on 2026-11-17): the refresh left the deploy's
  compressed copy of the year index in place.
- /fly: a Moon round trip plays to its recorded splashdown. It used to stop at twice the
  outbound time, so the last days could not be played: Artemis I stopped at day 18 of 25,
  Apollo 17 at day 8 of 12.6, Chang'e 5 at day 16 of 23.
- /explore and the Worlds: on a slow device the controls beside an opening side panel (the
  level card, the scale strip) could keep a position measured while the panel was still
  sliding in and end up under its edge; they now re-measure until the panel has settled.

## [0.9.9] — 2026-11-16

A UI release: the teal accent is gone, one chip, filter and card system runs through every page,
the catalogue pages share one pattern with photo era tiles, /fly launches from the real pad of each
mission under a camera director, and 13 missions join the catalogue.

### Added

- **13 missions**: Kaguya, Chandrayaan-2, STS-1, STS-51-L, STS-107, Artemis I, Viking 2, Mars 2,
  MRO, Mariner 2, Chang'e 2, IM-1 Odysseus and Shenzhou 5 (139 in all), with models for Nova-C,
  MRO and Mariner 2 and a new Atlas-Agena B launcher.
- **Launch director** on /fly: a seeded camera sequence over the ascent (`?cam=classic` keeps the
  old view), and **real launch pads**: each launch draws the pad of its site and year (16 models).
- **IN THE SKY** on the deep-sky panel: where to find the object, with its constellation.
- **Era tiles** on /missions, /fleet, /programs and /missions/launches: one photo per era with its
  subject placed by hand, the era's count and agency colours.
- **List thumbnails** on the neighbourhood and outer-scale INDEXes; a meta line on every
  solar-system INDEX row.
- **Two-finger pan** on touch screens in /explore.

### Changed

- **Colour**: the UI accent is blue (`--color-accent`, `--color-state` #889fe7); no teal or cyan
  in UI states.
- **One chip, filter and card system** across Explore, the Worlds, the gallery, programs,
  missions, fleet, launches, the stations, /fly and /plan; one page shell for text pages; one type
  scale with an 11 px floor.
- **Catalogue pages**: /missions, /fleet, /programs and /missions/launches share search, FILTERS,
  the era strip, the agency row (one palette, "Show all" / "Show fewer"), the toolbar (sort, Grid /
  List) and one card size; /patches, /essays and /posters use the same card and grid.
- **Panels**: one header bar, a shared cap of five science links, Moon traverses in the Mars line
  style, Venus site galleries.
- **Plan to Fly**: destinations in five groups; the chosen rocket and payload carry into /fly.
- **Launcher timelines** pinned to published event tables (Shuttle SRB separation at T+123 s, MECO
  T+510 s; Atlas V 541, Delta II, Saturn V, PSLV, Delta IV Heavy, Ariane 5 ECA); Earth-orbit
  missions coast in orbit.
- **Home**: a two-column hero; **credits and colophon**: "Show all N" on every list and a totals
  line.
- **README, user guide and docs** retaken from the finished UI.

### Fixed

- The Science Lens panel no longer hides under the top controls on /explore and the Worlds.
- The /fly ACTIVE event note stays three lines inside the HUD.
- Worlds: a tap on the selected site's crosshair reopens its panel after the view shifts back from
  beside the panel; the imagery card sits just above the bottom-left controls near the ground;
  the flat true-scale view's scale bar no longer lies under "View from my location".
- Black hole rendering, with a minimal quality tier.
- Sitemap `<lastmod>` dates track the pages' real changes.
- A duplicate Russian Lab page title.

## [0.9.8] — 2026-11-11

A surfaces and polish release: sharper Mars and Moon imagery with more annotation rings, a
trajectory thumbnail for every mission, cleaner share cards, the prod bugs reported on 0.9.7,
fewer placeholder credits and stricter translation gates.

### Added

- **Mission trajectory thumbnails** for all 126 missions, drawn from /fly's own trajectory code.
- **Illustrated site maps** for 14 landing sites, with their image descriptions in 14 locales.
- **More annotation rings** on the Moon and Mars.
- **Translation gates**: coverage, English source-hash and length-ratio checks; en-US overlays for
  data sources and source logos, so their 13 translations are checked (33 names corrected).
- **Tooling**: `audit:images` classifies display-ladder rungs and cards; a CodeQL leak-flow job.

### Changed

- **Surface imagery**: Mars CTX regional layers are square-pixel and registered; Perseverance and
  Curiosity route tiles sit on the CTX frame (50–250 m); Phoenix is north-up; Earth pad patches
  cover 32 km.
- **Share cards**: a larger, label-free trajectory figure, inverted anatomy drawings, no captions;
  420 cards re-rendered.
- **Credits**: the placeholder ceiling drops from 239 to 71; all 1246 gallery square thumbnails are
  traced to their slot and 25 stale ones re-cut.
- **Footer**: "More" collapses below 1000 px (1450 px on the scene routes).
- Buttons dim while the page is still waiting for hydration after 600 ms.

### Fixed

- Globe: hover labels, smaller first icons, a click on a tag group fans it out.
- Surface: no nations footer in route view; Story tab order; the cutaway follows the surface
  chapter.
- Zoom dead zone: the selected site keeps a clickable icon down to its route or ring, and
  invisible markers no longer catch clicks.
- A tap where ring targets overlap opens the nearest ring.
- /explore HUD overlaps; the A–Z tab never sits under the footer.
- `check-seo` no longer truncates its report.

## [0.9.7] — 2026-11-08

A surfaces and accuracy release: site tags arrive by zoom stage on every body, a landing site's
STORY opens with how the craft came down and what it is made of, Mars rovers get a Journey tab,
mission blueprints and a zooming viewer join the drawings, and every fact-check finding, gallery
picture and credit was re-checked.

### Added

- **Site tags by zoom stage.** Screen-space tags replace the 3D markers: every route opens on a
  bare globe, icons appear first, cards later, only near the view centre, with touching tags
  grouped and the nation legend arriving with the first icons.
- **Landing sites tell how they landed.** The STORY tab opens with a landing-sequence sheet (entry,
  descent, touchdown, after landing) for 39 sites, the drawings of the craft on the surface, and
  36 exploded cutaways of the landers and rovers, each linking to its `/fleet` entry.
- **Mars rover journeys.** A Journey tab with the landing, stops and photos in sol order, a replay
  of the drive, an elevation profile and 24 photos pinned on the route. Spirit, Opportunity and
  Zhurong follow their real paths, coloured by sol.
- **Mission blueprints.** Indigo mission sheets for Voyager 2, Cassini, Apollo 11, Rosetta,
  Ulysses, New Horizons, Venera 13, Dawn, Galileo, Hayabusa2, Juno, BepiColombo, JUICE, Giotto,
  Sputnik 1, Vostok 1, Apollo–Soyuz and Pioneer 10, on the mission panel and in the colophon.
- **A viewer that zooms.** The shared image viewer zooms by wheel, pinch or double tap, and
  drawings open as a set (anatomy, then exploded view; landing sheet, then each craft).
- **A FAILED filter on `/missions`** for the five missions that missed their objective (Apollo 1,
  Apollo 13, Soyuz 1, Schiaparelli, Beresheet).
- **The second race on the Moon.** Long March 10, Mengzhou, Lanyue and PROMISE in the fleet,
  Chang'e 7 as a planned site, and a new section in the essay "The Practice Ground".
- **More site stories.** Venera 13, Vega 1, Vega 2, Mars 2, Mars 6, Artemis IV and Rosalind
  Franklin, all 14 locales; a story can end with a card to its essay.
- **Artemis 4 polar imagery.** A 400 km polar-stereographic square at the south pole, with real
  terrain at every zoom and no pinch.
- **More ground views.** Full-circle panoramas for Apollo 12, 14, 15 and 17 and Opportunity (Eagle
  Crater), pad panoramas at Gagarin's Start and Sriharikota; "Stand here" appears only where a
  ground view exists.
- **`/colophon`** lists landing sheets, exploded views and blueprints; each section shows 10 items
  with a Show all button, two to a row on phones.

### Changed

- **Planets are eccentric.** Earth and the other planets use their orbital eccentricity in the
  shared transfer model and on `/fly`, and the porkchop plots take the transfer velocity at both
  ends from vectors (ADR-095). The Mars delta-v is 5.53 (was 5.59).
- **Cards, covers and panel heroes use reviewed crop positions**, so heads and spacecraft are no
  longer cut off (55 heroes of 561 moved off the centre).
- **Smaller first loads.** The collectible card loads when a panel opens: `/missions` 133 to 112
  KB and `/fleet` 104 to 89 KB (brotli, as prod builds).

### Fixed

- **Fact-check.** All 793 findings re-checked against the live text and the remaining errors fixed
  in 14 locales; mission, fleet and site facts corrected (dates, masses, distances, launch and
  landing times). English fleet cards no longer show 101 stale taglines.
- **Galleries and credits.** Gallery pictures that were diagrams, patches, stamps,
  repeats or the wrong subject replaced or dropped across missions, fleet, sites, bodies and
  stations; credits traced to the file each picture is (311 placeholder credits remain, down from
  411). The rover traverse data (NASA MMGIS, PDS Geosciences Node) is credited on `/credits`.
- **Audio tours.** All 32 episodes re-listened against their captions; stages that missed their
  words or never moved the camera were fixed and re-timed.
- **Surface views.** Opening views face the right way, the nation legend fades instead of
  vanishing, Chandrayaan-3's context crop keeps real shadows, Earth re-entry descents load the
  day map, and `/fly` loops draw smooth paths.
- **Security scan.** 175 open CodeQL alerts triaged: 52 fixed in code, 7 dismissed with reasons,
  the rest removed by a scanner config.

## [0.9.6] — 2026-11-04

A translation and glossary release: the science, essays and program texts are read and fixed in
every locale, the glossary grows into a checked term list that links from article text, and a
round of navigation, label and accessibility fixes.

### Added

- **Glossary terms link from science articles.** Terms in article text open their glossary entry
  (a quiet dotted link, at most two per paragraph), in every locale.
- **Glossary terms in five chunks.** Orbit, transfer, spacecraft, mission and astronomy terms with
  each locale's binding form and definitions; the glossary lists the pages each term is used on.
- **Essay sections open like chapters.** Running number, display title and the movement's accent
  colour.

### Fixed

- **Translations.** Science, essays and programs sampled and fixed in all 13 locales: dropped
  sentences restored, wrong terms (orbit, landing, eccentricity, escape velocity, perihelion and
  aphelion and more) corrected, English left in labels and status lines translated, the
  astronomical unit and the kilometre written in each locale's own form, country tags and native
  names in each locale's form.
- **Navigation.** No horizontal overflow from 501 to 1219 px; the menu button covers tablets and
  touch screens, and the locale and contrast controls move into the menu on small screens.
- **`/explore` star labels** stay on screen and no longer print over each other.
- **Accessibility.** A skip-to-content link; page headings on `/missions`, `/fleet`, `/plan`,
  `/explore` and `/fly`; panels honour reduced motion; dimmed text has more contrast; the `/fly`
  timeline announces the mission day; formulas are readable by screen readers; the landing image
  and the gallery viewer describe their images in each locale.
- **Credits.** CelesTrak listed on every page that uses its station data; the Galileo gallery
  render credited to its source.

## [0.9.5] — 2026-11-04

A `/fly` and surfaces release: the 3D models fly every mission, flight events and paths follow
the record, `/fleet` gets true-scale line-ups, rovers drive their mapped tracks, and the Moon,
Mars and Earth surfaces gain a context layer with pages that explain how the imagery is stacked.

### Added

- **Line-ups on `/fleet`.** Every modelled launcher, and every crewed and cargo craft, side by
  side at true scale, with people and landmarks from around the world for scale. Loaded only
  when a line-up opens.
- **The models fly.** Showcase craft at launch, in orbit and in cruise, 20 new craft; the Apollo
  stack in flight order with its launch escape tower; Zhurong and the small-body landers fly their
  own craft; every mission has its own model.
- **Flight plan on `/fly`.** Every launch and descent beat on a time axis, the active one lit.
- **New flights and beats.** DART's impact on Dimorphos; Beagle 2's descent from Mars Express;
  the Sun as the arrival target for Parker and Solar Orbiter; flyby missions without an
  `/explore` trajectory fly past their flyby bodies; a lander's arrival frames its landing site in
  daylight; sourced flight events for 10 Moon missions and Mariner 10.
- **Surface imagery context layer.** A wider image of the ground around every Moon, Mars and Earth
  site, between the globe and the regional view, and three science pages (Moon, Mars, Earth) on
  how the layers work, which missions and instruments made them, with diagrams. A "How this
  works" link on the imagery card opens them.
- **Photos** for Ryugu, Eros, Itokawa, Bennu and Vesta.

### Fixed

- **Flights follow the record.** Cruise legs fly the real coasting conic (Lambert) from the
  injection burn, including escape orbits; 18 direct Mars transfers regenerated; Moon flights
  reach the Moon on the real date; 25 flyby events, six flyby distances and several landings and
  returns moved to their sourced dates; real targets and paths for comet, asteroid, Sun and
  multi-flyby missions.
- **Re-entries fitted to mission reports.** Mercury, Vostok, Voskhod, Apollo, Gemini, ASTP and
  Dragon; the Earth E+ clock counts real seconds; Apollo 8 re-enters in the Apollo CM.
- **Launch and staging.** The first 22 s read as a climb from a camera fixed on the ground; stages
  dropped near orbit slide away in view; arrays stay stowed until separation; orbit-insertion
  plumes about one craft length.
- **Rover tracks.** Apollo 15 and 16, Lunokhod 1 and 2 and Yutu-2 follow the tracks the LRO Camera
  team mapped; Curiosity and Perseverance follow NASA's localized drive paths, with stops at their
  sourced sols. Route tiles re-cut along them, laddered, credited and described.
- **Sites.** Landing coordinates from LRO-located positions; partial Moon panoramas open on their
  photograph; Earth launch pads on a cloud-free 2025 mosaic, with the imagery card naming each
  source and licence.
- **Records.** MMX launched (active, 14 locales); Starship's Mars demo cancelled and the crewed
  concept deferred; asteroids and Kuiper-belt objects no longer labelled "interstellar visitor".
- **Logic that read translated text** (round trips, flight events, site marker categories) now
  reads the English source.
- **Translations.** New flight events, small-body descriptions, panoramas, traverse captions and
  photo alt text in every locale.
- **Accessibility and links.** The footer ABOUT menu stays open on the way up to its items;
  browse-page filter labels and pills pass AA contrast; the weekly link check's dead links fixed.

### Changed

- **Every Grafana panel** on the Orrery dashboards has a description.
- Earth pad imagery is CC BY-NC-SA (EOX); the project is non-commercial.

## [0.9.4] — 2026-11-03

A `/fly` realism release: every launch flies its real rocket and staging, orbiters fire the
engine that captured them, and every non-Earth descent flies its sourced timeline. Plus
translation, accessibility and image-credit fixes found by browser scans.

### Fixed

- **Launches fly the real vehicle.** Each mission departs Earth the way it really did: the
  launcher is one connected stack, stage-and-a-half Atlases and air-lit cores and strap-ons stage
  as they really did, the spacecraft rides its stage through the injection burn, and
  stage-then-kick departures burn, separate and fire the kick stage. New models, engines and
  sourced profiles for Long March 3A / 3B/E / 5, PSLV-XL, LVM3, H3, M-V, Ariane 1, Ariane 5G+,
  Delta II (7925 and 7925H), Delta IV Heavy, Atlas-Centaur, Atlas-Agena, Titan II G, Titan
  IIIE-Centaur, Titan IVB-Centaur, Falcon Heavy, New Glenn, Molniya-M, Athena II, the R-7 family
  (Vostok-K, Voskhod, Soyuz, Sputnik 8K71PS), Proton-M / Briz-M, Proton-K / Blok D and SLS Block 1.
  The rocket stands up at liftoff without attitude snaps or camera jitter, one flame per engine,
  and the camera follows the separated spacecraft after cutoff.
- **Descents fly their sourced timelines.** Mars entries ran 20–35 minutes; they now take the
  reconstructed 5–7. Moon landers brake, pitch over and burn off propellant through braking,
  approach and a vertical final (Apollo 11 758 s vs 755 real). Venus, Titan and Jupiter use the
  atmospheres their probes measured (Pioneer Venus, Huygens, Galileo), so Venera 13, the Vegas,
  Huygens and the Galileo probe land or lose signal when they really did. Mars 3 soft-lands, as it
  did; Luna 9, SLIM, Tianwen-1 and the small-body landings start from sourced points. The descent
  clock no longer stalls at E+00:00 on lunar and Venus descents.
- **Lander arrival facts are derived from the descent profiles**, with a test that keeps them in
  step.
- **Lunar orbit insertion is LOI**, not MOI, on 12 Moon missions in every locale; Clementine's
  trans-lunar injection is on day 9, after its checkout in Earth orbit, not day 0.5.
- **Translations.** English left on `/fly`, `/explore`, `/earth`, `/mars`, `/moon` and the
  top-level pages, found by a browser scan of every locale, is translated by hand; `/fly` flight
  events and orbit band names in 13 locales; distance units follow each locale; program texts
  fixed in 7 locales; plural counts on `/credits`.
- **Accessibility.** The axe gate covers dynamic routes; contrast and link fixes on five of them
  and on the mission type line.
- **Image credits.** Every gallery image has a credit row; 29 placeholder credits replaced by their
  real sources; insignia and photo authors no longer cut at 50 characters or carrying HTML; NASA
  works are no longer marked public-domain-old.
- **Offline download** carries image alt text for every locale.

### Added

- **Orbit insertion** fires the engine that captured the spacecraft, with its sourced burn
  (engine, minutes, Δv), and burn plumes point the right way.
- **`?debug=1` on `/fly`** shows the live planetary descent (altitude, speed, g, beat, outcome).
- **Checks:** a weekly outbound link check, the route budget counts CSS and dynamic imports, a
  GlitchTip 30-day baseline report, and an e2e that mounts every descent archetype.

## [0.9.3] — 2026-11-02

A links and credits release: every 404 the site caused or answered is fixed or redirected,
every dead outbound link is replaced or removed (0 dead of 5,947), no third-party tracking tags
ride on outbound links, and image credits that named Commons files which never existed now
credit the real source. New checks keep it that way: in-app links in all 14 locales, the
outbound link report, and the prod 404 report.

### Fixed

- **Files that carry the app version now match it.** The offline download manifest
  (`data/offline-manifest.json`) still said 0.9.1 on the 0.9.2 site, and the tech bill of
  materials said 0.9.1 and listed stale dependency versions. Both are regenerated, and a new
  `check-version-sync` step in `validate-data` fails when the offline manifest, the tech BOM, the
  iOS app version or this changelog's section differs from `package.json`.
- **Broken links and 404s.** Program pages' fleet links (989, every locale) opened the fleet
  page with nothing selected; several essays, stories and the Serbian Viking stories pointed at
  missing ids or images; fleet panels, mission panels, mission cards and /credits asked for
  images that do not exist. All fixed, and 150 dead outbound links were replaced (the same
  publisher's moved page, else a Wayback copy, else Wikipedia) or removed where the source never
  existed. Crawler-guessed image paths, `/about`, `/favicon.ico` and `/sitemap_index.xml` now
  redirect; `/.well-known/traffic-advice` exists.
- **No third-party tracking tags on outbound links.** Commons' `utm_` tags rode along on 664
  image-credit links; stripped, and the build strips them. 47 credits that the tags had broken,
  and two diagrams credited to NASA instead of their authors, now carry the right author and
  licence.
- **Image viewer.** Thumbnails no longer show on landscape phones, and 3D scenes pause behind the
  open viewer (each step on /iss took ~800 ms).
- **Translations.** A failed language bundle no longer fires a guaranteed-404 per-file request;
  the failure is reported to analytics instead.
- **Image credits that named Commons files which never existed.** 61 credit rows pointed at
  invented Commons titles. 31 recommendation covers now credit their real source (the film's
  Wikipedia poster, the book's Open Library page, the show or site). 28 mission, site, small-body
  and star photos were matched to the real NASA, Commons or agency image by picture fingerprint
  (dHash) and checked by eye. Four square thumbnails that showed a different, unsourced picture
  are re-cropped from their credited image. One photo (MMX) has no source found and says so.
  The outbound link report now shows 0 dead links (34 unreachable from the checking network).

### Added

- **Link checks.** `check-data-links` (in `validate-data`) checks every in-app link, query
  parameter, id and asset path held in data, overlays and messages for all 14 locales;
  `check-external-links` checks the ~6,100 outbound links readers can click and writes
  `docs/provenance/external-link-check.md`; `prod-404-report` lists what prod answered 404 to and
  whether it still does. Runbook: the `orrery-link-health` skill.

## [0.9.2] — 2026-10-31

A quality release: the translations were read field by field and corrected in every
language, hard-coded English in page and panel markup was translated, a site-wide **glossary** was added,
and the code went through a tech-debt pass (shared panel parts, the `/explore` page split,
robustness fixes on the Lab API and MCP server, size budgets, an accessibility gate). More of
the tech debt and further translation checks follow in the next release.

### Translations

- **UI strings read in full** in all 13 languages (the ~1,980 short labels), with checks for
  label variants, words read in the wrong sense and English left in.
- **Hard-coded English in page and panel markup translated** (headings, empty states, panel
  text), with a scan guard against new hard-coded text; some TypeScript label maps remain.
- **Content read field by field against the English**, garbled or wrong text retranslated:
  fleet and missions in every language; catalogue, places and universe pages where samples
  found errors; the science explainers in Russian, Chinese and French. A fresh sample after
  each round found no broken text.
- Site-wide fixes: Moon-landing words used for Mars or comet landings, long-scale
  billion/trillion errors, English thousands separators, untranslated asteroid and rocket
  labels, orbit-region names left in English, one spelling per name per language (Soyuz,
  porkchop plot).
- Two errors in the English source corrected in all languages: the Hill sphere (Earth is
  ~333,000× less massive than the Sun, not 80×) and the Apollo suits (twelve moonwalkers,
  twelve custom-fitted suits).

### New

- **`/science/glossary`** — the site's technical terms, with an A–Z bar that follows each
  language's alphabet.
- **Missions that never flew** get a CANCELLED status (Apollo 1).
- Satellite and belt images open in the lightbox like every other panel.

### Fixes and robustness

- **Lab API**: a whole-request deadline on `/ask`, question and tool-call caps, refresh-token
  TTL, client eviction that spares clients in use, survival of a corrupt `state.json`; refuses
  to start in production without its model gateway.
- **MCP server**: 503 with Retry-After (not 401) when the token issuer is unreachable.
- **Launches feed**: retries Launch Library 5xx and network errors; the refresh runs off the
  hour; the prod refresh log is trimmed.
- **Accessibility**: an axe gate on every static route; serious findings fixed on 12 routes.
- **Native apps**: Android geolocation on API 24–30; app versions follow `package.json`; iOS
  privacy manifest; offline packs kept out of iCloud and Auto Backup.
- Fleet engine panels with two Isp rows render; station module selection keeps the language;
  the lightbox sits above the site nav on `/explore`; URL mirrors start from the address bar.
- Observability: breadcrumbs scrubbed on web and servers.

### Under the hood

- Shared panel parts: one tab row, hero image, lightbox, gallery grid and link tiers for every
  detail panel.
- `/explore` split from one page into route components (11 steps); `/iss` and `/tiangong`
  share one station route; the 5,883-line physics registry split into 13 family files.
- Per-route JavaScript size budget (brotli) in the build; alt-text maps load on first use
  instead of shipping in every page.
- Production builds stub out the `/dev` pages; generated science indexes are no longer
  committed.
- Schemas for 30+ data files that had none; mission index status and year enforced.
- Unit suite 11.5 s → 6.7 s; CI runs on tech-debt and e2e branches; native-build workflow for
  Android and iOS.
- Dependencies: Vitest 5, TypeScript 6, OpenTelemetry 3, @anthropic-ai/sdk 1.3,
  @google-cloud/text-to-speech 7.2.

## [0.9.1] — 2026-10-23

The first release since 0.8.1 (0.9.0 was never tagged). It adds the **Physics
Lab** (`/lab`) — a notebook, canvas and ask box over one tested physics kernel,
also exposed as an **MCP server** with OAuth sign-in — plus **collectible
cards**, guided **entry and descent** flights, a rebuilt launches feed,
**museums and observatories** on `/earth`, **42 launch pads**, every page and
image alt text **translated into 13 languages**, and a stability, image-weight,
security and accessibility pass.

### Museums and observatories on `/earth`

- **Museums** where flown hardware is on display: pins on the globe, a museum
  card with a hero photo of the place, and "You can see this in…" on the object
  pages; test articles, flown parts and sister units are told apart (PRD-027,
  #617).
- **Observatories**: pins, a card per telescope, "Where this is done" on the
  science pages and an article on detecting extraterrestrial life (PRD-028,
  #320).
- 3D markers in the launch-pad style: a flown capsule for museums, dishes and
  domes for observatories, at lander weight.
- Layer chips grouped **ON EARTH** (launch pads, museums, telescopes) and
  **IN SPACE** (stations, telescopes, constellations, comsats), each group
  header a master switch; launch pads get their own chip.

### Earth launch pads

- **17 new pads** — Cape Canaveral LC-17, Wallops LP-0, Kourou ELS and ZLV,
  Baikonur 81, Vostochny 1S, Wenchang LC-201, Uchinoura, Naro, Sohae, Semnan,
  Palmachim, Rocket Lab LC-1, Woomera, Hammaguir, San Marco and Alcântara — each
  with text in 14 languages, a gallery, satellite tiles, a card and its launches.
- **Launch attribution** — "Launches from here" credited other cosmodromes' pads
  (566 Plesetsk launches sat on Baikonur's Gagarin's Start); a pad name now has
  to match its location. Gagarin's Start merged into Baikonur 1/5, its old link
  redirects; Plesetsk is the cosmodrome entry.
- **Locations** — Baikonur 31/6 was 8 km off, Kourou ELA-4 off its pad, Woomera
  ~1 km off (now Launch Area 5B, ±50 m); San Marco carries a 700 m uncertainty
  because sources disagree which platform is which.
- **Satellite tiles** — tiles are refused when the pad is off-centre or more than
  1% is black. 13 tiles re-fetched centred (Wenchang LC-101's was open sea);
  Vandenberg SLC-4E's close-up was all black (no NAIP coverage) and Kourou's
  "0.5 m IGN" was 10 m imagery — both are now Sentinel-2 and credited as such.
- **Pad panels** show year and position; the lander cells (landing, EVA,
  samples, crew) are gone. Status badges are translated, and a retired pad
  reads RETIRED.
- With a site's details open, the scale bar, altitude, imagery card, locate
  button and INDEX tab no longer cover the panel, the nation legend or each
  other.

### Translations

- Every overlay, UI string, mission event and image alt text is translated into
  all 13 locales (alt text was ~1,356 of 4,076); science search works in the
  reader's language.
- Names are written as each language writes them — a curated glossary of
  people, bodies, places, facilities and agencies, origin-language names for
  vehicles (Союз МС in Russian, 神舟 in Chinese), native star names — checked
  by a name-drift gate.
- Several review rounds, string by string, across essays, science, programs,
  fleet and missions.

### Content and images

- Artemis: the 2026 architecture (III an Earth-orbit test, IV lands, V added)
  with new galleries, in 14 languages.
- Chandrayaan-3's invented TCMs replaced by ISRO's published manoeuvres;
  mission events and flight timelines agree; `/fly` no longer invents Δv.
- Images: 113 off-subject gallery images replaced, no gallery repeats a photo,
  a near-duplicate gate that sees every master; credits fixed for ~900 images
  (wrong file, placeholder or wrong licence); 1,400+ English alt texts rewritten
  from the pictures.
- China's crewed programme is CMSA, not CNSA.

### Physics Lab (`/lab`)

- **Sealed physics kernel** — orbital, transfer, ascent, descent, propulsion and
  satellite code carved into `physics/` behind a public barrel and an ESLint
  purity gate (#459, #504–#508). A frozen `FormulaDef` / `FigureSpec` / `Goal`
  contract, a formula registry (64 formulas), and a bidirectional goal-coverage
  CI gate (#509–#511, #525).
- **Notebook, Focus and Canvas** — the `/lab` route with a recompute engine,
  `?nb=` share links, localStorage, `.orrlab.json` save/load with codec volume
  caps (#512–#514, #461); a spatial Canvas view with promote-to-Notebook and a
  shared card-state owner (#463).
- **Goals** — guided ladders from Tsiolkovsky and the Moon landing through
  Mars (transfer window, atmospheric EDL), Venus, Titan, Jupiter, Mercury, micro-g
  small worlds, escape and gravity assist, moon phases, eclipses, ISS passes,
  orbit choice, planet elongation, a deep-space mission planner, and an
  "Apollo: there and back" capstone (#526–#531).
- **Figures** — SVG and canvas heroes (orbit shell, ground track, sky chart,
  porkchop, entry corridor, force diagrams), whole-mission flight maps (ADR-090),
  a formula glossary, per-formula learn-more links, and 25 operator-approved
  goal illustrations carrying a fixed register badge (#536).
- **Strings and encyclopedia** — all `lab.*` keys in 14 locales behind a parity
  gate; six Lab-derived `/science` articles (#32).
- **Ask** — a conversational scenario assistant: `compose_scenario`, named
  targets, multi-turn memory and `update_scenario` refinement, with the server
  recomputing every number (#535, #539–#543).

### MCP server and Lab sign-in

- **Kernel as MCP tools** over Streamable HTTP; all 64 formulas are exposed
  (#462, #464).
- **OAuth 2.1** — a `lab-api` authorization server (PKCE-S256, Google OIDC,
  fail-closed allowlist re-checked on refresh, ES256 JWTs) and an MCP resource
  server that verifies them (RFC 9728 metadata). Dynamic Client Registration lets
  the connector URL be pasted into Claude.ai (#533, #534, #464). Sign-in is an
  allowlist beta.
- **Station TLEs** — one served `/data/station-tles.json` overlay, one resolver,
  no browser egress to Celestrak (ADR-091); a daily refresh workflow; staleness
  disclosed on the `/explore` sky pass-hint and in `iss-pass`.

### `/cards` — collectible cards

- **352 cards** across missions, fleet, planets, natural satellites, small bodies
  and surface sites: a monochrome `CollectibleCard` template, build-time card
  PNGs, a Share action, and Open Graph share stubs under `/c/` (#547, PRD-036).
- Hero photo credit and attribution parties on every card; card chrome in all 14
  locales; stubs and the corpus are kept off the on-device bundle.

### `/fly` and Lab — descent and entry guidance

- **Range-control entry guidance** — a downrange DOF and a bank controller; the
  entry computer flies the flight (ADR-088).
- **Super-circular loft/skip model** for Mars lifting entries (Curiosity/MSL,
  Perseverance, Tianwen-1) and the Apollo 8 lunar return (ADR-089).
- **Kernel "systems" layer** — PEG ascent guidance, powered-descent guidance
  (shared by the app and the Lab) and re-entry lift-vector steering (ADR-087).
- Re-calibrated entry angle, sourced L/D and drag areas, and provenance markers
  (lifting capsules ~7 g → ~4.5 g).

### Launches and Earth sites

- **GCAT 1.8.8** is read by header name; first-flight flags come from source
  launch counts (#569). Two orphan curation ids pruned; the dead SpaceX source
  removed; NASA press-release dates claim day precision only, not a launch
  time (#603).
- **Earth launch pads** — Tier-2 terrain for every pad, with a disclosed
  Sentinel-2 fallback where no open sub-metre source exists, and Tier-3 ground
  panoramas for six (#546).

### Observability and privacy

- **Analytics opt-out** — cookie, GPC and DNT honoured, plus a `/privacy`
  disclosure page; the command-palette query is no longer sent raw (ADR-092).
- **Journey events** (`plan-run`, `explore-depth`, `fly-<act>`, `tour-complete`,
  …), and a fix for `app-load` being lost before the Umami script loaded
  (ADR-093). Read-depth, search-open and PWA-install events (#521).
- **Server-side observability** for `lab-api` and `mcp` (ADR-094); Umami server
  events use a browser UA (#579); logs carry `service`.
- **GlitchTip source maps**: prod builds emit hidden maps with debug ids and publish
  them as a deploy-run artifact for the homelab uploader; maps are never served (#595).
- **Resilience and SEO** — i18n bundle retry, smaller precache, `hreflang`
  sitemap and a language-suggestion banner (#517–#519).

### Readiness pass

- **Stability** — a throw inside `Sentry.init` no longer aborts client boot
  (#553); transient `/data/` fetch failures are retried and handled (#554); a
  failed service-worker update is no longer an unhandled rejection, and an
  install failure reports its cause (#588); the MCP transport logs why it returns
  400 (#590); four `state_referenced_locally` warnings resolved (#602).
- **Images** — per-slot `srcset` and 320/640 px card rungs: `/fleet` on a phone
  52.8 → 14.0 MB, measured on a dev server (#482); `/credits` thumbnails
  572 → 30 MB; Phobos texture 2.85 MB → 252 kB, with texture crops credited like
  their source (#596).
- **Security** — review recorded (#593): fork code cannot reach `workflow_run`
  jobs and the prod deploy job runs only for `main`; Permissions-Policy denies unused
  features (#601); `lab-api` JSON is `no-store`, null history turns are skipped,
  `/register` is capped (#597); unknown URLs return a real 404 (#604); dispatch
  inputs reach scripts via env and are validated (#600); the prod web container
  listens on loopback only, and `mcp` and `lab-api` drop all Linux capabilities
  (#599).
- **Translations** — the AR overlay (Exit AR, placement and sky hints, the sky
  layer toggles, the station-pass line with its compass points) is translated
  in all 14 locales; it was English everywhere (#608).
- **Accessibility** — Lab canvases carry `role="img"` on a wrapper (#594); alt
  text describes the picture, not the file, enforced by `validate-data` (#389).
- **Analytics** — `/science` read depth measures the scroll container, not the
  window; earlier numbers are invalid (#607).
- **Dependencies** — `@sveltejs/kit` 2.70.3, `sharp` 0.35.5 with an SPDX-aware
  licence gate (#591, #592), katex 0.19, in-range audit fixes (34 → 21 findings;
  the rest is dev tooling).

### Also

- Station TLE data refreshed by the daily bot (33 `chore(tle)` commits).
- `/explore`: black-hole lens layers and one lens for the stellar neighbourhood.
- Colophon table of contents; Lab placed last in the LEARN group; Hindi strings
  translated (#608).

### Internal

- **Node 22** everywhere: mise, every CI workflow, the pipeline-runner, `lab-api`
  and `mcp` images, and `engines` (#598). Node 20 reached end of life on
  2026-04-30.
- Workspace isolation for parallel checkouts, `npm run docker:e2e`,
  schedule-isolated e2e concurrency; mobile size budget 70 → 75 MB.
- Version 0.9.1, TA.md v3.4, ADR index and RFC status cleanup, finished
  working notes archived (#605); `/plan` porkchop spec re-enabled (#606).
- Dependabot bumps: Playwright, Svelte, Prettier, Capacitor, Docker and GitHub
  Actions.

## [0.8.1] — 2026-08-28

A correctness-and-polish point release on top of 0.8.0 — mobile/PWA fixes, a new
`/plan` transfer set, and a full physics audit of every orbital and sky
subsystem (independent review; ten findings, all fixed with expanded tests).

### `/plan` — transfers

- **Earth→Moon full TOF band** — the geocentric porkchop now spans the complete
  3–14 day transfer range via a high-branch (long-way) Lambert solve, not just
  the fast side (#308, ADR-085).
- **Nine planetary-moon porkchops** — Phobos/Deimos, the four Galileans, Titan,
  Enceladus and Triton, each a multi-leg patched-conic (heliocentric Earth→host
  + moon-orbit insertion) with an honest direct-capture upper bound (#308,
  ADR-086).

### Physics correctness (independent audit)

- **Arrival v∞ is now a vector** — the interplanetary and moon-transfer grids
  priced the arrival hyperbolic excess as a scalar speed difference, which
  collapsed on faster-than-Hohmann transfers and inverted the cost gradient.
  Split into tangential (√(µp)/r) + radial components (B1/S1).
- **Perihelion is placed at ϖ** — the porkchop and `/fly` conic phased position
  by mean longitude directly, pinning every body's perihelion at ecliptic
  longitude 0. Added the longitude of perihelion ϖ to the ephemerides and solve
  Kepler's equation properly (Pluto's 2026 distance now reads ~35.6 AU, not the
  mis-phased value) (S2).
- **Ascent HUD reads the true flight frame** — dynamic pressure, drag and heat
  flux now use air-relative airspeed (co-rotating atmosphere), thrust/TWR read
  the live engine state, the ∆v-to-orbit budget credits the launch-site rotation
  and targets the real orbit altitude, and parallel booster staging no longer
  double-counts (B2/S3/M2–M4).
- **AR sky pointing is precessed to date** — planet/Sun positions (J2000
  ephemeris) are now precessed onto the equinox of date before the of-date
  obliquity + sidereal-time steps, removing a ~0.36° framing error (verified
  against Meeus ex. 13.b) (M1).

### Mobile / PWA / platform

- **AR "look at the sky" on the installed PWA** now matches native iOS — the
  planetarium no longer hard-requires a camera grant and shows a dark-sky
  backdrop (#393).
- **Essays / long-view header gap** on the mobile PWA fixed — sticky nav with
  corrected flow padding, no more black band under the title (#491).
- **Edge caching + response-header contract** for the VPS Caddy edge (#387).
- **`$app/stores` → `$app/state`** migration completed (#359).
- **Full visual-regression baseline coverage** across 22 routes (#388).

## [0.8.0] — 2026-08-27

Orrery's biggest release yet. It becomes a **native mobile app with augmented reality**,
gains a **launch-to-orbit cinematic `/fly`**, extends `/explore` **across the observable
universe**, ships **33 space programs**, and reaches **full localization in 14 languages**.

### Native app + augmented reality (new platform)

- **Native iOS + Android apps** via Capacitor 7 — premium splash + app icons, a
  device-independent runtime target switcher, and a stream-first asset pipeline.
- **Augmented reality** (ARKit + ARCore) — tabletop planet/Moon globes, a "look at the
  sky" heading-gated mode, an auto-playing AR narrator, and AR-specific haptics, with
  Android↔iOS parity.
- **AR night sky — one sky, everything on it** (RFC-041) — point your phone up and the
  real sky is marked: Sun/Moon/planets/stations **plus** constellation figures, bright
  named stars, deep-sky objects (nebulae/galaxies/clusters), a horizon ring and today's
  sunrise/sunset points, on one screen with per-layer toggles. Planets are rendered from
  their real textures with correct phases and Saturn's rings; marker size tracks each
  body's apparent diameter (Mars grows toward opposition) and brightness drives a soft
  aura. Star-atlas typography, screen-space label declutter, and line-art ISS/Tiangong
  glyphs.
- **Sensory layer** — haptics, sonification, and gyro-driven parallax across the app.

### `/fly` — launch to orbit, made cinematic

- **"Scene 0" powered ascent** prepended to every mission: an integrated pad→orbit
  ascent-physics engine (thrust, gravity, drag, staging) as one continuous scrub.
- **Broadcast-grade camera** — a multi-camera cinematic montage with a shot language,
  cinematic re-basing warps at trajectory handoffs, and a live camera debug/tuning panel.
- 100% mission coverage via vehicle-string fallback + flagship matching.

### `/explore` — The Known Universe

- The zoom-out **scale ladder extended to 8 shells** — Solar System → Stellar
  Neighborhood → Milky Way → Local Group → Local Sheet → Virgo Supercluster → Laniakea →
  Cosmic Web (schematic, honestly badged not-to-scale).
- **Scale picker** quick-jump, **time playback** controls, and **message-object
  trajectories** (the interstellar craft and their messages).
- **New information architecture** — Explore (scale) split from a new **Worlds** group
  (Earth / Moon / Mars / Venus), a sectioned landing page, and a `/worlds` TV hub.
- A new **cosmology** tab in `/science` woven through the outer shells.

### `/programs` — 33 space programs

- First-steps → futures narratives for Apollo, Artemis, Ariane, Buran, Chandrayaan,
  Chang'e, and 27 more, with sourced insignia, a patches wall, and 3D module rosters.

### Catalog & content

- **Engines** as a new `/fleet` category (~22 curated engines).
- Deep-sky gallery, a regenerated posters set, mission + fleet **badges/patches**, and
  expanded credits/colophon provenance.

### Platform, quality & reach

- **Three.js r128 → 0.185** engine upgrade.
- **Full internationalization** — every UI string and content overlay across all 14
  locales; 0 missing keys.
- **Accessibility** pass (keyboard nav, ARIA, honest canvas labels).
- **Observability** — self-hosted error monitoring (GlitchTip) + privacy-preserving
  analytics (Umami), served over the tailnet via TLS; metrics/logs to Grafana Cloud.
- **TV mode** refinements across the hubs.

### Release hardening

- **Deploy chunk-skew guard** — after a deploy rotates asset hashes, a stale tab that
  lazily imports a now-404'd chunk reloads once to the fresh build instead of throwing.
- **Graceful WebGL fallback** — devices that can't create a 3D context show an honest
  "3D unavailable" notice instead of a crash (#474/#470/#430).
- **`/explore` cold deep-links** no longer throw when a `?context=`/`?id=` link is opened
  before the router initializes (#465).
- **DebugPanel lifecycle fix** — navigating away from a 3D route (`/iss`, `/tiangong`,
  `/moon`, `/mars`, `/earth`, `/fly`) no longer throws `lifecycle_outside_component` (#466).
- **`/explore` date readout** shows the viewer's **local** calendar day — it previously
  showed the prior day for negative-UTC-offset viewers (the Americas).
- **Interactive audio tour** — repaired three cue↔UI sync regressions from the release's
  screen/nav changes (collapsed `/missions` filters, an orphan `/explore` reset, the
  science-lens layers) and added a full-timeline e2e gate that drives every episode.
- **`/fly` launch sim — all 14 flagship launchers now reach a genuine orbit** (#416). The
  missing physics was Earth's rotation: the pad now carries its eastward launch credit
  (`465·cos(lat)`), with air-relative drag/steering — the reason the two most-equatorial
  vehicles (Ariane 5 @ Kourou, H-IIA @ Tanegashima) fell short. Plus PEG + lofted-boost
  guidance for genuinely low-TWR upper stages (Centaur/ESC-A/LE-5B) and spec corrections
  (real Shuttle Orbiter mass, Atlas V 541 variant). Ascent losses are now realistic.

## [0.7.3] — 2026-07-09

### Added

- **Tactical Scan + Science Lens on the surface routes** (`/moon`, `/mars`, `/earth`) — brings the `/explore` Tactical Scan readout and the sub-solar point / terminator + light-time HUD down to planet level. Tactical Scan is pinned to the right edge above the altitude chip. (#382)
- **Atmosphere voice** — tap-to-play real ambient audio (Mars wind, Earth wind) driving a Siri-style filled waveform, alongside a seasonal sun-march diagram and SPIN / GRAV / AIR instrument tiles. Audio provenance is surfaced in `/credits`. (#385)
- **"Sun is life" climate & seasons layer** — per-body climate bands (tropical / temperate / polar), an insolation / Goldilocks readout (solar flux vs Earth + atmosphere retention), and seasonal polar-cap breathing on Mars. (#386)
- **Science-Lens legend** — a contextual visual key showing the on-globe swatches / glyphs for whatever layers are on, plus a full Science-Lens i18n sweep across all 14 locales. (#386)
- **Mobile science-lens HUD** — the surface HUD (Tactical Scan, climate readout, legend) folds into the mobile bottom drawer via a SCAN tab. (#386)

### Fixed

- **Surface globe fit on portrait / mobile** — the planet globe is pulled back to fit the frame on narrow viewports; `/iss` + `/tiangong` stations get the same portrait framing so the solar arrays aren't clipped on load. (#386)
- **Station module gallery on mobile close→re-open** — opening a module, closing it, then opening a different one no longer leaves a blank or wrong hero image (a gallery fetch-race the effect now cancels on switch).
- **Mobile polish (Pixel 8 pass)** — the nav drawer sits above the surface HUD chips; native `<select>` options are readable in the OS picker (was white-on-white); the `/plan` "touch & hold" hint moved off the mission-type buttons; License / README fold under an "About" sub-heading in the mobile drawer; the "About" label is first-capped; the surface altitude chip clears the bottom tab row.

## [0.7.2] — 2026-07-05

### Added

- **Capability + orientation responsive layout** — the mobile / landscape UI now keys off `data-touch` + `data-orientation` attributes rather than viewport width. On touch the site footer moves into the nav drawer as a bottom section; in landscape the bottom drawer controls collapse into one row beside the scale / scrubber; drawer panels are width-constrained to the portrait-stack size and centre above the tab that opens them.
- **Searchable orbit / land object index for `/mars`, `/moon`, `/earth`** (modelled on the ISS module list). Desktop edge-handle toggle + mobile drawer tab; free-text search; per-item agency logo; click-to-focus that flies the camera and opens the detail panel; filters for domain (in orbit / on land), agency, era (year), and status. Earth combines launch sites (land) with orbiters (orbit).
- **Global internal-link checker** (`scripts/check-internal-links.mjs`) wired into `npm run build` + preflight. Crawls every prerendered HTML page and fails on base-less (`/foo` under a based deploy) or unresolved internal links — the class of 404 that base-less client navigations produce on the `/orrery/` GitHub Pages base.

### Fixed

- **Tour navigation is base-aware** — audio-tour `navigate` stages route through `${base}${target}`, fixing the `/science/transfers` (and every other stage) hard-404 when served under the GitHub Pages base path.
- **Back button across the mission → launcher → fleet card chain** — every detail→detail path now records the card chain, so the back button appears on the destination card.
- **Panorama touch-swipe direction** on surface routes — dragging now moves the view the same way the finger travels.

### Testing

- The i18n route-sweep (`tests/e2e/i18n-all-routes.spec.ts`) counts locale-script characters across visible text **and** accessible names (aria-label / title / placeholder / alt), so canvas-heavy routes (`/explore`, `/fleet`, `/fly`) stay green after the footer moved into the nav drawer.

## [0.7.1] — 2026-07-05

### Changed

- **PWA install + update reliability** — bundle the i18n overlays and shrink the service-worker precache from 4,456 to 355 entries; stop precaching ~1.7 GB of imagery (was blocking SW install on iOS); register the SW under the `BASE` path with silent update rollover; add guardrails so silent update-stall regressions can't recur.

### Added

- **`MobileControlsDrawer`** — a unified, non-blocking partial drawer. `/explore` and the surface routes (`/earth`, `/mars`, `/moon`) gain a 3-tab drawer accordion, a top control cluster across all five canvas routes, and a station accordion on `/iss` + `/tiangong`.
- **Card back-chain extended** to `/explore` bodies and surface sites; planet missions link to their real mission records with a detail-card back button.

### Fixed

- Mobile: flat-patch layout, stations-list close, `/fly` speed popover, lens stacking, surface chips, `/fly` accordion, `/plan` lens offset, and surface immersive-mode collisions; keep the mobile footer to one line (build date → tooltip); bottom-sheet scrim + z-order so detail panels always close.
- Preflight: clear dead-holder locks instantly + fail-fast on lock contention.

### Testing

- Migrate the mobile e2e specs to `MobileDrawerGroup`; fix a11y / hang regressions; regenerate visual snapshot baselines.

## [0.7.0] — 2026-07-03

### Added

- **`/fly` catalog backfill — 14 notable missions across 5 batches** (GH #341). Closes the post-throne-of-glory gap surfaced in the Batch 5 sweep — every mission now ships with mission JSON + flight.events + interplanetary_profile + i18n overlay + fleet refs + index entry.
  - **Batch 1 — Mars rover quad**: Mariner 9 (1971 — first orbiter of another planet), Spirit + Opportunity (MER twins, 2003), Phoenix (2007 — first confirmation of water ice in Martian arctic regolith). Commit `064d37bf8`.
  - **Batch 2 — Venus pair**: Magellan (1989 — radar-mapped 98% of Venus + first planned planetary atmospheric entry), Akatsuki (JAXA, 2010 — recovered from 2010 VOI failure on a 2015 backup attempt using attitude-control thrusters). Commit `34e02726e`.
  - **Batch 3 — Sample-return pair**: OSIRIS-REx (2016 — 121.6 g Bennu sample returned 2023; now OSIRIS-APEX en route to Apophis 2029), Psyche (2023 — first mission to a metal-rich M-class asteroid, ion propulsion + Mars assist). Commit `3516d05ea`.
  - **Batch 4 — Sun-skirter pair**: Parker Solar Probe (NASA 2018 — closest spacecraft to Sun ever flown, 9.86 R☉; first to enter the corona), Solar Orbiter (ESA / NASA 2020 — first detailed Sun-polar imaging via 33° heliographic inclination). Commit `72aedc105`.
  - **Batch 5 — New-body sprawl**: DART (2021 — first asteroid deflection by humans), Lucy (2021 — first mission to Jupiter Trojans, 12-year multi-flyby tour), Europa Clipper (2024 — largest planetary mission spacecraft, 49 Europa flybys), Hayabusa 1 (JAXA, 2003 — first asteroid sample-return). Commit `48c42ed5e`.
  - **Body-wiring sprint** (commit `91b8ed0db`): 10 new destination bodies first-class on `/fly` — Itokawa, Didymos+Dimorphos, Donaldjohanson, Eurybates+Polymele+Leucus+Orus+Patroclus+Menoetius — wired across all 15 §body-wiring touchpoints (DestinationId / PLANET_SIZES / PLANET_COMPOSITION / DEST_STYLE / FLYBY_RADIUS / labelToPlanetId / NON_CONTEXT_BODIES / DESTINATION_LABEL_COLORS / /plan switch / 14-locale messages / `/explore` planet overlays). DART now composes Dimorphos at impact; Lucy composes each Trojan at flyby; Hayabusa 1 composes Itokawa at station-keeping. The hero shot lands.
  - **Schema extensions**: `mission.schema.json` + `mission-index.schema.json` `dest` + `arrival_body` enums extended for small-body destinations; `validate-data` waypoint-radius lower bound dropped 0.1 → 0.04 AU for Sun-grazers; `validate-hero-coverage` FALLBACK_LADDER extended so missions can resolve via mars-sites / moon-sites / fleet-galleries gallery.
- **Surface Hotspots — full 4-tier stack across all 49 sites** (PRD-014 / RFC-017, epic #108). Mars + Moon landing sites render through a progressive zoom-aware tier system: Tier 0 silhouettes at overview → Tier 1 3D models at mid-zoom → Tier 2 LROC NAC / HiRISE patches at close-zoom → Tier 3 equirectangular skybox panoramas via "Stand at site". Coverage:
  - **Moon**: 18/18 sites with Tier 0-3 — Apollo 11-17 (NASA), Luna 9/16/17/21/24 (USSR / Soviet archive), Chang'e 3/4/5/6 (CNSA), Chandrayaan-3 (ISRO), SLIM (JAXA), Beresheet (SpaceIL). Honest editorial captions on low-coverage sites (telephotometer single-frames, descent-frame for Beresheet, museum-model frame for Lunokhod 2) — same pattern as Mars's mars3 / beagle2 / schiaparelli.
  - **Mars**: 18/18 sites with Tier 0-3 — Viking 1/2, Pathfinder/Sojourner, Phoenix, InSight, Spirit, Opportunity, Curiosity, Perseverance (NASA); Mars 3, Beagle 2, Schiaparelli, Zhurong (CNSA via Wikimedia), plus 5 historical landers with honest single-frame captions.
  - **License-allowlist additions**: CNSA-EDU, ISRO-EDU, JAXA-OPEN, SpaceIL-EDU, PD-Russia.
- **Image Pipeline v2 — vision-model scoring + smart cropping + curation loop** (PRD-018 / RFC-022, epic #148). Anthropic Sonnet 4.6 scores every image in the 1414-entry corpus (~$9 whole-corpus cost on Sonnet 4.6, far under the $80 ceiling). Per-image content-hash cache; granular CLI (`--segment` / `--mission` / `--agency` / `--source` / `--fleet-asset` / `--new-only` / `--changed-since`). Two new sidecars: `image-vision.json` (machine-scored) + `image-curation.json` (human deny-list). 1:1 / 4:3 / 16:9 pre-cropped variants enable MOBILE=1 bundle savings. Cost ledger with $50 soft / $200 hard 30-day rolling thresholds. Curation feedback loop: top-5 recent deny reasons injected as in-context bias into every scoring prompt.
- **Trans-Mars trajectory overlay on /fly** (PRD-014 #PF / GH #255). Heliocentric transfer-ellipse arcs for every Mars mission with departure_date + arrival_date — Mariner 4, Viking 1, MRO, Mars Express, Mangalyaan, Curiosity, Perseverance, Tianwen-1, Hope Probe, etc. Rendered as faded background arcs alongside the active simulation when activeDestination === 'mars'. Color-coded by status: neutral white (FLOWN), red-tinged (FAILED), teal (PLANNED).
- **a11y v0.7.0 subset** (PRD-007 / GH #256). Axe-core CI gate across 11 routes with 0 critical-violations enforcement (previously a logging-only pilot on 5 routes). Reduced-motion guardrail unit test banning re-introduction of `transition:fly/fade/slide/scale/blur/draw`. Screen-reader-only parallel `<ul>` navigation surface on 6 canvas routes (/missions, /tiangong, /moon, /mars, /iss, /earth) — each `<button>` fires the same panel-open handler as a canvas-marker click. Locale-aware alt-text accessor (`src/lib/image-alt.ts`) with en-US baseline auto-generated from `image-provenance.json` (3210 entries). Automated RTL probe spec asserting `<html dir="rtl">` on Arabic locale.
- **Trans-Mars overlay math reusable** — NEW `src/lib/historical-mars-arcs.ts` with `buildHistoricalMarsArcs()` helper + 5 unit tests. Pure function over mission JSONs; sim-day-zero epoch = 2026-01-01.

### Changed

- **Image-mime contract enforced** (GH #251). All fetchers now route .jpg writes through `coerceToJpeg()` (sharp round-trip, mozjpeg q85). New `scripts/audit-image-mime.ts` walks every static/images/**/*.jpg + asserts JPEG magic-byte (`ff d8 ff`); wired into `npm run preflight` as a fail-closed gate. One-shot repair fixed 167 PNG-bytes-in-jpg-extension files surfaced by the audit. Mime-contract documentation added to `docs/guides/image-pipeline-v2.md`.
- **Cislunar trajectory profiles populated for all 21 Moon missions** — change3, luna16, luna21, beresheet got their first `flight.cislunar_profile` entries via PRD-014 #PF Step 2a. Brings non-NASA Moon mission cislunar parity with NASA.
- **Fleet + mission gallery manifests** rebuilt from disk reality. NEW `scripts/rebuild-gallery-manifests.ts` walks every `static/images/{fleet-galleries,missions}/<id>/` and writes the truthful count map. Caught 6 stale-manifest false positives in the prior non-NASA audit.
- **Mobile-chromium e2e hardening** (GH #253). 7 flaky specs across earth/mars/explore/smoke gained `isMobile ? .tap() : .click()` + `networkidle` waits + 30s data-load timeouts.

### Fixed

- **SVG / corrupt-JPEG vision-scoring failures** — `scripts/score-images.ts` auto-skips `.svg` files (Anthropic vision API rejects them) and `.1x1/.4x3/.16x9.jpg` variant files (cascade-on-rescore bug).

### Earlier

- **Launches Calendar** (PRD-020 / RFC-023, epic #232). New `/missions/launches`
  route surfaces upcoming and historic global spaceflight launches in a single
  filterable calendar — banner of next 4 featured launches on `/missions`,
  consolidated filter strip (VIEW · TIER · DECADE · OUTCOME · AGENCY · YEAR)
  matching the `/missions` and `/fleet` pattern, chronological timeline with
  sticky month headers, per-row ProvenanceChip showing the full source chain.
  - **Multi-source agency-first data pipeline**: GCAT direct (Jonathan
    McDowell's General Catalog, CC-BY-4.0) is the historic primary; NASA RSS
    + SpaceX + ESA RSS are agency-direct upcoming sources where available;
    Launch Library 2 fills the gap for uncovered launches. Provenance chain
    on every entry, validated fail-closed.
  - **CC-BY ship-gate**: McDowell citation visible on `/missions/launches`
    footer, `/credits` LAUNCH DATA section, AND `/library` Launches data
    aside. Enforced by `validate-data.ts`.
  - **Build-cron refresh** (`refresh-launches.yml`): every 6 h pulls all
    providers + commits the diff under `orrery-launches-bot`.
  - **Mission-catalog backlinks**: 15 launches across the historic register
    auto-link to their `/missions` catalogue entry via a conservative
    name-substring heuristic — false-positive-NOT-OK.
  - **Per-launcher widget**: `/fleet/launcher/*` panels surface NEXT FLIGHT
    + RECENT FLIGHTS for the matching vehicle family.
- **`PillDropdown` shared component** (`$lib/components/PillDropdown.svelte`)
  — chip-styled dropdown with optional logo + search input. Used on
  `/missions/launches` AGENCY filter to handle 60+ agencies; designed to
  extend to other high-cardinality filters later.

## [0.6.3] — 2026-05-16

Mobile UX + reliability pass. Five user-filed mobile polish issues (#125-#129) plus three v0.6.2 follow-ups land together: missions density matches fleet, science-lens overlap on /fly cleared, space-stations black-canvas race fixed, deterministic e2e replacing retry-passes, release tooling made truly one-command, bundle warning silenced, and the encyclopedia gains two curated companion lists.

### Added

- **Reading list** at `/science/reading-list` (issue #128) — 8 curated beginner-to-intermediate space books (Cosmos, Pale Blue Dot, A Brief History of Time, The Right Stuff, Packing for Mars, Rocket Propulsion Elements, Fundamentals of Astrodynamics, How to Read the Solar System) + 5 long-form blog/journalism recommendations (Planetary Society, Casey Handmer, Eric Berger / Ars Technica, NASA Spaceflight Forum, Damn Interesting). Audience badges (beginner/intermediate/advanced), explanatory blurbs.
- **Watch list** at `/science/watch-list` (issue #129) — 7 sci-fi films (Contact, Interstellar, 2001, The Martian, Apollo 13, Moon, For All Mankind), 4 documentaries (For All Mankind '89, In the Shadow of the Moon, Cosmos: A Personal Voyage, When We Left Earth), 3 podcasts (Off-Nominal, MECO, Are We There Yet?), 4 YouTube channels (Scott Manley, Everyday Astronaut, Veritasium, PBS Space Time).
- Both new pages are anchored as tab cards at the bottom of the `/science` rail nav. New paraglide keys `science_tab_reading_list` + `science_tab_watch_list` in en-US; other 13 locales fall back to JS title-casing via the existing `tabLabel` helper (full localisation deferred to the next wave23 batch).
- **`scripts/release-rehearsal.ts` — interactive version bump + CHANGELOG scaffold** (issue #223). When the script detects `package.json.version` doesn't match the argument version, it offers to bump it via a `[Y/n]` prompt. When the CHANGELOG section is missing, it offers to scaffold a stub with today's date + empty Added/Fixed/Changed shells. Non-TTY contexts (CI, scripted) take the "no" default — the fail-closed contract from v0.6.2 #134 holds.
- **`.github/workflows/release.yml`** auto-publishing GH Release on tag push (was v0.6.2 work but properly exercised for the first time on v0.6.3 — confirmed idempotent on the v0.6.2 retag, marked Latest only for stable semver).

### Changed

- **Mobile mission tiles → 2-per-row** (issue #125) — `/missions` card grid uses `repeat(auto-fill, minmax(150px, 1fr))` on ≤600 px so the layout matches `/fleet` density (which the user prefers). Both surfaces carry agency logos so the same minimum-width floor works; very narrow viewports (<340 px) degrade gracefully to 1 column.
- **Equal-height cards in /missions + /fleet grids** (issue #225) — within a row, card heights now stretch to match the tallest. Was sizing to content, so a card with a long name + caveat sat taller than its neighbours and broke the visual rhythm. Two-line fix per file: `.card-li { height: 100% }` + `.card { height: 100% }`.
- **Science layers panel — collapsed-by-default on mobile, raised z-index** (issue #126) — the expanded panel was overlapping `/fly`'s CAPCOM ticker. Now ships as a strip on ≤600 px (tap to expand), max-height 50vh → 40vh, z-index 32 → 37 so the active interaction renders above the CAPCOM panel rather than under it.
- **`/science` wider page + flexible right rail** (issue #226) — `.page max-width 1200 → 1440 px`, right rail track `220px → minmax(220px, 320px)`. On viewports >1200 px the layout was sitting centered with empty margin on the right, and the right-rail section list couldn't grow into that space. Now wider viewports get more usable area and the section list claims some of it (capped so the prose column stays dominant). Mid-range (768-1024 px) behaviour unchanged.
- **`vite.config.ts` chunk-size warning ceiling 500 → 700 kB** (issue #224). Identified the two offenders: `three.module.js` ~513 kB (already auto-chunked by Vite, can't tree-shake further at the SvelteKit layer) and Paraglide's `messages.js` ~665 kB (per-locale split needs an `outputStructure: 'locale-modules'` change in inlang/project — deferred follow-up). Both intentional; raising the ceiling stops the build log from carrying a known-known every release. >700 kB is now the real regression flag.

### Fixed

- **Space stations 3D black-canvas on cold mount** (issue #127). `/iss` + `/tiangong` kicked off `startThree()` via `queueMicrotask` after `onMount` set `viewMode='3d'`, but queueMicrotask fires BEFORE the browser's first layout pass on a cold load — so `container.clientWidth` read `0` and the renderer was sized 0×0, giving a permanent black screen until something else triggered a resize (the workaround the user reported: navigating away and back). Fix: new `startThreeWhenSized()` wrapper subscribes a ResizeObserver to the container and starts THREE on the first non-zero size emit. Synchronous when container is already sized (no regression in the happy path).
- **/moon + /mars: rotate planet to face the deep-linked site** (issue #227). When a mission card's "to the surface" cross-link lands on `/moon?site=X` or `/mars?site=X`, the panel + halo open but previously the planet stayed in its default orientation — the site itself could be on the far side, invisible until the user manually dragged. New `faceMoonAtSite()` / `faceMarsAtSite()` callbacks (gated on a `face: true` option to `selectSite`) compute the longitude angle of the site and set `moonMesh.rotation.y` / `marsMesh.rotation.y` so the site lands on the camera-facing +Z hemisphere. autoSpin pauses so it stays put. Latitude isn't adjusted (camera moves would be a heavier change), but the longitude flip alone fixes the "site on far side" case the user reported.
- **/fly red-dot vs blue-tube split — root-cause rewrite** (issue #228). Five prior attempts (v0.6.1 sprite-tube alignment, v0.6.2 future-tube tip snap, plus three intermediate translations) treated symptoms. A debug log on the v0.6.2 build showed the gap between the TubeGeometry cross-section centroid and the spacecraft sprite peaking at 20.33 scene-units mid-arc (Earth orbit is 80 units, so the gap was visually huge). Root cause: `THREE.TubeGeometry` samples its curve via `getPointAt(arc-length uniform u)` even when the source `PolylineCurve3` overrides `getPoint(t)` to be a uniform-t lerp. For Kepler ellipses sampled at uniform true anomaly (`transferEllipse` in `mission-arc.ts`), adjacent-chord lengths differ by ~10× between perihelion and aphelion — so arc-length-uniform u disagreed with uniform-t parameter by exactly the gap we were chasing. Heliocentric tubes rewritten as one mesh per leg with a manual builder that places cross-sections at exactly `pts[i]` and a `ShaderMaterial` whose fragment shader paints bright if `vT<uProgress`, dim otherwise — boundary lands at the sprite by mathematical identity (proven numerically against a Kepler-shape unit test, zero gap across 100 sampled t values). Same shader-gradient treatment applied to cislunar phase lines (#228b): each phase line carries per-vertex `aT`, per-frame uProgress derived from `met_days` vs phase's `[start_met_days, end_met_days]` window. Net delete: outLineFuture/retLineFuture meshes, snapTubeTip vertex-mutation function + tipMutation cache, PolylineCurve3 class (now unused), v0.6.2 debug console.log. ~140 LOC added, ~210 LOC removed.
- **5 flaky mobile e2e tests — deterministic waits replacing retry-passes** (issue #222). v0.6.2's release rehearsal had 5 mobile-chromium tests passing on retry: `earth.spec` (satellite click) added a 150 ms `panel.waitFor({state:'visible'})` per click instead of bare `isVisible()`; `earth.spec` (ISS GALLERY thumbnails) bumped timeout 5 s → 10 s for image-load on slow CI; `fly.spec` (3D/2D toggle) swapped fragile role+name regex for `[data-testid="fly-view-toggle"]` + `not.toHaveText(initialLabel)`; `_helpers/nav.ts.clickNavLink` waits for the drawer link to be visible before clicking (covers `i18n-pt-BR.spec`); `mars.spec` (FULL MISSION CARD cross-link) dropped `waitForLoadState('networkidle')` (mars streams canvas textures continuously, never hits the 500 ms quiet window) + bumped cross-link timeout to 10 s.

## [0.6.2] — 2026-05-16

Reliability + release-tooling pass on top of v0.6.1. Tightens the e2e suite (deterministic readiness signals, body-text translation coverage, Linux visual baselines), removes a parallel-agent footgun in `validate-data`, and codifies the AGENTS.md release-readiness checklist as actual tooling — a one-command pre-tag dry run and an auto-publish GH Release workflow on tag push.

### Added

- **`npm run release:rehearsal vX.Y.Z`** (issue #134) — single command that runs preflight + e2e on both `desktop-chromium` and `mobile-chromium` projects, extracts the matching `## [X.Y.Z]` block from `CHANGELOG.md`, and creates a DRAFT GH Release. Fail-closed on any step. Codifies the AGENTS.md §"Before tagging or releasing" checklist so the rule is verifiable, not just documented.
- **`.github/workflows/release.yml` — auto-publish GH Release on tag push** (issue #135). Fires on any `v*` tag push. Extracts the CHANGELOG section, creates the Release with that body, marks Latest only for stable semver (pre-releases like `v0.6.2-rc1` don't bump the homepage marker). Idempotent — re-runs on a re-tagged commit update the existing Release. Eliminates the "tagged but no Release" failure mode that hit v0.6.0 + v0.6.1.
- **Mobile Cmd-K affordance in `/science`** (issue #137) — the encyclopedia search trigger is now reachable on ≤640 px viewports via a Search row in the hamburger drawer. Same `aria-label` as the desktop rail Search button, so `getByRole('button', {name: /Search the encyclopedia/i})` matches in both viewports. New `nav_search` paraglide key in all 14 locales.
- **`scripts/regenerate-visual-baselines-linux.sh` + `npm run regen-visual-baselines-linux`** (issue #132). Runs the pinned Playwright Docker image with a host-side `.linux-node-modules/` overlay so Linux visual baselines are generated bit-identical to CI's ubuntu-latest runner, without touching the host's darwin install. Six new `*-linux.png` baselines committed; the `test.skip(process.platform !== 'darwin')` guard from v0.6.1 is dropped.
- **`docs/guides/visual-regression-baselines.md`** — full regeneration workflow + commit conventions + three documented failure modes (esbuild arch collision, `/.npm` EACCES, non-deterministic renders). Cross-linked from `visual.spec.ts`.
- **`tests/e2e/i18n-body-text-desktop.spec.ts`** (issue #131) — desktop-only smoke covering 6 EU-Latin locales (de/es/fr/it/nl/pt-BR) asserting that a translated body-text token (`plan_empty_title`) actually renders. Closes the coverage gap the v0.6.1 `html[lang]`-only migration left: a silent Paraglide en-US fallback on a translated screen now fails the smoke instead of passing.

### Fixed

- **`/fly` 3D ↔ 2D hash-invariant flake — deterministic readiness signal** (issue #133). Replaces the v0.6.1 `data-out-vertex-hash` stability poll with ADR-056 hooks: `window.__flyArcHash()` + `window.__fly2DArcHash()` return the stable 11-vertex hash or `null` while hydrating; `window.__flyMissionId()` returns the id of the mission most recently committed to page `$state`. Reading from Svelte's reactive `$state` at call time eliminates the microtask gap between framework flush and DOM attribute write. Targeted run (12 cases): 5 consecutive runs, zero flake. Full suite: 62/62 in 1.3 min.
- **`validate-data` no longer scans untracked PRD/RFC drafts** (issue #136). Scoped the doc-gating-sentence check to `git ls-files docs/prd docs/rfc docs/adr` so a parallel agent's untracked draft can't refuse your unrelated `git push`. Staged-but-uncommitted files still get gated. Falls back to the filesystem walk if `git` isn't accessible (CI shallow-clone edge case). The stash-and-restore workaround from AGENTS.md §"Pre-push hook quirks" + CLAUDE.md §"Untracked PRD/RFC drafts" is dropped.

### Changed

- **AGENTS.md + CLAUDE.md** updated with v0.6.2 references: the new pre-push behaviour (#136), the release rehearsal script (#134), the auto-publish workflow (#135), and the linux visual baseline workflow (#132).

## [0.6.1] — 2026-05-16

A patch landing the day after v0.6.0 to stabilise CI / e2e, add a build-date stamp + README + CHANGELOG links in the footer, fix a long-standing `/fly` 3D sprite-tube alignment bug, switch the service worker to silent auto-update, and ship a space-themed VitePress docs site.

### Added

- **Footer build date + README + CHANGELOG links** — the footer now reads `Gallery | Credits | Library | License | README | v0.6.1 · 2026-05-16`. README is a separate link (back from being merged into the version pill); the version + deploy-date pill links to `CHANGELOG.md` on GitHub instead of the README. Build date is injected at build time via Vite `define` (same pattern as `__APP_VERSION__`), so it doubles as a quick-scan "this is the build live on GH Pages today" signal.
- **VitePress docs site — space theme + guides folder** — full `docs/` rewrite with a custom theme (`docs/.vitepress/theme/custom.css`) matching the production app palette (`--orrery-bg #04040c`, gold `#ffc850`, teal `#4ecdc4`, mars `#c1440e`); Bebas Neue + Space Mono + Crimson Pro from Google Fonts; static starfield + radial-gradient glow on the home hero (pure CSS, no images). Navigation revised: Home / Guides (user + translator) / Decisions (TA / ADR / RFC / PRD indices) / ↗ Live App. Footer + sidebar + tables + code blocks + custom blocks re-tinted; local-search input + outline-on-right + 640 px mobile breakpoint tuned. `npm run docs:build` green after fixing 15 dead links surfaced by the guide move.

### Changed

- **PWA service worker → silent auto-update** — `vite.config.ts` switches `registerType: 'prompt'` to `'autoUpdate'`. New SW bundles install silently on the user's next navigation instead of surfacing a "new version · refresh" toast that asked the user a question they couldn't answer with context. Modern PWA default (Twitter / Slack / Discord behaviour). Trade-off: a user with the app open for hours stays on the old version until they navigate — acceptable for an explorer / docs app. Drops `layout_pwa_new_version` + `layout_pwa_refresh` message keys across all 14 locales.

### Fixed

- **`/fly` 3D sprite-tube tip alignment** — the red dot lagged on outbound and led on return because `spacecraftPos()` and the in-frame `snapTubeTip()` lerp re-derived the spacecraft's position from the same waypoints through two independent code paths; algebraically identical, visually drifty under sustained playback. Refactored `snapTubeTip` to translate the tip cross-section directly to `sc.pos × SCALE_3D` (single source of truth), so the tube cone tip and the sprite are guaranteed to coincide every frame, on both arcs.
- **Mobile e2e regressions (hamburger drawer)** — 14 i18n locale-chip smoke specs + `fleet.spec` (`nav exposes the FLEET link`) + `smoke.spec` (`nav bar is visible …`) targeted the desktop `.center` nav strip, which is `display: none` on ≤640 px viewports since the v0.6.0 mobile-nav overhaul. New `tests/e2e/_helpers/nav.ts` exposes `clickNavLink()` + `localeChip()` — viewport-aware nav navigation, and the locale-chip locator is scoped to `[data-locale-picker]` so it doesn't collide with `button.chip` filter chips on screens like `/fly`. The remaining 2 affected suites (`fleet.spec` + `smoke.spec`) open the menu inline.
- **`/science` Cmd-K spec skipped on mobile** — the Search button is `display: none` on ≤640 px (desktop affordance, see `src/routes/science/+layout.svelte`); the two Cmd-K specs now `test.skip()` on mobile viewports.
- **Visual-regression baselines skipped on non-darwin** — `visual.spec.ts` baselines are committed as `*-darwin.png` (maintainer's machine); CI Linux looks for `*-linux.png` and reports "missing baseline" on every run. Suite now `test.skip()`s on non-darwin until linux baselines are committed too. Local darwin runs still execute the assertions.
- **`/library` axe scan timeout in CI** — 678 outbound-link rows × every axe rule exceeded the per-test 30 s playwright budget on cold Ubuntu runners (35–43 s in failing runs). Bumped to 90 s for `/library` specifically; other a11y-pilot routes stay on the default.
- **`missions.spec` count drift** — Apollo 13 shipped as the 37th mission (17th Moon entry) in v0.6.0, but the spec was still asserting 36 / 16. Bumped to 37 / 17 to match.
- **`fly-render-validation` 3D ↔ 2D hash-invariant flake** — Mariner 4, Apollo 11, and Apollo 17 occasionally failed on the first run and passed on retry. Bumped the `data-view='2d'` wait from 5 s to 10 s; swapped the locator to `[data-testid="fly-view-toggle"]` (more stable than a label regex now that the toggle row has five sibling panel-visibility buttons).
- **e2e workflow timeout 40 → 60 min** — the suite is 23–30 min steady-state, but flaky retries plus the `/library` axe scan push the worst case past 40. 60 min gives 2× margin without masking a runaway hang.

### Internal

- **`@playwright/test` 1.59.1 → 1.60.0** — dedup `playwright-core` to a single version so svelte-check no longer sees two distinct `Page` types (was blocking CI typecheck after `@axe-core/playwright` landed and pulled `playwright-core@1.60.0`).
- **`package-lock.json` regenerated with `--cpu=x64 --os=linux --include=optional`** — keeps the Linux-only native deps (`@emnapi/core`, `@emnapi/runtime`, `esbuild@0.28.0`, `yaml@2.9.0`) in the lockfile so GH Actions runners' `npm ci` doesn't reject the sync.

## [0.6.0] — 2026-05-15

The cislunar release. `/fly` learns Moon-mission geometry — every Apollo-class free-return, Artemis hybrid free-return, Chandrayaan-3 spiral, and Chang'e LOR rendered as its own per-profile trajectory in an Earth-centred view. The `/science` encyclopedia grows two new tabs (Observation + Life in Space). A new top-level `/fleet` explorer ships. And the visit starts on a real landing page at `/` instead of an explore-redirect.

### Added — cislunar `/fly` view (ADR-058)

- **Per-mission cislunar trajectory machinery** — `buildCislunarTrajectory()` parses each Moon mission's new `flight.cislunar_profile` (parking orbit, TLI ∆v + C3, translunar type, lunar arrival altitude / periselene, return ∆v) and produces a typed phase sequence (parking → tli_coast → lunar_arrival → tei_coast → reentry). 17 Moon missions populated (Apollo 11/13/17 + Artemis 2/3 + Luna 9/17/24 + LRO + Clementine + Chandrayaan 1/3 + Chang'e 4/5/6 + SLIM + Blue Moon Mk1).
- **Earth-Centred Inertial scene** at true Earth-Moon scale (`SCALE_CISLUNAR = 1/10 000`) — auto-engages for any mission whose `dest === 'MOON'`. Phase-coloured trajectory lines, ∆v annotation sprites, real Earth + Moon textures, moon-frame group that tracks lunar drift so lunar-orbit / descent / ascent phases anchor to the Moon as it moves.
- **Auto-zoom across phases** — camera close to Earth during parking / spiral_earth / reentry, pulled back across translunar coast, lerped in toward the Moon during lunar_orbit / lunar_flyby / descent / ascent. Mouse-wheel during a phase wins; next phase transition re-arms the lerp.
- **Moon-proximity override** — flyby-only profiles (Artemis II, Apollo 13) have no explicit `lunar_flyby` phase, so the camera now zooms whenever the spacecraft computes to within 80 000 km of the Moon centre, regardless of phase type.
- **8 science layers wired into the cislunar scene** at parity with heliocentric — hover, soi, gravity, velocity, centripetal, apsides, coast, conics. SoI rings sized to Earth (924 000 km) + Moon (66 100 km). Coast preview integrates a two-body Earth-gravity prediction forward 33 h.
- **Heliocentric auto-zoom** (interplanetary missions) — DEPARTURE close-up on Earth → wide cruise framing on the Earth↔destination midpoint → APPROACH close-up on the live destination. Mirror sub-phases for round-trips. Tube `drawRange` round-snaps to whole segments so the sprite stays aligned with the trajectory tip under close-up zoom.
- **2D cislunar fallback** for the `/fly` 2D toggle — same per-mission geometry rendered to canvas with Earth at centre and an auto-zoom on lunar phases.
- **Apollo 13** added as the 37th mission — free-return flyby with aborted LOI.

### Added — `/science` Observation + Life in Space tabs

- **Observation tab** (S1–S3 / issues #80 #81) — 7 sections covering Adaptive Optics · Black Holes · Coronagraphs · Interferometry · Space Photography · Spectroscopy · Wormholes. New ObservatoryShowcase strip on the space-photography section gallery imagery expanded to 96 observatory images across the fleet gallery pipeline.
- **Life in Space tab** (S2 / issue #80) — sections covering microgravity, radiation, IVA, EVA, lunar suits, long-duration life support, and crew-health topics. Three new suit-family sections (IVA / EVA / lunar suits) cross-link to `/fleet`.
- **`/science` now spans 85 sections across 10 tabs** (was 54 / 8). **71 hand-coded SVG diagrams** (was 62) — one per section + 10 tab covers, with the fail-closed integrity gate enforcing the count on every build.
- **Diagram polish pass** — S6 wave repaints 50+ existing diagrams across orbits / transfers / propulsion / mission-phases / porkchop / scales-time to match the latest design-system tokens (flag flips, blueprint accents).
- **`photo` field wired into section pages** — high-value imagery embedded on 18 sections (NASA / ESA observatory + agency photography), all with full image-provenance coverage.

### Added — `/fleet` explorer + space-suit category

- **New top-level `/fleet` route** — bill-of-materials view across the fleet (rockets, capsules, landers, rovers, orbiters, observatories) and now space-suits. Selection halos, per-planet pill colors on filters, Mars labels.
- **Space-suit category** — 13 suit-family entries (en-US) with full provenance + i18n wave 2/3 across 12 locales + sr-Cyrl manual overlays for the 3 new suit sections. Wired into `validate-data` + schemas. Krechet placeholder + sokol-m fallbacks. `linked_missions` use real mission IDs.

### Added — root `/` landing page (PRD-013 / UXS-013 / Issue #74)

- **Real landing replacing the `/ → /explore` 307 redirect** — hero (`ORRERY` 96 px wordmark + tagline + two CTAs), what-is-this section, why-this-exists section, multi-paragraph guided tour, 11-card grid covering every primary nav destination + `/fleet`, footer block linking to GitHub / README / License / Credits / Library / Technical Authority. Long-form scrollable single column, mobile-first (375 px → 1-col cards). 49 new `landing_*` keys translated to all 14 supported locales. Browser-locale auto-detection on first paint. 10 e2e tests on desktop + mobile.

### Added — Dutch locale + i18n coverage

- **Dutch (`nl`) locale** — 14th supported language (issue #72). Full UI bundle (711 keys) at 100% parity with the other 13 locales. Native name **Nederlands**, short tag **NL**, flag 🇳🇱. LocalePicker entry added between Italiano and Српски. Translations follow the ESA-NL physics/astronomy glossary; mission and agency proper nouns kept in original.
- **Dutch entity overlay tree** — full coverage across missions / planets / sun / rockets / earth-objects / moon-sites / mars-sites / iss-modules / iss-visitors / tiangong-modules / tiangong-visitors / scenarios (161 files).
- **`/science` overlay gap closed for es/de/fr/it** — 14 files (history/_intro + 6 history sections + space-stations/_intro + 4 space-stations sections + mission-phases/eva + scales-time/long-duration) translated for the four EU locales that already had partial coverage. Brings es/de/fr/it from 49 → 63 `/science` files each.
- **`iss-visitors/` overlays for all 13 non-en-US locales** — closes the en-US-only gap for cargo_dragon, crew_dragon, cygnus, htv_x, progress_ms, soyuz_ms, starliner. 7 files × 13 locales = 91 new files.
- **i18n wave 2/3 for 28 new sections + 13 suit entries** across the 12 non-en-US locales.

### Added — Mobile + Browser-locale ergonomics (ADR-057)

- **Browser-locale URL canonicalisation** (Issue #73 Gap 1) — auto-detected locales rewrite the URL to the canonical `?lang=de` form via `replaceState`, so bookmarks and share-links carry the locale. 10 unit + 5 e2e tests.
- **`orrery_locale` cookie for explicit locale overrides** (Issue #73 Gap 2 / ADR-057 Accepted) — single functional cookie (`SameSite=Lax`, 1-year, no PII), written only on explicit LocalePicker click. Sits between URL and `navigator.language` in the resolution chain. Auto-detect paths never write the cookie.
- **Mobile UX overhaul** — hamburger nav, collapsible `/fly` HUD on narrow viewports, compact `/science` section rail, footer-overlay improvements, per-planet pill colors.
- **Build version in footer** — `Credits | Library | v0.6.0` strip; version injected via Vite `define` from `package.json`.
- **Nav wordmark polish** — bumped to 36 px, vertically centred within the 52 px nav bar.

### Added — Documentation + tooling

- **Tech BOM generator** (closes #92) — `scripts/build-tech-bom.ts` writes [`docs/TECH-BOM.md`](docs/TECH-BOM.md) listing every npm package shipped or used at build time, with version + license. License-audited fail-closed in CI.
- **PRD-014 + RFC-017 — Surface Hotspots** (progressive landing-site exploration).
- **ADR-055, ADR-056, ADR-057, ADR-058** — `i18n` cookie scope, surface-map design, locale persistence cookie scope, cislunar `/fly` architecture.

### Changed

- **`/fly` left rail consolidated** — identity / navigation / flight-params / systems / spacecraft-state stack flush in one column. Top-controls bar puts FlightDirectorBanner + ScienceLayersPanel side-by-side instead of stacked vertically.
- **Solar / Cislunar `/fly` toggle de-scoped** (ADR-058 amendment) — Moon missions render exclusively in cislunar view; heliocentric Moon-mode no longer toggleable. The PiP context inset was also dropped during smoke-testing.
- **Mars + maps polish** — selection halos on `/mars` / `/moon`, label rendering for Mars sites, drop redundant README footer link.

### Fixed

- **CI e2e timeout** bumped 25 → 40 min for the v0.6 suite size.
- **`apollo13.jpg`** sourced + suit-diagram spec-panel fixes; `sokol-m` placeholder.
- **Tech BOM** GitHub-shorthand + LICENSE URL — unblocks the deploy.
- **Heliocentric tube/sprite alignment** under close-up auto-zoom — round-snap fixes the visible offset.
- **Artemis II cislunar zoom** — Moon-proximity check now fires for hybrid-free-return profiles that skip the explicit `lunar_flyby` phase.

### Dependencies

- **Bulk Dependabot bump** — vitest 2 → 4 · svelte 5.16 → 5.55 + 4 minor.

## [0.5.0] — 2026-05-09

The encyclopedia + explorers release. Three new primary nav routes (`/iss`, `/tiangong`, `/science`), a layered Science Lens of live physics annotations across every 3D scene, and end-to-end outbound-link provenance discipline.

### Added — `/science` encyclopedia (PRD-008 / RFC-011)

- **54 sections across 8 tabs**: Orbits · Transfers · Propulsion · Mission Phases · Scales & Time · Porkchop · Space Stations · History (plus a Space-101 editorial landing page).
- **62 hand-coded SVG diagrams** (54 per-section + 8 tab covers, engineering blueprint style — white-on-black with teal accents) per [ADR-035](docs/adr/ADR-035.md). Fail-closed integrity check chained into `validate-data`.
- **KaTeX server-rendered formulas** per [ADR-034](docs/adr/ADR-034.md) — client receives static HTML, no JS math library.
- **Right-rail navigation**, **Cmd-K search overlay**, narrative_101 lead-ins on every section.
- **Cross-screen `?`-chips** deep-link from every other screen straight to the relevant chapter.

### Added — `/science` integration with the rest of the app

- **`SCIENCE` tab** on every detail panel (MissionPanel, PlanetPanel, SunPanel, SmallBodyPanel, EarthObjectPanel, MoonSitePanel, MarsSitePanel, StationModulePanel).
- **Science Lens toggle** — nav button gates a layer of in-scene physics annotations across every 3D scene. Attribute-on-`<html>` state pattern (mirrors [ADR-029](docs/adr/ADR-029.md) high-contrast toggle).
- **Flight Director banner** on `/fly` — 5-phase narration (Departure · Trans-X Injection · Cruise · Approach · Arrival), each phase deep-linking to the matching `/science` section.
- **Why? popovers** explain individual numeric labels in context across every panel — click-only inline popovers that explain a value (distinct from the `?` chips that navigate to `/science`).
- **Mission Sandbox** layered onto `/plan` porkchop — pin one cell, click another → ΔDEP / ΔTOF / Δ∆v compare panel. Pin clears on destination change.
- **Conic-section side panel** on `/fly` (lens-gated) — classifies the current arc shape (circle / ellipse / parabola / hyperbola) live from specific orbital energy.

### Added — Science Layers (lens-gated)

Twelve sub-toggleable layers behind the lens. Each can be turned on/off independently from the `Science Layers` panel that appears when the lens is on:

- **Spheres of influence** — translucent rings showing where each body's gravity dominates.
- **Hover info cards** — live numbers (heliocentric speed, distance, gravity, light-time) on any planet.
- **Gravity vectors · Velocity vectors · Centripetal arrows** — log-scaled arrows with values printed at the tip so magnitudes can be compared across planets.
- **Apsides + true anomaly** — perihelion / aphelion markers + a live `ν = 42°` callout that travels with the body.
- **Engine-off coast preview** — dotted projection of where the spacecraft would drift if the engine cut right now.
- **Conic-section family panel** — see above.
- **Microgravity axes** — zenith/nadir, prograde/retrograde, port/starboard on `/iss` + `/tiangong`.
- **Atmosphere shells** on `/earth` (Kármán line, 100 km) and `/mars` (~120 km).
- **Tidal-lock indicator** on `/moon` — marks the always-Earth-facing hemisphere.
- **Ozone holes** on `/earth` — polar ozone-depletion zones (Antarctic + Arctic).

### Added — ISS Explorer (`/iss`) — PRD-010 / RFC-013

- **18 modules** (every USOS + ROS module + visitors) with per-module 3D pickability (raycast-driven panel open) plus hover outlines and emissive selection pulse.
- Full module panel: **OVERVIEW · GALLERY · TECHNICAL · ANATOMY · SCIENCE · LEARN** tabs.
- Per-module agency badges in the drawer (NASA · ESA · JAXA · Roscosmos · CSA).
- Sun-tracking solar-array animation.
- Microgravity axes lens-gated overlay.
- Orbit-regime banner with WhyPopovers on altitude / inclination / period.
- Hand-drawn ANATOMY diagrams for 9 visiting spacecraft (Crew Dragon, Cargo Dragon, Cygnus, Soyuz MS, Progress MS, HTV-X, Starliner, Shenzhou, Tianzhou).

### Added — Tiangong Explorer (`/tiangong`) — PRD-011 / RFC-014

- Tianhe core + Wentian + Mengtian lab modules with sun-tracking gallium-arsenide arrays.
- Three docked-vehicle slots (Shenzhou, Tianzhou, plus visiting spot).
- 2D blueprint views (top + side projections).
- Same module-pickability + microgravity-frame overlays as `/iss`.
- ADR-048/049/050 lock the asset pipeline, module pickability rules, and low-end fallback contract.

### Added — LEARN-link stewardship — ADR-051

- **Per-link provenance manifest** (`static/data/link-provenance.json`) — every external LEARN link is sourced + AJV-validated.
- **`LinkCredit.svelte` + `LearnLink.svelte`** components render attribution under outbound links.
- **Agency-portal native-language priority** for non-US entities (Roscosmos before NASA mirror, ISRO before press releases).
- **Public `/library` page** — bill-of-links across the entire app. (Mission Library renamed to Mission Catalog to free the word.)
- **`scripts/check-learn-links.ts`** chained into `npm run fetch` with freshness gating.

### Added — Test infrastructure (e2e hardening)

- **Replaced 8× `waitForTimeout(<magic>)`** with deterministic readiness signals across earth / mars / moon / fly tests: `data-objects-count` / `data-sites-count` / `data-view` / `data-sim-day` / `data-sc-phase` attributes.
- **Canvas-click tests** on `/iss` + `/tiangong` use `window.__pickAt()` test hook + `canvas.click({position})` (bypasses overlays). Replaces a flaky spiral-search pattern that raced GH-Actions software-rasterizer WebGL.
- **`/iss` + `/tiangong` perf-fallback** (FPS<20 → list mode) skipped under `navigator.webdriver` so canvas-click tests don't have the canvas yanked out from under them in CI.
- **e2e job duration** dropped from 25-min timeout to 16-min clean pass.

### Changed

- **`/missions`** rebrand: "Mission Library" → **Mission Catalog** under [ADR-051](docs/adr/ADR-051.md) to free the word _Library_ for the outbound-link inventory at `/library`.
- **`/missions` filter strip + timeline** collapsed by default; auto-expands when the URL carries any filter param so deep links show their state.
- **PlanetPanel LEARN tab** folded into SCIENCE — one tab destination, less duplication.
- **LocalePicker** displays national flag emoji next to native-name + short tag.
- **Banners** (Science Lens, Flight Director, Station Orbit) now collapsible — eyebrow always visible, body folds away on click.
- **/iss + /tiangong drawer** scrolls cleanly on tall lists — explicit `height: auto` override.

### Removed

- **sr-Latn locale** — Serbian Latin dropped; sr-Cyrl is the canonical Serbian. `messages/sr-Latn.json` and `tests/e2e/i18n-sr-Latn.spec.ts` removed.

## [0.4.0] — 2026-05-09

The internationalisation + maps + provenance release. 12 supported locales now at 100% UI parity, full Mars Surface Map, and end-to-end image provenance discipline.

### Added — Languages (Waves 1–3)

UI message bundle (684 keys) translated key-for-key across **all 12 non-en-US locales**, bringing every supported locale to 100% UI parity:

- **Wave 1 continuation** (#36): French · German · Portuguese-BR · Italian.
- **Wave 2 CJK** (#37): Mandarin (zh-CN) · Japanese · Korean.
- **Wave 3** (#38): Hindi · Arabic (RTL) · Russian.

The `/science` encyclopedia overlay tree (542 strings of editorial body text) is shipped for **en-US, es, fr, de, it**. The remaining 8 locales fall back to en-US for that surface per [ADR-017](docs/adr/ADR-017.md).

LocalePicker shows national flags next to native-name + short tag.

### Added — Mars Surface Map (`/mars`) — PRD-009 / RFC-012

- Equirectangular 2D Mars map + 3D globe.
- 16 surface sites (rovers, landers, sample-return) + 11 orbital probes.
- Rover traverse paths overlaid as cross-linked routes (Curiosity, Perseverance, Opportunity, Spirit).
- Per-site GALLERY · TECHNICAL · LEARN tabs.
- Layer chips toggle surface vs orbital separately.
- Atmosphere shell layer (~120 km) lens-gated.

### Added — Image credit rollout — ADR-046 / ADR-047

End-to-end provenance discipline for every pixel in the app:

- **Agency-first build-time imagery sourcing** (NASA = fallback library, not the default).
- **Per-image provenance manifest** (auto-generated by `scripts/build-image-provenance.ts`).
- **Public `/credits` page** with all imagery + text + logo attributions.
- **License allowlist + waivers system**, fail-closed in `validate-data`.
- **Lightbox attribution** on every gallery thumbnail.
- **Honest mixed-source footers** per gallery surface.
- **Non-NASA agency imagery enriched** via partnership-credit queries.

### Added — Other

- **/missions UX cleanup**: filter strip + timeline navigator collapsed by default for a clean grid; auto-expand when filter URL params present.
- **Per-mission flight params** + caveat banners (RECONSTRUCTED / SPARSE / UNKNOWN).
- **Outer-system catalogue**: 4 outer missions (Galileo · Voyager 2 · New Horizons · Dawn) bringing the catalog to 36.
- **v0.1.10 audit drift fixes** carried over (#30).
- **14 new ADRs** (034–047) covering KaTeX, diagram authoring, agency-first imagery, lens-state attribute pattern, station geometry, image provenance.

### Changed

- **`validate-data`** now fails closed on unknown licenses, missing image provenance, broken science overlay schemas.
- **`npm run preflight`** mirrors CI step-for-step locally; pre-push hook self-installs.

## [0.3.0] — 2026-05-04

### Added
- **Spanish locale** — first non-English locale shipped end-to-end. 277 UI strings + 77 editorial overlays (32 missions + 8 planets + 6 rockets + 1 sun + 1 scenario + 13 earth-objects + 16 moon-sites). Mission and agency proper nouns kept in original (Curiosity, Tianwen-1, Apollo, etc.).
- **Locale picker** in the navigation bar (`<LocalePicker>` in `src/lib/components/`) — 44×44 px touch target, native-name labels, URL `?lang=` is the only state. No `localStorage` per CLAUDE.md / RFC-010 maintainer-decisions.
- **Layout-stage locale apply** — `setLanguageTag()` in `$effect.pre` so Paraglide picks up the URL locale BEFORE descendant components render their `m.foo()` calls (no en-US fallback flash on `?lang=es` first paint).
- **`Intl.NumberFormat` helpers** in `src/lib/format.ts` — `formatKm`, `formatKmPerSec`, `formatLightMinutes`, `formatDeltaV`, etc. en-US `1,234.5` vs es `1.234,5`.
- **Four new missions:**
  - **Artemis II** (NASA, FLOWN April 2026 — the project's inspiration)
  - **Inspiration Mars** (Tito 2013 free-return concept)
  - **Starship Mars Crew** (SpaceX crewed Mars round-trip concept)
  - **Blue Moon MK1** (Blue Origin cargo lunar lander)
- **`transferEllipse(p1, p2, steps)`** — true two-point Keplerian arc with Sun at one focus. Both endpoints pin to live planet positions. Replaces the old `outboundArc + post-hoc rotation` that could only pin one endpoint.
- **Heliocentric Apollo / cislunar reframe** — Moon-mode in `/fly` now shows the Sun + Earth orbit + Earth/Moon system at the live heliocentric position; Moon orbits Earth at the exaggerated `MOON_FLY_RADIUS_AU = 0.15`. Camera follows live Earth, zoomed tight (50u). Sim-speed pills swap to `[0.1, 0.5, 1, 3]×` with 1× default.
- **Small bodies clickable in 3D** — 5 dwarfs + 2 comets + 1 interstellar object in `/explore` now have invisible pickAid spheres for click ergonomics. Hover tooltip parity with planets.
- **Gallery floor of 3 photos** for every body — Wikimedia Commons API used to source verified filenames; bumps gaia / tiangong / beidou / galileo / glonass / gps / change3 / luna9 from 0–2 to 3 photos each.
- **`ADR-031`** — i18n language list and rollout waves.
- **`ADR-032`** — Font and script strategy (Wave 1; CJK + RTL deferred).
- **`ADR-033`** — Translation workflow: LLM-only first-pass.
- **`docs/guides/i18n-style-guide.md`** — translator brief with per-language glossary tables.
- **`docs/guides/user-guide.md`** — read-this-first walk-through of the live app, screen by screen, with screenshots.
- **README badges + hero screenshot + 6-screen image grid.**

### Changed
- `/fly` TubeGeometry now uses a custom `PolylineCurve3` instead of `CatmullRomCurve3` so the past-tube `drawRange` progresses in lock-step with the spacecraft sprite. Previously the centripetal parameterisation drifted relative to the `lerpPoint`-based sprite position.
- Round-trip mission timeline: `arr_day = dep + 2 * transit_days` for crewed / sample-return so scrub maps cleanly across the full mission (was squished into one transit).
- 3D `/fly` torus markers thinner (tube radius 0.7 → 0.25) so they no longer dwarf planet meshes.
- 3D `/fly` arrival sprite labelled `ARRIVAL` (matches 2D); the destination identity is conveyed by colour + date stamp.
- `RFC-010` (Translation Strategy) status: Open → Closed by ADR-031 + 032 + 033.

### Fixed
- Svelte 5 `$effect` dep-tracking bug in `/fly`: refs not yet defined on first run prevented `outPts`/`retPts` from being registered as deps; the marker + arc-rebuild effects silently skipped subsequent mission swaps. Fixed by reading state into locals before the early-return.
- Stale leftover return-arc geometry from previous mission persisting after one-way mission load (the "1.5-circle" / "1/3 of tube" bug).
- Mars rendezvous: spacecraft now visibly meets live Mars at arrival (was arriving at empty space because the Hohmann arc terminated at a generic 180° point on the destination's orbit).
- Tiangong + GPS + GLONASS + BeiDou + Galileo + Gaia + Chang'e 3 + Luna 9 had 0–1 gallery photos; all now ≥3.
- Doc-system gating: PRD-007 + RFC-010 missing the "Why this is a PRD/RFC" sentence.
- Concurrency on CI + e2e workflows so the README badge tracks the latest commit's status (was showing "cancelled" when fast-consecutive pushes pre-empted prior runs).
- Branch protection on `main` — 1 required PR review + CI/E2E status checks (admin bypass enabled).

### Tests
- 560/560 unit tests pass (was 251 pre-v0.3 — major expansion: locale + format + i18n harness, gallery harness, transferEllipse, polyline curve).
- 193 e2e tests pass (was 88 pre-v0.3 — added `tests/e2e/i18n-es.spec.ts` per-screen Spanish smoke).
- 198 JSON files schema-valid.
- Doc-system gating + flight-data tcm-count consistency: clean.

## [0.2.0] — 2026-05-02

### Added
- `src/lib/fly-physics.ts` + `fly-physics-constants.ts` — pure-function isolation for all numeric formulas previously inline in `/fly`. Testable independently of Three.js + Canvas2D.
- `src/lib/fly-physics-validation.test.ts` — per-mission peak-heliocentric-speed validation against ground truth from mission flight reports. 10 missions covered (9 measured + 1 sparse) with mission-specific tolerance bands.
- ADR-030 documents the pure-function boundary + tolerance philosophy.
- 37 new unit tests; 251 total.

## [0.1.13] — 2026-05-02

### Added
- `mergeFlightEvents()` in `src/lib/mission-event-merge.ts` — fuses editorial overlay events with `mission.flight.events[]`. Sparse-data missions (Mars 3, Luna 9/17/24, Apollo 17) now show their TCMs + EDL + anomalies in the `/fly` CAPCOM ticker even when their editorial overlay is bare.
- NEXT EVENT row in `/fly` FLIGHT PARAMS HUD.
- Flight-data-quality badge on `/missions` cards (MEASURED / SPARSE / RECONSTRUCTED / UNKNOWN).

## [0.1.12] — 2026-05-02

### Added
- PWA service worker via `@vite-pwa/sveltekit` (ADR-029). Offline-capable after first load.
- High-contrast toggle in nav (`Aa` button) — flips `data-high-contrast` attribute; tokens.css handles palette switch.
- Update toast when a new build is available.

### Removed
- Native browser install nag suppressed (intentional per CLAUDE.md "no surprises"). Users who want to install can still do so via the browser menu.

## [0.1.11] — 2026-05-02

### Added
- Hover thumbnails on `/missions` cards.
- Earth year scrubber on `/earth` — see what was in orbit in any year.

## [0.1.10] — 2026-05-02

### Added
- GALLERY + LEARN tabs for PlanetPanel + SunPanel + `/earth` + `/moon`. New shared CSS extracted to `src/lib/styles/panel-tabs.css` (−723 LOC net).
- `getPlanetGallery / getSunGallery / getEarthObjectGallery / getMoonSiteGallery` in data.ts.

### Fixed
- ~250 LOC of CSS duplicated across 5 surfaces (extracted to shared file).
- Hardcoded `"Close gallery preview"` aria-label in 5 places (i18n keys added).
- Brittle `toHaveCount(5)` e2e assertion.

## [0.1.9] — 2026-04-30

### Added
- Mission flight params (ADR-027 / RFC-009 closure): C3, V∞, periapsis, inclination, total ∆v ledger surfaced on `/missions` FLIGHT tab + `/fly` HUD.
- `flight_data_quality` honesty flag in mission JSON: `measured / reconstructed / sparse / unknown`. Caveat banners surface the level.
- Timeline navigator on `/missions` (1957 → 2030) above the card grid.

## [0.1.6] — 2026-04-29

### Added
- Multi-destination porkchop (ADR-026 / RFC-007 closure): Earth → Mercury / Venus / Mars / Jupiter / Saturn with LANDING / FLYBY toggle. 11,200 cells per destination.
- Pre-computed porkchop grids ship statically per ADR-026; Lambert worker only fires for live recalculation.

## [0.1.0] — 2026-04-28

Initial public release. Six screens, 28 missions, 8 planets, 11 rockets, en-US only. Built on SvelteKit + TypeScript-strict + Three.js r128 + Vite, deployed to GitHub Pages.

See [`IMPLEMENTATION.md`](IMPLEMENTATION.md) for the full slice-by-slice breakdown of how v0.1.0 was built.

[0.3.0]: https://github.com/chipi/orrery/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/chipi/orrery/compare/v0.1.13...v0.2.0
[0.1.13]: https://github.com/chipi/orrery/compare/v0.1.12...v0.1.13
[0.1.12]: https://github.com/chipi/orrery/compare/v0.1.11...v0.1.12
[0.1.11]: https://github.com/chipi/orrery/compare/v0.1.10...v0.1.11
[0.1.10]: https://github.com/chipi/orrery/compare/v0.1.9...v0.1.10
[0.1.9]: https://github.com/chipi/orrery/compare/v0.1.6...v0.1.9
[0.1.6]: https://github.com/chipi/orrery/compare/v0.1.0...v0.1.6
[0.1.0]: https://github.com/chipi/orrery/releases/tag/v0.1.0
