# Making a mission cinematic on /fly — runbook

The prescribed path for turning a mission that plays the shared /fly scenes into one with its own
film: one or two hero moments, true to the flight, with the shared scenes connecting the dots.
Written 2026-12-03 from the legendary-flights pass on `tech-debt/0.9.12` (Freedom 7, Friendship 7,
Vostok 1, Voskhod 2, Gemini 8, Apollo 8, 11 and 17, Apollo-Soyuz). Every check below is here
because that pass got it wrong once. Brought up to date with the code on 2026-12-06 (0.9.12 as
shipped): boards 10–13, the `separation` and `craft_close` views, the mission direction table,
the JPL Horizons paths.

Read first: [ADR-101](../adr/ADR-101.md) (every mission its own film, shots only where true),
[the shot language](fly-cinematic-shot-language.md) and
[the creative direction](fly-cinematic-creative-direction.md). ADR-101's facts per mission (the
film look of its era, the eyes it really had, its one signature moment, its tone) live in
`src/lib/fly/mission-direction.ts`; a signature shot plays only where `signatureFactsHold` says
its facts hold, and `mission-direction.test.ts` checks that for every mission. Look a mission up
there before picking its hero.

## The rules

1. **Storyboard first, then build.** Nothing is built before the operator has approved the
   mission's board. The board is the contract: build what is on it, and nothing else.
2. **One or two heroes per mission, not a custom film.** The rest of the flight keeps the shared
   launch, coast, cislunar, docking, descent and return scenes. A hero that needs a one-off scene
   nobody will reuse is the wrong hero. Reuse a beat view before inventing one.
   A long flight with many encounters (BepiColombo's nine flybys) still tells the whole story, but
   with one beat per group of look-alike moments.
3. **Pace the film: repetition goes fast.** Beats, hero shots and good fly-past passages carry the
   value; the rest is connective. Where moments repeat (a run of flybys, orbits, burns), the clock
   speeds through them and each one varies its shot (from behind, a side pass, a look-back as the
   body falls away), so no two in a row look the same. The clock slows only at a beat.
4. **Only what really happened, and when.** A hero is staged only where a source gives the moment
   and its time. Primary sources first: air-to-ground transcripts (Spacelog, NASA `*_TEC`), the
   Apollo Flight and Lunar Surface Journals, mission reports, NASA SP histories. For Soviet flights,
   Russian Space Web, marked as secondary. Wikipedia alone is not a source for a caption.
5. **No figures.** No astronauts, cosmonauts or people are drawn. A crew moment is the craft, the
   view and the caption (Voskhod 2's EVA is the Volga airlock out, from close off the beam).
6. **Don't remove what works.** One-off shots, the cislunar Earth turning to its real hour and the
   existing heroes stay unless the operator says otherwise.
7. **A beat or hero shot is a clean frame.** The HUD is there for the rest of the flight. When a
   beat or hero shot plays, the page changes mode and hides everything the moment doesn't need:
   the HUD panels, the event list, the toggles and the site nav. What is left is the picture, a
   thin line with the mission and its time (`T+4545d · 1990-02-14`), the caption and the bar.
   The shared coast scene was already built that way (Friendship 7, board 2b, frames 3-4). Boards
   4 and 10 show beats under the full HUD: those are the misses, not the model (operator,
   2026-12-04). On /fly's own page `frameBeatAt` in `flight-beats.ts` decides when a beat plays,
   and `.fly.beat-frame` in `src/routes/fly/+page.svelte` does the hiding. A hero shot that is
   not a beat joins it there (Apollo 8's Earthrise, `earthriseFrame`). The caption is the beat's
   own event, then any later event the beat reaches (`beatCaptionEvent`: Io erupting three days
   into Voyager 1's Jupiter pass). A beat taken through the craft's own camera sets
   `narrowAngleFovDeg` (Voyager 1's Pale Blue Dot, 0.42°): a quarter in, the frame cuts to that
   lens (`narrow-angle-view.ts`).
8. **Time-box each item** (about 10 minutes per flight's hero on the existing beat views). If it
   doesn't fit, it goes back on the list with what blocked it, and work moves on.

## 1. Pick the moment

For each mission, write one line per candidate: the moment, the mission elapsed time (GET/MET
from liftoff), the source, and which beat view stages it.

| View (`BeatView`) | Act | What plays | Example |
|---|---|---|---|
| `liftoff` | launch | the caption over the first `spanS` s off the pad, played at 1x whatever the speed | Vostok 1, "Poyekhali!" |
| `caption` | Earth-orbit coast | the coast's shots hold; the clock slows; the caption tells the moment | Freedom 7 periscope, Gemini 8 docking |
| `window_sunrise` | Earth-orbit coast | from the capsule window, the first orbital dawn, plus a `sight` | Friendship 7 fireflies |
| `craft_beam` | Earth-orbit coast | close off the craft's beam, what it had out for the moment | Voskhod 2 airlock |
| `whole_earth` | cislunar | the whole Earth through the crew's lens (`lensMm`, `fullEarth`) | Apollo 17 Blue Marble |
| `landed` | descent | the caption over the hold on the landed craft | Apollo 11, "The Eagle has landed" |
| `flyby` | interplanetary cruise | a gravity assist or orbit insertion: the flyby's shots and slow passage hold, the caption tells it | BepiColombo, Voyager 1 at Titan |
| `milestone` | interplanetary cruise | a moment far from any body: the cruise shot holds, the clock eases to `spanS` over `wallS` | Voyager 1, Pale Blue Dot |
| `separation` | launch | the spacecraft leaving its upper stage, seen from the stage's own camera; the launch holds `spanS` s past the separation | JWST off the Ariane 5, T+27:07 |
| `craft_close` | L2 cruise | close on the craft through one step of its own unfolding, on the step's real hours; a step with an event captions its end | JWST's sunshield and mirror wings |

A `flyby` beat has `spanS` and `wallS` 0: the flyby slow-motion already sets the clock. The
authoritative list and each view's contract are the `BeatView` comment in `flight-beats.ts`; if
this table and that comment disagree, the comment wins and this table is fixed.

Two heroes are scenes of their own and are not beats: Apollo 8's Earthrise
(`src/lib/orbital/cislunar/earthrise-shot.ts`, 250 mm) and the dockings (`static/data/docking-profiles/<id>.json`, `fly-docking-scene.ts`; a
mid-coast docking goes in `coast/`). A docking needs the partner's model; build one only when
the board shows the partner.

The caption is the mission's own event (label and note) in
`i18n-src/<loc>/missions/<body>/<id>.json`, so it is already translated wherever the event is.
When a quote is added to a note, it goes into all 14 locales (step 5).

## 2. Storyboard

One board per mission, built from real renders of how the flight looks today plus a card for
every hero not yet built.

- **Render the flight as it is.** Scrub the master timeline to fixed fractions (about 0.03, 0.12,
  0.25, 0.5, 0.6, 0.75, 0.85, 0.92) and screenshot each at 1280 × 800, plus the hero's own
  minutes. Wait at least 6 s after each scrub: a 2.5 s wait catches the next scene still loading
  and looks like a black frame.
- **Render on the GPU.** Headless Chromium defaults to SwiftShader at about 7 fps. Launch it with
  `--enable-gpu --ignore-gpu-blocklist --use-angle=vulkan --enable-features=Vulkan` (60 fps on the
  workstation's Radeon 8060S, about nine times faster per board). Check a cut with a few
  screenshots around it, not a long playback.
- **One card per planned hero**: the moment, its time, the source, the view and what the frame
  will show.
- **Label every frame** with mission time and HERO or SHARED, and number the boards (1 Freedom 7,
  2a/2b Friendship 7, 3 Apollo 8 and so on) so every later report can point at "board 4,
  frame 1".
- **Write down every defect the board shows** (wrong light, wrong ground, a marker that won't go
  away, a black frame) under the board. They are the board's bug list, fixed with the heroes.

The operator approves the boards. The approved boards and their bug lists are the whole scope.

### Reference boards (2026-12-03)

The boards the legendary-flights pass was built from, as approved: the flight as it looked that
day plus a card for each planned hero. Apollo 8 (board 3) is the one the operator called the
model to follow. Each board also shows defects that were fixed after it was made, for example
the sand-coloured ground on board 3 and RETURN in lunar orbit, so use them as examples of the
format and of what to look for, not as how the flights look now.

| Board | Mission | Heroes on it |
|---|---|---|
| [1](#board-1) | Freedom 7 | periscope caption |
| [2a](#board-2a), [2b](#board-2b) | Friendship 7 | fireflies at the first orbital sunrise |
| [3](#board-3) | Apollo 8 | Earthrise, 250 mm |
| [4](#board-4) | Apollo 17 | Blue Marble; night launch |
| [5](#board-5) | Vostok 1 | "Poyekhali!" at liftoff |
| [6](#board-6) | Voskhod 2 | the EVA, airlock out |
| [7](#board-7) | Gemini 8 | docking with the Agena |
| [8](#board-8) | Apollo 11 | "The Eagle has landed" |
| [9](#board-9) | Apollo-Soyuz | the docking |
| [10](#board-10) | BepiColombo | six Mercury flybys, each its own shot; orbit insertion |
| [11](#board-11) | Voyager 1 | Io erupting; Titan then Saturn; Pale Blue Dot; heliopause; one light-day |
| [12](#board-12) | Chang'e 3 | the landing, hover in shot; Yutu rolls off |
| [13](#board-13) | JWST | separation from the Ariane 5; the unfolding, close on the craft |

Save a new mission's approved board here as `storyboard-<n>-<mission>.webp` (1600 px wide,
WebP quality 80, about 150 KB) and add its row and its image under [The boards](#the-boards).

## 3. Build

**Reuse before building.** Before writing any scene code, find what already does it for another
mission or pad (flames, smoke, lighting, cameras) and use that. The Baikonur pit fire cost three
hand-built rounds before it reused the American pads' trench flame (`createRocketFlame` on the
`trenchFlame` curve), which is what shipped.

Add the beat to `FLIGHT_BEATS` in `src/lib/fly/flight-beats.ts`:

- `metS` from liftoff, as the source gives it. `source` quotes the source and names it.
- `insertMetS` for an Earth-orbit coast: the sourced orbit insertion, where the coast clock
  starts. The coast test requires it.
- `spanS` and `wallS`: the flight seconds the beat spans and the screen seconds they play over.
  The span runs from a third before the moment to two thirds after it.
- `event`: the index of the event the caption comes from.
- Add a test in `flight-beats.test.ts`: `beatInView` finds the beat at its moment.

Captions read the compiled overlay bundles in `static/data/i18n/`, not `i18n-src/`. After adding
an event, run `npm run build-i18n-bundles` before rendering. Without it, the caption falls back
to the base record's long English `description` (Voyager 1, 2026-12-04).

Then render the hero frames and compare them with the board's card. Check every beat frame is
clean (rule 7): no panel, no event list, no site nav. Fix the shared scenes the
board flagged.

## 4. Truth checks: what went wrong last time

Check each one for the mission, in a render, before calling it done.

**Light and ground**
- [ ] The launch light comes from the launch's real local time, and a night launch stays night
  all the way up: sky, ground, sea and the camera light (Apollo 17 read as day at T+47 s).
- [ ] The weather under the climb is the real weather, not the default cloud deck (Apollo 8's
  ground looked like sand).
- [ ] The landing ground matches season and place (Voskhod 2 came down in snowy March taiga, not
  on green grass).
- [ ] The lunar descent opens on a readable cratered plain with the lander readable early
  (Apollo 17 opened murky).

**The craft as it really was at that minute**
- [ ] Livery of its era (no Russian tricolour on a 1961 R-7).
- [ ] The stack changes when the flight's did. Apollo's CSM flies home alone after the LM is left
  in lunar orbit, except Apollo 13 (Aquarius).
- [ ] Props appear only when they existed: the Apollo flag is not up at touchdown; it was planted
  on the moonwalk hours later.
- [ ] A docking shows the partner (Agena, Soyuz 19), with the profile's sourced times.

**The HUD tells the truth**
- [ ] The coast MET counts from liftoff, not from orbit insertion.
- [ ] The phase pill reads ARRIVED while the crew is at the Moon and RETURN only after TEI. That
  includes orbit-only flights (Apollo 8 and 10 take TEI from their flight record).
- [ ] The caption's time and words match the cited source exactly. An unconfirmed precise time
  says so in `source`.

**The film**
- [ ] The craft marker shows only in the opening and is gone before the first beat.
- [ ] The clock visibly slows into the beat and recovers after it; a scrub across the beat doesn't
  skip it.
- [ ] Repeated moments (a run of flybys or orbits) pass fast, and no two in a row use the same
  shot.
- [ ] A flyby beat lands on the flyby. Since 0.9.12 the interplanetary paths come from JPL
  Horizons, or a real 3D Lambert transfer where Horizons has none (`f8ab55b8e18`): check, in a
  render, that the craft is at the body at the beat's `metS` on the path as drawn now. A board made
  before 0.9.12 shows the old path.
- [ ] No black frames across act hand-offs (launch to coast, coast to descent, day 4.2-style
  cuts). Re-render with a longer wait before calling a black frame a bug.
- [ ] Desktop and phone (about 375 × 812): the subject is in frame and the caption doesn't cover
  it.

## 5. Text, translations and review

1. English event note first, then the other 13 locales (a subagent on `sonnet` can draft them;
   read every leaf it changes). Each locale keeps its own quotation marks. A quote in another
   language keeps the original word with a gloss ("Poyekhali!" (Let's go!)).
2. `npm run i18n:compile`, `npm run build-i18n-bundles`,
   `node scripts/i18n-tools/stale-overlays.mjs --manifest=write`.
3. `node scripts/i18n-tools/term-drift.mjs --gate`: 0 unreviewed misses.
4. A **science review** (the `science-reviewer` agent) of every new caption, `source` line and
   comment that states a fact: times, quotes, dimensions, weather. Apply its corrections in all
   14 locales and in the code comments.

## 6. Gates and commits

- Targeted unit tests for what changed (`npx vitest run src/lib/fly src/lib/three`). If one fails
  on a stale cache, re-run with `--fsModuleCache=false` before calling it a real failure.
- `npm run typecheck` (0 errors), `npx eslint` and `npx prettier --check --no-cache` on the changed
  files, `npm run validate-data`.
- `npm run preflight:coverage` before the branch is pushed.
- e2e only on the operator's go. On touch projects `expandFlyHud` skips the opening (it skips
  again if the mission's own opening arms after the default scenario's), and an Earth-orbit SKIP
  goes straight into the full-screen launch. After a skip the departure shot leaves no phase
  marker on screen for about 10 s; a spec that waits on markers needs that much room. Run the
  touched /fly specs on desktop-chromium, mobile-chromium and mobile-landscape-chromium.
- One checkpoint commit per hero or fix, naming the board and the source in the message.

## 7. Reporting

- **One list, kept the same all the way through.** It names every board item and every bug the
  boards turned up. Each report gives the same list with each item's state: done (commit and the
  render that shows it), not done (why), or not reproduced. Don't let the list grow by surprise:
  a new finding goes under "found, not on the boards" and waits for the operator's yes.
- Before calling the pass finished, re-read the approved boards and every list given to the
  operator, and check each item off against a render.
- Don't ask questions the boards or a recommendation already answer; decide and say what was
  decided.

## The boards

### Board 1

Freedom 7.

![Board 1: Freedom 7](fly-storyboards/storyboard-1-freedom-7.webp)

### Board 2a

Friendship 7, the fireflies.

![Board 2a: Friendship 7, the fireflies](fly-storyboards/storyboard-2a-friendship-7-fireflies.webp)

### Board 2b

Friendship 7, the flight.

![Board 2b: Friendship 7, the flight](fly-storyboards/storyboard-2b-friendship-7-flight.webp)

### Board 3

Apollo 8.

![Board 3: Apollo 8](fly-storyboards/storyboard-3-apollo-8.webp)

### Board 4

Apollo 17.

![Board 4: Apollo 17](fly-storyboards/storyboard-4-apollo-17.webp)

### Board 5

Vostok 1.

![Board 5: Vostok 1](fly-storyboards/storyboard-5-vostok-1.webp)

### Board 6

Voskhod 2.

![Board 6: Voskhod 2](fly-storyboards/storyboard-6-voskhod-2.webp)

### Board 7

Gemini 8.

![Board 7: Gemini 8](fly-storyboards/storyboard-7-gemini-8.webp)

### Board 8

Apollo 11.

![Board 8: Apollo 11](fly-storyboards/storyboard-8-apollo-11.webp)

### Board 9

Apollo-Soyuz.

![Board 9: Apollo-Soyuz](fly-storyboards/storyboard-9-apollo-soyuz.webp)

### Board 10

BepiColombo.

![Board 10: BepiColombo](fly-storyboards/storyboard-10-bepicolombo.webp)

### Board 11

Voyager 1. Approved and built (operator, 2026-12-04): Io erupting, Titan then Saturn, the Pale Blue Dot, the heliopause and one light-day, each a clean frame.

![Board 11: Voyager 1](fly-storyboards/storyboard-11-voyager-1.webp)

### Board 12

Chang'e 3. Approved and built (operator, 2026-12-04); the shared launch→cruise flash and the
empty cislunar cruise were left as they are.

![Board 12: Chang'e 3](fly-storyboards/storyboard-12-change3.webp)

### Board 13

James Webb Space Telescope. Approved and built (operator, 2026-12-04). Heroes: the separation from the Ariane 5 at
T+27 min; the unfolding from day 3 to day 14, close on the craft, ending on the last mirror wing
latching. Between them, while Webb is still near Earth, the low-orbit coast's glowing Earth
(operator, 2026-12-04). Defects the board shows:

1. The liftoff light is golden and dusky; the launch was at 12:20 UTC, 09:20 in Kourou.
2. The ascent ends at T+10:02 in a "parking orbit"; VA256 flew one upper-stage burn of about
   16 minutes straight to the transfer, with no parking orbit (the source cited in `jwst.json`).
3. From T+20:00, before the separation at T+27 min, Webb is shown on its own and fully unfolded;
   it left the rocket folded.
4. The cruise model is fully unfolded (sunshield and mirror) from day 0.
5. From 0.85 of the timeline to the end (about 15 %), the film is one frozen frame at T+30 d 06 h.

As built: the liftoff in daylight (the launch now linked to the mission); one upper-stage burn to
T+24:46 and a coast to the separation at T+27:07, seen from the stage's camera with Webb folded;
the departure framed past the glowing Earth; a staged model that unfolds on the sourced times, the
camera close on the craft and the clock slowed at each step, with captions on the pallets, the
tower, the mid-booms, the sunshield, the secondary mirror and the last wing. Defect 5 did not
reproduce paused (0.85 of the bar is T+16 d 12 h, 0.95 is T+26 d 17 h): the board's sampler
resumed play while it waited, and the log-paced last 16 days pass in about 6 s.

![Board 13: James Webb Space Telescope](fly-storyboards/storyboard-13-jwst.webp)

## Not covered

- New beat views or one-off scenes (a docking partner, an airlock) are model work, not a 10-minute
  beat. Price them on the board before the operator approves it.
- The render and board scripts used in the 2026-12-03 pass (`zz-flyseq`, `zz-board`, `zz-card`,
  `zz-sheet2`, and the recorder `zz-rec`) are untracked scratch tools. Whether to make them permanent tooling is the
  operator's call.
- Phone frame rate and real-GPU look are not part of this runbook's checks.
