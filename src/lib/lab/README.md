# src/lib/lab — module map

The `/lab` Physics Lab UI (`routes/lab`, `routes/lab/callback`, `routes/dev/lab-illustrations`): a prerendered SPA over the pure kernel. One *card* model (formula id + inputs + wires + `FigureSpec`), three views. Formulas, goals and the `FigureSpec` contract live in `$lib/physics/` (`spec.ts`, `registry/`), not here.

- **State owner** — `lab-state.svelte.ts`: the one `$state` cell list Notebook and Canvas both render, so switching views cannot lose an edit.
- **Notebook** — `Notebook.svelte` (owns one goal's cells) + `Card.svelte` (presentational, never computes wiring) + `notebook.ts` (pure recompute engine; wires are earlier-cell indices).
- **Canvas** — `Canvas.svelte` (free-form wiring), `graph.ts` (topo-sort, then delegates to `notebook.ts`), `promote.ts` (subgraph to linear Notebook).
- **Serialization** — `codec.ts`: one codec for `?nb=1.<base64url>`, localStorage and `.orrlab.json`; `decode` clamps untrusted input.
- **Figures** — `FigureRenderer.svelte` (`hideAssumptions`: the Card row and the Ask rows already print the assumptions, so converted figures drop their footer copy there) dispatches a `FigureSpec` by `kind` to the `*Canvas.svelte` heroes; `hero-canvas.ts` is their shared chrome, `figure-style.ts` the fidelity-register styling.
- **Figure kit (v0.9.13 Phase 1)** — the resolution-independent path new/converted figures use: `FigureFrame.svelte` (title, plot, readout strip and the honesty footer as DOM at the 11 px floor; RTL mirrors the DOM, the chart stays LTR), `mountScene` in `hero-canvas.ts` (ResizeObserver-sized canvas, DPR cap 2, `fs()` CSS-px fonts floored at 11, one shared rAF pump that runs only while the figure is on screen and the tab visible; an off-screen canvas is only marked stale and repainted when it scrolls in; the bench ground and vignette are CSS on the FigureFrame plot, the canvas is cleared and draws content only), `figure-style.ts` `figureRoles()` (colour roles read from tokens.css), `figure-axes.ts` (axis kit), `figure-format.ts` (`Intl.NumberFormat` text; callers pass `getLocale()`; `ltr()` isolates a number-with-unit in DOM readouts so RTL never reads "kg 100"), `figure-glyphs.ts` (rocket, capsule, Earth, Moon, Sun). Converted so far: `ForceDiagramCanvas` (the proof: stated-scale arrows, live acceleration, drag handle via `force-scene.ts`), `DvWaterfallCanvas`, `MoonPhaseCanvas`. The other `*Canvas.svelte` heroes still use the fixed 480x320 bitmap + `drawHonestyLine` (see docs/wip/2026-12-07-0.9.13/lab-visuals/README.md, "Phase 1 — done").
- **Ask** — `ask/`: LLM ask-box client (`Ask.svelte`, `ask-state.svelte.ts`, `auth.ts` OAuth 2.1 PKCE client, `config.ts`, `ask-switch.svelte.ts`). `ask-scenario.ts` (root) is the contract shared with `server/lab-api/`.
- **Other** — `t.ts` (dotted-key resolver over the generated per-locale tables in `messages/`; pages `await loadLabMessages()` in their load), `report-card.ts` (PNG share card), `ConnRocketStats.svelte` (rockets.json rows linking to /plan).

## Look-alikes and conventions

- `FlightMapCanvas` + `flight-maps.ts` (whole-mission schematic per goal) vs the per-formula heroes `FigureRenderer` picks from a card's own `FigureSpec`.
- `IllustrationFigure` + `illustration.ts` (generated art in the goal header) is a separate artifact from `FigureSpec`: it takes a `LabIllustration`, imports nothing from `figure-style.ts`, and never mounts in a card's figure slot.
- A figure handle (the force-diagram's draggable arrow) writes the Card's own input through `onInput`, is a keyboard `role="slider"`, is skipped for a wired input (`lockedKeys`) and is absent when no `onInput` is passed (the Ask transcript). The spec names the input (`FigureSpec.drag`); the figure never computes physics: `massKg`/`accelMs2` come from the kernel.
- Engines are fail-honest: invalid-wire, upstream-failed, unit-mismatch and cycles surface as such, never as a fake green result. Renderers keep `provenance.fidelity` registers visually distinct. User-facing strings are paraglide keys; canvas hero text is English by Lab convention.

Pointers: TA.md §"Physics Lab (v0.9)" · PRD-033 · RFC-037 · UXS-015 · ADR-090.
