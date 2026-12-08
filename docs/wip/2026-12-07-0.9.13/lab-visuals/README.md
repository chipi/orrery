# Lab visuals: index, assessment, elevation plan

Read-only audit, 2026-12-07, branch `tech-debt/0.9.13`. No source was edited. Screenshots come from the dev server at `127.0.0.1:5199`, phone = 393x852 @2x touch, desktop = 1280x800 @1x. Each shot is the figure element after a 3.5 s wait (past the 0.9-1.25 s draw-in). Script lives outside the repo (scratchpad `lab-shots/shots.mjs`).

How a card picks its figure: a formula's `compute()` returns a `FigureSpec` (`src/lib/physics/spec.ts:147-346`, a `kind` union). `Card.svelte:304-307` mounts `FigureRenderer.svelte`, which renders `curve` itself in SVG and dispatches every other kind to a `*Canvas.svelte`. Separately, `Notebook.svelte:535-541` mounts a goal-level `IllustrationFigure` (raster) and `FlightMapCanvas` (goal schematic). `FigureRenderer` is also used by the Ask transcript (`ask/AskToolResult.svelte:58`, `ask/AskScenarioView.svelte:101`).

## 1. Index (21 renderings, 19 `FigureSpec` kinds + FlightMap + Illustration; plus an unknown-kind fallback in `FigureRenderer.svelte` that I could not trigger from the UI)

Card counts are from `goals.ts` steps x the formula's figure kind (a card is one goal step; the same formula in two goals counts twice).

| # | Kind | Component | Used by | Renderer | Animated | Screenshots | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | `force-diagram` | `ForceDiagramCanvas.svelte` | 5 cards / 3 goals (newton-second-law, weight, twr, cluster-thrust) | canvas 2D | draw-in 0.9 s, once | [phone](force-diagram-phone.png) [desktop](force-diagram-desktop.png) [TWR phone](force-diagram-twr-phone.png) [full card](card-fma-phone.png) | **Redo.** Circle + 1-2 arrows. |
| 2 | `curve` | `FigureRenderer.svelte` (SVG) | 44 cards / 19 goals, ~26 formulas | SVG | none | [phone](curve-phone.png) [desktop](curve-desktop.png) [log phone](curve-log-phone.png) | **Upgrade.** Best base, honesty line collides with axis. |
| 3 | `dv-waterfall` | `DvWaterfallCanvas.svelte` | 19 cards / 12 goals, 10 formulas | canvas 2D | draw-in once | [phone](dv-waterfall-phone.png) [desktop](dv-waterfall-desktop.png) | **Redo.** 3 bars in 70 % empty box, no axis. |
| 4 | `ascent-trajectory` | `AscentTrajectoryCanvas.svelte` | 1 card (reach-orbit) | canvas 2D | draw-in once | [phone](ascent-trajectory-phone.png) [desktop](ascent-trajectory-desktop.png) | **Fix, then upgrade.** Overlapping event labels. |
| 5 | `entry-corridor` | `EntryCorridorCanvas.svelte` | 3 cards / 3 goals | canvas 2D | draw-in once | [phone](entry-corridor-phone.png) [desktop](entry-corridor-desktop.png) | **Upgrade.** Cluttered, tiny text. |
| 6 | `transfer-ellipse` | `TransferEllipseCanvas.svelte` | 3 cards / 3 goals (hohmann-transfer, interplanetary-transfer) | canvas 2D | draw-in once | [phone](transfer-ellipse-phone.png) [desktop](transfer-ellipse-desktop.png) | **Redo.** Two rings, an arc, two dots. |
| 7 | `cislunar-eci` | `CislunarEciCanvas.svelte` | 3 cards / 2 goals | canvas 2D | draw-in once | [phone](cislunar-eci-phone.png) [desktop](cislunar-eci-desktop.png) | **Redo.** Earth and Moon are dots. |
| 8 | `launch-window` | `LaunchWindowCanvas.svelte` | 2 cards / 2 goals | canvas 2D | draw-in once | [phone](launch-window-phone.png) [desktop](launch-window-desktop.png) | **Upgrade.** Planets do not move. |
| 9 | `porkchop` | `PorkchopCanvas.svelte` | 1 card (get-to-mars) | canvas 2D | draw-in once | [phone](porkchop-phone.png) | **Keep, fix.** Strongest figure; label collisions. |
| 10 | `assist-turn` | `AssistTurnCanvas.svelte` | 2 cards / 2 goals (gravity-assist) | canvas 2D | draw-in once | [phone](assist-turn-phone.png) [desktop](assist-turn-desktop.png) | **Upgrade.** Vector triangle only. |
| 11 | `moon-phase` | `MoonPhaseCanvas.svelte` | 1 card (moon-phases) | canvas 2D | draw-in once | [phone](moon-phase-phone.png) [desktop](moon-phase-desktop.png) | **Redo.** Flat white disc. |
| 12 | `orbit` | `OrbitDiagramCanvas.svelte` | 2 cards / 2 goals (orbit-regime) | canvas 2D | draw-in once | [phone](orbit-phone.png) | **Redo.** Chosen orbit invisible. |
| 13 | `ground-track` | `GroundTrackCanvas.svelte` | 1 card (catch-the-iss) | canvas 2D | draw-in once | [phone](ground-track-phone.png) | **Upgrade.** No coastlines, label overlap. |
| 14 | `sky-chart` | `SkyChartCanvas.svelte` | 1 card (observe-the-sky) | canvas 2D | draw-in once | [phone](sky-chart-phone.png) | **Upgrade.** Empty dome. |
| 15 | `assist-staircase` | `AssistStaircaseCanvas.svelte` | 1 card (plan-a-mission) | canvas 2D | draw-in once | [phone](assist-staircase-phone.png) | **Upgrade.** Bare step plot. |
| 16 | `guidance-timeline` | `GuidanceTimelineCanvas.svelte` | 2 cards / 2 goals (flying-computer, apollo-round-trip) | canvas 2D | draw-in once | [phone](guidance-timeline-phone.png) | **Fix.** Label overlaps. |
| 17 | `descent-guidance` | `DescentGuidanceCanvas.svelte` | 2 cards / 2 goals | canvas 2D | draw-in once | [phone](descent-guidance-phone.png) | **Fix, then upgrade.** |
| 18 | `entry-steering` | `EntrySteeringCanvas.svelte` | 2 cards / 2 goals | canvas 2D | draw-in once | [phone](entry-steering-phone.png) | **Split.** Two charts in one frame. |
| 19 | `entry-range` | `EntryRangeCanvas.svelte` | 1 card (entry-computer) | canvas 2D | draw-in once | [phone](entry-range-phone.png) | **Fix.** Text runs off the edge. |
| 20 | FlightMap (goal schematic) | `FlightMapCanvas.svelte` + `flight-maps.ts` | 6 goals (reach-orbit, reach-the-moon, get-to-mars, plan-a-mission, leave-the-solar-system, apollo-round-trip) | canvas 2D, 960 px | draw-in once | [phone](flightmap-phone.png) [desktop](flightmap-desktop.png) | **Template.** The in-house reference. |
| 21 | Illustration (goal header art) | `IllustrationFigure.svelte` + `illustration.ts` | 25 goals | `<img>` webp (generated) | n/a | [phone](illustration-phone.png) [desktop](illustration-desktop.png) | **Keep.** Separate register by design. |

Shared plumbing, all kinds: `hero-canvas.ts` (fixed 480x320 logical canvas, DPR 2, `heroBackground`, `heroVignette`, `heroGlow`, `drawHonestyLine`, `heroDrawIn`), `figure-style.ts` (tokens + fidelity registers + `niceTicks`/`fmtTick`), `FigureRenderer.svelte` (SVG curve + fallback). Only 2 shipped tests touch figure style: `figure-style.test.ts` (golden-master of the three fidelity registers: stroke/dash/class must stay distinct) and `illustration.test.ts`.

Current palette/type (every canvas): background `#04040c`/radial `#0b0f1c -> #030307`, ink `TEAL #889fe7` (= `--color-state`), `GOLD #ffc850`, `MARS #c1440e`, grid `rgba(136,159,231,0.09)` every 32 px, force hues `#4ecdc4 #ffc850 #8ab4ff` hardcoded in `ForceDiagramCanvas.svelte:36-44`. Type is `Space Mono` at 6.5-10 px on the 480-px canvas (full list: `grep "ctx.font" src/lib/lab/*Canvas.svelte hero-canvas.ts`). Many colors carry `a3-keep` palette-review markers, i.e. someone already flagged them.

## 2. Assessment

Looking at the images, the picture is consistent: the Lab is a data-correct diagram set drawn in one 2010s "dark HUD" style with almost no objects in it.

**Top problems (each cited and seen in a screenshot):**

1. **Text is far below the 11 px floor in practice.** Every hero canvas is a fixed 480x320 bitmap scaled to the column: 307x205 CSS px on a 393 phone (scale 0.64), 546 px on desktop (1.14). Fonts are 6.5-9 px in canvas space (`hero-canvas.ts:77` honesty line 7 px; `ForceDiagramCanvas.svelte:83` body label 8 px), so on a phone they render about 4.5-5.7 px. The SVG curve has the same defect: `font-size: var(--size-label)` (11px) inside a 480-unit viewBox (`FigureRenderer.svelte:440-487`) renders ~7 px on a phone. Not a rule breach on paper: AGENTS.md lists "Lab canvases (src/lib/lab/*Canvas.svelte, hero-canvas.ts, FigureRenderer SVG)" on the floor's allow-list (AGENTS.md type-scale section), but this is the single biggest reason it reads as cheap. See `card-fma-phone.png`: the figure text is the smallest on the card.
2. **Figures show a quantity but not the object or the change.** `force-diagram` draws a circle labelled "Payload" (`ForceDiagramCanvas.svelte:76-83`). Its arrow length is `magN / maxMag * 78 px` (`:104-110`), so a lone F=ma force is always the same length whatever F is, and mass and acceleration (the actual subject of the card) are not in the `FigureSpec` at all (`mechanics.ts:127-133`, `spec.ts:164-168`). Turning the Force input produces no visible change in the figure. Same pattern: `moon-phase` is a flat white disc (`moon-phase-phone.png`), `orbit` draws the earth as a blob and hides the chosen 550 km orbit under the planet, `transfer-ellipse` / `cislunar-eci` draw planets as dots.
3. **Collisions: the honesty line paints over the plot.** `drawHonestyLine` (`hero-canvas.ts:67-84`) is fixed at the bottom-left and the plots do not reserve room for it. Visible in `curve-phone.png` (assumption text runs into the "Mass ratio" axis title), `porkchop-phone.png`, `guidance-timeline-phone.png`, `descent-guidance-phone.png`, `entry-steering-phone.png`, `ground-track-phone.png`, and event labels stack on top of each other in `ascent-trajectory-phone.png` ("staging"/"fairing jettison", "orbit insertion") and `guidance-timeline-phone.png`. Long assumption strings run off the right edge (`entry-range-phone.png`, `entry-steering-phone.png`).
4. **Static and non-interactive.** All 18 canvas heroes animate only a one-shot draw-in (`heroDrawIn`, `hero-canvas.ts:93-113`; `hasAnimated` guards re-animation); nothing moves afterwards, no hover/drag/scrub, no live readout on the figure, and the inputs live above the figure in `Card.svelte`, so cause and effect are split across the screen. The SVG curve has no animation at all.
5. **No shared visual language.** Three families: SVG curve with graph paper + glow (`FigureRenderer.svelte:207-260`), canvas heroes with vignette + 7 px honesty line, and FlightMap with titles, numbered events and vector spacecraft icons (`flight-maps.ts:34-49` has 14 icons). Charts have axes in some figures and none in others (`dv-waterfall` has no axis or scale), units appear in some titles and not others, colors are hardcoded hexes rather than `tokens.css`, and the same data object (a Hohmann arc) is drawn three ways. Empty space is the norm: `force-diagram` and `dv-waterfall` use well under a third of the frame.

**Smaller findings:** the fixed SVG ids (`fig-bg`, `fig-grid`, ... `FigureRenderer.svelte:207-245`) repeat for every curve on the page (harmless while identical, a trap once per-figure). The `role="img"` label is generic ("Force diagram · Computed · mechanics/dynamics", `ForceDiagramCanvas.svelte:180`) and carries none of the numbers; `ariaLabelKey` exists but Card does not pass it (`Card.svelte:306`). The card title is overlapped by the expand button on a phone (`card-fma-phone.png`). The card's "Assumes:" row duplicates the figure's own honesty line, which is the text the figure then draws at 4.5 px. FlightMap keeps legibility on phones by forcing a 720 px canvas in a horizontal scroller (`FlightMapCanvas.svelte:595-600`), so it opens cropped (`flightmap-phone.png`). Canvas hero text is English by convention (lab README) although labels do go through `t()` in practice; RTL is not handled anywhere (canvas `textAlign` hardcoded).

Per-kind notes (extra to the verdict column): `curve` is the best (axes, `niceTicks`, glow, a "you are here" mark) but marks the point with a generic label and has no live drag. `porkchop` is the only figure with a colorbar and is the model for "data heavy" figures. `descent-guidance` plots path and schedule that coincide, so the second series is invisible. `entry-steering` combines a corridor bar and a trajectory in one 480x320 frame, which is why it is crowded.

## 3. Elevation plan

### 3.1 Principles (what "world-class" means here)

Reference quality, in words only: the interactive explainers of Bartosz Ciechanowski (one object, drawn big and lit, a drag handle on the thing itself, numbers updating live); Bret Victor's "explorable" idea (the input lives in the figure); Distill-style figures (title, direct labels, one color per concept, no legend lookups); 3Blue1Brown (motion that carries the explanation, restrained palette); NASA Eyes / JPL "Eyes on the Solar System" and Orbital Mechanics tools like KSP's map/maneuver node UI (real bodies, tick-marked orbits, burns as handles); PhET simulations (the readouts hang on the object). Take the grammar, not the look.

### 3.2 Shared visual language (build once, reuse in all 21)

- **FigureFrame** (new `FigureFrame.svelte`): one container for every figure: title row (what you are looking at, key unit), plot area, readout strip, honesty footer as DOM text (not canvas) at 11 px+ using `--size-label`, `--color-text-label`. Moves provenance and assumptions out of the bitmap, fixes problems 1 and 3 at once, and resolves the duplicate "Assumes:" row.
- **Resolution-independent canvas**: replace fixed 480x320 with a `ResizeObserver` sized canvas (CSS size x DPR, capped at 2), a `layout(w,h)` function per figure, and a `fs()` helper that returns font px in CSS pixels (floor 11) instead of logical-canvas px. Keeps the canvas renderer (no dependency) and makes the type floor testable (see 3.5).
- **Tokens, not hexes**: `figure-style.ts` exports roles that resolve from `tokens.css` (`--color-accent`, `--color-state`, `--color-gold`, `--color-mars`, `--color-earth`, `--color-ok`) read once via `getComputedStyle`: ink (primary data), accent (user input / "you"), warm (cost, loss, danger = mars/gold), cool (gain, reference = earth), neutral (grid/axis). Fidelity registers stay as is (golden-master test); a figure's role colors must not collide with them. Contrast >= 0.58 alpha for sub-12 px text per AGENTS.md.
- **Axis/grid kit** (`figure-axes.ts`): extend `niceTicks`/`fmtTick` into `drawAxes(ctx, {x,y,units,scale})` with unit-bearing tick labels and axis titles reserved in the layout (never overlapping the footer); locale-aware number formatting via `Intl.NumberFormat(getLocale())`; log axes with decade labels.
- **Glyph library** (`figure-glyphs.ts`): vector (Path2D) rocket (stack, stages, nose, plume), capsule, lander, Earth (limb, atmosphere shell, terminator), Moon (maria as a few baked paths, a real terminator), Sun, generic planet with rings option, dish/satellite. Seed from the 14 spacecraft icons already drawn in `FlightMapCanvas.svelte` and `flight-maps.ts` (`IconKind`). Bodies drawn to scale where the spec has radii (`orbit`, `cislunar-eci`).
- **Motion**: three rules. (1) Draw-in only on first mount (existing). (2) Value changes tween 150-250 ms (arrow lengths, bars, marker moves) via the existing `createAnimateLoop`, never auto-play loops unless the figure is about time (orbits, ground-track, launch-window phasing: a slow "time" scrub with play/pause). (3) `prefers-reduced-motion` renders final frame and replaces loops with a scrub slider (`prefersReducedMotion()` already in `hero-canvas.ts:12-18`). Pause when offscreen (`IntersectionObserver`) and on `document.hidden`: phones.
- **Interaction**: pointer-event drag handles on the figure that write back to `labState` (the same cell the `<input>` edits): the force arrowhead, the mass block, the mass-ratio point on the curve, the departure day on the porkchop, the entry angle on the corridor. Keyboard parity: a handle is a focusable `role="slider"` with arrow-key steps, so Card inputs stay the accessible path. Touch targets 44 px (AGENTS.md coarse pointer rule). Read-only on Ask transcripts (`AskToolResult`).
- **Live readout on the figure**: one pinned value chip per quantity (value + unit) that follows the handle (DOM overlay positioned from the canvas layout, so it is real text, localizable, selectable).
- **Accessibility**: figures are informative, not decorative. Replace `aria-label="Force diagram · Computed · ..."` with a generated one-sentence alt from the spec ("A 100 N force pushes a 100 kg payload; acceleration 1 m/s2.") via new i18n keys; expose the values in a visually-hidden `<dl>` or table; handles as sliders; motion respects reduced-motion; color is never the only code (dash patterns already used for fidelity).

### 3.3 Per-diagram upgrades

| Kind | Upgrade | Effort | Needs |
|---|---|---|---|
| `force-diagram` | Rocket/block glyph on a ground line, force arrows scaled to a stated scale (not max-normalised), a mass block that grows with kg, live acceleration vector and a ghost "same force, half the mass" comparison, drag the arrowhead to change F. Needs `mass` and `acceleration` added to the spec (additive field on `force-diagram`; goals + codec tests). | M | Frame, glyphs, drag, spec change |
| `curve` | Frame + axis kit, drag the "you are here" point, label the point with its value, optional second series ("what if"), smooth value tween, reserve room for footer, per-curve unique ids. | M | Frame, axes, drag |
| `dv-waterfall` | Real waterfall: a vertical km/s ruler, connecting steps, running total tick, the target line, "short by X" gap in warm color; segments animate on value change. | S | Frame, axes |
| `ascent-trajectory` | Fix label collisions (collision-avoiding label layout helper shared with guidance/descent), curved Earth limb and atmosphere gradient behind the path, a stage-colored rocket glyph that rides the path with a time scrub, Max-Q and staging markers with T+ readouts. | L | Frame, glyphs, label layout, time scrub |
| `entry-corridor` | Larger capsule glyph with heat plume at the chosen angle, atmosphere layers, corridor as a drawn wedge, drag the entry angle. | M | Frame, glyphs, drag |
| `transfer-ellipse` | Real Sun/planet glyphs with orbit ticks, dated departure/arrival, planet positions animate along their orbits during the transfer (scrub), Δv burn markers as handles. Share the geometry layer with `launch-window` and `cislunar-eci`. | L | Frame, glyphs, scrub, orbit-scene helper |
| `cislunar-eci` | Earth with atmosphere to scale, the Moon as a glyph with phase, TLI/LOI as burn flares, coast scrub, lead-angle arc. Fix TLI label collision. | M | Same orbit-scene helper |
| `launch-window` | Animate Earth and Mars at synodic rate (play/pause), highlight the window when phase equals required angle, phase wedge as live readout. | M | Orbit-scene helper, motion |
| `porkchop` | Fix footer collision, crosshair readout on hover/touch (date, TOF, Δv), contour lines for the 1.1x best, colorbar labels at 11 px. | S | Frame, axes |
| `assist-turn` | Show the hyperbolic path around a planet glyph in the planet frame plus the heliocentric triangle as a second panel, turn-angle handle. | M | Frame, glyphs, drag |
| `moon-phase` | Rendered Moon sphere (baked maria texture or procedural noise), soft terminator, earthshine, a 29.5-day ring of mini-phases with the current one highlighted, scrub. Biggest "wow per effort" of the set. | M | Glyphs, scrub |
| `orbit` | Earth glyph to scale with atmosphere shell, the chosen orbit ring as a visible band (log-ish radial scale or inset for LEO), a satellite moving at relative angular speed, GEO/GPS/ISS references as labelled rings. | M | Glyphs, motion |
| `ground-track` | Equirectangular coastline outline (one baked ~3 KB path; there are already `static/` Earth data to derive from, verify before relying), satellite marker moving along the track, day/night shade. | M | Frame, baked coast path (asset, no dependency) |
| `sky-chart` | Horizon line, compass, Sun and planet glyphs, evening/morning sky gradient already present; add ecliptic arc and elongation arc handle. | S | Frame, glyphs |
| `assist-staircase` | Planet glyphs on each step, per-step labels (Jupiter, Saturn, ...), cumulative total with the "real tour delivers less" gap. | S | Frame, glyphs |
| `guidance-timeline` | Label layout fix, pitch rendered as a rocket glyph rotating through the burn with a time scrub, open/closed-loop bands shaded. | M | Label layout, glyphs, scrub |
| `descent-guidance` | Separate path and schedule visually (offset or dashed), lander glyph descending on a surface profile, soft/hard verdict chip in DOM. | M | Frame, glyphs |
| `entry-steering` | Split into two stacked panels (corridor widths; trajectory) or two tabs; capsule glyph banked by angle. | M | Frame |
| `entry-range` | Fix footer text, handle on the target, bank-angle readout. | S | Frame, drag |
| FlightMap | Promote its conventions (title, numbered events, icons) to the shared kit; keep the 720 px phone scroll but open scrolled to the first event, or fit the map to width and render events as a DOM list (11 px+) under it. | M | Frame, glyphs |
| Illustration | No change; keep register separation. | n/a | n/a |

### 3.4 Phases

**Phase 0, one day, no design change (S):** stop the bleeding. Reserve footer space so plots and labels stop colliding (`hero-canvas.ts` `HERO_PLOT_BOTTOM` constant used by all canvases), move provenance/assumptions to DOM, fix the overlapping event labels in `ascent-trajectory`, `guidance-timeline`, `descent-guidance`, clip/ellipsize long assumption text, add generated alt text. Touches ~10 files. Depends on nothing.

**Phase 1, the foundation + the flagship (M-L):**
1. `FigureFrame` + DOM footer and readout strip.
2. Resolution-independent canvas (`ResizeObserver`, CSS-px fonts, floor 11 px) in `hero-canvas.ts`, then convert every canvas to `layout(w,h)`.
3. Token-based roles in `figure-style.ts`; axis kit.
4. Glyph library v1 (rocket, Earth, Moon, Sun, capsule) from FlightMap icons.
5. Rebuild `force-diagram` as the proof (F=ma, weight, TWR) with drag handle, live acceleration, spec change for mass/acceleration. Screenshot it against `force-diagram-phone.png`.

**Phase 2, the high-traffic kinds (M each):** `curve` (44 cards) and `dv-waterfall` (19 cards) first because they appear on 19 and 12 goals; then `moon-phase`, `orbit`, `porkchop`, `transfer-ellipse` + `launch-window` + `cislunar-eci` together on the shared orbit-scene helper.

**Phase 3, the systems/entry set and motion (M-L):** `ascent-trajectory`, `guidance-timeline`, `descent-guidance`, `entry-*` family, scrubs and play/pause, reduced-motion variants.

**Phase 4, polish (S-M):** `ground-track` coastline, `sky-chart`, `assist-*`, FlightMap alignment, RTL layout pass, e2e visual snapshots per kind.

### 3.5 Risks and constraints

- **Phone performance.** Every canvas currently redraws a 960x640 bitmap through a one-shot loop, which is cheap. Continuous loops across 5-9 figures in a long notebook page would not be: start loops only while the figure is on screen (`IntersectionObserver`), pause on `document.hidden`, cap DPR at 2, and one shared rAF scheduler instead of one per figure. Moon texture and coastlines must be baked paths or a small raster (< 20 KB), not runtime noise on every frame. Not measured here: I did not profile; the figure budget needs an actual phone test.
- **Type floor.** The Lab canvases are on the allow-list, so raising text is a choice, not a fix for a failing test. Recommend removing Lab canvases from the allow-list once converted and extending `tests/e2e/type-floor.spec.ts` to assert DOM figure text; canvas text can only be tested by constant (`fs()` floor) in a unit test.
- **i18n (14 locales).** Canvas text is currently `t()` + English; labels get longer in German/Finnish etc. and the canvases do not measure text. Use `ctx.measureText` in a shared `fitLabel` helper, truncate with ellipsis, move long copy to DOM. Generated alt text and new labels need keys in the lab message tables (`src/lib/lab/messages`, parity test `i18n-parity.test.ts` enforces all locales) and a translation run (`i18n-fix-run`): operator decision on cost. Numbers via `Intl.NumberFormat(getLocale())`.
- **RTL.** No figure handles RTL. Charts are conventionally not mirrored (axes stay LTR), but DOM readouts, titles and footers must; verify the existing RTL locales in the repo before promising.
- **Accessibility.** Handles must be keyboard operable and not the only way to set a value; scrubs need labels; do not animate under `prefers-reduced-motion`; the readout `aria-live` stays on the Card, not the canvas (avoid double announcements).
- **Contract risk.** `FigureSpec` is a frozen public surface (`spec.ts:140-146`, also the Ask/MCP scenario contract in `ask-scenario.ts`; renderers must degrade on unknown kinds). Spec changes must be additive optional fields, with the golden-master (`figure-style.test.ts`) and `codec.test.ts` kept green. The "fidelity register stays distinct" rule (stroke + dasharray + class) must survive the restyle.
- **No new dependencies.** Everything above is canvas 2D + Path2D + DOM and existing `createAnimateLoop` / `three/animate-loop`. Items that would need operator approval if wanted: a charting library (d3-scale/d3-shape) for axes; `three` is already installed but a 3D figure would be a bundle and WebGL-on-phone cost I would not recommend; a Lottie or GSAP animation lib (no). A baked coastline path should be derived from data already in the repo (check licence/provenance in `image-provenance.json` rules before adding a map asset).
- **Share/print.** `report-card.ts` composes its own PNG; confirm it does not screenshot the canvases before changing their size (not verified).

## 4. Not verified

- The unknown-kind fallback render and the `Canvas`/`Ask` surfaces were not screenshotted; Ask uses the same `FigureRenderer`.
- `descent-guidance` and `guidance-timeline` were captured only for the single default input set; other inputs (a crash result, a failed orbit) will draw differently. Only the first card of each kind was shot (plus `twr` and a log-scale curve); I did not exercise every formula's curve (26 formulas).
- Phone size is the emulated 393x852 Chromium, not a real device. Effective rendered text sizes (4.5-5.7 px phone, 8-10 px desktop) are computed from canvas px x (CSS width / 480), measured widths 307 px phone and 546 px desktop, not measured from pixels.
- I did not run tests; the claim that `figure-style.test.ts` and `illustration.test.ts` are the only visual-contract tests comes from `ls src/lib/lab/*.test.ts` plus the e2e names (`lab.spec.ts`, `lab-ask.spec.ts`, `lab-illustration.spec.ts`), whose assertions I did not read.
- RTL behaviour, 14-locale label overflow and the performance claims are reasoned from code, not tested.
- The dev server may contain concurrent edits from another agent; screenshots reflect the state at capture time.

## 5. Phase 1 — done (2026-12-07, operator go for Phase 1)

Screenshots: [`phase1/`](phase1/) (phone 393x852 @2x, desktop 1280x800; `fma`, `twr`, `weight`, `dv-waterfall`, `moon-phase`, plus `fma-desktop-dragging/-dragged/-f400`). "Before" for F=ma and TWR is the audit's own [force-diagram-phone.png](force-diagram-phone.png), [force-diagram-desktop.png](force-diagram-desktop.png), [force-diagram-twr-phone.png](force-diagram-twr-phone.png); no "before" exists for the `weight` card (not in the audit set).

**What landed**

1. `FigureFrame.svelte`: title row, plot, readout strip, hint and the honesty footer (fidelity · module, assumptions) as DOM at `--size-label`. The canvas sits in `role="img"`; interactive overlays are a sibling snippet. No `aria-live` (the Card keeps it). RTL: title/readouts/footer inherit `dir`, the plot box is forced `direction: ltr`.
2. `hero-canvas.ts`: `mountScene` (ResizeObserver-sized backing store, DPR cap 2, `ctx.direction='ltr'`, IntersectionObserver gate, reduced motion = final frame, no loops), one shared rAF pump over `createAnimateLoop` (pauses on `document.hidden`), `fs()` / `sceneFont()` (floor 11 px), `sceneBackground/Vignette(w,h)`, `fitLabel`. The legacy fixed-bitmap exports are untouched for the canvases not yet converted.
3. `figure-style.ts`: `figureRoles()` (ink, input, warm, danger, cool, ok, text, grid, axis, read once from tokens.css, fallback in SSR/tests), `rgbOf`. Fidelity registers and `figure-style.test.ts` untouched. Axis kit: `figure-axes.ts` (`drawXAxis`, `axisPos`, reserved `AXIS_X_H`), `figure-format.ts` (`fmtNumber`, `fmtQuantity` via `Intl.NumberFormat(getLocale())`).
4. `figure-glyphs.ts`: rocket (from the FlightMap `stack-full` icon), capsule (`capsule-entry`), Earth, Moon (baked maria and craters), Sun. In use: rocket (force-diagram TWR), Moon (moon-phase). Capsule, Earth and Sun are written and unused until Phase 2/3.
5. `force-diagram` rebuilt (`ForceDiagramCanvas.svelte` + pure `force-scene.ts`): body from mass (block grows with kg, rocket glyph), arrows on a stated 1-2-5 scale (readout "Arrow scale: full length = N"), acceleration as its own arrow scaled F/m so it moves with the force, drag handle on the arrow tip (pointer drag with a frozen scale during the drag, keyboard `role="slider"`: arrows ±5 %, Shift ±25 %, Home/End; 44 px target; skipped when the input is wired or no `onInput`), 150 ms arrow tween, generated alt text. Also converted: `DvWaterfallCanvas` (real km/s axis, totals Gained/Spent/Net) and `MoonPhaseCanvas` (exact lune clipping the Moon glyph; phase and lit % in DOM).

**Spec change (additive, optional, on `force-diagram` only):** `massKg?`, `accelMs2?` (kernel-computed net acceleration, 0 = balanced), `drag?: { vectorIndex, inputKey, perUnit, min?, max? }`. Emitted by `newton-second-law` (drag `forceN`), `weight` (a = g, drag `massKg`, perUnit g), `twr` (net accel, 0 on the pad when TWR < 1, drag `thrustN`), `cluster-thrust` (mass + accel, no drag). Old documents/clients that omit them render as before without the extras. `Card.svelte` passes `onInput` and `wiredKeys` to `FigureRenderer` (one line); the Ask transcript passes neither, so its figure is read-only.

**Canvases converted to `layout(w,h)`:** force-diagram, dv-waterfall, moon-phase; assist-staircase (2026-12-07, with its kernel rebuilt as the gravity-assist tour, PLAN.md step 1); dv-waterfall and force-diagram redone a second time in PLAN.md step 3 (floating bars with Apollo 11, ground reaction, motion strip); porkchop (2026-12-08, departure × arrival dates with C3 and v∞ contours, PLAN.md step 4); curve (2026-12-08, CurveCanvas: units, log axes, draggable point, flown cases, ruled-out bands).

**Remaining on the fixed 480x320 bitmap + canvas honesty line (not converted):** `ascent-trajectory`, `entry-corridor`, `transfer-ellipse`, `cislunar-eci`, `launch-window`, `assist-turn`, `orbit`, `ground-track`, `sky-chart`, `guidance-timeline`, `descent-guidance`, `entry-steering`, `entry-range`, plus `FlightMapCanvas`. Why not done now: each hard-codes its geometry as module-level constants of the 480x320 box and sits on label placement tuned to 6.5-9 px text; moving them to 11 px type without redoing each layout would create new collisions (the audit's problem 3), so the conversion belongs with each kind's Phase 2-4 redesign, on the kit above. `mountScene` + `FigureFrame` are the entry points.

**Not done / not verified**

- AGENTS.md type-scale allow-list still names `src/lib/lab/*Canvas.svelte`; the three converted canvases now meet the floor, but the entry stays until the rest convert (AGENTS.md was being edited by others). `tests/e2e/type-floor.spec.ts` was not extended.
- Phone performance not profiled on a device; reduced-motion, a screen reader and RTL (`ar`) not exercised visually. Ask transcript (`AskToolResult`, `AskScenarioView`) not screenshotted.
- The Card still shows its own "Assumes:" row under the figure, which now duplicates the frame footer (Card.svelte is owned by the main session this pass).
- Translations for the 14 new `lab_fig_*` keys were written by hand in all 13 non-English locales, not reviewed by a native speaker.
- No unit test mounts `mountScene` (no DOM env for canvas); the maths (`force-scene.ts`), `fs()` floor, DPR cap and number formatting are tested in `force-scene.test.ts`.

## 6. Phase 1b — the open gaps closed (2026-12-07)

Evidence: [`phase1b/`](phase1b/) (`ar-*-{phone,desktop}.png`, `ask-{scenario,tool}-{phone,desktop}.png`); guards in `tests/e2e/lab-figures.spec.ts`, `tests/e2e/type-floor.spec.ts` ("converted Lab figures"), `src/lib/lab/hero-canvas.test.ts`.

- **Arabic RTL.** Shot all five cards at 393x852 and 1280x800. Found and fixed: numbers with units reordered ("kg 100") in readouts, fixed with `ltr()` isolates; the Notebook focus button (`.nb__card-actions`) sat at a physical `right` and covered the RTL title, now `inset-inline-end`; the handle's 44 px hit target poked out of the figure at the plot edge, now clamped. Title, readouts and footer mirror, the plot stays LTR.
- **Reduced motion.** No figure loop is ever scheduled (verified by distinct-rAF-callback counting); the final frame is drawn at once; a drag still writes the input. Found and fixed in `mountScene`'s pump: `createAnimateLoop` never resumes after a hidden tab (its wake-up tests `running`, which `stop()` just cleared; its own test hides this by calling `start()` by hand), so a draw-in or tween caught mid-flight stayed frozen. `hero-canvas.ts` now re-arms its loop on `visibilitychange`. The shared bug is in `src/lib/three/animate-loop.ts` and every other loop user is affected: not touched here, to be fixed there.
- **Screen reader.** `role="img"` carries the values; the handle is `role="slider"` with name, `aria-valuenow/min/max/valuetext`, orientation; keyboard works. Asserted in e2e.
- **Ask.** Both Ask surfaces print their own assumptions; figures there are read-only, no slider, no hint.
- **Phone performance** (Pixel-class 393 px, DPR 2, CDP 4x CPU, dev server, rAF-interval sampler): dragging the F=ma arrow was p50 16.7 / p95 66.7 ms. Causes: pointermove work not coalesced to frames, two full-canvas gradient fills per frame, and every figure on the page (on screen or not) repainting on each edit. Fixed: moves applied once per frame, ground and vignette as CSS gradients, off-screen canvases repaint only on scroll-in. After: p95 16.8 ms (warm), 33 ms on the first cold drag.
- **Duplicated assumptions.** Dropped from the footer wherever the host prints them (Card row, both Ask rows); kept in the footer for an Ask tool result with no localized row.
- **Type floor.** AGENTS.md allow-list narrowed; the three canvases and FigureFrame are tested (DOM >= 11 px, canvas fillText >= 11 px).
- Caveat: a canvas that has never been on screen is blank in a full-height element screenshot or print; scroll it into view first.
