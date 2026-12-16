# TA — Technical Authority
*Orrery · Reference document · v4.1 · November 2026 · current as of v0.9.11 (the 0.9.7, no-staging, 0.9.8, 0.9.9 and 0.9.11 items in the v3.6–v4.1 rows: November 2026)*

This is the reference document for the technical plane. RFCs anchor to it by section. ADRs update `§stack` and `§map` when decisions are locked. Authoritative listings: [`index.md`](index.md) (ADRs), [`../rfc/index.md`](../rfc/index.md) (RFCs), [`../prd/index.md`](../prd/index.md) (PRDs).

v2.0 caught up from v1.9 (May 2026, ADR-033) through **v0.6.0 reality** — 5 new routes, 25 new ADRs, the Fleet / Science / ISS / Tiangong / Mars / Cislunar subsystems, the Provenance pipeline, the Science Lens, and the multi-layer overlay state machine.

v2.1 catches up through **v0.7.0 reality** — audio narration system (PRD-016 / RFC-019), surface hotspots (RFC-017) shipped onto the corpus, docker-stack runtime (ADR-063–066) with sharded e2e workflow (W7), build-time compression + nginx static-serving (W3), centralised Three.js disposal (`disposeScene` helper), and content-visibility long-list perf (W4).

v2.2 catches up through the **`/fly` throne-of-glory sweep (June 13-14 2026)** — every A-B-C-D mission segment of the existing catalog now composes an iconic hero shot at its narrative beat. Body wiring is now a repeatable checklist (see §body-wiring below) with Arrokoth (commit `e6e9175b`) as the worked example for adding new flyby destinations. New destinations landed: Pluto + Arrokoth (Pluto already was a DestinationId but not flyby-wired; Arrokoth is fully new), Halley + 67P (comet nuclei for Giotto + Rosetta), Vesta + Ceres + Psyche + Bennu (asteroid bodies for Dawn / OSIRIS-REx / Psyche / DART). Cislunar Tier-1.5 hybrid waypoint data gets a "swing-by hold" detector that synthesises lunar_flyby / descent phases for missions whose authored waypoints "park" the spacecraft at periselene (Apollo 11/13/17, Luna 9/16, SLIM, Chandrayaan-3, Chang'e 5, etc.). Per-event MoonComposition variants tune each cislunar beat (loi / tei / descent_start / ascent / flyby / edl_or_oi / arrival). Race-free DEV-only test hooks `__flySetSimDay` + `__flyCislunarDebug` survive multi-Claude-session chrome-devtools-mcp interference. ADR-077 captures the architecture.

v2.3 catches up through the **`/fly` approach-camera + debug-instrument rework (June 2026)** — the orbiter-arrival composition (`buildArrivalComposition` / adaptive spatial lead) that stops the ship glyph sitting on the planet disc at orbit insertion, the decorative-moon strobe fix (wall-clock drift, decoupled from `simSpeed`), and the `FlybyDebugViewer` upgrade into a live instrument (live ship + real-camera-path tracking, sun/terminator + elevation overlays, auto-solve) backed by the `npm run audit:fly-cameras` all-missions regression dashboard at `/dev/fly-cameras`. See §"Scene 2" above.

v2.4 catches up through the **`/fly` multi-camera flyby montage (#371, June 2026)** — flybys now play as a beat-cut shot sequence (establish → approach → hero → depart-catapult) with slow-motion across the close passage and no freeze-frames, replacing the single continuously-repositioning camera. Pure shot rigs in `$lib/orbital/flyby-shots.ts` + schedule/selector in `flyby-shot-schedule.ts`; the audit + `/dev/fly-cameras` dashboard now report per-shot verdicts. See §"Scene 2" above.

v3.4 catches up through **v0.9 reality (October 2026)** — the **Physics Lab**. The pure physics kernel (`src/lib/physics/`, lint-sealed) and its formula registry + `FigureSpec` contract, the `/lab` route (Notebook · Canvas · Ask views over one card model), two standalone Node services (`lab-api`: OAuth 2.1 AS + `/ask`; `mcp`: the registry as JWT-gated MCP tools), their server-side observability, and the two-container deploy topology behind Caddy. See §components "Physics Lab (v0.9)". Before this revision TA.md carried no Lab content at all; the `lab` entry in the generated route list above was the only trace.

v3.5 catches up through **v0.9.1 (October 2026)** — the route table now covers every top-level route (it covered 13 of the 27 generated routes: `/venus`, the nav hubs, `/programs`, `/essays`, the gallery family, `/sourcing`, `/library`, `/credits`, `/colophon`, `/privacy` were missing), the `/earth` row describes the unified scene with the museum (PRD-027) and observatory (PRD-028) layers, and hand-kept counts that had drifted (`/missions` 113, `/moon` 16 surface sites) now point at the generated block or the data file.

---

## §components

The subsystems of the production application, grouped by concern.

### Application shell

**Router** — SvelteKit's built-in router using the History API. File-based routing in `src/routes/`. Clean URLs: `/explore`, `/fly?mission=curiosity`, `/missions?dest=MARS`. GitHub Pages deploy uses a `404.html` SPA-redirect workaround per ADR-014. See ADR-012, ADR-013.

**Nav bar** (`src/lib/components/Nav.svelte`) — shared across every route, one 52 px bar (`--nav-bar-height`). The hamburger replaces the link row at ≤ 1159 px (≤ 1023 px before the STATIONS group, 2026-12-07) or on any touch device (the TV layout keeps the links). Right-hand cluster: audio tour, locale switcher (ADR-057), science lens, settings, and a More menu (High contrast, Share, Debug; drawer rows at ≤ 600 px) — 32 px on a fine pointer, 44 px on touch, one `.nav-btn` base ([UXD-016](../uxs/decisions/UXD-016-compact-nav-and-more-menu.md)).

**Footer** (`src/routes/+layout.svelte`) — one rule ([UXD-057](../uxs/decisions/UXD-057-one-footer-rule-scenes-have-none-their-links-sit-in-the-more-menu.md)): a text page ends with the link strip in the flow (version chip linking to GitHub, Credits, Library, Gallery, About, ADR-051); the full-screen scenes (`SCENE_FOOTER_ROUTES`) and the `/science` panes have no footer, their links are in the top bar's More menu (`Nav.svelte`) and the phone drawer. Touch has no strip; the drawer carries the links.

**Right panel** (`src/lib/components/Panel.svelte`) — shared detail panel used by /explore, /missions, /moon, /mars, /earth, /iss, /tiangong, /fleet. Bottom sheet on mobile (per ADR-018), right drawer on desktop. Renders header, tab strip (OVERVIEW / TECHNICAL / GALLERY / LEARN / ANATOMY / FLIGHTS / SCIENCE — per-panel subset; the fleet panel's are OVERVIEW / MISSIONS / GALLERY / DETAIL, UXD-035), scrollable content, optional action footer.

**Service worker** — `@vite-pwa/sveltekit`-generated. Caches the shell + critical data on first paint; the app survives subsequent reloads offline. Install prompt and `data-high-contrast` attribute on `<html>` for accessibility. See ADR-029.

**DebugPanel** (`src/lib/components/DebugPanel.svelte` + `DebugPanelRegistrar.svelte` + `debug-panel-context.ts`) — in-app inspector, surfaced on every route via `?debug=1`. Mounted once from `+layout.svelte`; a Svelte context (created on the layout, not the panel — siblings under `<main>` need a shared ancestor) lets any page register a page-specific snippet as a "Page" tab via `<DebugPanelRegistrar label="X" content={snippet?} />`. Built-in tabs: Page (conditional), Perf (FPS + frame time, stub for rolling avg / low-1%), i18n (current locale, stub for missing-key warnings), Route (`pathname` / `search` / `hash`). `/fly` registers `FlybyDebugViewer` (2D Canvas chart for iconic-shot camera math); other surface routes register a label-only header. Expand the stubs as you fix issues — agents are expected to reach for this before `console.log`. See AGENTS.md §"Debugging — `?debug=1` is the in-app inspector".

### Accessibility & keyboard/TV navigation (RFC-031 · executes ADR-025 Tier 2)

One shared interaction model for **keyboard, screen reader, and TV D-pad remote** (a remote is a keyboard: ←→↑↓ + Enter/Back), so a fix for one is a fix for all three. Target conformance is **WCAG 2.1 Level AA** (`docs/accessibility.md` is the public statement).

**Roving focus engine** (`src/lib/a11y/roving-focus.svelte.ts`) — framework-agnostic core: `stepInOrder` (list wrap-around) + `nearestInDirection` (2-D spatial nearest-neighbour with a cross-axis penalty) + a `createRovingFocus` factory that tracks registered items, the current id, and roving tabindex (0 for current, −1 for the rest). Pure + unit-tested (`roving-focus.test.ts`).

**`use:roving` action** (`src/lib/a11y/roving.ts`) — the Svelte binding: applies roving tabindex to a container's focusable children, maps arrow keys to list/spatial movement, and a `MutationObserver` re-normalises tabindexes when the child set changes (dynamic `{#each}` lists). Disconnects observer + listeners on `destroy()`. Applied to the nav toolbar, `/posters` grid, surface site index, and the object indexes below.

**Canvas object indexes (the DOM "mirror")** — the piece ADR-025 deferred. Each 3D/2D scene exposes a keyboard-reachable DOM list of its selectable objects, and selecting a row does exactly what a canvas click does, camera included (UXD-019, select = focus): `/explore` **scale INDEX** (`ScaleIndex.svelte`, UXD-017; a row's type is a 14 px glyph with a tooltip, `IndexKindGlyph.svelte`, [UXD-045](../uxs/decisions/UXD-045-index-row-type-is-a-glyph-with-a-tooltip.md) — the same panel at all eight scales: solar system Sun · planets · small bodies · moons · belts as two-line rows (name over distance, size, listed moons; chips Planets, Dwarfs, Asteroids, Moons, Comets), neighbourhood stars + deep sky, Milky Way, Local Group, Local Sheet, Virgo, Laniakea, Cosmic web; rows built by the pure `$lib/explore/scale-index.ts`, from the server load's `scaleIndex`), the surface **site index** (`SurfaceIndexPanel.svelte` — `/moon` `/mars` `/earth`; a site's dot is its nation colour `colorFor(site)`, the legend's, an Earth object keeps its own colour, and the meta line ends with In orbit or On land), and the `/iss` · `/tiangong` module lists. Camera *manipulation* (orbit/pan/zoom) stays pointer-driven — RFC-031 S4, deferred; reachability does not depend on it.

**Command palette** (`src/lib/components/CommandPalette.svelte`) — app-wide Cmd/Ctrl-K jump-to-anything (routes + key bodies), wired in `+layout.svelte`. ARIA combobox+listbox: options are exposed via `aria-activedescendant` (not tab stops), Tab is trapped, focus restores to the opener on close. The force-multiplier for keyboard + D-pad users where sweeping a long list is painful.

**TV 10-foot layer** (`src/lib/styles/app.css`) — a media query (`hover:none` + `pointer:coarse` + `min-width:1100px` + `max-resolution:1.5dppx`, the last excluding high-DPR tablets) that pulls overscan-safe insets from the `--safe-area-inset-*` vars and thickens focus rings for 10-foot legibility. Leanback manifest + banner ship in the Android project (RFC-030).

### Routes

The production app ships a set of user-facing routes (the core experience below; nav-hub pages `/catalog` · `/learn` · `/explore/hub` and `/programs` are additional). Each is a SvelteKit page module under `src/routes/<route>/+page.svelte`. Pages do not share mutable state directly — they communicate via the data client + URL search params (`$page.url.searchParams`). Canonical corpus counts (routes, missions, fleet, …) are the generated block below — never hand-maintain them:

<!-- GENERATED:corpus-counts:start (npm run gen:doc-counts) -->

> Auto-generated from the filesystem — do not hand-edit. Run `npm run gen:doc-counts`.
> Counting rule: `*.json` under each data dir (excluding `index.json` / `_`-prefixed);
> routes = top-level `src/routes/<name>/+page.svelte` (excluding `dev/` + dynamic `[..]`).

| Corpus | Count |
| --- | --- |
| User-facing routes (top-level) | **31** |
| Missions | **175** |
| Fleet entries | **326** |
| Science sections | **181** |
| Programs | **42** |
| Descent profiles | **108** |
| Launch profiles | **45** |
| AJV schemas | **96** |
| Essays | **13** |

_Top-level routes: catalog · colophon · credits · earth · essays · explore · fleet · fly · gallery · iss · lab · learn · library · live · mars · mir · missions · moon · patches · plan · posters · privacy · programs · salyut-7 · science · skylab · sourcing · stations · tiangong · venus · worlds_

<!-- GENERATED:corpus-counts:end -->

| Route | Purpose | Anchored by |
|---|---|---|
| `/` | Sectioned discovery grid — 23 leaf cards in 5 nav-mirroring sections (EXPLORE · WORLDS · PLAN & FLY · CATALOG · LEARN: Lab, Essays, Science), the heading's count computed from the grid; hero CTA + about prose, the hero two columns from 1024 px (copy left, the picture right); every card icon is drawn by the shared `RouteGlyph` + `RouteGlyphDefs` (also used by `RouteCardGrid` on the section hubs); TV two-panel layout (RFC-031 S6, pinned hero + scrolling grid, `landing-tv.spec.ts`) | PRD-013 / RFC-038 / IA.md §home-cards / [UXD-039](../uxs/decisions/UXD-039-home-two-column-hero-one-glyph-component-and-type-scale.md) |
| `/explore` | Solar System Explorer · 3D orrery + per-body Science Lens layers · per-planet 4K texture LOD swap (#287) for Mercury/Venus/Earth/Mars/Jupiter/Saturn/Sun; Uranus + Neptune stay 2K (SSS publishes no higher res) · user time controls — pause / 1×–100× days-per-sec / reset-to-today over a real-J2000-anchored sim clock (#351) | PRD-001 / ADR-012 / #287 / #351 |
| `/plan` | Mission Configurator · porkchop plot (22 destinations in five `optgroup`s: Inner system, Asteroids, Jupiter system, Saturn system, Outer system). **The `/plan` → `/fly` contract (UXD-042):** FLY MISSION sends `/fly?dest&type&dep&tof&rocket` (no mission id); `rocket` is a `rockets.json` id that `/plan` also keeps in its own URL once picked, mapped on `/fly` by `resolveRocketHandoff` (`src/lib/plan/rocket-handoff.ts`) to the vehicle name and a `fleet_refs` launcher ref; the payload line is "Generic spacecraft · N kg" (N = `profile.payloadKg`); `resolvePlanFlightDestination` (`src/lib/plan/flight-destination.ts`) resolves every plan destination, a planetary moon to its host's arc with `LoadedMission.targetMoon` set | PRD-002 / RFC-006 / ADR-023 / ADR-026 / ADR-028 / ADR-086 |
| `/fly` | Mission Arc · one continuous pad→arrival scrubber — **launch/ascent** (Scene 0: pad → orbit, integrated ascent EOM + per-vehicle launch profiles + procedural launchers), orbit-coast, heliocentric transfer (+ cislunar Earth-centered view), and **EDL descent** to touchdown/splashdown (a booster's full-frame return, UXD-052; an Apollo landing's way home, UXD-053); force-vector Science Lens across every segment. **CAPCOM wall** (`CapcomWall.svelte`, a lazy chunk, UXD-059): LED clock (MET; UTC from the launch instant, which `resolveLaunchContext` resolves when the mission is applied, `utcMs`), a flight map with the merged events numbered (`drawPlanView` compact, or `drawLocalMap` for Earth orbit, suborbital, L1/L2) and the numbered flight plan; pure rules in `src/lib/fly/capcom.ts` (clock format, reachable events, `wallVisible`) | PRD-003 / PRD-032 / RFC-034 / ADR-030 / ADR-058 / #412 / UXD-059 |
| `/missions` | Mission Catalog · flown / active / planned / concept missions (count: generated block above) (+ `/missions/launches` calendar, PRD-020) | PRD-004 / ADR-020 / ADR-027 |
| `/earth` | One unified `SurfaceScene` (#290): launchpads (every fleet `launch-site` entry, via `earth-launch-site-adapter.ts`), museums (`static/data/museums.json`) and observatories (`static/data/observatories.json`) as surface layers, plus the orbital stack (ISS, Tiangong, Hubble, JWST, GNSS constellations, atmosphere, ozone, moon ghost) behind one ORBITERS chip; the layer chips are one flat row (`LayerChipRow`, UXD-015). Launchpads carry the Tier-2 zoom ladder, 6 with Tier-3 ground panoramas (#546). `?mode=surface` is kept for old links and no longer changes rendering. | PRD-005 / PRD-027 (museums) / PRD-028 (observatories) / ADR-046 / ADR-072 / #285 / #290 / #546 |
| `/moon` | Moon Map · surface sites + lunar orbiters (`static/data/moon-sites.json`, `kind: surface \| orbiter`) with per-mission 3D models | PRD-006 / ADR-037 / ADR-038 |
| `/mars` | Mars Surface Map · equirectangular + 3D globe; surface sites + orbiters (`static/data/mars-sites.json`, `kind`); rover traverses | PRD-007 / ADR-037 / ADR-038 / RFC-012 |
| `/venus` | Venus surface · thin `SurfaceScene` shell, the destination of `/fly`'s Venus descents. No optical surface map exists, so the globe is the cloud-top texture under an amber tint; the three site panels take the shared site gallery ladder (`getSurfaceSiteGallery`, UXD-036), so each has a hero and a GALLERY tab like /moon and /mars | ADR-072 / RFC-034 §12 |
| `/iss` | ISS Explorer · 18 modules raycast-pickable; visiting spacecraft diagrams | PRD-010 / RFC-013 / ADR-040 / ADR-041 / ADR-042 |
| `/tiangong` | Tiangong Explorer · Tianhe + Wentian + Mengtian module overlays | PRD-011 / RFC-014 / ADR-048 / ADR-049 / ADR-050 |
| `/mir` | Mir Explorer · the complete 1996 station, seven modules, Soyuz TM, Progress M and Space Shuttle Atlantis docked | ADR-048 / ADR-049 / ADR-050 / ADR-099 |
| `/skylab` | Skylab Explorer · the station after its 1973 repair, five modules, an Apollo CSM docked | ADR-048 / ADR-049 / ADR-050 / ADR-102 |
| `/salyut-7` | Salyut 7 Explorer · the complex of October 1985, Salyut 7 and Kosmos 1686, Soyuz T-14 docked | ADR-048 / ADR-049 / ADR-050 / ADR-103 |
| `/science` | Science Encyclopedia · sections × 15 tabs (cosmology tab added RFC-039/WS-5b) · KaTeX · SVG diagrams · ?-chip deep-links · Cmd-K search (counts: generated block above) · nav: topic banner + topic sheet + tab strip on a phone, 64 px icon rail + "On this topic" card on a desktop, one `ScienceTopicGlyph` per topic (UXD-058) | PRD-008 / RFC-011 / ADR-034 / ADR-035 / ADR-036 |
| `/fleet` | Spaceflight Fleet · entries × categories with bidirectional cross-refs (counts: generated block above); a GRID / LINE-UP view radiogroup on the FILTERS row (`?view=lineup&kind=launchers\|spacecraft`, the true-scale `FleetLineup`, FILTERS disabled while it is on; old `category=launcher&view=lineup` links still open it); the panel's one MISSIONS tab and the OVERVIEW count read `fleetMissionRows` (`src/lib/fleet-missions.ts`: flights ∪ linked missions, a link only where the mission exists, crew as names; no portraits or patches, ADR-053 amendment), the same list on `/fleet/<id>` (UXD-035) | PRD-012 / RFC-016 / ADR-052 / ADR-053 / ADR-054 |
| `/lab` | Physics Lab · prerendered SPA over the pure kernel: goal picker (25 goals) + three views over ONE shared card-state owner — **Notebook** (default), **Canvas** (free-form wiring), **Ask** (LLM ask-box, allowlist-gated sign-in). `/lab/callback` is the OAuth redirect target. See §components "Physics Lab (v0.9)" | PRD-033 / RFC-037 / UXS-015 / ADR-087 / ADR-090 |
| `/live` | Live feeds · pinned NASA ISS stream (click-to-load facade) + launch broadcasts time-gated off `$lib/launches` (link-out). Under the Catalog nav group. | PRD-031 / RFC-033 |
| `/programs` | Editorial index of national space programs, era-spined (toggle: group by agency); cards open the full editorial page (count: generated block above); `/programs/<id>` draws only sections that have rows (Missions, Milestones for rows flagged `milestone` (UXD-033; a roster row that names an existing mission, craft or module links to it, a craft or module through `link`), On the surface and Related programs as `MiniCard` rails, Hardware as compact cards with a mini hero, Go deeper, Sources; `src/lib/program-page.ts`, UXD-032; roster notes and name-only names are English in the base record and translated per locale through the overlay's `roster` map, keyed by `ref:linked_id` or the English name, `src/lib/program-roster-overlay.js`) | PRD-029 |
| `/essays` | The Long View · long-form essays grouped into the series' five movements; essays deep-link into missions / fleet / science (count: generated block above) | — |
| `/gallery` | Hub for the visual collections: Deep-Sky, `/posters`, `/patches`; three strips whose height the text sets, posters and insignia keep the art beside it (UXD-040) | ADR-046 |
| `/gallery/deep-sky` | Deep-sky wall (`static/data/deep-sky.json`, locale overlay `i18n-src/<locale>/deep-sky.json`) and its full-window viewer: a grid whose image takes the height the caption stack leaves, so the facts, credit line and "show in the sky" button are inside 1366x768 and 1440x900 (scrolls on a phone); its footer, like `/posters`, `/patches` and `/sourcing`, is the shared `.page-note` (`page-shell.css`); guard `tests/e2e/gallery.spec.ts` | UXD-009 · UXD-040 |
| `/posters` | Art-print posters (Orrery originals, AI-generated; provenance on `/colophon`), downloadable full-resolution | ADR-080 / PRD-015 |
| `/patches` | Insignia gallery · every program and mission patch with per-badge credit and licence (`badges.json` + `badge-provenance.json` from `scripts/fetch-badges.ts`) | — |
| `/sourcing` | Public sourcing-debt ledger · content Orrery wanted but could not source under its licensing bar (`i18n-src/<locale>/sourcing/gaps.json`) | PRD-037 |
| `/science/glossary` | A /science "see also" tab: the site's technical terms, one sentence each in the reader's language, with the /science page that explains each and the pages that use it most (`native-terms.json` `term` + `i18n-src/<locale>/glossary/terms.json` → `scripts/build-glossary.mjs` → `static/data/glossary/<locale>.json`). Article text links each term's first mention to its entry (`scripts/glossary-links.mjs` → `<locale>.links.json` → `parseInline`, at most 2 per paragraph) | PRD-038 |
| `/library` | Outbound-link inventory · agency mastheads + per-link provenance (incl. the /science article and essay links) · five data blocks at the head (Planetary models, Moon and Mars surface data read from `data-sources.json`) · first 10 entity clusters per source + "Show all N" | ADR-051, UXD-041 |
| `/credits` | Bill of materials for every image and reused text fragment; every list draws its first 10 rows and a "Show all N" chip (`ShowAll`, `$lib/preview-list`; the contents list only below 768px), headers stay open | ADR-046 / ADR-047 · UXD-038 |
| `/colophon` | How Orrery is made, including AI-generated asset provenance; a totals line ("N original works in K sections") and the contents list both read `colophonSections()` (`$lib/colophon-sections`); the 198 cutaways are 158 spacecraft and 40 launcher sketches (`kind` in `original-work.json`), the exploded set stays whole; the same 10-row rule | UXD-038 |
| `/privacy` | What Orrery measures and the analytics opt-out switch (no consent banner) | ADR-092 |
| `/catalog` · `/learn` · `/worlds` · `/explore/hub` | Nav-group hubs (RFC-038 nav split), mainly the TV / D-pad landing for each group: Catalog (programs → missions → fleet), Learn (lab → essays → science), Worlds (Earth, Moon, Mars, Venus — the bodies with a `SurfaceScene` route) | RFC-038 |

**Indexable entity pages + SEO surface (0.9.8, ADR-096):** every entity also has a prerendered, indexable page in all 14 locales — `/missions/[id]`, `/fleet/[id]`, `/moon|mars|venus/[id]` (sites, shared `SiteEntityPage`), `/explore/[id]` (planets, moons, small bodies), `/explore/stars/[id]` (named stars and exoplanet hosts, the host's system as a section, linked from the neighbourhood INDEX, ADR-096 items 13–14), `/explore/black-holes/[id]` (the four black holes, Gargantua badged as fiction, linked from the black-hole rows of the Milky Way, Virgo and Cosmic web INDEX, item 16), `/explore/deep-sky/[id]` (the 120 deep-sky objects with reviewed text, one page per real object; the Milky Way globular and Local Group twins link the same page, `DEEP_SKY_ALIAS`; the set is the overlay files, item 17), `/explore/galaxies/[id]` and `/explore/structures/[id]` (the 29 Local Group galaxies that are not deep-sky twins and the 30 structures of the Local Sheet, Virgo, Laniakea and Cosmic web files, one shared template `OuterEntityPage`, a Related list computed from the census, linked from the INDEX rows of all five outer scales; the sets are the overlay files and are empty until their text batches land, item 18), `/lab/[id]` (Lab formulas) — built from the panels' own data and overlays by server-only loads (`+page.server.ts`), styled by `src/lib/components/entity-page.css`, linking back to the in-app panel. `scripts/site-routes.mjs` lists every route for the prerender seeds and the sitemaps (`/sitemap.xml` index → `/sitemaps/<locale>.xml`, each URL with a `<lastmod>` from the committed `src/lib/generated/route-lastmod.json`, regenerated by `npm run route-lastmod` in the release PR). Head tags: `pageTitle()` / `metaDescription()` (`$lib/seo`), Open Graph + Twitter added to every page by `addSocialMeta()` in `hooks.server.ts`, JSON-LD via `<JsonLd>`; the GitHub Pages mirror (any base path) is noindex. `scripts/check-seo.mjs` gates all of it in every build. The mobile build prunes the entity pages and sitemaps.

**One UI system (0.9.9).** Every page draws from the same tokens and parts; AGENTS.md §"Design system" has the rules and the specs that enforce them. Colour: one blue accent (`--color-accent` #5070ff, `--color-state` #889fe7, `src/lib/styles/tokens.css`), no teal or cyan in UI states ([UXD-001](../uxs/decisions/UXD-001-ui-accent-blue-replaces-teal.md)); type scale with an 11 px floor (UXD-002); one page shell for text pages (`page-shell.css`, UXD-012); one `<Chip>` / `<ChipGroup>` for every toggle, filter and choice (`chip.css`, UXD-014); one layer chip row (`LayerChipRow`, UXD-015). **Catalogue pages** — `/missions`, `/fleet`, `/programs`, `/missions/launches` — share one pattern ([UXD-048](../uxs/decisions/UXD-048-missions-one-agency-palette-era-tiles-with-photos-and-agency-dots.md)): search, the FILTERS strip (`IndexFiltersToggle`), the era strip (`EpochTimelineStrip`: one photo tile per era, subject placed by hand in `src/lib/era-flagships.ts`, the era's count and agency dots), the agency row (`AgencyFilterRow`, one palette from `src/lib/agencies.ts`, "Show all" / "Show fewer"), the toolbar (`BrowseToolbar`: sort, Grid / List) and one card (`EntityCard`); `/patches`, `/essays` and `/posters` use the same card and grid. **List thumbnails:** the 28 px round photo (`EntityThumb`, UXD-025) leads rows in panel member lists, the INDEXes and the entity pages' related lists. **Plan to Fly:** destinations in five groups (`src/lib/plan/destinations.ts`); the chosen rocket and payload carry into `/fly` (`src/lib/plan/rocket-handoff.ts`, UXD-042). **/fly launch:** a seeded camera director over the ascent (`src/lib/orbital/ascent-director.ts` + `src/lib/three/launch-director-rig.ts`, UXD-046; the old `?cam=classic` view was removed in 0.9.12) and the real pad of each launch's site and era (`src/lib/three/launch-pads.ts`, `src/lib/launches/pad-family.ts`, UXD-047). **Deep-sky panels** carry an IN THE SKY tab with the constellation finder (UXD-049).

**Sub-routes + dev tooling (not in the route grid):** `/science/reading-list` + `/science/watch-list` (curated book / documentary / podcast / channel lists), `/library/episodes` (audio episode index, RFC-019). `/dev/*` (model preview, staging-ground review per RFC-029, Slice-A approval, UI style-guide) are **developer-only** — `src/routes/dev/+layout.ts` 404s the subtree in any non-dev build. **Collectible cards (#547):** `/c/[kind]/[id]` — 407 prerendered Open Graph share stubs (crawler-visible card unfurl + instant redirect into the app view); `/cards/[kind]/[id]` — the unlisted Playwright render stage for Pipeline 13 (not prerendered, SPA-fallback only). See §components "Collectible cards".

**Disclosure + gallery pages:** `/privacy` (ADR-092 — what usage analytics collect, the GPC/DNT posture, and the `orrery_analytics_optout` toggle; the Art. 13 surface, no consent banner), `/credits` (image + text-source provenance per ADR-047), `/colophon` (the *original*-work bill-of-materials — spacecraft anatomy art, exploded cutaways (`exploded_art`), landing-sequence sheets (`landing_art`), mission blueprints (`blueprint_art`), mission trajectory plots (`mission_trajectories` — one per mission, drawn in code from /fly's trajectory model by `scripts/render-mission-thumbnails.ts`, not AI-generated; runbook [`docs/guides/mission-thumbnail-runbook.md`](../guides/mission-thumbnail-runbook.md)), science diagrams, 3D/2D graphics, tour scripts; each section shows its first 10 items with a Show all button; manifest `static/data/original-work.json` built by `scripts/build-original-work.mjs`. Anatomy art is AI-generated watercolor/pencil cutaways under `static/images/anatomy/*.webp` — to add more without style drift follow [`docs/anatomy-art-runbook.md`](../anatomy-art-runbook.md), #367), `/library` (outbound LEARN-link bill of links per ADR-051), `/posters` (11 hand-authored SVG art-print posters across three style families — JPL travel-poster, era-matched mood-lit, indie-pop halftone — every poster 600×900 portrait SVG; right-click save gives a scalable wallpaper file).

**Video & live feeds (PRD-031 / RFC-033).** Linked-not-hosted video: zero bytes stored — every clip is an embed. `static/data/video-provenance.json` (built by `scripts/build-video-provenance.ts` from `video-sources.json`, gated by the fail-closed channel allowlist in `scripts/video-channel-allowlist.ts`; validate-data enforces channel-∈-allowlist, unique ids, and that every entity `videos:[{id}]` resolves) is the single source of truth, consumed by `$lib/video-provenance.ts`. `MediaPlayer.svelte` is a **click-to-load facade** — no `<iframe>` mounts until a user click (perf non-negotiable, e2e-enforced) — with a `content_advisory` interstitial and capture-phase Escape. `VideoThumb.svelte` tiles interleave into the mission / fleet / launch-site (`FleetEntryPanel`) / landing-site (`SurfaceScene`) galleries; the credited set surfaces on `/credits`. `$lib/live-feeds.ts` powers `/live`: the ISS `live-pin` + launch broadcasts time-gated on scheduled `net` vs real `now` (`deriveLaunchFeedState`, pure/tested).

### Data layer

**Data client** (`src/lib/data.ts`) — fetch-and-cache layer for every JSON under `static/data/` (runtime URLs `/data/...` with SvelteKit `base` prefix). Returns parsed JSON with locale-overlay shallow merge for missions, planets, science sections, fleet entries, surface sites, and other localised records per ADR-017 / ADR-054. Cache is a `Map` keyed by URL, session-only. Cross-locale fallback: a missing non-English overlay falls back to **en-US** (not the base file) per ADR-054. **Mission events** (ADR-107): one list in the base record (`flight.events`: id, MET, `time_precision`, `source`, `kind`, `severity`), text in each overlay's `events` keyed by id; `getMission()` hands readers `events` (every event, the CAPCOM wall) and `flight.events` (every kind but `note`, /fly's scene) via `src/lib/data/mission-events.ts`. See ADR-006, ADR-017, ADR-054, ADR-107.

**Schema validation** (`scripts/validate-data.ts` + `static/data/schemas/`) — 33 JSON Schema files (mission, fleet, planet, surface-site, science-section, provenance manifests, etc.) validated by `ajv` at every build. Fail-closed: schema mismatch breaks `npm run build`. See ADR-019, ADR-020.

**`RemoteData<E, T>`** (`src/lib/types/remote-data.ts`) — discriminated union for fetched IO state (#330 C.2). Replaces the `{items: T[], loading: boolean, loadFailed: boolean}` triple that 5+ routes inlined; the union admits exactly three shapes (`{type: 'loading'}` / `{type: 'error', error: E}` / `{type: 'success', data: T}`) so impossible combinations (loading && loadFailed) collapse out at compile time. Constructors `loading()` (frozen singleton — no allocation per fetch start), `error(e)`, `success(data)`. Type guards `isLoading` / `isError` / `isSuccess` narrow without casts. Combinators `map(rd, fn)` (transforms success branch, passes loading/error through identity-preserved) and `fold(rd, cases)` (exhaustive variant dispatch returning a non-RemoteData value — for aria-labels, summaries). Adopted by `/missions` + `/fleet` as of #332 commit 10; `/iss`, `/tiangong`, `/plan` migrations queued.

**`useUrlParam<T>`** (`src/lib/routes/use-url-param.svelte.ts`) — typed two-way URL ↔ state binding rune (#331). Replaces the ~20-line hand-rolled `$page.url.searchParams.get(...) + $effect + goto + untrack()` pattern that 20+ sites re-invented. The rune bakes in the `untrack()` discipline (project memory `feedback_svelte5_effect_untrack` / RFC documenting the `effect_update_depth_exceeded` gotcha on URL-deep-links) so callers can't accidentally trip it; debounces state→URL writes (default 200 ms — slider-scrub use case); `replaceState: true` by default so filter / camera state doesn't pollute the back-button. Pure helpers `buildNextUrl` + `urlValueMatches` are extracted for unit testing without a live component scope. First consumer: `SurfaceScene`'s `?hotspots=` mode (#332 commit 11). Adoption sweep continues organically as URL-sync needs arise.

### Physics & math

**Orbital library** (`src/lib/physics/transfer/orbital.ts`, part of the pure physics kernel — `src/lib/physics/README.md`) — Keplerian two-body mechanics. `keplerPos(a, e, L0, T, t)` returns position at time `t` (days from J2000). Vis-viva speed is `visVivaKms(rKm, aKm, mu)` in `src/lib/physics/mechanics/orbits.ts`. `src/lib/orbital/` is a different layer: presentation math for `/fly` (camera, HUD, shot planning — see its README). All constants from IAU; see §contracts.

**Scale library** (`src/lib/scale.ts`) — rendering scale helpers. `auToPx(a_au)` — compressed log-linear scale for the solar-system 2D explorer. `altToOrbitRadius(alt_km)` — maps satellite altitude (km) to radial distance in the `/earth` 3D scene.

**Lambert library** (`src/lib/lambert.ts`) — Lagrange-Gauss short-way Lambert solver. Called only from the Lambert worker, never from the main thread. See ADR-008, RFC-003.

**Lambert worker** (`src/workers/lambert.worker.ts`) — runs the solver off the main thread. id-based cancellation, every-10-row progress, single result message; `destinationId` ∈ `{mercury, venus, mars, jupiter, saturn, uranus, neptune, pluto, ceres}`. See RFC-003, ADR-022, ADR-026, ADR-028. Worker is dormant for the 9 default destinations whose grids are pre-computed at build time.

**Fly-physics** (`src/lib/fly-physics.ts`) — transfer-ellipse math (`transferEllipse`), Tsiolkovsky rocket equation, per-mission validation harness. See ADR-030.

**Cislunar geometry** (`src/lib/cislunar-geometry.ts`) — Earth-Centered Inertial trajectory builder for Moon missions. `buildCislunarTrajectory` consumes the optional `flight.cislunar_profile` block on Moon missions (parking orbit → TLI → translunar arc → lunar arrival → TEI). Drives the second `/fly` camera. See ADR-058.

**Interplanetary geometry** (`src/lib/interplanetary-geometry.ts`) — heliocentric trajectory builder for Mars + outer-system missions, parallel to cislunar. `buildInterplanetaryTrajectory` consumes the optional `flight.interplanetary_profile` block (departure body, arrival body, transfer type, hybrid waypoints). 11 phase types: parking_earth → tmi_coast → helio_cruise → mid_course → arrival_approach → arrival_orbit → mars_descent/surface/ascent → tei_helio → earth_return_helio. Operator guide for adding a new mission's waypoints + phase markers: [docs/guides/mission-trajectories.md](../guides/mission-trajectories.md). See ADR-058 (third amendment).

**Launch / powered ascent — Scene 0 of `/fly` (RFC-034 · PRD-032 · epic #412).** The `pad → orbit` opening act, one continuous mission on `/fly`'s clock. There is **one** implementation, mounted by `LaunchScene.svelte` when a mission or a `/plan` flight (one with a `rocket=`; without a launcher the opening card offers no launch) is opened with `?launch=1` or its opening card's button; the play bar's marker row carries the flight-plan beats (`src/lib/orbital/flight-plan-beats.ts`, shared with the HUD list), the cruise milestones and the descent beats, one row (`src/lib/fly/journey-markers.ts`, UXD-042) — the former `/dev/ascent` + `/dev/launch` workbenches were consolidated in and **deleted** (2026-07-18); all their affordances live in `/fly` (force vectors → Science-Lens layers, cam-debug + pad-calibration + test hooks → `?debug=1`). Layering:
- **Headless physics** — `src/lib/physics/ascent/ascent-physics.ts` (`integrateAscent(profile) → AscentSummary`, a pure powered-flight EOM integrator), `ascent-clock.ts` (the multi-scale `Phase = 'ascent'|'cruise'` clock: `makeTimeline`/`scrubberToPoint`/`advanceClock`), `ascent-hud.ts` (countdown/beats/status), `ascent-cameras.ts` (the shot schedule and the shots the director reuses), `ascent-director.ts` (the launch camera director, the default since 2026-11-15 and UXD-046: a seeded shot plan, the conditions pick, the ground-relative state and upright-until-tower-clear attitude; wired by `src/lib/three/launch-director-rig.ts`, shared with `/dev/launch-director`), `launch-sun.ts` (the Sun at the pad at the real launch time; the light rule), `launch-profile-registry.ts` (per-vehicle `LaunchProfile`). All unit-tested.
- **The phase-scene contract** — `src/lib/three/flight-phase-scene.ts`: `interface FlightPhaseScene<TState>` (`scene`/`camera`/`setState`/`setAspect`/`setForceVisible`/`setForcesVisible`/`snapCamera`/`reset`/`dispose`) + `type ForceKey`. `AscentScene` **and `DescentScene`** implement it; the broadcast composer `ascent-renderer.ts` drives any `FlightPhaseScene` unchanged. This was the seam the descent/landing act extended (RFC-034 §12) — same interface, same composer, thrust-reversed physics; `ascent-clock` `Phase` widened to add `'descent'`.
- **WebGL builders** (jsdom-can't-run, coverage-excluded per the `explore-scene.ts` policy) — `ascent-scene.ts` (Scene 0 render), `ascent-renderer.ts` (ACES + film + vignette), `launcher-models.ts` (procedural rockets), `launch-ground.ts` (launch-site ground patch).
- **Launch pads (G4, UXD-047)** — `src/lib/launches/pad-family.ts` maps every launch-site fleet record to a pad model by launch year (one row per record, tested; no row = the generic lattice tower), `resolveLaunchContext` returns it as `padSpec`, `LaunchScene` passes it with the launcher's real height to `createLaunchDirector`, and `src/lib/three/launch-pads.ts` builds 16 low-detail models in five families (Apollo/Shuttle LC-39, Soviet, SpaceX, ULA, service towers) in metres at true scale against the vehicle; their moving parts are pure functions of the mission time. Listed on `/colophon` from `src/lib/launches/pad-gallery.json` (also the `/dev/models` gallery's source).
- **Booster landing inset (F2, UXD-050; narrowed by UXD-052 for drone-ship and landing-zone landings with an entry-burn time)** — recovery is data per flight: `LaunchProfile.recovery` (the vehicle default) and `recoveryByMission` (per mission id), each a `PartRecovery` (`part` booster or strapOns, `outcome` landed / caught / expended, `site` droneship / landing-zone / tower, `siteNames`, `touchdownS`, `landingBurnS`, `timeClass` sourced / approx / typical), resolved by `recoveryFor` / `landingsFor` in `ascent-physics.ts` (an expended part tumbles, the old `RECOVERED` table in `launcher-models.ts` is gone). `src/lib/three/landing-inset.ts` holds the pure `landingPose`, `insetWindow` (opens 8 s before the landing burn, closes 4 s after touchdown; the burn defaults to 25 s before touchdown) and `insetPlacement`, and `createLandingInset`, the inset's own `THREE.Scene` (booster, `engine-plume.ts` plume shared with `ascent-scene.ts`, drone ship, landing zone or tower catch arms, built about 20 s before it opens). `ascent-renderer.ts` `render(inset)` draws that scene with the same `WebGLRenderer` into the frame's rectangle (`setScissor` / `setViewport`) after the composed frame: no second canvas or GL context. `LaunchScene.svelte` owns the frame, its placement and the mission id (so the per-mission SECO-to-separation delay reaches the scene's own separation); `flight-plan-beats.ts` adds a BOOSTER LANDING / TOWER CATCH beat at touchdown to the HUD list and the play-bar markers; `launchActEndS` holds the launch act until the last inset closes (`holdUntilS`). A timed spacecraft separation counts from SECO (`secoTimeS`), not the end of the ascent integration.
- **Booster return, full frame (F2 reopened, UXD-052)** — a `PartRecovery` with `entryBurnS` (and optionally `entryBurnEndS`) and a `timeClass` of `sourced` or `approx`, whose `site` is a drone ship (or a landing zone for a Falcon 9), plays in the whole frame instead of the inset: `LaunchScene.svelte`'s `returnLanding` gate (`returnLauncherFor(profile.id)` admits only `falcon-9` and `new-glenn`) builds `createBoosterReturn` (`src/lib/three/booster-return-scene.ts`) about 20 s before its window (`returnWindow`: opens `RETURN_LEAD_S` = 8 s before the entry burn, holds `LANDING_HOLD_S` after touchdown) and hands `insetView()` a `full: true` view that `ascent-renderer.ts` draws over the whole frame. Pose and camera are pure functions of mission time (`RETURN_SPECS` per launcher: entry engines, landing engine, plume and RCS sizes). The models are the central showcase builders at real size: `falcon9-booster.ts`, `new-glenn-booster.ts`, `drone-ship.ts` (JRTI), `jacklyn.ts`, `landing-zone-1.ts`. Flights: Inspiration4 (`falcon-9.json`, `entryBurnS` 450), IM-1 (RTLS, 371) and ESCAPADE (`new-glenn.json`, 420; the 141st mission). `flight-plan-beats.ts` marks a landing beat `approx` for a `timeClass` of approx or typical and `FlightPlan.svelte` prints its time with a leading `~`; the upper stage's telemetry steps aside while the return plays.
- **Starship Flight 5 launch (F3, UXD-051)** — `LaunchProfile.byMission` holds one flight's own payload, target orbit and `suborbitalCutoff` (a perigee altitude; -15 km for Flight 5, so the ascent ends at that perigee with no ORBIT beat); `profileForMission` in `ascent-physics.ts` merges it over the vehicle's once (it may also carry `launchAzimuthDeg`: the integrator takes the Earth-rotation credit as 465.1·cos(lat)·sin(azimuth) m/s, so a northbound sun-synchronous Vega launch from Kourou gets almost none; absent = 90°, due east), where `/fly` loads the profile, so the scene and the play bar integrate the same flight. The tower catch inset draws `buildStarbaseTowerM` (`launch-pads.ts`: the real Starbase tower and orbital launch mount, built from the pad model's own lattice, with truss chopsticks at the catch points) and takes the hero image-based light.
- **Science-Lens forces** — the `thrust`/`drag` layers (+ reused `gravity`=weight, `velocity`) drive the on-vehicle free-body arrows via the pure `launch-force-layers.ts` map; the lens panel is the legend.
- **Injection burn** (RFC-034 §3.1) — after SECO, before the warp, the kick/upper stage that leaves parking orbit fires as an explicit beat (S-IVB/Centaur/Blok D/Star 48B/…): `injection-burn.ts` `resolveInjectionBurn()` names the stage (prefers `flight.launch.vehicle_stage`, else a launcher→stage map) + burn type (`TLI`/`TMI`/`INJECTION` from `dest`) + Δv (`tli_or_tmi_dv_km_s`); LaunchScene shows the callout + a plume re-light (`ascent-scene.setInjectionBurn`). Hosted Earth-local because a parking orbit is sub-pixel in the AU cruise scene. Gracefully absent for LEO-direct launchers.

**Descent & landing — the closing bookend of `/fly` (RFC-034 §12 · §12.1 · epic Track D).** The inverse of the launch act: **37 Moon/Mars/Venus landers** (Phase 1) + **7 asteroid/comet/Jupiter/Titan/Eros missions** (Phase 2: hayabusa1/2, osiris-rex, rosetta/Philae, galileo, huygens (Titan), near-shoemaker (Eros)) continue `arrival → descent → surface`, closing the arc `pad → orbit → cruise → arrival → descent → surface`. A 1:1 mirror of the ascent stack, built on the same three seams. Layering:
- **Headless physics** — `descent-physics.ts` (`integrateDescent(profile) → DescentSummary`, a 1-DOF along-track EOM: per-body gravity + drag + per-phase or dynamic (`dynamicGamma`) flight-path angle; aerodynamic phases force-integrated, powered/skycrane phases throttle-guided to a soft touchdown with propellant burn-off and a per-phase thrust cap; `LUNAR_POWERED` flies braking → approach → vertical final) + `descent-physics-constants.ts` (per-body μ/R/atmosphere: Moon vacuum, Mars exponential) + `descent-atmosphere-tables.ts` (measured Venus, Titan and Jupiter profiles: Pioneer Venus Sounder, Huygens HASI, Galileo ASI; Earth on the US Standard Atmosphere 1976). `orbital/descent-timewarp.ts` compresses a long ballistic entry on the scrubber and is the identity otherwise. `descent-hud.ts` (EDL phase labels + beats). All unit-tested (`descent-physics.test.ts`, `descent-profiles.test.ts` = every shipped profile lands/impacts per its honest outcome; a 2-DOF γ + lift/skip path (#419/ADR-088/089) covers the lifting capsules, the lunar-return guided entries (Apollo 8, Apollo 11–17 splashdowns), and Mars guided lifting). Descent count in the corpus table above.
- **Registry + 6 EDL archetypes** — `descent-profile-registry.ts`: thin per-mission JSON (`static/data/descent-profiles/<missionId>.json`) expanded via `LUNAR_POWERED` / `LUNA_DIRECT_IMPACT` / `MARS_PARACHUTE_RETRO` / `MARS_AIRBAG` / `MARS_SKYCRANE` / `VENUS_AEROSHELL`. `hasDescentProfile(id)` gates entry — orbiters never descend. **The descent profile is the single source of truth for EDL data** (the mission JSON's `arrival` block is NOT backfilled — no duplication). Crash reconstructions (Beresheet / Schiaparelli / Mars 3) model a propellant cutout → honest impact.
- **WebGL builders** (coverage-excluded) — `descent-models.ts` (`buildDescentModel`: aeroshell + parachute + skycrane/retro/airbag stack wrapped around the reused landed model as the terminal part) + `descent-scene.ts` (body growing below, per-body sky, scrub-safe EDL separations, retro plume, per-phase camera; implements `FlightPhaseScene`).
- **Clock + UI** — `ascent-clock` `Phase` widened to `+'descent'` (`descentDurationS`/`descentScrubberFraction`, default 0 ⇒ orbiters unchanged); the descent owns the scrubber tail; `E+MM:SS` readout; `DESCENT_SPEED_MULTIPLIERS`. `DescentScene.svelte` (EDL HUD; on `/fly` its desktop console is `DescentTelemetry`, laid out as `LaunchTelemetry`, both drawing `TelemetryStrip` charts). In `/fly`, `showDescent`/`descentT` mirror `showLaunch`/`launchT`; at arrival a lander enters the descent act; `?descent=1` deep-links to it; at touchdown it hands off to `/${body}?site=${siteId}` (SurfaceScene reads `?site=` and faces the site — the circle closes ON the site). Force lens via `descent-force-layers.ts` (reuses the 4 generic layers).

**The way home — a Moon landing's second half (2026-11-24; Apollo 11, 12, 14, 15, 16 and 17 ship).** A mission with `static/data/return-profiles/<id>.json` (sourced GETs, `$lib/fly/return-profile.ts`; the id set is the directory listing) rests on the landed frame at touchdown and offers "Continue: the way home" beside the `/moon` hand-off. The scene (`fly-return-scene.ts`, `ReturnScene.svelte`) plays inside the descent act (`wayHome` flag in `+page.svelte`; no new `FlyAct`: every full-frame `showDescent` gate already applies), ends with the `returnComplete` event and resumes the cruise at `dep_day + TEI`; `wayHomeDone` stops the landing from firing again. The Earth return is the descent act again: the profile's `splashdownProfile` (`apollo11-splashdown` … `apollo17-splashdown` in `static/data/descent-profiles/`) is fetched with the return profile and swapped in by `enterSplashdown` when `descentDue` (`return-profile.ts`: landing or splashdown, from `simDay`, the gate day and `wayHomeDone`) says the cruise is at the Earth gate (`arr_day`); scrubbing back restores the lunar descent profile. Each profile carries its own `camera.shots` (default table `BEAT_SHOT` in `fly-return-scene.ts`); the HUD shows the real GET, since scene time is compressed (UXD-053). The J missions (a profile's `jMission` block) fly the extended LM with its rover bay empty and the rover parked east with its TV camera as the liftoff shot (held on 15, followed then lost on 16, followed on 17), the CSM with the open SIM bay turned to the LM on the approach, and a `subsat` beat for Apollo 15 and 16 (the subsatellite spring-ejected before TEI); Apollo 16's jettisoned stage tumbles; Apollo 17's CSM trim and plane change are recorded in the profile but not played. Apollo 15's splashdown draws one of its three mains collapsing to a fifth of its width at 6,000 ft (`descent-scene.ts`).

**The Shuttle deploy (0.9.12, W10; Galileo, Magellan and Ulysses).** A mission with `static/data/deploy-profiles/<id>.json` (MET from the post-flight mission reports' GMT times, `$lib/fly/deploy-profile.ts`; the id set is the directory listing) plays its deploy from the payload bay between the launch and the cruise. Inside the ascent act (no new `FlyAct`): `LaunchScene`'s `onComplete` calls `startDeploy` (`deploying` flag in `+page.svelte`, master clock paused, bar hidden), `DeployScene.svelte` loads on demand and its end or Skip (`endDeploy`) dispatches `launchComplete`; leaving the ascent act resets it, so a new launch plays it again. The scene (`fly-deploy-scene.ts`: pure `deployPose` / `deployCamera` / `metAt` in scene time) opens the bay doors of `buildOrbiterOpenable()` (`showcase/winged.ts`, `userData.bayMount`), tilts the IUS on its ASE table (`showcase/ius.ts` `buildIusStack`, `setTilt`) to 29 deg and the deployment angle, releases it at the spring's speed over the real seconds since release, backs the orbiter away at the separation burn's delta-v and fires the IUS stages (Ulysses: the spin-up and the PAM-S). The HUD shows the real MET ("~" before the release, whose time is the first sourced one); every unsourced value is in the profile's `estimatedFields`. The Earth is drawn at 1/1000 of its size and distance. Chandra (STS-93) takes the same IUS path, its payload named by the profile's `payload` (the mission's own /fly craft is Columbia). The arm-released observatories (Hubble on STS-31, Compton on STS-37) have `method: 'rms'` profiles and their own scene (`fly-rms-deploy-scene.ts`, the same `DeployScene.svelte`): the RMS grapples the observatory, lifts it out, its appendages deploy on the arm (Hubble's stalled array, Compton's stuck antenna and spacewalk), it is let go and the orbiter backs away. The three are Earth missions: after the deploy the orbiter coasts (`earth-orbit-registry.ts`) and lands on its runway (`winged-profiles/<id>.json`).

**The crewed docking (0.9.12, W9; Demo-2, Shenzhou 12, Soyuz TM-31, Soyuz T-15, STS-71).** A mission with `static/data/docking-profiles/<id>.json` (`$lib/fly/docking-profile.ts`: the station and port (`iss` / `harmony-forward` or `zvezda-aft`, `tiangong` / `tianhe-forward`, `mir` / `mir-forward` or `kristall-apas`; the mechanism `idss`, `cdm`, `ssvp` or `apas`; `rBar` for an approach from straight below), the optional last burn, the hold points with their ranges and arrivals (a sourced MET or minutes before the capture), stops, a U-turn, the capture and optional hard-capture METs, the ships on the other ports, the station's date, `estimatedFields`) plays its docking in the deploy's slot (the same `deployProfile` state in `+page.svelte`, `?dock=1` deep link, `DeployScene.svelte` with a third driver). `fly-docking-scene.ts` draws the ISS's one model (`iss-station.ts`, ADR-100) as of the profile's date, whole and in metres, with the ships of that day (HTV-9, Soyuz MS-16, two Progress for Demo-2) docked on its ports, and the chaser's showcase model with its nose cone open; for Tiangong it draws the station's one model (`tiangong-station.ts`) as of the profile's date, whole and in metres, with Tianzhou on its aft port, and Shenzhou turns round ahead of the station before it parks; at Zvezda's aft port the approach comes straight in from behind, the probe into the drogue, and before February 2001 PMA-2 and PMA-3 are drawn on Unity; Mir is the station's one model (`mir-station.ts`, shared with /mir and its AR replay) as of the profile's date: for T-15 the core alone, and a hold `behind` the station followed by a `flyAround` hold takes the craft round it by hand, nose on the station; for STS-71 Atlantis with its docking system (`showcase/orbiter-ods.ts`) comes up the R-bar to Kristall's APAS-89 on the forward port, the Earth and the light turned so the Earth lies beyond the port and the camera's up is the zenith; the Earth sits at 1/50 (`addDeployBackdrop`'s `earthScale`). The HUD clock is sourced across the burn and from capture to hard capture when the profile times both, "~" elsewhere. After the docking the Earth-orbit coast and the splashdown follow.

**The winged return (0.9.12, W12; STS-1 first).** A mission with `static/data/winged-profiles/<id>.json` (`$lib/fly/winged-profile.ts`: a scripted profile through sourced waypoints, not a descent archetype, since the sources give waypoints and no L/D; the id set is the directory listing) lands on a runway after its Earth-orbit coast. Hosted like the way home, inside the descent act (no new `FlyAct`): `descentAvailable` is also true with a winged profile and no descent profile, `startDescent` accepts one, `WingedReturnScene.svelte` loads on demand, and its end or Skip dispatches `touchdown`, which the reducer routes as an Earth landing (the landing card shows the runway). `?winged=1` jumps to it; `__flyWingedT` seeks in DEV or with `?debug=1`. The scene (`fly-winged-return-scene.ts`, pure `wingedPose` / `wingedCamera` / `metAt` in scene time) plays the deorbit burn, the entry with one roll reversal per sourced Mach number on the 1/1000 Earth, then cuts to a metre frame anchored on the runway threshold (`showcase/runway.ts` `buildRunway`) for the energy-management leg, the heading alignment turn, the outer and inner glideslopes, the preflare, gear down (`buildOrbiter({ gear: 'animated' })`, `setGear`), the main-gear touchdown, the nose gear and the rollout at the post-flight distances. The HUD clock is flown only at the touchdown ("~" elsewhere). The X-37B (OTV-1..7) flies the same scene with its own model and stance (`craftRig`, `X37B_*` in `orbiter-stance.ts`): no airspeed or glideslope on the HUD, every time "~", the approach marked estimated. Each profile carries the flown touchdown in UTC and the runway's coordinates: the sky, the Sun's height and bearing, the stars and the runway's lamps come from `sunAt` (`$lib/orbital/launch-sun.ts`) at that instant (`runwayLight`), so night landings (STS-93, OTV-1, -5, -6, -7) are flown at night. `buildRunway` draws the FAA precision-runway markings, the overruns, the lights (edge, centre line, touchdown zone, ALSF-2 with its sequenced flashers) and the site around it (the SLF's canals and scrub forest and the lagoons, the Edwards lakebed and mountains, Vandenberg's hills and the Pacific, turned to the compass by the landing heading); the ground and its flat layers paint first with no depth test (`renderOrder`), since distant coplanar layers lost their depth test on the canvas's own buffer. The cameras: chase shots to the final approach, then the pilot's view (the X-37B's nose) with the craft from beside it in a corner view (`shot.inset`, drawn by `ascent-renderer.ts` with `sameScene`), then fixed long-lens cameras at the runway on the sunlit side for the flare, the touchdown and the rollout. Buran (1K1, 15 November 1988) flies the whole of it: an Energia launch profile (`static/data/launch-profiles/energia.json`, buran.ru's timeline: four Block A boosters with their throttle gates, the Block Ts core to MECO onto a -11 x 154 km path, then `LaunchProfile.insertionBurn`, a burn of the payload's own stage at a flown time and delta-v (Buran's ODU-1, 66.7 m/s), which ends on the delta-v delivered and not on an apoapsis rule; the HUD names it ODU-1, not OMS-2), the detailed Buran (`buildBuranFlying`) on the core, a coast of two revolutions, and a landing on Yubileyniy runway 24 (buran.ru's true course 246.6 deg) with its own markings (two touchdown strips and the 1,000 m diamond, no FAA pattern, `RunwaySite` 'baikonur'). Its profile adds what the Shuttle profiles lack: `approach.hacTurn: 'right'` (the alignment turn mirrored), `weather.cloudBaseM` (an overcast at 550 m: a grey sky, a cloud deck, diffused light; above it the main view is the craft from beside it, the windscreen in the corner, until it breaks out), and the rollout seen from beside the runway to the stop (`stopAfterMainS`). Drag chutes: a profile's `rollout.chuteAfterMainS` opens one and `chuteJettisonAfterMainS` lets it go (it stays where released and folds); its look per vehicle is `CHUTES` in the scene: the Shuttle's 40 ft ribbon canopy (STS-49 on, so STS-71 and STS-93 here) from NASA photo STS071-S-070, Buran's three pale cruciform canopies and pilot cluster measured on the 1K1 landing film (each value about ±25 %). Yubileyniy's touchdown strips and threshold stripes are measured on Esri imagery; the overcast's sky and concrete colours are sampled from a buran.ru landing-day photograph. Buran launches from Site 110/37 (fleet `baikonur-110`).

**An observatory left in Earth orbit (0.9.12, W14; SPHEREx).** An `earth-orbit-registry.ts` entry with `satellite: true` flies pad → orbit and stays there: the craft is the showcase model in the fairing (not a capsule riding exposed), and with no descent or winged profile the coast act holds at its end (`CoastScene` drops the deorbit countdown). What rode below the craft and stayed on the stage (SPHEREx's ESPA ring with the four PUNCH satellites, `showcase/rideshare.ts`) is `ASCENT_STACK` in `fly-craft.ts` (`flyAscentStack`), hung on the stage at the payload mount by `ascent-scene.ts`. Two launch fixes came with it: /fly draws and integrates the ascent at the flight's resolved pad when it lies away from the profile's usual site (`launchSiteForPad` in `$lib/launches/launch-instant.ts`; DART and SPHEREx from Vandenberg SLC-4E, both drawn at the Cape before), and a mission's `flight.launch.azimuth_deg` turns the globe and the pad's ground patch so that bearing faces downrange (`azimuthYawRad`; absent = the eastbound framing every launch had).

**A cruise to Sun–Earth L2 (0.9.12, W14; Roman, JWST, Euclid, Gaia).** A mission `dest` of `L2` (folder `missions/l2/`) flies the Earth-centred branch like MOON and EARTH (`isMoonMission` in `fly-mission-apply.ts`), with its own trajectory type (`l2-transfer`) and science-links class (`l2-observatory`). Its `earth-orbit-registry.ts` entry carries `l2` (distance, launch time, correction burns and whether only their dates are published, whether the insertion is still planned, the loop's kind, halo or Lissajous, and its published size) and `revolutions: 0`, so it rides the pad → coast acts unchanged; `CoastScene` then lazy-loads `fly-l2-transfer-scene.ts` instead of the low-orbit loops (a separate chunk, out of /fly's eager budget) and swaps its readouts (MET in days, Earth–L2, the insertion countdown, the last burn, a schematic note). It is drawn like the other /fly cruises: the heliocentric star field, trajectory blue (flown bright, ahead dim), a diamond at each correction, lines a few pixels wide, and the craft's own model in every shot. The view turns with the Sun–Earth line: the Moon's orbit and the L2 distance are to scale and the Moon sits where it was each day (`moonPhase`); the path and the loop's shape are schematic (`$lib/orbital/l2-transfer`, tested): a halo closes on itself, a Lissajous orbit (Gaia) weaves and never closes, and both are drawn at the mission's published size when there is one. The frame runner paces an L2 cruise in log time (`l2PlayRateDaysPerS`), so the departure and the Moon's distance get seconds on screen. The mission thumbnail draws the same geometry (`l2Scene`). A cruise to Sun–Earth L1 (0.9.12; LISA Pathfinder) is the same branch with a `dest` of `L1` (folder `missions/l1/`, trajectory type `l1-transfer`, science class `l2-observatory`): its registry entry sets `l2.point: 'L1'`, and `fly-l2-transfer-scene.ts` mirrors the view so the point and the Sun lie the same way from the Earth, with the readouts and labels switched to L1 (operator, 2026-12-03).

**The landing day (2026-11-24).** `landingDay` (`fly-mission-apply.ts`): a round trip's `arr_day` is its Earth return, so a surface descent (Moon, Mars or asteroid; any `descentBody` but Earth) starts at the mission's recorded `descent_start` event (else at the arrival, `flyby_day`), clamped to `arr_day`; an Earth-return capsule and a one-way lander (`flyby_day == arr_day`) land at `arr_day`. Before this the Apollo landing fired at splashdown time. Hayabusa, Hayabusa2 and OSIRIS-REx carry a `descent_start` for their touchdown, so their touch-and-go plays on the day.

**Guided lunar-return entry (2026-11-24).** `integrateGuidedDescent` (`descent-physics.ts`) passes `holdLiftUpThroughPulse` to the integration when the entry speed is above 9 km/s (`LUNAR_RETURN_ENTRY_MS`): lift stays full-up until the first deceleration pulse is past (`peakDecel.g > 2` and the current g under 90 % of it), then the range solve's bank applies, as Apollo's guidance flew it. An orbital-speed entry banks from entry interface as before. **Recorded model limit:** the first pulse reads 8.0 g for Apollo 11 against 6.73 g flown (its L/D 0.282 and range 2,772 km are sourced), and 10 to 27 % above the flown peak for Apollo 12, 14, 15, 16 and 17; `descent-profiles.test.ts` bands admit it. Descent profiles: 85 in `static/data/descent-profiles/` (the generated block above), six of them the Apollo splashdown profiles.

### 3D model builders

Mission-specific Three.js builders, each composing primitives into a recognisable silhouette. All bundled at build time, no glTF loader at runtime.

- **Central models** (0.9.11, `src/lib/three/showcase/`): one true-size model per craft — landers, rovers, capsules, probes, observatories, orbiters — in real metres from cited reference photos (contract: `showcase/types.ts`; index: `showcase-index.ts`). They are what /fleet's line-up, /fly's launch, cruise, orbit and descent scenes, and the fleet and mission pages' 3D viewer (`CraftViewer.svelte`) draw. The descent hardware around them (aeroshells, parachutes at sourced sizes, sky crane, airbags) is `descent-models.ts` + `descent-landers.ts`; the descent camera is `$lib/orbital/descent-director.ts`. The builders listed below are the earlier silhouettes, kept as fallbacks and as the layout size of the descent stacks.
- `src/lib/earth-satellite-models.ts` — ISS, Tiangong, Hubble, JWST, Chandra, XMM, Gaia, LRO, GEO comsat, GNSS constellations (GPS / Galileo / GLONASS / BeiDou), + 7 lunar orbiters as generic-orbiter silhouettes.
- `src/lib/moon-lander-models.ts` — Apollo LM (descent + ascent) for Apollo 11/12/14, J-mission LM + LRV for Apollo 15/16/17, Luna 9 petal-capsule, Luna sample-return stub, Lunokhod 1/2 bathtub-on-wheels, Chang'e 3/4 lander + Yutu rover, Chang'e 5/6 return stub, Chandrayaan-3 Vikram + Pragyan, SLIM "Moon Sniper" tipped pose, Artemis III HLS placeholder.
- `src/lib/mars-lander-models.ts` — Viking 1/2 tripod, Pathfinder/Sojourner pair, MER (Spirit/Opportunity), Curiosity-class (Curiosity + Perseverance with Ingenuity option), Phoenix-class (Phoenix + InSight), Mars 3 petal, Tianwen-Zhurong, Schiaparelli + Beagle 2 silhouettes.
- `src/lib/three/iss-station.ts` — the one ISS model (ADR-100): the 18 modules, the truss by segment, P6 on Z1 and then on P5, the eight wings and eight iROSAs, the radiators, Canadarm2 and Dextre, the ports and the visiting ships, in metres at NASA's sizes and drawn as of a date, each part merged; `buildIssPage` is the page and AR form (scaled 1/12.7 in the old diagram's frame, Destiny on the origin), `issPageLayout` the blueprint, pickability per ADR-041/049.
- `src/lib/iss-assembly-phases.ts` — `ISS_DOCK_EVENTS` (7 first-arrival visiting-craft fly-ins) + `ISS_TRUSS_PHASES` (10 STS truss installs, P6's move from Z1, AMS-02, the Bishop airlock and 4 iROSA campaigns). Pure data, consumed by /iss assembly walker to animate each part in at its real launch / install date.
- `src/lib/three/tiangong-station.ts` — the one Tiangong model (ADR-048 amendment, 2026-11-27): Tianhe, Wentian, Mengtian, Chinarm and the visiting ships in metres, drawn as of a date, each module merged (`merge-static.ts`); `buildTiangongPage` is the page and AR form (scaled 1/6.4, turned so the labs lie along ±y), `tiangongPageLayout` the blueprint, pickability per ADR-049.
- `src/lib/three/mir-station.ts` — the one Mir model (ADR-099): the core, Kvant-1, Kvant-2, Kristall, Spektr, Priroda, the Docking Module and the visiting ships in metres, each module on the port it had on the date (dated `MOVES`), each merged; `buildMirPage` is the page and AR form (the core 2.6 units), `mirPageLayout` the blueprint; shared pieces (`wingPair`, `addPort`, `dockAt`, `frozenVisitor`) in `station-kit.ts`, also used by `tiangong-station.ts`.
- `src/lib/three/skylab-station.ts` — Skylab for /skylab and its AR replay (ADR-102): the /fleet showcase model (`showcase/early-stations.ts`) tagged by module, each with its own materials and merged, an Apollo CSM on the axial port; `buildSkylabPage` is the page form (Mir's page unit), `skylabPageLayout` the blueprint. `src/lib/skylab-assembly-phases.ts` — `SKYLAB_DOCK_EVENTS`, the three crews' launches.
- `src/lib/three/salyut7-station.ts` — Salyut 7 for /salyut-7, its AR replay, the /fleet showcase and the /fly dockings (ADR-103): one model in metres drawn as of a date (the array extensions, Kosmos 1686 on the forward port from 2 Oct 1985), Soyuz T-14 on the aft port on the page; sizes from NASA RP-1357, section lengths estimated.
- `src/lib/mir-assembly-phases.ts` — `MIR_DOCK_EVENTS` (first Soyuz TM, first Progress M, and STS-74, which brought the Docking Module the page's Shuttle sits on), shared by the /mir assembly walker and the AR replay.
- `src/lib/tiangong-assembly-phases.ts` — `TIANGONG_DOCK_EVENTS` (3 first-of-kind cargo/crew dockings). Pure data (mirrors `iss-assembly-phases.ts`), shared by the /tiangong assembly walker + the AR replay (#408).
- `src/lib/ar/ar-assembly.ts` — AR tabletop assembly replay (#408): resolves per-station launch epochs (`loadStationEpochs`) + auto-advances an `applyAssembly` sweep on the anchored proxy (`startArStationAssembly`), reusing the flat routes' primitives so both stay in lockstep.
- `src/lib/ar/sky-orientation.ts` — pure sky-pointing compass math (#393): `deviceQuaternion` (DeviceOrientation→camera), `compassHeadingRad` (iOS `webkitCompassHeading` vs W3C absolute `alpha`), `skyYawOffset` (WebXR azimuth correction). `AZIMUTH_CALIBRATION_RAD` is the on-device calibration knob.
- `src/lib/ar/sky-view.ts` — the `SkyView` substrate abstraction: `createXrSkyView` (ARKit/WebXR + compass), `createCameraSkyView` (non-XR magic window: camera feed + DeviceOrientation), `pickSkyView` (XR-first, magic-window fallback).
- `src/lib/station-assembly-state.ts` — shared between Svelte `$state` + the Three.js animate() closure on both /iss + /tiangong. `AssemblyRef` POJO type + `createAssemblyRef()` factory + `syncAssemblyRef(ref, snap)` pure mutator. Component owns the `$state` flags and calls `syncAssemblyRef` from a `$effect` to mirror them into the plain ref the closure reads each frame.
- `src/lib/station-assembly-anim.ts` — assembly-animation primitives (`captureHomes`, `applyAssembly`, `currentChip`, `buildPiecewiseMapping`) consumed by both station routes.
- `src/lib/components/StationAssemblyControl.svelte` — the assembly player of `/iss` + `/tiangong`. Layout rule (UXD-031, Design System 5.18): one box height across every phase — a chip of two fixed one-line rows (name; launcher · date) cut with an ellipsis, the whole phase in its `title` and a hidden live region, the hint one row (two at 480 px and below). Never let a row wrap.
- `src/lib/surface-scene/` — canonical /moon + /mars renderer per ADR-072 (closing ADR-037's deferred-component decision). `SurfaceScene.svelte` owns ~90 % of the surface-route behaviour: scene/camera/renderer setup, axial-tilt wrapper, conditional atmosphere + tidal-lock layers, marker building, hotspot LOD dispatch, per-frame animation loop with fly-in tween + drag inertia + smooth zoom lerp, altitude HUD, traverse rendering with curated stops, panel state, panorama enter/exit, e2e signal attributes. `SurfaceFlatPatch.svelte` is the flat 2D ground-patch view at deep zoom (ADR-062) — rectangular regional + detail CTX/HiRISE/LROC NAC layers, traverse polyline, scale-aware markers, scale bar + lat/lon HUD, upsample warning. Both `/moon` + `/mars` route files are thin shells (~224 / 245 LOC, mostly the per-body `SurfaceSceneConfig` literal) over `SurfaceScene.svelte` (~6.5k LOC). A selected orbiter keeps the orbits in view (`orbitsInViewNext`), wears the outline pass, and with a side panel open the 3D view shifts beside it (`createPanelFramer`), see ADR-072's 2026-11-14 addendum and UXD-030.

### Provenance pipeline

The fail-closed asset + outbound-link discipline that distinguishes Orrery from a typical front-end.

**Tier-1 Earth-orbit re-entry — the *return* bookend (RFC-034 §13, 2026-07-19).** The ~31 Earth-orbit crewed capsules (Mercury/Gemini/Vostok/Voskhod/Apollo-CM/Skylab/Soyuz/Dragon/Shenzhou) fly **pad → orbit-coast → re-entry → recovery** on the *same* unified `/fly` timeline. `DescentBody` gains `'earth'` + an `EARTH_CAPSULE_REENTRY` archetype (ballistic → drogue → mains → splashdown/ground; a fouled main = honest IMPACT). The orbit-coast act (`fly-leo-coast-scene.ts` + `CoastScene.svelte`, km-unit Earth-centred) renders the capsule looping its ring with the **hybrid loop rule** — `min(realRevs, 3)` loops rendered, real REV/date counters carrying the scale (1 orbit → 1214). It's the `cruise` act of the **unified master scrubber**: `CoastScene` is `externalClock`-driven, the one scrubber drags continuously launch→coast→descent (`onMasterScrub` routes the cruise band to the coast; the rAF advances `coastMetDays`). 8 capsule families in `capsule-models.ts` (hero-PBR, **8 distinct hulls** — as of 2026-07-29 Voskhod carries its own soft-landing retro package vs Vostok's bare sphere, and Shenzhou is its own broad silver bell, not a scaled Soyuz), coast descriptors in `earth-orbit-registry.ts`, the Earth-return capsule profiles in `descent-profiles/` (incl. apollo8's lunar-return skip), launchers `mercury-redstone`/`voskhod-11a57`/`soyuz`/`long-march-2f`. **The same capsule mesh is now reused across all three acts** (2026-07-29): ascent (`ascent-scene.ts` `buildPayload` resolves a crewed `mission.id → capsuleId` and tags `userData.isCapsule`, so the scene rides the capsule **exposed** — no fairing, stowed shroud, or solar-wing deploy — then separates it at SECO), the orbit-coast, and the EDL descent (`descent-models.ts` `buildCapsuleById`). Before this, crewed ascents wrongly showed the generic solar-panel satellite bus. Surfaced in a dedicated **Human spaceflight capsules** section on `/colophon` (`build-original-work.mjs` `capsules` manifest key + static thumbs). Open follow-ups: descent-playback time-compression, in-scene re-entry HUD.

**Starship Flight 5 — the ship's return (F3, UXD-051).** The suborbital coast is a `starship-flight-5` entry in `earth-orbit-registry.ts` (suborbital, 212 km, 26.2 degrees, 2376 s); a suborbital arc peaks at its apogee, not at the mean altitude, and the optional `arcDeg` (165 for Flight 5) draws a long arc along the curve in `fly-leo-coast-scene.ts` instead of the Mercury-Redstone hop. The descent is a new archetype `EARTH_STARSHIP_RETURN` in `descent-profile-registry.ts` (lifting belly-first entry, then the `landing_flip` beat shown as FLIP, then a landing burn capped at three sea-level Raptors; arrival kind `powered` in `descent-arrival.ts`). Its lift-to-drag ratio, Cd·A, entry angle and flip altitude are fitted to the sourced transonic, flip and splashdown times and listed in `estimatedFields` with the entry speed and the splash point; `landingSiteEstimated` (`descent-physics.ts`) is set when `landingSite` is estimated, and `/fly` then prints no site. `descent-scene.ts` pitches the ship about z (belly-first, turned upright at the flip) with the plasma as a sheath along the belly, sea spray and a larger plume; `DescentScene.svelte` shows BLACKOUT and RETRO. `src/lib/three/starship-ship.ts` (`buildStarshipShip`) is the Ship model, drawn against the /fleet photos, reached through `capsule-models.ts` and shown on `/dev/models`.

**Observatories on the Earth coast (W14, 0.9.12).** Hitomi's entry sets `breakup` in `earth-orbit-registry.ts`: the coast ends at its breakup and `CoastScene.svelte` shows BREAKUP IN instead of the deorbit row. An eccentric orbit with apogee above 50,000 km (XMM-Newton's 7,000 x 114,000 km) gets high-orbit shots in `fly-leo-coast-scene.ts`: the wides look down on the orbit plane at the whole ellipse with a 180 km ring, and the close shots aim between the craft and the Earth (the swing capped so the craft stays in frame) with the 28 km ring. OTV-7's 38,838 km keeps the low-orbit shots.

**Imagery sourcing** (`scripts/fetch-assets.ts`) — agency-first per ADR-046. NASA Image and Video Library + Wikimedia Commons curated lists + Roscosmos / CNSA / SpaceX / partner archives. No artist's impressions for flown vehicles (per-mission `artistic-impression` waiver flag for planned-only entries).

**Image provenance manifest** (`scripts/build-image-provenance.ts`, `static/data/image-provenance.json`) — one row per image: source agency, license, attribution string, file hash. Wikimedia `imageinfo` API resolves Commons URLs at build. Asset size cap **8 MiB / file**. See ADR-047.

**Text-source attribution** (`static/data/text-sources.json`) — every paraphrased editorial fragment registered with source, license, and last-verified date.

**Outbound LEARN-link manifest** (`scripts/build-link-provenance.ts`, `static/data/link-provenance.json`) — one entry per `(entity_id, url)` pair; it reads the entity files' `links` and the /science articles (`science/<tab>/<id>.json`, category `science`) and the published essays' `sources` (category `essay`), and `src/lib/link-provenance-coverage.test.ts` fails when one of them is missing (UXD-041). Per-link source agency, language (BCP-47), tier (`intro`/`core`/`deep`), last-verified date. Locale fallback chain: UI-locale link first, then operator-native-language link, then English, then multi-lingual landing. See ADR-051.

**Link checker** (`scripts/check-learn-links.ts`) — live HEAD+GET probe, redirect chain capture, slow-response detection, robots.txt honoured. Writes `docs/provenance/last-link-check.md`. Build does not call this script (no live network in CI) but the report is the gate for `validate-data.ts`.

**License waivers** (`static/data/license-waivers.json`) — per-image carve-outs for restricted-license partners (e.g., airandspacehistory.com per ADR-053 OQ-18).

**Source logos** (`static/data/source-logos.json`) — publisher / agency sources with their license summary; rendered on `/credits` + `/library`. No organisation logos ship (operator 2026-12-07: logos are proprietary).

`npm run fetch` chains `fetch-assets && build-image-provenance && build-link-provenance && check-learn-links && validate-data` so a refetch re-derives every manifest atomically. `npm run build` keeps only `validate-data` as the pre-hook.

### Science encyclopedia

**Article rendering** (`src/routes/science/[tab]/[section]/+page.svelte`) — base file in `static/data/science/<tab>/<section>.json`, locale overlay in `i18n-src/<locale>/science/<tab>/<section>.json` (same ADR-017 pattern), rendered via `body_paragraphs[]` schema. Per-section diagram embedded from `static/diagrams/science/<section>.svg`.

**Math rendering** (`src/lib/katex.ts`) — KaTeX server-rendered at build time. Every `formula_latex` field on a science section becomes HTML inline; zero KaTeX runtime cost. See ADR-034.

**Diagram authoring** — every science diagram is a hand-authored SVG committed at `static/diagrams/science/<id>.svg`, validated by `scripts/validate-diagrams.ts`. No AI generation, palette matches the canonical Orrery style. See ADR-035.

**Search index** (`scripts/build-science-index.ts`, `static/data/science-index.json`) — walks the science overlay tree, builds the section tree + Cmd-K search index + ?-chip vocabulary. Generated at build time.

**Cross-route ?-chip pattern** (`src/lib/components/ScienceChip.svelte`) — `?name=concept` chips on /missions, /iss, /tiangong, /fleet, /explore, /fly, /plan deep-link to `/science/<tab>/<section>`. Hover tooltip on desktop, click-to-navigate on mobile. See ADR-036. **Science link lists** (the cards in a panel, not the chips): at most five per panel through `pickScienceLinks` in `src/lib/science-links.ts`, curated per body and ranked per mission class, no per-type default ([UXD-022](../uxs/decisions/UXD-022-science-link-lists.md)).

### Science Lens + multi-layer state

**Master lens** (`src/lib/science-lens.ts`) — single `data-science-lens` attribute on `document.documentElement`, value `"on"` or `"off"`. Helpers: `isScienceLensOn`, `toggleScienceLens`, `onScienceLensChange`. SSR-safe. Session-bounded by default. See ADR-055.

**Multi-layer toggles** (`src/lib/science-layers.ts`) — 12 layers, each its own `data-science-layer-<key>` attribute on `<html>`. Keys: `gravity · velocity · soi · hover · centripetal · apsides · coast · conics · microgravity · atmosphere · tidal-lock · ozone`. `isLayerOn(key)` gates on master lens AND layer attribute. CSS reacts via `:global([data-science-layer-foo='on'])` selectors with zero imports.

**UI surfaces** — `ScienceLensBanner.svelte` (master toggle), `ScienceLayersPanel.svelte` (per-layer checkboxes; shown only when lens is on). Per-route filter: /fly shows all 8 mission-relevant layers; /explore + /earth + /iss + /tiangong + /moon + /mars hide /fly-only layers (coast, conics).

### Collectible cards (#547 · September 2026)

**One card per real thing, shareable everywhere.** Every entity with a detail panel carries a "Share" chip in the panel's header, on the eyebrow line ([UXD-018](../uxs/decisions/UXD-018-panel-shell-and-actions.md)) that opens a baseball-card-style collectible (`CardOverlay.svelte`) with two share actions: *Share link* (the prerendered OG stub, so chats/social unfurl the card image) and *Share card* (the generated JPEG handed to the native share sheet, download fallback).

**CardSpec contract + resolvers** (`src/lib/cards/card-spec.ts`) — ONE data shape (`CardSpec`: collection · №number · title · kicker · story · ≤6 stats · fact register · hero · optional monochrome figure · credit · slug · share artifacts) feeds every card. Per-kind resolvers are pure mappings over data the app already loads: `cardForMission` (trajectory figure: the label-free 420×312 crop `static/images/missions/thumbnails/card/<id>.webp` of the 736×414 `thumbnails/<id>.webp`, one per mission, a bare Earth disc where there is no orbit data; fleet anatomy figures are inverted to white-on-black by the template), `cardForFleet` (anatomy/cutaway figure), `cardForSite` (moon/mars, surface vs orbiter stat sets), `cardForPlanet` (`PLANET_STATS` physicals; Pluto excluded — its canonical card is the small-body kind), `cardForSatellite`, `cardForSmallBody`. Nothing is ever hand-made or AI-generated per entity: restyling is a template edit that applies to all 407 cards.

**Template** (`src/lib/cards/CollectibleCard.svelte`, template 01 "cinematic") — pure HTML/CSS: hero dissolving into black, display title at the seam, mono kicker, editorial-serif story, weight-forward 2-col stat grid, screen-blend monochrome figure, FIRST/KNOWN FOR/SITE/FACT footer line. Strictly monochrome chrome (the photograph is the only colour). The figure collapses on load error (≈50 missions have no trajectory thumbnail). Chrome strings are paraglide keys (`card_stat_* / card_fact_* / card_collection_* / card_kind_* / card_cat_*`, 14 locales) with CSS `text-transform: uppercase` normalising every script.

**Canonical-card aliases** — entities that exist on multiple surfaces share ONE card: fleet entries whose id is a mission (`fleetAliasesMission`, 47), surface sites matching a mission by `mission_id` or id parity (`siteAliasMissionId`, 45 of the 54 moon+mars sites; venus-sites.json is not enumerated by the generator/stubs — its 3 sites all alias missions by id parity and inherit mission cards, so a future non-aliasing Venus site would need wiring), and earth-objects (`earthObjectCardAlias`: lunar orbiters → mission, guarded by dest↔body so the Galileo GNSS constellation never aliases the Galileo Jupiter mission; constellations/stations/observatories → their `fleet_refs` fleet entry; only the GEO belt marker has no card). Aliasing panels fetch the **canonical entity's own gallery** for the hero so the in-app card is pixel-identical to the generated one.

**Hero rule (operator-locked, 2026-09-12)** — the card hero IS the app hero: `gallery[0]` after the per-surface `*-hero-overrides.json` reorder. No card-specific hero derivation exists; a bad card hero means a bad hero, fixed at the override. Corollary: heroes are never panorama-like (the no-panorama sweep is enforced via overrides; galleries that can't satisfy it are sourcing work — #550).

**Wired panels** — `MissionPanel`, `FleetEntryPanel`, `SurfaceScene` inline site panel (earth pads → fleet card), `EarthObjectPanel`, `PlanetPanel`, `SatellitePanel`, `SmallBodyPanel`. Stars/exoplanets are deliberately out of scope (no card-grade imagery). Routes: `/cards/[kind]/[id]` (bare render stage for the generator, SPA-fallback only) and `/c/[kind]/[id]` (prerendered OG share stubs — crawler-visible `og:image` pointing at the JPEG + instant `goto` redirect into the app view; 407 stubs emitted at build). See Pipeline 13 for generation.

### Physics Lab (v0.9 · October 2026)

**The scientific base, liberated (PRD-033 · RFC-037 · epic #458).** The physics that powers `/fly`, `/plan` and `/explore` is exposed through two front doors over ONE pure kernel: the in-app **Physics Lab** (`/lab`) and a hosted **MCP server**, with an LLM **Ask** box on the Lab side. Vision: PRD-033; look and feel: UXS-015; technical spine: RFC-037 (+ Amendment 01). RFC-037 is marked Shipped but its own header records that its closing ADR (kernel boundary + `FigureSpec` + MCP hosting) was never written — ADR-087 covers only the systems layer. See Open questions at the end of this section.

**Kernel boundary (RFC-037 §3 / D1).** `src/lib/physics/` is a subtree, not a workspace package. It is imported unchanged by the SvelteKit app and by standalone Node processes (`server/`). Subdirectories: `ephemeris/ transfer/ ascent/ descent/ cislunar/ satellite/ propulsion/ util/` (the S1 carve from the scripted surfaces), `mechanics/` (greenfield classical-mechanics + orbit/atmosphere/descent helpers, added demand-driven per goal, RFC-037 A01.1), `systems/` (guidance/control controllers, ADR-087) and `registry/`. Module map: `src/lib/physics/README.md`.
- **Lint gate (enforced).** `eslint.config.js` applies `no-restricted-imports` to `src/lib/physics/**/*.ts` at `error` level: deny-by-default — only `$types/*`, `$data/*` (sanctioned build-time JSON, RFC-037 D2-b) and intra-kernel `$lib/physics/*` may be imported; `three`, `svelte`, `$app/*` and every other `$lib/*` are forbidden. A second block (non-test files) additionally bans relative escapes, dynamic `import()` and DOM globals. What ADR-030 kept by convention is a lint gate.
- **Consumer gate.** A separate block forbids `three`, `svelte`, `$app/*` in `server/**/*.ts`, `src/lib/lab/codec.ts` and `src/lib/lab/notebook.ts`, so the modules the MCP/lab-api bundles pull in stay bare-Node.
- **Ephemeris authority (RFC-037 §9).** The Lab and MCP expose the JPL-Standish path (`ephemeris/planets.ts`) as authoritative; `/fly`'s cheap `orbital.ts#keplerPos` is not the Lab's source.

**Systems layer and entry guidance (ADR-087 · 088 · 089 · 104).** `systems/` holds the five flight computers that *steer* physics engines, separate from the engines themselves: `ascent-guidance.ts` (the pitch table, the closed-loop insertion law and the guidance step `steerAscent`, which returns the mode that flew), `peg.ts` (Powered Explicit Guidance), `entry-guidance.ts` (range control: the bank solve over the descent integrator and the lift-up hold), `apollo-entry-guidance.ts` (the Apollo CMC's closed-loop entry, ported from the Colossus listing: INITROLL, constant drag, HUNTEST, UPCONTROL, KEPLER, the final phase, the g-limiter and the roll reversals, stepped every 2 s; ADR-104 — the nine lunar returns fly it via `entryGuidance: "apollo-cmc"`, and so do the three skip-entry return legs, Artemis I and Chang'e 5 and 6, under their own phase names via `entryComputerNames`, ADR-105), `powered-descent.ts` (the landing throttle); all moved out of their integrators byte-identically (ADR-087 and its 2026-12-09 amendment). (The Lab's separate `entry-steering.ts` was retired in ADR-088 Phase 0d: the Lab's entry cards fly the descent kernel through `descent/capsule-entry.ts`; its `compareEntryComputers` flies one off-nominal Apollo 11 entry on a pre-planned bank and by the CMC for the `entry-closed-loop` card, ADR-104). A controller is pure, black-box-simulatable, and honesty-preserving (the engine still decides truth). ADR-088 gives the planar descent integrator a downrange DOF plus a range-control bank law (bisection on cos(bank), now `systems/entry-guidance.ts`) — profiles without `targetDownrangeKm` integrate byte-identically; ADR-089 adds the loft/skip capability for lifting super-circular entries (γ-floor lifted only for lifting bodies, energy-conserving exo-atmospheric coast, `skip_out` / `second_entry` beats). Both are in the same integrator `/fly`'s descent act uses (see "Descent & landing" above).

**Contracts (types in `src/lib/physics/spec.ts`).**
- **`FormulaDef` / `FormulaResult`** — the registry atom: `id`, i18n-keyed text, `domain`, `tier`/`prereqs` (concept graph), typed `inputs` with units and min/max (+ optional `serverCap`, `injected`), `outputs`, `compute()`. A result carries `values` (with units), optional `figure`, a fail-honest `status` (`{ok:false, reasonKey}`), `assumptions` (i18n keys naming what the model ignores) and optional `epochAgeDays` (data staleness, bounded by `staleAfterDays`). The registry (`registry/index.ts`, `REGISTRY`) is the single place a formula is added; the Lab palette, the Notebook/Canvas, the MCP tool generator and the `/ask` function-calling schema all derive from it.
- **`FigureSpec`** — one declarative figure description (pure data, never pixels) emitted by formulas and returned verbatim by MCP. 21 `kind`s at time of writing (e.g. `curve`, `force-diagram`, `dv-waterfall`, `transfer-ellipse`, `porkchop`, `orbit`, `ground-track`, `sky-chart`, `horizon-view`, `entry-corridor`, `cislunar-eci`, `free-return`, `ascent-trajectory`, `entry-steering`, `entry-range`, `launch-window`, `assist-turn`; full list in `spec.ts`). Each carries `provenance: { fidelity, module }`. `fidelity` is `computed | geometric | replayed-published` (RFC-037 A01.2a / D11): **the kernel emits `computed` only**; `geometric` (analytic scene shapes) and `replayed-published` (authored waypoints) come from app-side producers and renderers keep the three registers visually distinct. That is the honesty line made structural.
- **`Goal` / `GoalStep`** (RFC-037 Contract 5, D7) — milestones as data: ordered `path` of `{formulaId, narrativeKey, wiresFrom?}`, `family` (`spaceflight | observe | cross-cutting | systems`), `tier`, `prereqs`. `registry/goals.ts` `GOALS` holds 25 goals. A Goal renders as a seed Notebook. **Coverage CI** (`goals.test.ts`, RFC-037 D8): every registered formula must be reachable from a goal or listed (with a reason) in `NOT_A_GOAL_FORMULA`; `capability-manifest.ts` is the built-capability → goal ledger.
- **Text discipline.** Every user-facing string is a paraglide message key (×14 locales); only user-authored free text (notebook title, card note) is raw. Canvas hero copy is English by existing Lab convention (ADR-090), except the flight maps: since 2026-12-08 their text is message keys in all 14 locales (`renderFlightMap`), with locale-formatted kernel numbers.

**UI — `/lab` (`src/routes/lab/`, `src/lib/lab/`; UXS-015).** One *card* model (formula id + inputs + wires + its `FigureSpec`), shown in views over a single shared state owner (`lab-state.svelte.ts`) so switching views cannot lose an edit.
- **Prerender.** `+page.server.ts` is `prerender = true`; it renders KaTeX equation HTML for every registered formula at build (ADR-034 — katex never ships to the browser). `+page.svelte` has the goal picker and the view switch (`notebook | canvas | ask`).
- **Notebook** (`Notebook.svelte`, default) renders a Goal as an ordered, narrated column of `Card.svelte`s. The pure recompute engine is `notebook.ts` (index-based wires, fail-honest: invalid-wire / upstream-failed / unit-mismatch propagate, never fake a green). `+ ADD CELL` appends a sandbox card. **Focus** (UXS-015's single-card drill-down) is not a separate view: Canvas's tap-to-Focus routes to `/lab?focus=i` in the Notebook view.
- **Canvas** (`Canvas.svelte`, T2) is the free-form graph view. `graph.ts` topo-sorts and delegates to `recomputeNotebook` unchanged (cycles surface as `cycle` / `upstream-cycle`); `promote.ts` turns a selected subgraph into a linear Notebook (refuses cycles and over-`MAX_CELLS` closures).
- **Serialization** (`codec.ts`, RFC-037 D-serialize): one codec, three sinks — URL-compact `?nb=1.<base64url>` (index-based wires; note text excluded), `localStorage` (session) and `.orrlab.json` (durable). `decode` is an untrusted inlet: it clamps every input to its `FieldSpec`, never trusts a body id.
- **Figures.** `FigureRenderer.svelte` dispatches a `FigureSpec` to the `*Canvas.svelte` heroes on the station-blueprint grid. **Flight maps** (ADR-090): `FlightMapCanvas.svelte` + `flight-maps.ts` draw a whole-mission schematic per capstone/milestone goal above the step cards (geometry stated as schematic; computable speeds/Δv derived from the same kernel, record values labelled as such). Their text is translated; label blocks wrap, slide and stack in `FlightMapCanvas`'s `labelLayout` so no language overlaps. From 700 px wide the map breaks out of the 660 px Notebook column to its drawn 960 px; the events also read as a list under it, open at every width (`Notebook.svelte` `.nb__events`), whose "lesson step N" links jump to the Notebook step (`#nb-step-N`). Apollo numbers on the maps come from the reference ledger (`REFERENCE_CASES.apollo11`), never literals. `illustration.ts` / `IllustrationFigure.svelte` carry the per-goal illustrated heroes; `report-card.ts` composes the goal report card.
- **Station TLEs** (ADR-091): the `iss-pass` formula's TLE is injected from the served `/data` overlay refreshed by one server-side fetcher — no browser→Celestrak fetch (the MCP server injects it via its `resolveInjected` adapter).

**Ask — Door 1 (`src/lib/lab/ask/`, `server/lab-api/ask.ts`; RFC-037 A01.7 D14).** An LLM ask-box in the Lab. The app is `adapter-static` (no server runtime), so it cannot be a SvelteKit endpoint: the LLM steps run in the separate `lab-api` container (`POST /ask`).
- **The kernel computes, the LLM narrates.** `/ask` imports the registry directly (not an MCP loopback); the same schemas `deriveTools` gives MCP become the model's function-calling schema; `callTool` keeps validate-REJECT (a rejected call's reason is fed back to the model, never clamped). The conversational scenario flow (`compose_scenario` / `update_scenario`, `server/lab-api/scenario.ts`) puts the model's ladder through the Notebook's own `recomputeNotebook` so the model never relays a computed number. Bounds: `MAX_TOOL_ROUNDS = 6` then a guaranteed synthesis pass, `MAX_HISTORY_TURNS = 8` (prose only), 64 KiB body cap, `LAB_ASK_MAX_CONCURRENT` (default 4), `LAB_RATE_LIMIT_PER_MIN` (default 120).
- **LLM routing.** OpenAI-compatible calls to **LiteLLM** (`LITELLM_BASE_URL`, `LITELLM_API_KEY`, server-side only) using the project alias `orrery-ask` (`LAB_LLM_MODEL`). In prod this is the existing LiteLLM gateway on the VPS (host loopback `127.0.0.1:4001`, reached via `host-gateway`) with a budget-capped virtual key; a budget-exceeded call surfaces as the honest `llm_unavailable`. Local dev points `lab-api:dev` at the homelab gateway. RFC-037 D14 names two swappable backends behind LiteLLM (OpenRouter, a DGX-hosted model); which is live is gateway config, not repo code (see Open questions).
- **Client auth** (`ask/auth.ts`): OAuth 2.1 public client `orrery-lab-web`, PKCE S256, no secret, **zero cookies**; access token in memory only, refresh token in `localStorage` (`orrery.lab.rt`), single-flight refresh serialized across tabs with `navigator.locks` and rotation-aware `invalid_grant` handling. The redirect URI is derived from origin + `base` (`/lab/callback` on `orrerylearn.com`, GH Pages, localhost).

**Identity — `lab-api` (`server/lab-api/`; RFC-037 A01.8 D16/D17).** One identity layer, two doors. A minimal **OAuth 2.1 authorization server** federating to **Google OIDC** (`google.ts`; the id_token signature is verified against Google's JWKS), gated by an **email allowlist**.
- Endpoints: `GET /.well-known/oauth-authorization-server` (+ `openid-configuration`), `GET /jwks`, `GET /authorize`, `POST /authorize/consent` (self-registered clients only: a consent page naming the callback host must be approved before the Google hop, #597), `GET /auth/google/callback`, `POST /token`, `POST /register` (RFC 7591 dynamic client registration — public PKCE clients, MCP-door-scoped), `POST /ask`, `GET /health`.
- Tokens: ES256 JWTs (`tokens.ts`), scope `physics:ask` (Door 1) or `physics:read` (Door 2), RFC 8707 resource → `aud` binding, per-client resource lists (the SPA can never mint an MCP-audience token; the pre-registered `claude-ai` client can never open `/ask`). Pending auth records and codes are in-memory; keypair + refresh tokens persist in `./lab-api-state/state.json`.
- **Allowlist** (`allowlist.ts`): `{"emails": [...]}` in `allowlist.json` on the same state volume, re-read on every check (no cache, so an operator edit over SSH is live on the next refresh), and **fail-closed** — missing or malformed file denies everyone. `/ask` re-checks it on every request. CORS is an exact-origin allowlist (`LAB_CORS_ORIGINS`, `cors.ts`); startup in production is fail-closed without the Google and Claude client config.
- Spec status: the allowlist-gated beta (~6 accounts) is the v0.9 posture (RFC-037 D15); the stated direction is eventual public OAuth, "rethought after the beta".

**MCP server — Door 2 (`server/mcp/`, `mcp.orrerylearn.com`; RFC-037 §6).** A standalone Node process serving the registry as MCP tools over **Streamable HTTP** (Claude.ai custom connectors speak it). `registry-tools.ts` derives one tool per `FormulaDef` (JSON Schema from `FieldSpec[]`; `FormulaResult` returned verbatim incl. `FigureSpec`; no compute re-implemented) — 64 tools at ADR-094 time, bounded by the registry. Stateless and read-only.
- **Auth.** OAuth 2.1 *resource server* (`auth.ts`): bearer JWTs verified against lab-api's `/jwks` (ES256; `iss`, two-element `aud` — origin and `/mcp` path form — and `scope = physics:read`). RFC 9728 protected-resource metadata is served unauthenticated at both well-known paths; 401/403 carry RFC 6750 `WWW-Authenticate` with the `resource_metadata` pointer. Fail-closed: cold JWKS cache + lab-api down → 401. `MCP_DEV_BEARER` exists only outside production and a *set* dev bearer refuses startup in production.
- **Abuse bounds.** Validate-REJECT at the boundary (an out-of-domain value returns an error naming the bound, never a clamped answer); every input is box-constrained by its `FieldSpec` min/max (+ `serverCap`); heavy formulas are fixed-size (`porkchop` 48×40 grid; `entry-range-control` bounded and pinned by `compute-budget.test.ts`); per-token sliding-window rate limit (`MCP_RATE_LIMIT_PER_MIN`, default 60). Compute is synchronous on the event loop — no worker thread (an operator decision recorded in `server/mcp/index.ts`).
- **Locale.** `?locale=<tag>` localizes `tools/list` descriptions; a `locale` argument localizes returned status/assumption strings (keys always ride alongside). Strings from `server/mcp/i18n.ts`.

**Server-side observability (ADR-094, Accepted 2026-10-16).** Amends RFC-025's no-OTLP non-goal and ADR-067's errors-only scope **for these two server processes only** (the browser stays errors-only). `server/observability/index.ts`; both services get the same six signals, each **off unless its env var is set** (tests, CI image smoke runs and forks send nothing): (1) errors → GlitchTip via `@sentry/node` (projects 31 `orrery-lab-api`, 32 `orrery-mcp`; errors only, no PII/prompt text); (2) traces → VictoriaTraces over OTLP http/protobuf, tracer wired manually (the images are single esbuild bundles with no `node_modules`, so no require-hook auto-instrumentation), `service.name` = `orrery-lab-api` | `orrery-mcp`; (3) metrics → VictoriaMetrics via `prom-client` on an internal `METRICS_PORT` (9464) that is **not published**, scraped by the VPS Alloy (`ops/observability/orrery.alloy`), incl. `mcp_tool_calls_total{tool,outcome}`; (4) one access-log line per request carrying `trace_id=`; (5) analytics → Umami, one server-side event per MCP tool call `{tool, outcome}` (hostname `mcp.orrerylearn.com`, never ids/arguments/prompts); (6) LLM → Langfuse via LiteLLM `metadata` on `/ask` (`trace_id`, `trace_name`, `session_id` = per-request id not user id, `generation_name`, `trace_release`). `environment = prod`, `release = sha-<7>`. `/health` and `/metrics` are never traced or logged. Env ladder (ADR-082) and the browser telemetry in §stack are unchanged.

**Deploy topology (`compose/docker-compose.prod.yml`, `ops/caddy/`).** Two long-running Node containers join the existing `web` container on the shared VPS (project `orrery`), each fronted by a tenant vhost of the shared Caddy edge (`import hardened`; the edge itself is owned by podcast_scraper, ADR-114 there):

| Hostname | Caddy vhost | Upstream (host loopback) | Compose service / container | Image |
|---|---|---|---|---|
| `orrerylearn.com` | `orrery.caddy` | `127.0.0.1:8090` | `web` (nginx static) | — |
| `mcp.orrerylearn.com` | `orrery-mcp.caddy` | `127.0.0.1:8091` | `mcp` / `orrery-mcp` | `ghcr.io/chipi/orrery-mcp` |
| `lab-api.orrerylearn.com` | `orrery-lab-api.caddy` | `127.0.0.1:8094` → container `8093` | `lab-api` / `orrery-lab-api` | `ghcr.io/chipi/orrery-lab-api` |

- **Network.** `mcp` depends on `lab-api` and fetches `MCP_JWKS_URL=http://lab-api:8093/jwks` over the compose bridge (decoupled from the public `iss`). `web`, `mcp` and `lab-api` all bind loopback only (`web` since #599); `mcp` and `lab-api` also run with `cap_drop: [ALL]` and `no-new-privileges`. Caddy is the sole public entry (`tailscale serve --https=8443` proxies the same loopback port for the tailnet). `lab-api` keys its pre-auth rate limit on `X-Orrery-Client-Ip`, which the vhost sets from Caddy's resolved `{client_ip}` (#597). Host port 8094 (not ADR-114's 8093) because a co-tenant already holds 8093 on the live box; container-internal port stays 8093.
- **State and secrets.** `lab-api` bind-mounts `./lab-api-state` (keypair, refresh tokens, `allowlist.json`); the dir must be writable by the container uid before first boot. Production refuses to start without `LAB_GOOGLE_CLIENT_ID/SECRET` + `LAB_CLAUDE_CLIENT_SECRET`; an unstaged `LITELLM_API_KEY` boots green but `/ask` returns 502. All env arrives via the staged `/srv/orrery/.env`.
- **Build and rollout.** `ci.yml` jobs `mcp-image` and `lab-api-image` build each container cold (`Dockerfile.lab-api`, `Dockerfile.mcp`) and smoke-test it before the GHCR tag advances; deploy tags are `ORRERY_MCP_IMAGE_TAG` / `ORRERY_LAB_API_IMAGE_TAG`. Rollback per vhost: remove the `/etc/caddy/sites/*.caddy` file and reload Caddy. Deploy `mcp`/`lab-api` images before adding the Alloy scrape (ADR-094).
- **Static side.** `/lab` is part of the static bundle served by `web`; the SPA reaches `lab-api` cross-origin (`VITE_LAB_API_URL` or the prod default).

**Open questions (not resolvable from code or an ADR).**
1. **No closing ADR.** RFC-037's header says the ADR for the kernel boundary + `FigureSpec` + MCP hosting was never written; no ADR records the OAuth 2.1 / Google / allowlist decision (only RFC-037 A01.7–A01.8 D14–D17), the `lab-api` container, or the Ask scenario flow (epic #539). Which ADR(s) should lock these?
2. **PRD-033 / UXS-015 status.** Both still say Draft; PRD-033 non-goals ("not v1") are reconciled by RFC-037 A01.7 only. Is "Draft" still accurate?
3. **Ask backend.** RFC-037 D14 names OpenRouter and a DGX-hosted model as swappable LiteLLM backends; the repo only sets the alias `orrery-ask`. Which backend is live, and is DGX reachability still intended?
4. **Public OAuth.** D15 says the allowlist beta precedes opening up. Is there a decision or date for removing the allowlist gate?
5. **Focus view.** UXS-015 defines three views (Notebook · Focus · Canvas); shipped views are Notebook · Canvas · Ask with Focus as a `?focus=` mode. Is UXS-015 to be updated, or is a distinct Focus view still planned?
6. **Stale comments.** `ops/caddy/orrery-mcp.caddy` still says auth is "S4: dev bearer; #534 upgrades to OAuth 2.1" while `server/mcp` is OAuth-only in production; `compose` notes "ADR-114 amendment pending" for the 8094 relocation (ADR-114 lives in podcast_scraper).
7. **Refresh-token storage.** The Ask client keeps its refresh token in `localStorage` (`orrery.lab.rt`); the notebook codec also uses `localStorage` (RFC-037 D-serialize). ADR-057 / ADR-075 carve out two *cookies* as exceptions to "no client storage"; no ADR records the Lab's `localStorage` use. Does it need one?
8. **Counts.** "64 tools" is from ADR-094 and the `server/mcp/index.ts` header; the Lab's goal count (25) is `GOALS` in `registry/goals.ts`. Neither is in the generated corpus-counts block.

### i18n machinery

**Paraglide-js 2.x** (`src/lib/paraglide/`) — compiled message catalogue for 14 locales: `en-US, es, fr, de, pt-BR, it, nl, zh-CN, ja, ko, hi, ar, ru, sr-Cyrl`. Compiled by `paraglideVitePlugin` during dev / build (CLI `paraglide-js compile` retained for `/scripts/` translators). See ADR-017, ADR-031.

**URL-segment locale routing** — `?lang=de` was replaced by `/de/<path>` per #328. URL pattern: en-US (baseLocale) lives at bare paths (`/iss`, `/missions`); other locales prefix the path (`/de/iss`, `/fr/missions`). `src/hooks.ts` `reroute` calls `deLocalizeUrl` so SvelteKit's router matches the bare path against the file-system routes; `src/hooks.server.ts` wraps `paraglideMiddleware` for prerender locale binding. `src/app.html` placeholders `%paraglide.lang%` + `%paraglide.textDirection%` are filled in `transformPageChunk` so SSR HTML ships locale-correct on first byte. `prerender.entries` (svelte.config.js) seeds one root per locale via `generateStaticLocalizedUrls(['/'])`; the crawler follows nav links (which use `localizeHref`) into every per-locale sub-page.

**Bundle splitting** — `experimentalMiddlewareLocaleSplitting: true` (vite.config.ts) tree-shakes every message function from the client bundle; the prerender middleware injects the messages each per-locale route uses into the emitted HTML. Trade-off: cross-locale navigation requires a full reload — `LocalePicker` calls `setLocale()` which handles this transparently.

**Locale detection** (`src/lib/locale.ts`) — thin wrapper over Paraglide 2.x's runtime since #328. URL/cookie/canonicalisation now owned by `$lib/paraglide/runtime` (URL strategy chain: `['url', 'cookie', 'preferredLanguage', 'baseLocale']`); `locale.ts` keeps `SUPPORTED_LOCALES` metadata (native name + short tag + flag), `LocaleCode` union, `isRtlLocale`, `syncDocumentLocaleAttributes`, a reactive `localeFromPage($page)` helper that tracks page-URL changes for `$derived` consumers, and the `assertLocalesInSync()` drift-check. The old `orrery_locale` cookie + ADR-057 cookie semantics are superseded by Paraglide's cookie strategy.

**Content overlays** — per-locale JSON under `i18n-src/<locale>/<surface>/...`. Surfaces: missions, planets, sun, fleet, science, iss-modules, tiangong-modules, moon-sites, mars-sites, earth-objects, rocks, suit overlays. Shallow-merge per ADR-017.

**Translation pipeline** — LLM-first-pass plus `argos-translate` offline-NMT batch fallback per ADR-033. `scripts/wave23/{catalog,maps,apply-translations}.ts` is the toolchain. sr-Cyrl is manually authored per ADR-043 (no Cyrillic Serbian model in argos).

**Accent colour** — `src/lib/styles/tokens.css` (UX A3, UXD-001): one UI accent `--color-accent #5070ff` (+ `-hover`, `-soft`, `-edge`, `-strong`), `--color-state #889fe7` for rings, hover, status and small text on cards, `--color-focus`, `--color-ok` (green); `--color-accent-text` is an alias until after 0.9.9. No teal or cyan in the UI; Lab art, science diagrams and data colours keep theirs (`a3-keep` markers).

**Type scale** — `src/lib/styles/tokens.css` (UX A1 / Q2): floor 11 px for all DOM and SVG UI text and the 2D UI canvases (`plan`, `SurfaceFlatPatch`, `surface-2d-map.ts`, `ConstellationFinder`, `InstrumentTiles`). `--size-label` 11 px at 60 % white, `--size-meta` 12, `--size-body` 14, `--size-lead` 16 (15 under 600 px width; upright Space Mono in panel overviews via the shared `.editorial` in `panel-tabs.css`), `--size-caption` 14. Long reading text (essays, science prose) is Inter, `--font-reading` ([UXD-056](../uxs/decisions/UXD-056-reading-font-inter.md)); italic Inter is only for real quotes and photo captions. The /explore pin scenes' 3D sprite labels (`universe/*-scene.ts`) are one 12 px since slice C2 ([UXD-020](../uxs/decisions/UXD-020-explore-readability-pins-rings-labels.md)) and the 2D view's text is 11 px; the `/fly` 2D canvas labels are 11 px too since slice G2 (UXD-043; `FLY_2D_STYLE.label`, not measured by the spec); canvas / WebGL text outside the floor and not measured: the solar scene's own sprite labels (`explore-scene-host.ts`), `three-label.ts`; science charts (CausalityMap, HrDiagram, MassPeriodChart), Lab canvases and figures, the station blueprint texture, `static/` diagrams and dev tools keep their own sizes. Decision record: `docs/uxs/decisions/UXD-002-type-scale-and-the-11px-floor.md`. Guarded by `tests/e2e/type-floor.spec.ts`. **Page shell** (UX A2, [UXD-012](../uxs/decisions/UXD-012-one-page-shell.md)): every text page takes its container, title, lead and section label from `src/lib/styles/page-shell.css`; no page redefines them or adds `--nav-height` padding; guarded by `tests/e2e/page-shell.spec.ts`. **Chip** (UX A4, [UXD-014](../uxs/decisions/UXD-014-one-chip-and-filter.md)): every toggle, filter, choice and HUD action is a `<Chip>` drawn by `src/lib/styles/chip.css` (30 px fine / 44 px coarse, 4 px corners, one active look, `--chip-tint` on the Worlds); no page defines its own chip rules; guarded by `tests/e2e/chip.spec.ts`.

**Font + script strategy** — Wave 1 (Latin + Cyrillic) uses bundled Inter (the reading face, [UXD-056](../uxs/decisions/UXD-056-reading-font-inter.md), which supersedes ADR-032's Crimson Pro) with Bebas Neue and Space Mono. Wave 2 CJK uses the system sans (Noto Sans CJK) per ADR-044; no serif is bundled or mapped. Arabic uses Noto Sans Arabic + RTL `dir="rtl"` per ADR-045. Serbian Cyrillic gates the font load per ADR-043.

### Test infrastructure

**Unit + integration: Vitest + jsdom** — 35 test files, 814 tests at v0.6.0. Three.js geometry tests use the `// @vitest-environment jsdom` pragma. Sprite-texture paths use `canvas` polyfill. See ADR-015.

**End-to-end: Playwright + Chromium** — 28+ test files covering every route + per-locale smoke for Wave 1. CI runs on push to main only (not on every PR); 40-minute timeout, single-worker per `playwright.config.ts`. See ADR-015, ADR-056.

**Docker-stack e2e** (ADR-066) — separate workflow runs Playwright against the full compose stack (web + pipeline-runner containers) as the VPS-readiness gate. Sharded per W7: `desktop-chromium` full + `mobile-chromium` split into 2 parallel legs, each with its own 45-min ceiling so a single slow shard can't cancel the whole matrix.

**Deterministic readiness signals** — every canvas route exposes a `window.__pickAt(x, y)` test hook + `data-*` ready attributes so Playwright can synchronise without polling. See ADR-056.

**`/fly` race-free test hooks (ADR-077, June 2026)** — when a second Claude Code session shares the same chrome-devtools-mcp browser instance, click/scrub events race the automated test's intended state (pause buttons get re-pressed, scrubbers move under us). The hook pair below bypasses the UI layer entirely:
- `window.__flySetSimDay(metDays)` — sets `simDay` + pauses. Skips `biasJumpToIconicMoment` / 700 ms snap-cut / peakHold clearing (all upstream input concerns). Everything downstream — auto-zoom lerp, scene render, hero detector — runs identically to a real user landing at the same MET. DEV-gated; production never sees it.
- `window.__flyCislunarDebug()` — mirror of `__flyDebug` for cislunar missions (which `__flyDebug` is gated out of via `!isMoonMission`). Returns `{simDay, phases, camPos, camTarget, camR, autoZoomActive, lastAutoZoomPhase, moonInScenePos, spacecraftPos, closestApproachKm}`. Lets automated tests diagnose the auto-zoom / scene-render pipeline without spelunking Three.js refs.
Reach for these when (a) another session is using the same Chrome, (b) the opening sequence (~9.5 s freeze on simDay) makes timing-based assertions flaky, or (c) you need to observe internal cislunar state.

**Preflight chain** (`npm run preflight`) — `typecheck && lint && test && validate-data && build`. Husky pre-push hook enforces. Mirrors CI exactly.

**Overlay-completeness gate** (inside `validate-data`, ADR-069) — for every ID in `earth-objects.json` / `fleet/index.json` / `moon-sites.json` / `mars-sites.json` / `science/<tab>/_index.json`, verify the canonical en-US overlay exists. Closes the GH #83 defect class where missing overlays passed preflight but 404ed at e2e runtime. Optional Layer-2 smoke-subset e2e in pre-push via `PREFLIGHT_INCLUDE_SMOKE=1` (`landing.spec.ts` + `smoke.spec.ts`, ~30-60s, off by default).

### Documentation site

**VitePress + vitepress-sidebar** — `/docs/` hosted on GitHub Pages (`deploy-docs.yml`; Pages serves only the docs since the 2026-11 no-staging decision). Sidebar auto-generated from the docs tree. Renders ADRs, RFCs, PRDs, prototypes, research notes. See ADR-021.

### Audio narration (v0.7 ship — en-US)

**Overlay shell** (`src/lib/components/AudioOverlay.svelte`) — right-panel on desktop ≥ 800 px, bottom-sheet below. Houses Curator Tour bar, transport (play/pause/scrub/speed/CC), provider A/B switcher, per-route inventory with scope tabs ("for this screen" / "all episodes"), captions banner, cue banner, origin disclosure. Focus-trapped while open, Escape closes, focus restored on close. Triggered by the waveform icon in `Nav.svelte` (icon pulses while playing).

**Reactive state** (`src/lib/audio-state.svelte.ts`) — Svelte 5 singleton (`audio`). Owns `open`, `currentEpisode`, `positionSec`, `durationSec`, `playing`, `speed`, `captionsOn`, `currentCaption`, `heardEpisodeIds`, tour queue (`tourActive`, `tourIndex`, `tourSequence`), and (v0.7 tour-v2 per PRD-016 §S8) `compact`. In-memory only per ADR-057, with one narrow exception per ADR-075: the active-tour resume point (`{ep, pos, idx, cmp}`) persists in the `orrery_tour` cookie. Per-episode heard-state stays runtime-only.

**Runtime registry** (`src/lib/audio-registry.svelte.ts`) — fetches `static/data/audio/audio-provenance.json` once via a shared in-flight Promise (concurrent callers can't race the load). Collapses multi-provider rows into one `Episode` with a `variants[]` array; `forRoute(pathname)` matches exact route plus sub-routes; `byId` / `byIdLocale` for deep-link + locale-switch lookup. `PROVIDER_PRIORITY` puts ElevenLabs first by default.

**Tour playlist** (`src/lib/audio-tour.ts`) — `CURATOR_FULL_TOUR` (21-episode ordered ids, ~66 min), `CURATOR_EXTENDED_TOUR` (31-episode, ~87 min), and `EPISODE_STAGES` (timed action queue per episode). Single declarative file. Filtered to registry-present ids at `startTour()`.

**Action vocabulary** — seven actions, all timed by `at_sec` against the actual VTT track (not the SSML target — ElevenLabs renders ~30–45 % faster than guide-tier SSML targets, see #342). `flash` (1.8 s gold pulse on a DOM target), `scroll-to`, `click` / `open-tab` (programmatic), `cue` (directive banner inside the overlay, `target` = message text, default 6000 ms visibility), `drag` and `zoom` (CustomEvents the canvas routes listen for — pan/rotate/scale the camera), `navigate` (SvelteKit `goto`, target = URL path; used to demo URL-bound state like `/missions?q=apollo` or `/fleet?category=crewed-spacecraft`). The executor is `executeStage()` in `AudioOverlay.svelte` — case-per-action, no per-route specialisation.

**DOM hook conventions** — selectors live on stable `data-audio-stage` attributes. Several prefixes are templated onto loops (`route-card-`, `science-tab-`, `science-section-`, `missions-select-`, `fleet-select-`, `mars-select-`, `explore-select-`, `explore-speed-`) so any catalogued entity gets a hook automatically; the unit test in `audio-tour.test.ts` allows the prefix when the literal appears anywhere in the haystack. Hidden tour anchors (`<div class="tour-anchors" aria-hidden="true">…`) provide programmatic click targets where the live UI is a 3D canvas (e.g. `__surfaceSceneSelectSite` window hook on /earth/moon/mars, `selectPlanet` on /explore). Shared components carry their own attrs: `PanoramaToggleButton` (`surface-stand-at-site` / `surface-exit-panorama`), `StationAssemblyControl` siblings (`iss-assembly-toggle`), `PlanetPanel` (`planet-tab-technical`).

**Authoring rules** — see AGENTS.md § "Tour cue authoring". Tightest: time against the VTT, not the SSML target; 1 s cue→click default; cue text is directive not subtitle; roll-calls get per-item hooks; `navigate` is the right action for URL-bound state. The audio bundle is frozen ground truth — interaction-side edits don't trigger re-renders.

**Shared types** (`src/lib/audio-types.ts`) — `Persona`, `ProviderName`, `TextAuthorship` literal unions. Imported by every runtime and build-side consumer; adding a provider edits one file.

**Transparency surface** — `/credits` renders an audio table with text authorship + per-variant provider, `tts_model`, and `voice_id`. Schema-enforced at validate-data time.

**Build pipeline** — see Pipeline 12 below.

**See:** PRD-016 (product), RFC-019 (architecture; §11 = v0.7 tour-v2), [docs/guides/audio-pipeline-setup.md](../guides/audio-pipeline-setup.md) (operator), ADR-057 (narrow client-storage exceptions), ADR-075 (`orrery_tour` cookie — narrow exception #2 for tour resume), ADR-047 (provenance pattern parallel).

---

## §rendering

How 3D works on every canvas route. The application has **eleven distinct 3D scenes** (`/explore`, `/fly` heliocentric, `/fly` cislunar, `/earth`, `/moon`, `/mars`, `/iss`, `/tiangong`, `/mir`, `/skylab`, `/salyut-7`) and **two 2D map scenes** (`/mars` equirectangular, `/moon` orthographic dual-disc). Each follows the same architectural pattern but with a different scale, coordinate frame, and asset budget.

### Shared rendering primitives

- **Renderer:** `THREE.WebGLRenderer` with `antialias: true`, `alpha: false`, `powerPreference: 'high-performance'`. One renderer per route mount; disposed on `onDestroy`.
- **Composer pipeline and colour (one output step):** seven `EffectComposer` chains exist (surface routes and the station routes through `createOutlinePassSetup`; `/explore` solar, Milky Way and Local Group; `/fly` heliocentric; `/fly` launch, coast and descent via `ascent-renderer.ts`). **Every composer ends in exactly one `OutputPass`, last (after bloom, bokeh, film and vignette).** Composer targets are linear; the renderer's `toneMapping`, exposure and `outputColorSpace` apply only when drawing to the canvas, so without the pass a composer scene shows raw linear values (darker, higher contrast) and ignores its ACES setting, while direct-render tiers and scenes (other `/explore` scales, `/fly` cislunar, AR) already show ACES + sRGB. With the pass every tier shows the same bytes for the same material. **Every colour texture is tagged `THREE.SRGBColorSpace`; data maps (roughness, alpha masks) are tagged `THREE.NoColorSpace` explicitly.** `src/lib/three/output-step-rule.test.ts` enforces it: (A) per composer chain, exactly one `new OutputPass(` and it is the last `addPass`/`insertPass` call, six `new EffectComposer(` sites; (B) both `createOutlinePassSetup` users pass `outputPass: true`; (C) every texture creation (`new CanvasTexture`/`Texture`/`DataTexture`, any `.load(` on a TextureLoader, including chained and variable-bound ones) sets `colorSpace` on the variable it creates (or on the callback parameter) within 14 lines. A shader-colour guard adds that composer scenes feed colours to shaders as `THREE.Color` uniforms: no `vec3`/`vec4` colour literals (other than 0 and 1), no array or non-`THREE.Color` colour uniforms (a raw sRGB literal is read as linear and the OutputPass encodes it a second time, giving pale colours); the self-tone-mapping black-hole shader and one point-field whitening term are allow-listed with reasons in the test. Colour-pipeline details: `src/lib/three/README.md`.
- **Materials:** PBR (`MeshStandardMaterial`) for hand-modelled spacecraft per ADR-040 / v0.1.7. Older inline geometry on `/moon` and `/mars` markers uses `MeshPhongMaterial` where the v0.6 marker rewrite hasn't reached yet. Planet surfaces use `MeshStandardMaterial` with a base-colour texture, no normal map (mobile budget).
- **Lighting:** one `DirectionalLight` as the Sun (per-route position) + low `AmbientLight` for shadow fill. No real-time shadows; the silhouette read is what matters.
- **Animation loop:** `createAnimateLoop` from `src/lib/three/animate-loop.ts` (#329). Owns raf scheduling, dt clamp (default 0.05 s — 20 fps minimum effective rate), `prefers-reduced-motion: reduce` gate per ADR-025, and the `document.hidden` pause contract. All 7 3D routes (`/iss`, `/tiangong`, `/moon`, `/mars`, `/earth` via SurfaceScene, `/explore`, `/fly`) consume the factory as of #332; routes that hand-roll `requestAnimationFrame` leak the visibility-pause contract and should be migrated. Companion `createRouteLifecycle` (route-lifecycle.ts) holds listener + disposable teardowns; the lifecycle.cleanup drain runs LIFO so later registrations tear down before the systems they referenced.
- **Pick handling:** `THREE.Raycaster` against tagged scene objects whose `userData` carries the entity id (`{ siteId }`, `{ moduleId }`, `{ missionId }`, etc.). The same `userData` is exposed to Playwright via `window.__pickAt(x, y)` per ADR-056.
- **Disposal:** every route's teardown walks the scene graph and calls `geometry.dispose()` + `material.dispose()` (texture too where appropriate) for each `Mesh`. Without this, locale switching leaks ~6 MB per swap.

### /explore v2 — The Known Universe (`$lib/universe`, Slices 0–8 · explore-v2 branch)

**Panels (B3, [UXD-023](../uxs/decisions/UXD-023-star-and-outer-panels-follow-the-planet-pattern.md))** — `StarPanel`, `DeepSkyPanel`, `BlackHolePanel` and the six outer-scale panels sit on `UniversePanelBody` (+ `UniverseFacts`): one hero or none, GALLERY second with two or more images, a star's IN THE SKY tab and a deep-sky object's (L42, [UXD-049](../uxs/decisions/UXD-049-deep-sky-panel-in-the-sky-tab.md): `sky-finder.ts` computes the rows from RA / Dec, never from the scene-frame x, y, z). Heroes: `static/data/universe/panel-heroes.json` (`getUniverseHero`; a deep-sky photo is served as its thumb, a part-of photo captions what is pictured), a star's photo from its overlay, further star images from `star-gallery.json` (`getNamedStarGallery`, empty at ship). Image lane `/images/black-holes/<id>/NN.webp` (the EHT 2022 Sagittarius A* image, ESO, CC BY 4.0); focal points in `stars-hero-overrides.json` / `black-holes-hero-overrides.json`. A black hole opens its panel in place (`bridge.bhPanelHole`); the lensing takeover (`bridge.activeBlackHole`) is its action or `?bh=`.

Extends `/explore` outward from the solar system into the real stellar neighborhood, in place. **v1 is untouched:** the solar scene + composer render path are unchanged; the neighborhood is a **second `THREE.Scene`, dynamically imported only at the boundary** (RFC-032 C-F), so v1's bundle + first paint don't move. PRD-030 / RFC-032 / UXS-014.

- **Nested contexts (`context-graph.ts`)** — a scale-shell stack. Slice 0 has two: `solar-system` (units AU, the v1 scene) and `neighborhood` (units pc). Crossing a boundary re-bases the camera between coordinate spaces (`rebaseDistance`, physically-correct via `AU_PER_PARSEC`); a hysteresis band prevents seam flicker. Pure + unit-tested (the RFC §8 "precision at the boundary" risk).
- **Boundary crossing** — zoom out to the heliocentric ceiling, scroll/pinch once more → cross out; the scene swaps to the neighborhood (Sun collapses to a sprite dot, real star field fades in), with an eased pull-back dolly + a warp-flash mask (both reduced-motion-aware). Scroll/pinch in past the inner edge (or Reset View / the level picker) crosses back.
- **Render vocabulary** — `point-field.ts`: one instanced `THREE.Points` draw call, per-point spectral colour (B−V→blackbody→RGB, `bv-to-rgb.ts`) + magnitude-driven size, distance-attenuated shader, `uOpacity` cross-fade. LOD ("N brightest within radius R") + attribute packing in `star-selection.ts` (pure, tested). Device caps via `budget.ts` over the existing `detect-gpu` quality tier. `neighborhood-scene.ts` is the context scene (Sun sprite + field + reveal); consumed by both `/explore` and the dev anchor.
- **Data** — `scripts/build-universe-stars.ts` fetches HYG v4.1 (CC-BY-SA-4.0), normalizes + tiles 109,400 stars into distance shells under `static/data/universe/stars/` (+ schemas, `validate-universe-stars` in the validate-data runner, provenance). Network-fetch-then-commit pattern (like image-provenance); not in the `build` chain.
- **HUD** — a scale ruler (`scale-readout.ts`, pure/tested): km·AU·ly·pc unit ladder, light-travel time, and a scale bar of one fixed width (120 px, 64 px under 600 px; `scale-bar.ts` + `ScaleBar.svelte`, shared with the Worlds bars) whose value follows the zoom ([UXD-021](../uxs/decisions/UXD-021-explore-hud-scale-bar-picker-pills-references.md)), live across both contexts. There is one RESET VIEW per scale, always drawn (the HUD row's at the solar system, the scale navigator's at the other seven); the navigator, the scale strip and the HUD row clear a docked side panel; the direction pills show only for their owner; the REFERENCES overlay is a bodies-only canvas plus a DOM grid in the reader's language. The solar Orbit Ruler and solar-only chrome (layer chips, time controls, 2D/SKY) hide in the neighborhood; the level picker (glyph in the chip and the ladder, UXD-027) gives orientation + a jump to any level, with the level card under it ("what you are looking at": what the level is, its story, up to five `/science` links) and a one-line welcome hint (shown until the first zoom or drag; the same component on the four Worlds). The eight levels are one table, `SCALE_SHELLS` (`src/lib/explore/scale-shells.ts`), read by the nav dropdown, the hub, the home grid, the picker, the card and the lens story. Localized to 14 locales.
- **Orbit ruler** ([UXD-024](../uxs/decisions/UXD-024-orbit-ruler-one-row-draws-its-regime.md)) — regime to radius for the four ruler scenes is one pure module, `orbit-regime-geometry.ts` (`regimeShape`; `altToSurfaceScene` on /earth, `surfaceOrbitRadius` on /moon and /mars, `PLANETS[].orbitR` and the belt constants on /explore, schematic radii past the Kuiper belt); `three/regime-highlight.ts` draws a shape in the scene (annulus + `Line2` edges, shell, pin rings, dashed when schematic), called by `SurfaceScene` (`setRegimeHighlight`) and `explore-scene-host.ts` (`setRegimeHighlightFn`, plus the 2D canvas). The ruler's altitude text is `orbit-regime-format.ts`, shared with the regime panel. The Worlds' lower-left corner is one flex column, `HudStackBL`. `mission_id` of the founding missions lives in the per-locale overlays (14 × 24) and `static/data/orbit-regime-thumbs.json` maps a resident (`<bundle>/<id>`) to its entity (`<surface>/<id>`); `orbit-regimes.data.test.ts` guards both. The band colours carry no teal and keep neighbouring bands apart ([UXD-037](../uxs/decisions/UXD-037-orbit-band-palette-no-teal.md)).
- **Iconic missions legend and boxes** ([UXD-026](../uxs/decisions/UXD-026-iconic-missions-legend-and-milestone-boxes.md), C7) — `HudControls.svelte` draws the legend (title, the (i) `WhyPopover`, the scrolling `.paths-legend-list`, a tagline card level with the hovered row (`aria-hidden`; a visually hidden live region reads it after 250 ms), `OrbitRuler` `forceFolded` while the legend is open; ICONIC MISSIONS is `layerChips()`'s first chip). `iconic-trajectory.ts` draws each highlighted mission's boxes: the text and size rules (header `n/N · date`, measured two-line wrap, `layoutBox`) are the pure `three/iconic-box.ts`; each frame `relayoutLabels` sizes every box sprite from `viewDepth`/`worldPerPx` (12 px text at any zoom), lifts it with `liftOnScreen` and runs `placeLabels` from `universe/scene-pins.ts` (the mission box first, Launch, then index; the marker under the pointer forces its box through `setHoveredMilestone`). Boxes are laid out and drawn at the mission's first highlight. The pick contract (`PICK_KINDS`, `userData`, `pickTargets`) is unchanged. `window.__iconicBoxes()` is the read-only e2e probe.
- **List thumbnails** ([UXD-025](../uxs/decisions/UXD-025-lists-carry-a-round-photo.md), L45) — the small round photo of a list row is `EntityThumb.svelte` over `src/lib/entity-thumb.ts` (`thumbOf(surface, id)`, `ringColor`: teal and cyan identity colours get the neutral ring). The file is the 192 px WebP of the entity's blessed hero slot (`static/credit-thumbs/images/<dir>/<id>/NN.1x1.webp`; the slot is `<surface>-hero-overrides.json` else `01`, as `entityHero()`), listed in `static/data/entity-thumbs.json`, which `scripts/build-entity-thumbs.ts` writes from the overrides and the files on disk; `validate-data` fails when it is stale, a listed file is missing, or a blessed slot with a crop or master has no thumb. Rebuild: `build-entity-thumbs.ts --missing F`, then `vision/build-credit-thumbs.mjs --paths F` (an `/images` path list, credited or not), then `build-entity-thumbs.ts`; a missing 1x1 crop comes first from `hotspots/regenerate-tier3-variants.mjs --slots <master>`. The manifest also has `sites` (`moon`, `mars`, `venus`, `earth-objects`: site id to `<dir>/<folder>/<slot>`, `thumbOfSite`), written by running the gallery loaders' ladder (`getSurfaceSiteGallery`, one function for `/moon`, `/mars` and `/venus`, UXD-036: own folder, mission by `mission_id`, mission by id, fleet id variants from `src/lib/data/gallery-ids.ts`; the folder's hero override, then the site surface's), so a site's thumb is the image its panel shows; an Earth launch pad is a fleet entry (`thumbOf('fleet', id)`), and `solarRowThumb({ id, kind })` maps a solar-system INDEX row to its surface. Built: the regime panel (T1), the solar-system INDEX (`ScaleIndex`, the solar scale only) and the Worlds' INDEX (`SurfaceIndexPanel`, `IndexItem.thumb`) (T2). The station lists (`StationRoute`, surfaces `iss-modules` and `tiangong-modules`, which hold the visiting vehicles too), the belt MEMBERS tab (`beltMemberThumb`: the first word of the member string is a `small-bodies` id) and the fleet panel (MISSIONS rows named through `getMission`, engine and launcher lists), `/fleet/<id>`, the site pages' hardware, the mission rows of `/programs/<id>` (its hardware is compact cards with the entity's full hero, `fleetHeroOf`, UXD-032) and the `/earth` museum card (`thumbOf('fleet', ref)`) use `thumbOf` directly with no new manifest surface; the prerendered pages carry the `<img>` in their HTML. The PATHS legend (`HudControls.svelte`, desktop and drawer rows: `thumbOf('missions', mission_id)`, ring the path colour, Voyager 2 magenta). Built: T3a, T3b, T4. T5 (L46): the neighbourhood and outer-scale INDEX rows carry `thumb` / `thumbPictured` (`scale-index.ts`, from `ScaleIndexSource.thumbs`, built in `server/entity-index.ts`; resolver `explore/index-thumbs.ts`: star = `thumbOf('stars', id)`, deep sky = `/credit-thumbs/images/deep-sky/<photoKey>.webp`, outer = the `panel-heroes.json` entry else the deep-sky twin) and the Related lists of the galaxy and structure pages carry them too (`outer-entity.ts`, `withThumbs`); the `stars` manifest surface comes from `build-entity-thumbs.ts` like the others.
- **Explore and the Worlds, one link each way** ([UXD-028](../uxs/decisions/UXD-028-explore-and-worlds-link-both-ways.md), E6, D5: no switch on zoom) — `src/lib/explore/world-links.ts` is the one table (`WORLD_LINKS`: the world page and the `?id=` of the same body; the Moon is the satellite key `earth:moon`) with `worldPathFor`, `explorePathFor` and `worldLinkLabel`. `WorldLinkChip` is the "Go to Mars" view chip of `PlanetPanel` (Earth, Mars, Venus) and `SatellitePanel` (the Moon); `/explore/<id>` carries the same link; `SurfaceScene` starts its view row (`hud-controls`) and its touch cluster (`hud-top-mobile`) with the "Back to Explore" link chip to `/explore?id=<body>`, where `resolveBodyRef` opens and focuses the body (UXD-019). The row hides with a panorama or the flat ground patch, as before.
- **Coverage** — the pure `$lib/universe` math is coverage-counted + tested; the WebGL builders (`point-field.ts`, `neighborhood-scene.ts`) are coverage-excluded per the `explore-scene.ts` policy.
- **Credits** — `static/data/data-sources.json` powers a `/credits` "Data & catalogues" section (HYG · GCAT · Launch Library 2).

Since-shipped in explore-v2 (RFC-032 §7): S1 object selection / Panel / named stars / constellations / `?goto=` · S2 warp + exoplanet mini-orreries · S3 /science + culture · S4 deep-sky · S5 Milky Way · S6 black holes + physics lenses · S7 property-space / causality overlays · S8 Local Group. + WS-5 (RFC-039): Local Sheet · Virgo Supercluster · Laniakea · Cosmic Web (4 cosmology shells, schematic/not-to-scale, each with backing article). RFC-038: WORLDS nav group split (Earth/Moon/Mars/Venus moved out of EXPLORE dropdown; /worlds hub added). Still deferred: S9+ (message-objects, grand-tour narration).

### Scene 1 — `/explore` (heliocentric solar-system)

- **Coordinate frame:** heliocentric, AU units (constraint per §constraints). Sun at origin. Planet positions from `static/data/planets.json` (`a`, `e`, `T`, `L0`, `incl`, `axialTilt`, `rotPeriod`).
- **Scale:** Sun radius **0.06 AU** (visually exaggerated for legibility; absurd at true scale). Planet radii scaled per `planetVisualRadius` in `src/lib/scale.ts`.
- **Geometry:** each planet is a `SphereGeometry(radius, 32, 32)` + an albedo texture under `static/images/textures/<planet>.jpg`. Saturn carries an extra `RingGeometry` with `RingTexture` (transparent edge). Asteroid belt is a `Points` cloud at semi-major-axis 2.5 AU.
- **Orbital paths:** each planet's orbit is a `LineLoop` of 256 points sampling `keplerPos(a, e, L0, T, t)` over one full period. Re-computed once at mount.
- **Sun:** `MeshBasicMaterial` (self-emissive surface) + a halo `SphereGeometry` with `BackSide` rendering at 1.04× radius for a corona glow.
- **Auto-orbit:** the camera arcs around the Y-axis at 0.05 rad/s by default; pauses under reduced-motion or when the user grabs `OrbitControls`.
- **Sim clock + time controls (#351):** planets, moons, and small bodies advance on a shared `simT` clock (years). A bottom-left panel (`data-audio-stage="explore-time"`, beside the PLANET SCALES card) gives the user pause/play, 1×/10×/100× days-per-second speed pills, a locale-formatted date readout, and a reset-to-today button. `simT=0 ≡ page-load day`; at load each planet's start-angle (`a0`) is anchored to its real J2000 mean longitude propagated to today, so the arrangement approximates the real sky (circular 2-body — a few degrees off for eccentric bodies, artistic by design). `prefers-reduced-motion` still hard-freezes the clock per ADR-025, independent of the user pause.
- **Science Lens overlays:** when the lens is on, each planet additionally draws SOI rings, gravity arrows, atmosphere shells, tidal-lock indicators (per layer toggles). All overlay objects are built by `src/lib/orbit-overlays.ts` and toggled by `onLayerChange` per ADR-055.
- **Code layout:** `src/routes/explore/+page.svelte` owns state, panels and the wiring. The render stack (`src/lib/three/explore-render-stack.ts`), the solar scene (`explore-solar-scene.ts`) and the per-frame/input/shell host (`explore-scene-host.ts`) are imperative Three.js modules. Pure logic + the URL sync live in `src/lib/explore/`, and HUD markup in route-local components next to the page. Each folder's `README.md` is the module map. **Select = focus** (UXD-019): every solar-system pick is a `BodyRef` (`src/lib/explore/body-ref.ts`, pure) that the page's `selectBody` takes to the panel, the ring and the host's `focusBody`; `focusMember` does the same for the outer scales (with a Reset at all eight), `src/lib/three/panel-framing.ts` (the maths) and `panel-framing-host.ts` (`createPanelFramer`, also called by `SurfaceScene` for the Worlds, UXD-030) shift the projection so the focus sits in the space an open side drawer leaves, and a chip turned off clears the selection of its kind. **Pins, rings and labels** ([UXD-020](../uxs/decisions/UXD-020-explore-readability-pins-rings-labels.md), slice C2): the pin scenes (neighbourhood to cosmic web, the deep-sky glints) share `src/lib/universe/scene-pins.ts` (pure, tested) and `scene-pin-sprites.ts`: a label is 12 px in CSS px at every scale, a ring is 44 px screen-constant on every pin and arm label point (hover and selection `#889fe7`, the "you are here" anchor gold and persistent), one placement pass hides colliding labels (hovered and selected always shown, light-year ring labels last), sizes come from the pin's view-space depth (`viewDepth`), the label offset uses the steady glow so hover cannot move it and lifts along the camera's screen-up, and a selected pin keeps its ring and name while another is hovered. `update(camera, viewportH)` takes the canvas height; `window.__scenePins`, `__exploreLinePoints` and `__explore2dLabels` are read-only probes for `tests/e2e/explore-readability.spec.ts` and `scripts/readability-probe.mjs`.

### Scene 2 — `/fly` (heliocentric transfer)

- **Coordinate frame:** heliocentric, AU units, identical to `/explore`. Sun at origin.
- **Trajectory geometry:** the transfer arc is a Keplerian half-ellipse from Earth at the mission's departure date to the destination at arrival (per ADR-010). Sampled at 96 points; rendered as a `Line` with `LineDashedMaterial`. Pre-arrival segment dashed dim; covered segment solid bright; the ship marker (a small `ConeGeometry`) tracks the current MET.
- **Bodies:** Sun + departure planet + destination planet + the spacecraft cone. Other planets are dimmed `Points` for context.
- **Physics:** `src/lib/fly-physics.ts` — `transferEllipse`, Tsiolkovsky, per-mission validation harness per ADR-030. Math runs in pure functions, validated against committed expected values per mission so a regression in either the math or the data fails CI.
- **Camera switching for Moon missions:** when the destination is `MOON` and the mission carries a `flight.cislunar_profile` block, the heliocentric scene hands off to **Scene 3** (Cislunar) once the spacecraft has crossed the Moon's sphere of influence. See ADR-058.
- **Flyby cinema iconic-shot composer (`$lib/orbital/flyby-camera-plan.ts`):** when `findActiveFlybyMet` returns a non-null MET, the standard cruise framing yields to `planFlybyShot` which composes camera + lookAt for an iconic Cassini-art frame around the body. Per-planet `PLANET_COMPOSITION` carries `camRMultiplier`, `sideAngleRad`, `pitchRad`, `iconicLeadDays`, `targetBias`. Sun-lit-hemisphere bias (ADR-077): the perp vector flips when `cos(α) < −0.7` (camera deep on night side, α > 134°) so the camera lands on the lit hemisphere for the worst-case alignments — every Voyager / Cassini hero photograph composes against the lit limb, not the thin lit edge.
- **Arrival composition / adaptive spatial lead (June 2026):** orbit-insertion + arrival events (`edl_or_oi` / `arrival` — Mars Express MOI, Curiosity EDL, Cassini SOI, Dawn at Vesta…) take a distinct composition via `buildArrivalComposition`, NOT the gravity-assist flyby defaults. At orbit insertion the spacecraft matches the planet's heliocentric velocity, so the legacy *time* lead (`iconicLeadDays`) barely separated it and the ship glyph sat ON the planet disc. The arrival composition instead uses `planFlybyShot`'s `iconicSeparationRadii` — a *spatial* lead that walks back from peak until the ship clears ~2× the body radius off the limb — plus a wider camR (×1.3, skipped for sub-`ARRIVAL_SMALL_BODY_RADIUS` asteroids/comets which would vanish), 75° side, and 0.25 look-bias so the ship reads as silhouetted-and-approaching. `buildArrivalComposition` is the single source of truth, shared by the live scene (`+page.svelte`) and the `npm run audit:fly-cameras` regression script. **Validation:** the audit runs all 122 flyby/arrival events through `planFlybyShot` + `classifyShot` → `static/data/fly-camera-audit.json`, surfaced at the **`/dev/fly-cameras`** dashboard (current-vs-proposed verdict per event). The in-panel `FlybyDebugViewer` (FLY tab, `?debug=1`) renders the live flight: live ship marker, the real scene camera's moving path (mirrored via DEV-only `debugCamWorld`), sun/terminator + lit-hemisphere overlay, an elevation profile, and an auto-solve grid-search that snaps the composition to the best ICONIC frame.
  - **`classifyShot` small-body rule:** the "planet dominates frame" gate (`planetTooSmall`) is dropped for sub-`ARRIVAL_SMALL_BODY_RADIUS` bodies — a spacecraft at a sub-km asteroid/comet is genuinely comparable in size (every Hayabusa / OSIRIS-REx / DART hero shot is), so the rule would falsely fail those. A `planetTooTiny` floor still requires the body to be visible.
  - **Ship-occlusion guard:** after the sunlit-flip chooses the perp side for lighting, `planFlybyShot` checks whether the planet ends up between the camera and the ship; if so it flips to the other perp side. Ship-visibility (the hard rule: ship in front, never behind) wins over the lit-hemisphere preference. Some gravity-assist geometries hide the ship on both sides — those remain non-iconic and are visible in the dashboard.
  - **Known data gap (not a camera bug):** events whose MET exceeds the mission's modeled outbound arc (`transit_days`) — late Trojan flybys, some MOIs scheduled after the arc end — make the ship sampler clamp to the arc end, so `planFlybyShot` returns null and the cinema falls back to cruise framing (shown as `no-plan` in the dashboard). The fix belongs in the mission timeline/trajectory data, not the camera math.
- **Flyby montage — multi-camera shot cutting (#371, June 2026):** every flyby/arrival plays as an EDITED SEQUENCE of camera shots, cut on beats, instead of one continuously-repositioning camera: **establish (wide) → approach (chase, locked behind the ship → can't occlude) → hero (the composed `planFlybyShot` frame) → depart (pulled-back *catapult* that frames planet+ship together and pulls back as they separate, viewed off-plane so the slingshot curve reads).** Shots are pure functions in `$lib/orbital/flyby-shots.ts` (`composeShot`); the MET-relative timeline + selector + `flybySlowmoSpeed` live in `$lib/orbital/flyby-shot-schedule.ts`. `/fly/+page.svelte` selects the active shot in the flyby branch of `updateHelioAutoZoomTargets` and OVERRIDES the camera transform after `updateCam()` — eased within a shot, hard-cut between shots, with the spherical state kept in sync for a clean handoff back to cruise. Two pacing rules: a **slow-motion** ramp across the close passage (`flybySlowmoSpeed` caps the effective day/sec so the swing is watchable), and **no freeze-frames** — the montage drops the peak-hold AND afterglow freezes (the slow-mo + cuts carry the beat). The classic single-camera flyby (`?montage=0`) was removed in 0.9.12 (W6). Validated by `npm run audit:fly-cameras` (per-shot verdicts → `/dev/fly-cameras`); the `FlybyDebugViewer` overlays the four shot cameras + highlights the live one.
- **Light, cruise and small bodies (0.9.12, flyby review calls 7, 9, 10, 12, 13):** the depart beat, the arrival and the epilogue look from the Sun's side (`flyby-shots.ts` `departShot`, `helio-non-flyby-frame.ts` `sunSideCamT`), so the body shows its day side and the Sun stays out of frame. The interplanetary cruise and approach are craft-led: `$lib/orbital/helio-cruise-shot.ts` puts the camera behind the craft, looking past it at the body ahead, applied over the orbit camera like the cislunar coast's `cislunar-craft-shot.ts`. Every untextured small body is one rock (`fly-rock.ts`, published axis ratios; Didymos with Dimorphos). Milestone labels: `focusMilestones` (`$lib/fly/fly-frame-projections.ts`).
- **Decorative moons (`fly-helio-scene.ts` `updateMoonsForParent`):** the major-moon overlay's orbital phase is driven by a wall-clock accumulator (`moonDriftSec`) gated by the same play/freeze predicate as `simDay`, NOT by `simDay × simSpeed`. Decoupling from sim speed stops the strobe at high speeds (Phobos's 0.32 d period at 7 d/s was ~22 rev/s); `MOON_SCENE_SECONDS_PER_DAY` compresses real periods into a calm drift (~10 s/rev for the fastest moon) while preserving relative speeds.

- **2D canvas (`fly-frame-runner.ts` `draw2d`, [UXD-043](../uxs/decisions/UXD-043-fly-2d-seen-on-the-dark-destination-drawn-and-hud-grid.md)):** Sun-centred (Earth-centred for the Moon) and drawn from three pure modules in `src/lib/fly/`: `fly-2d-style.ts` (every line, star and label value in one const object, with the contrast helpers the unit test uses), `fly-2d-scale.ts` (`fitScale2d`: the destination's orbit or the farthest trajectory point at 85 % of the shorter half-extent, floored at 1.5 AU, eased with a 0.27 s time constant; the scale also feeds the phase markers) and `fly-2d-targets.ts` (`select2dTargets`: the active destination only beside Earth; the host plus `mission.targetMoon` for the nine moon destinations; none for a Sun-target mission). The destination's ring is `orbitPath(id)`, its live body `destinationPos`, its colour `DESTINATION_LABEL_COLORS`. The canvas writes `data-body2d`, `data-moon2d`, `data-scale2d` and `data-extent2d` for the e2e.
- **Moon textures in 3D (`fly-helio-scene.ts`):** `HelioSceneOptions.moonTextures` (URLs from `fly-scene-host.ts`, the nine `MOON_MISSION_DEST_IDS`) load per moon the first time it is shown or targeted; `setTargetMoon` tints the targeted moon's ring `#889fe7`, draws it 1.6x and keeps it visible with the moon layer off. Ceres, Vesta, Psyche and Bennu stay `DEST_STYLE` spheres.

### Body-wiring checklist (ADR-077)

Adding a new flyby body / destination touches ~10 files. Worked examples in order of scope:

- **Arrokoth** (commit `e6e9175b`) — single-body, end-to-end. Canonical reference for the pattern.
- **Halley + 67P** (commit `3c1e6938e`) — comet pair with the synonym-label workaround ("Churyumov" → '67p').
- **#341 Batch 5 — 10 bodies in one sweep** (commit `91b8ed0db`) — Dimorphos+Didymos (DART binary impact target) + 7 Lucy Trojans (Donaldjohanson + Eurybates + Polymele + Leucus + Orus + Patroclus + Menoetius) + Itokawa (Hayabusa 1). Proves the 15-step pattern scales batch-wise — the same 10 files take the entries together (small-bodies.json gets 10 entries at once, DEST_STYLE gets 10 entries at once, etc.) — much more efficient than 10 sequential single-body PRs would be. Also covers the file-rename gotcha (mission JSONs must move to `missions/<dest_lowercase>/` when `dest` changes — the loader resolves by directory).

Per-body steps:

1. **Orbital data** — `static/data/small-bodies.json` entry: `a`, `e`, `T`, `L0`, `incl`, `color`, `radius_km`, `discovered`, `mission_visited`, `description`, `wiki`. Bodies with `e > 0.20` need eccentric-arrival treatment (see Bennu / Pluto pattern in `buildDwarfDestination`); below that the circular model is fine for small bodies. Planets and Earth always carry their eccentricity (ADR-095: the JPL ephemeris is the reference, every planet within 0.6°). Comets get `buildCometDestination` so the Lambert-convergence concern (which doesn't apply since no porkchop grid ships) is logged.
2. **`DestinationId` widening** — `src/lib/lambert-grid.constants.ts`. Add literal to the union, add `DESTINATIONS[id]` entry calling the appropriate `build*Destination` builder.
3. **`PLANET_SIZES`** — `src/lib/orbital/find-flyby-planet.ts`. Stylised render radius (small bodies need 0.3–0.9 to read against the bloom).
4. **Label parser** — same file: add to `findFlybyPlanetFromLabel` candidates + `findClosestPlanetToShip` candidates. Add a synonym branch if the label's data form (e.g. "Churyumov" → '67p') differs from the id.
5. **`PlanetId` union + `PLANET_COMPOSITION`** — `src/lib/orbital/flyby-camera-plan.ts`. Tune `camRMultiplier` (6× for small bodies, 4× for giants), `iconicLeadDays` (2–3 for outer/sparse trajectory data, 1 for inner-system).
6. **`DEST_STYLE` + `bodyTextures`** — `src/lib/three/fly-helio-scene.ts`. Visual radius (mirror PLANET_SIZES), stylised color. Texture slot is optional — bodies ship without a texture if no public-domain image source exists.
7. **`labelToPlanetId` + `FLYBY_RADIUS_AU`** — `src/lib/fly-mission-apply.ts`. **Critical** — this remaps the trajectory.json waypoint at the body's label through `destinationPos()` so the ship glyph coincides with the destination mesh at the iconic moment. Without this remap the ship sits at the raw trajectory coords (20+ AU off-axis) and the iconic composition frames empty space.
8. **`NON_CONTEXT_BODIES`** — `src/routes/fly/+page.svelte`. Add to the set so the destinationMesh swap fires when the flyby body differs from the mission's primary destination (NH at Arrokoth past Pluto — the secondary-flyby-mesh-swap mechanism).
9. **Debug-panel `planetIdGuess` loop** — same file, the `FlybyDebugViewer` snippet.
10. **`DESTINATION_LABEL_COLORS`** — `src/lib/fly-scene-constants.ts`. The 2D canvas draws the active destination from `orbitPath`, `destinationPos`, `DESTINATION_LABEL_COLORS` and `DEST_STYLE[id].size` (UXD-043), so a new body needs no 2D code.
11. **`/plan` label switch** — `src/routes/plan/+page.svelte`. Switch case for the exhaustive `destinationLabel` function.
12. **14-locale messages** — `messages/en-US.json` + 13 other locales. Use the Python pattern from the Arrokoth commit (transliterate per locale where appropriate; comet 67P keeps Latin in all locales).
13. **i18n overlay (optional)** — `i18n-src/en-US/planets/{id}.json` for /explore detail panel.
14. **Test update** — `find-flyby-planet.test.ts` — move new body out of the "returns null" bucket; add a positive case.
15. **Browser-verify** — load any mission that flies past the body at the iconic MET, confirm iconic composition.

### Scene 3 — `/fly` cislunar (Earth-centered)

- **Coordinate frame:** Earth-Centered Inertial (ECI), world units in km / 1000. Earth at origin.
- **Trajectory geometry:** `src/lib/cislunar-geometry.ts` consumes `flight.cislunar_profile` (parking orbit → TLI → translunar arc → lunar arrival → lunar orbit / TEI) and emits a polyline through 96+ points. The Moon orbits Earth in this scene; the spacecraft polyline is parented to the Earth–Moon barycentre frame so the trajectory stays geometrically faithful.
- **Bodies:** textured Earth + textured Moon + spacecraft cone + a thin `Line` for the Moon's orbit.
- **When it activates:** controlled by a `view` URL param + the destination check; visible only on Moon missions. Camera defaults to a 3-Moon-radii-out perspective with the trajectory fully framed.
- **Tier-1.5 hybrid waypoint hold detector (ADR-077, June 2026):** when `cislunar_profile.waypoints_km` is shipped (Apollo / Luna / Chang'e / SLIM / Chandrayaan-3 / etc.), `buildFromWaypoints` walks the waypoints for "hold" runs — 3+ consecutive entries with identical (x, y, z) within 10 km tolerance. Each hold is a data-designer signature for an iconic beat the analytic model couldn't compute (LOI hold, surface stay, TEI, free-return periselene). Every hold becomes its own `lunar_flyby` (or `descent` if `closest_approach_km ≤ R_MOON + 50`) phase, with `tli_coast`/`tei_coast` filling outbound/inter-hold/return — phases interleave with no overlap. Points are stored as `moonAtFlyby` ECI so the sampler's `MOON_LOCAL_PHASE_TYPES` shift collapses to `live_moon` → spacecraft pins to the live Moon centre for the entire hold window. Multi-hold per mission supported (Apollo 17 with LOI + surface stay + TEI all firing). See ADR-077 for the convention details.
- **Per-event hero compositions (`$lib/orbital/cislunar/cislunar-hero-shot.ts`):** seven event types now drive their own `MoonComposition` variant — `loi`/`tei`/`descent_start`/`ascent` use the Apollo-8-earthrise default (side 85°, pitch 15°, camR 4×, targetBias 0); `flyby` uses `MOON_COMPOSITION_FLYBY` (side 60°, pitch 35°, camR 5×, targetBias 0.4 — Apollo 13 free-return limb arc); `edl_or_oi` uses `MOON_COMPOSITION_IMPACT` (side 45°, pitch 10°, camR 3×, targetBias 0.5 — Luna 9 / Chandrayaan-3 descent-toward-surface tightness); `arrival` shares the loi composition. `findActiveCislunarHero` widened to match all seven types (ADR-077).
- **Live-moon hero tracking (ADR-077):** `planCislunarHeroShot` reads `moonEciPos(simDay)` for its `moonPos`, not `moonEciPos(iconicMet)`. Otherwise the moon mesh (at simDay) drifted out-of-frame for users landing 0.1 d past iconicMet (Moon moves ~13°/day). The shipPosAtMet sampler still uses iconicMet so the approach-direction geometry is invariant inside the hero window.

### Scene 4 — `/earth` (Earth orbit viewer)

- **Coordinate frame:** Earth-Centered, world units chosen so the Earth sphere fits a comfortable viewport. Earth radius = 8 world units.
- **Earth surface:** `SphereGeometry(8, 64, 64)` + base-colour texture (8K NASA Blue Marble; downsampled for mobile per ADR-046 pipeline).
- **Satellite altitude scale:** `altToOrbitRadius(alt_km)` in `src/lib/scale.ts` — a log-linear compression so LEO at 400 km, MEO at 20,000 km, and GEO at 35,786 km all fit visually without GEO sticking 90× further out than LEO. Constants in `scale.ts`.
- **Per-mission silhouettes:** built by `src/lib/earth-satellite-models.ts`. Each builder composes Three.js primitives into a recognisable form: ISS (long truss + 8 wing panels), Tiangong (T-shape), Hubble (silver tube + gold wings), JWST (hex mirror + pentagonal sunshield), Chandra (tapered tube), GNSS constellation (6-dot ring), generic-orbiter fallback (hex bus + symmetric wings + accent ring). 20 dedicated builders; unknown ids fall through to `buildGenericOrbiter`.
- **Orbital rings:** each satellite gets a `RingGeometry` at its log-scaled radius, tilted by inclination. Dimmed for inactive satellites.
- **Selection halo:** `OutlinePass` (postprocess pipeline) draws the gold halo around the picked satellite at frame-time, leaving the silhouette art untouched. See `makeHalo` helper.
- **Launch-pad tier ladder (#546):** all 26 launch pads carry the moon/mars Tier-2 zoom ladder — per-pad 512 m detail (USGS NAIP for US pads ~0.5 m/px; IGN BD ORTHO for Kourou; GSI seamlessphoto for Tanegashima; disclosed Sentinel-2 2.56 km coarse fallback where no open sub-meter source exists) + 16 km Sentinel-2 regional for every pad. Pads join `surface-hotspots.json` via `surfaceHotspotsSidecar()` merged in `earth-launch-site-adapter.ts`; the generic `launchpad-generic` Tier-1 builder (`register-earth-hotspot-builders.ts`) unlocks dispatcher enrolment. Six pads with an open-licensed ground photo additionally carry a Tier-3 panorama (`fetch-earth-panoramas.ts`; strip centred at texture azimuth 270° = the skybox's yaw-0 facing). Fetchers: `scripts/hotspots/fetch-earth-pads.ts` / `fetch-earth-panoramas.ts` (see `scripts/hotspots/README.md`). New `/credits` sections: USGS NAIP, Copernicus Sentinel-2, IGN, GSI.

### Scene 5 — `/moon` (surface site browser)

- **Coordinate frame:** Moon-centered, world units. Moon radius = 30 world units.
- **Moon surface:** `SphereGeometry(30, 64, 64)` + USGS LRO-Kaguya albedo + bump (downsampled). The Moon is tidally locked in render: the camera default-faces the near side; the user can orbit to the far side.
- **Surface markers:** for each entry in `static/data/moon-sites.json` whose `kind` is `surface`, `src/lib/moon-lander-models.ts` builds a per-mission silhouette positioned at `latLonToUnitSphere(lat, lon) * 30`. The local-up axis is the surface normal (radial outward); the model is oriented by `setFromUnitVectors([0,1,0], up)` so towers stand tall on the surface. 11 mission-specific builders (Apollo LM, J-mission LM + LRV, Luna 9, Luna sample-return, Lunokhod, Chang'e 3/4, Chang'e 5/6, Yutu, Vikram + Pragyan, SLIM, Artemis III); plus 4 category fallbacks.
- **Orbital ring + dot:** lunar orbiters (`kind: 'orbiter'`) render in a separate `THREE.Group` parented to the scene root (not to `moonMesh`) so the orbiter stays in an inertial frame while the Moon rotates underneath. Per-orbiter ring + spacecraft model from the shared `buildSatelliteModel` factory.
- **Selection halo:** same `OutlinePass` pattern as `/earth`.
- **Orbiter DETAIL tab and the panorama opening (WM1, W6; [UXD-034](../uxs/decisions/UXD-034-worlds-orbiter-detail-tab-and-panorama-opening.md), all Worlds):** `buildSurfacePanelTabs({ kind: 'orbiter' })` (`src/lib/surface-map/build-panel-tabs.ts`) gives a `kind: 'orbiter'` site a DETAIL tab (`panel_tab_detail`, tab id `details`, testid `panel-tab-details`) in place of STORY; its body is `SiteLandingPanel` with `heading="spacecraft"` ("The spacecraft", `site_spacecraft_heading`). `siteAnatomy` skips the lander-only `STAYED_IN_ORBIT` filter for an orbiter site and falls back to the site id when the row has no `fleet_refs`. `EarthObjectPanel` has the same tab for an object whose `fleet_refs` name a drawn craft (`EarthObject.fleet_refs`). "Stand here" (`enterPanorama`) opens at `panorama_metadata.entry_yaw_deg` (0 when absent) after ending any running fly-in; a partial panorama names its photograph in `panorama_metadata.photo_span_deg: [from, to]` (yaw degrees, increasing, wrapping through 0), which `src/lib/panorama-entry.data.test.ts` holds the opening yaw inside and clear of the edge; `PanoramaCompassRose` carries `data-yaw` for the e2e.
- **2D dual-disc projection (optional view):** `view=2d` URL param swaps to an orthographic dual-disc near-side + far-side layout per ADR-038, useful on small screens.

### Scene 6 — `/mars` (surface site + orbital probe browser)

- **Coordinate frame:** Mars-centered, world units. Mars radius = 30 world units (same as `/moon` so the mental model carries over).
- **Mars surface:** `SphereGeometry(30, 64, 64)` + HiRISE-derived albedo + topography texture.
- **Surface markers:** per-mission silhouettes for rovers (Curiosity, Perseverance, Spirit, Opportunity, Sojourner, Zhurong), landers (Viking 1/2, InSight, Phoenix, Pathfinder, Mars Polar Lander), and the upcoming Mars Sample Return SRL. Same pattern as `/moon`.
- **Rover traverses:** `static/data/mars-traverses/*.json` holds traverse path geometries. Sources (0.9.7): Curiosity / Perseverance from NASA's MMGIS team traverse; Spirit / Opportunity from the science team's localized path (PDS Geosciences Node tables, `scripts/hotspots/fetch-mer-traverse.ts`), tied to HiRISE where the rover's position is visible, checked with `traverse-overlay.ts`. Zhurong traced from its wheel tracks on HiRISE (`build-zhurong-traverse.ts`). Every Mars traverse carries `point_sols` (+ `point_elev_m`, `length_km`, `last_sol`, `landing_sol`); the scene colours the line by sol, draws sol ticks, distance milestones, a landing ring, photo pins (`<rover>.route-photos.json`, `fetch-route-photos.ts`) and a path hover card; the panel has rover tiles and a Journey tab (timeline, replay, elevation profile). A rover's regional CTX is cut around the route midpoint and sized to cover the whole drive (`fetch-mars-ctx.ts`, #641). Each rover with a published traverse renders a polyline draped across the sphere using sphere-surface interpolation (great-circle splines between waypoints). Traverse is dim by default, brightens on rover selection.
- **Along-route HiRISE (#360):** the single 512 m landing patch is no longer the whole story. `scripts/hotspots/fetch-mars-traverse.ts` samples each rover's stops + a ~0.5 km interval fill and crops a 512 m HiRISE patch at every point (1024², cache-warm — most reuse one swath), writing a `<rover>.route-patches.json` manifest (loaded by `getMarsTraverse`). `SurfaceScene` renders these along the **magnified** traverse: the true-scale path (`tpos`, magnification `M = co-scale ÷ true-scale ≈ 22×`) is blown up around the landing so the 0.1u detail patches sit on the imagery; route patches are **path-direction aligned**, the regional CTX is re-centred on the **arc-length midpoint** (`buildRegionalPatch`), the camera + crosshair frame the route centre, and deepest-zoom opens the **nearest** route patch. Traverse rovers hide their landing halo/regional (rendered at the midpoint instead). Authored for Curiosity, Perseverance, Opportunity, Spirit + **Zhurong** (CNSA). Traverse polylines are V1 approximations (#362 tracks high-fidelity per-sol coords). Moon equivalent tracked in #361.
- **Surface-imagery credit (#360):** HiRISE/CTX provenance records the capturing spacecraft (`spacecraft_id`/`spacecraft_name`/`instrument`); `/credits` routes them via `provenanceSourceId` into dedicated **NASA · HiRISE** and **NASA · CTX (Murray Lab)** sections with a chip linking to `/mars?site=mro`. `fetch-mars-traverse` self-credits; `backfill-imagery-provenance.ts` covers the existing set.
- **Context layer (0.9.5, Moon + Mars + Earth):** between the 4K globe (~2.7 / ~5 km/px) and the magnified regional patch, the selected site gets a true-scale cap of a ~100 m/px mosaic crop 400 km across — LRO WAC on the Moon, THEMIS day-IR on Mars (quads joined in a VRT), the EOX Sentinel-2 cloudless 2025 mosaic on Earth (CC BY-NC-SA 4.0 — Orrery is non-commercial; clustered pads share one crop). Earth pad regional tiers and the no-aerial detail tiers moved to the same cloud-free mosaic; Rocket Lab LC-1 detail is LINZ 0.1 m aerial (`fetch-earth-pads.ts`). `surface-context.ts` builds it over the site's `hotspot_context_bounds` with `latLonToUnitSphere` (the marker frame), as a child of the planet mesh with the planet's own material and texture decoding, a feathered edge, and opacity by camera distance (90 → 60). Colour comes from the globe texture (detail transfer in `scripts/hotspots/fetch-context-layer.ts`), so it meets the globe without a seam. Two exceptions stay grey at the globe's brightness instead of taking its colour: a box that reaches the pole (Artemis 4, 89.5°S) is a 400 km polar-stereographic WAC square (`polar_half_km` in `hotspot_context_bounds`, so there is no pole pinch), and any Moon site past `HIGH_LAT` = 60° (Chandrayaan-3, 69°S) gets the same grey crop (`polarGrey`), because low sun leaves shadow pixels the colour transfer fills with flat globe colour. Served as WebP rungs 1024/2048/4096 at `routeTileMaxPx × 2` (RFC-030 D5 amendment). Explained for readers in /science/planets/{moon,mars,earth}-surface-imagery, linked from the imagery card ("How this works").
- **Moon regional context = Kaguya TC, monoscopic-first (#361):** the Moon's CTX-equivalent Tier 2a layer for the 12 detail-only landers (Luna 9/16/17/21/24, Chang'e 3/4/5/6, Chandrayaan-3, SLIM, Beresheet). `scripts/hotspots/fetch-moon-kaguya-regional.ts` STAC-searches the USGS Astrogeology ARD Kaguya (SELENE) TC collections and `gdal /vsicurl/` window-crops a ~16 km patch from the public S3 COGs — JAXA imagery, no full downloads. `rankScore` weights **collection ×1e6 so monoscopic (sharp, nominal mapping) always wins** over stereoscopic/spsupport (off-nominal, soft — a crop reads like an upscaled thumbnail). Self-credited `JAXA-OPEN` / `instrument:'Kaguya TC'` → `/credits` **JAXA · Kaguya TC** section. Wiring the regional source re-sizes the selection bracket to the 3.0u patch.
- **Moon detail = LROC Featured Images + guard + Kaguya failover (#361):** no programmatic sharp NAC exists for these sites (verified: STAC has no NAC; ODE `SDPPHO` map-projected NAC = 0 at every robotic site, 99 at Apollo; only raw `EDRNAC4` needing ISIS, not installed). `fetch-moon-featured-images.ts` downloads LROC's published Featured Images with an **orbital-surface guard** (reject >40 % near-black → catches a hardware photo like the old luna17) and **Kaguya failover** (guard reject / no image → that site's Kaguya regional as detail; luna9). Apollo + 4 mare sites use curated BDR NAC ROI ids (`lroc-products.ts`, no ISIS). Co-scale extents authored for all 17 Moon Tier-2 sites → Mars-style progressive detail reveal.
- **Moon rover traverses (#361, [UXD-044](../uxs/decisions/UXD-044-moon-traverses-take-the-mars-line-style.md)):** Lunokhod 1/2, Yutu-2 and Apollo 15/16/17 are LROC / USGS mapped tracks (`build-lroc-traverse.ts`, `credit` names the source); Yutu (Chang'e 3) and Pragyan (Chandrayaan-3) are 9-point V1 polylines (`build-moon-traverses.mjs`, anchored at real landing coords) flagged `approximate: true` and labelled "Approximate route" in the panel (no published track was found). `getMoonTraverse` + `/moon` `loadMoonTraverses` reuse the planet-agnostic `loadTraverses` path; `fetch-moon-traverse.ts` (lunar `fetch-mars-traverse`) crops along-route patches (Apollo 16/17 only) → `moon-traverses/<rover>.route-patches.json`. The line is drawn in the Mars style on every Moon route (`TRAVERSE_STYLE` in `surface-traverses.ts`): the blue-white-amber ramp, but **by distance driven** (the Moon files carry no `point_sols`), the dark casing, kilometre milestones, the landing ring and a hover card in km from landing. Sol ticks, the replay marker, photo pins and the Journey tab stay Mars-only. Magnified-traverse render is shared with Mars.
- **Surface select-landing + reveal + blink (#361):** selecting a site lands at camR 37 (was 50, before the regional ramp started); regional reveal `44 → 33`, detail `33 → 30.32`, ~64% bracket-framed on arrival. The closer landing exposed an LRU-thrash blink (most hotspots promote at once at camR 37, `HOTSPOT_LRU_CEILING` 16 capped them → demote/re-promote 2/frame → `fadeProgress` reset → flicker); raised to **28** (moon 18 + mars 13). Over the ceiling the dispatcher evicts the hotspots **farthest from the camera** (0.9.7, #641): least-recently-promoted thrashed /earth (42 pads), rebuilding the selected pad's patch every frame (drawn white until its texture loaded).
- **Zoom bands, globe to ground (0.9.7, #641; reviewed site by site with `scripts/hotspots/zoom-sweep.mjs`):** site tags (`site-tags.ts`, HTML over the canvas; the 3D marker models and sprite labels stay in the graph on an unrendered layer for picking) arrive in stages by how much the planet has grown since the route's default framing — bare first view, icons from 1.18× (desktop camR ≈ 130 → 116) at 0.55 of full size, full size by 1.78×, cards 1.85× → 2.55× — and only within 38° → 50° of arc of the point under the camera; touching tags merge into a group (count badge, "+N") and split as they spread (frames may touch, a pair 0.5 km apart still splits at the zoom floor); hover and click go through the tag layer (`hitTest`, a 44 px touch target whatever the drawn size): hovering shows that tag's card at any stage, clicking a group flies to the distance where its closest pair has a frame each (`splitCamR`, floor-clamped), a single tag selects the site; cards thin by priority, flip sides and keep clear of HUD panels; the nation legend fades in with the first icons (always in 2D) and leaves below ~4.4 % of the radius; altitude readout off below the same height (the scale bar carries it); selection frames (site and route centre) fade out over camR 37 → 34; the selected site's tag fades over 60 → 50 and neighbours under its magnified imagery fade with it; a site's own imagery tier never hides its tag; regional patches feather into the context cap (`featherMask`), shade like the globe (Phong, no sRGB decode) and, when greyscale, take the globe's colour under them (`globe-tint.ts`, Mars + Moon, also in the flat view). Selecting a site swings the sun to 35° off its zenith on its own clock (never a night-side landing). Each route opens over its sites: `initialView` (camera, Earth = the viewer's timezone, Moon = near side) or `initialFacing` (planet turn, Mars = Elysium/Isidis, Venus = Vega 1/2, so a scene-fixed sun keeps it lit). Zoom floor: 30.08 with a detail patch, 32 with only a regional image (Luna 9, whose landing spot is unconfirmed — `location_unconfirmed`, shown on the imagery card), 31 with no imagery.
- **Orbital probes:** Mars Reconnaissance Orbiter, MAVEN, Mars Express, Mangalyaan, Trace Gas Orbiter, Hope Probe, Tianwen-1 — same orbital-ring-plus-dot pattern as `/moon`, using `buildGenericOrbiter` from `earth-satellite-models.ts`.
- **2D equirectangular map (alternate view):** the same site data renders flat on an equirectangular projection per ADR-038, suitable for traversal overlay studies.

### Scene 7 — `/iss` (ISS Explorer)

- **Coordinate frame:** ISS-local. Stage axes drawn per ADR-040 so the user can see orbit-direction labels (zenith / nadir / prograde / retrograde) overlaid on the structure.
- **Geometry:** `src/lib/three/iss-station.ts` `buildIssPage` (since 2026-11-27, ADR-100; it replaced the diagram model `iss-proxy-model.ts`) — the station's one metre model, the same the /fly dockings draw, at NASA's sizes (truss 94 m, about 109 m across the arrays), the page's state of 5 November 2026, each part merged: 237 draw calls with the visitors, under the 450 budget. Not glTF: code-built from Three.js primitives. The truss arrays turn to the Sun about the truss (the SARJ); the replay shows the station's moves (P6 on Z1 to 2007, Pirs to 2021, Starliner's 2024 stay) through `assemblyStay`.
- **Pickability:** every module mesh carries `userData.moduleId` per ADR-041 so `Raycaster` returns the picked module id without a string lookup. The right panel slides open with the matching module's overlay content. Same pattern is exposed to Playwright via `window.__pickAt(x, y)`.
- **Visiting spacecraft:** the showcase craft (Soyuz MS, Progress MS, Crew and Cargo Dragon, Cygnus, HTV-X, Starliner) on the ports of 1 December 2025, when all eight were full; the panel rows come from `static/data/iss-visitors.json`.
- **Low-end fallback:** per ADR-042, devices with WebGL2 disabled or limited VRAM fall back to a **list view** of modules with the same overlay content. Heuristic test: `webgl_capable && screen.width >= 480 && !low_memory_hint`.
- **Schematics:** `static/diagrams/iss-schematic-front.svg` + `iss-schematic-top.svg` render alongside the 3D scene as 2D blueprints with overlay annotations.

### Scene 8 — `/tiangong` (Tiangong Explorer)

- Mirrors `/iss`: `src/lib/three/tiangong-station.ts` `buildTiangongPage` (since 2026-11-27 the station's one metre model, shared with the /fly docking; ADR-048 amendment) builds Tianhe + Wentian + Mengtian, each module merged to a few meshes, same `userData.moduleId` pickability per ADR-049, same low-end list fallback per ADR-050. Decision pattern locked by ADR-048 was "use the ISS template; minimal divergence."

### Scene 9 — `/mir` (Mir Explorer)

- The station template again (ADR-048 / ADR-099): `src/lib/three/mir-station.ts` `buildMirPage` draws the complete station of 27 April 1996 from the one metre model the /fly dockings use (Soyuz T-15 in 1986, Atlantis in 1995), each module merged, pickable per ADR-049, the list fallback per ADR-050. The default view keeps Space Shuttle Atlantis docked to the Docking Module in the foreground (operator decision 23). 110 meshes and 137k triangles with the visitors, under the 200 draw-call page budget.

### Scene 10 — `/skylab` (Skylab Explorer)

- The station template again (ADR-048 / ADR-102): `src/lib/three/skylab-station.ts` `buildSkylabPage` draws the station as flown after the first crew's repair (the gold workshop wall, the parasol, the one wing, the telescope mount with its windmill) from the /fleet showcase model, each module with its own materials and merged, pickable per ADR-049, the list fallback per ADR-050. An Apollo CSM sits on the axial port; the timeline is the launch (14 May 1973) and the three crews' launches. 52 meshes, under the 200 draw-call page budget.

### Scene 11 — `/salyut-7` (Salyut 7 Explorer)

- The station template again (ADR-048 / ADR-103): `src/lib/three/salyut7-station.ts` `buildSalyut7Page` draws the complex of October 1985 from the one dated model the /fly dockings use: Salyut 7 with its three extended arrays, Kosmos 1686 on the forward port, Soyuz T-14 on the aft port; two parts, pickable per ADR-049, the list fallback per ADR-050. The timeline replays the launch, the ten Soyuz T crews (each row highlights the one Soyuz T drawn) and Kosmos 1686.

### 2D scenes (non-WebGL)

- **`/plan` porkchop plot** — pure 2D canvas. Pre-computed grids in `static/data/porkchop/earth-to-<dest>.json` per ADR-016 + ADR-026 + ADR-028; rendered via canvas with a per-pixel colourised delta-v value. Magnifier interaction per ADR-023 (5×5-cell window, 140 px bubble).
- **`/missions` timeline** — pure DOM + CSS. SVG ribbons per phase (cruise / arrival / EVA / sample-return) from `mission.flight.events`.
- **`/science` diagrams** — pure SVG, embedded inline; KaTeX renders maths into adjacent HTML at build time.

### Per-route teardown discipline

Every route's `onDestroy` calls `disposeScene(scene)` from `src/lib/three/dispose-object3d.ts`, which walks the graph for `Mesh | Line | Points`, disposes their geometry + material(s), and frees the 17 PBR texture slots (`map`, `emissiveMap`, `normalMap`, `bumpMap`, `displacementMap`, `roughnessMap`, `metalnessMap`, `specularMap`, `envMap`, `alphaMap`, `aoMap`, `lightMap`, `matcap`, `gradientMap`, `clearcoatMap`, `clearcoatNormalMap`, `clearcoatRoughnessMap`). The renderer is nulled and the canvas removed from the DOM. Locale switching, navigation away, or HMR reload triggers this path. Without it, repeated route mounts leak GPU memory across sessions — caught by the `dispose-leak.test.ts` jsdom harness that snapshots `renderer.info.memory` before / after. The helper was centralised in v0.7.0 (previously each route inlined a partial traversal that missed `Line` / `Points` and several texture slots).

### Long-list rendering perf

Routes with mostly-text long lists — `/fleet` (many entries across categories), `/library` (per-entity outbound link blocks), `/credits` (per-image provenance rows) — apply CSS `content-visibility: auto` + `contain-intrinsic-size` per `<li>` / `.source-block`. Browser skips rendering off-screen items until they near the viewport. Browser-native (Chromium ≥ 85, Safari ≥ 18); no JS virtualisation library. Cuts initial paint cost and scroll smoothness on slow devices (W4).

---

## §pipelines

How content reaches the application — the fail-closed asset + provenance discipline that distinguishes Orrery from a typical front-end.

### Pipeline 1 — Asset fetch (`scripts/fetch-assets.ts`)

**Goal:** for every entity in the corpus (mission, fleet entry, surface site, planet, etc.), pull a curated set of imagery from operator-first sources to `static/images/<surface>/<id>/`.

**Source priority** (per ADR-046, restated in ADR-053):

1. **Operating agency archive** — NASA Images and Video Library, ESA, Roscosmos, CNSA, JAXA Digital Archives, ISRO, KARI, MBRSC, CSA, ASI. Each entity's `country` + `agency` fields drive the lookup. NASA-side: search via the official `images.nasa.gov` JSON API.
2. **Wikimedia Commons** — only when the agency archive doesn't publish the era's imagery. Resolved via Commons `imageinfo` API; license must be CC-BY / CC-BY-SA / PD-Gov / PD-Soviet / PD-NASA.
3. **`airandspacehistory.com`** — first-party permission granted for restricted Soviet imagery; per-image waiver in `license-waivers.json` (ADR-053 OQ-18).

**Banned:**

- Artist's impressions, illustrations and computer graphics as the hero of a vehicle that exists or has existed (planned-only entries are exempt by `status`, a vehicle with no photograph carries an `artistic_impressions` waiver, ADR-053 amendment 2026-11-13); in a gallery slot they are allowed when labelled.
- Stock photography / third-party render mockups (no `wired.com`, no `space.com`).
- Anything that can't produce a license + attribution + last-verified for the manifest.

**Layout:**

```
static/images/<surface>/<id>/01.jpg        # hero
static/images/<surface>/<id>/02..NN.jpg    # gallery
static/images/missions/<id>-patch.png      # mission patch (per crewed flight)
static/images/crew/<surname>-<initial>.jpg # crew portrait
static/images/textures/<body>.jpg          # planet / moon surface texture
```

**Asset size cap: 8 MiB / file** (enforced by `validate-data.ts`). Aggregate watch via CI guard.

**Audit tooling:**

- `scripts/audit-fleet-heroes.ts` — read-only flagger for low-quality fleet heroes (URLs that look like ad-hoc Google-Images downloads instead of agency archives).
- `scripts/fix-fleet-heroes.ts` — substitution helper, Wikipedia-API filename derivation pattern. Output to `docs/provenance/fleet-hero-audit.md`.

### Pipeline 2 — Image provenance manifest (`scripts/build-image-provenance.ts`)

**Output:** `static/data/image-provenance.json`. One row per image file present anywhere under `static/images/`. Schema in `static/data/schemas/image-provenance.schema.json`.

**Row shape:**

```json
{
  "id": "fleet-galleries/saturn-v/01.jpg",
  "file_hash": "sha256:...",
  "source_id": "nasa-images",
  "source_url": "https://images.nasa.gov/details/AS11-40-5874",
  "license": "PD-USGov-NASA",
  "attribution": "NASA / Apollo 11 / Buzz Aldrin",
  "title": "Apollo 11 — descent stage 'Tranquillity' surface",
  "last_verified": "2026-05-08"
}
```

**How it's built:**

1. Walk `static/images/` for every file.
2. Look up the entity that references the file (by walking `static/data/**` for `hero_path`, `gallery[*].path`, `patch_path`, `portrait_path`).
3. Resolve the source via `source-logos.json` (28 known sources at v0.6).
4. For Wikimedia Commons URLs, call the `imageinfo` API to confirm the current license + attribution at build time (not at install time — the manifest captures the build-day truth).
5. Write the manifest in deterministic ordering (by `id`).
6. Fail closed if any image lacks a recognisable source row.

**License allowlist** lives in `src/lib/license-allowlist.ts`. Anything outside the allowlist requires a row in `license-waivers.json` or the build fails.

### Pipeline 3 — Outbound LEARN-link manifest (`scripts/build-link-provenance.ts`)

**Output:** `static/data/link-provenance.json`. One row per `(entity_id, url)` pair. Schema in `static/data/schemas/link-provenance.schema.json` (see ADR-051).

**Row shape:**

```json
{
  "id": "apollo11__abc123",
  "entity_id": "apollo11",
  "route": "/missions",
  "category": "mission",
  "url": "https://history.nasa.gov/SP-4029/...",
  "label": "Apollo by the Numbers",
  "tier": "core",
  "source_id": "nasa-history",
  "language": "en",
  "kind": "agency-official",
  "fair_use_rationale": "external reference; rel=noopener noreferrer external",
  "last_verified": "2026-05-08"
}
```

**How it's built:**

1. Walk every `links[]` array under `static/data/` (missions, fleet, sites, planets, science).
2. Normalise URLs: strip `utm_*`, `fbclid`, AMP suffixes, `m.` mobile prefixes.
3. Classify the host against `source-logos.json`.
4. Infer the language from the URL pattern (`ru.wikipedia.org` → `ru`; agency TLDs follow); mark for human review when ambiguous.
5. Output in deterministic ordering.

**Diversity targets** (per ADR-051):

- Every non-US entity has at least one `agency-official` `intro` link to its operator. **First** intro link on a non-US entity must be the operator portal.
- No entity has Wikipedia as its sole source.
- Non-US source share rises from ~4 % to ≥ 15 % across the corpus (v0.6 ship: 17 %).
- 100 % first-link agency coverage on non-US entities.

**Locale fallback chain** (applied by `src/lib/library-grouping.ts` at render time):

1. Links whose `language` matches the active UI locale.
2. Links whose `language` matches the operator's native language (Roscosmos → `ru`, CNSA → `zh`, JAXA → `ja`, ISRO → `hi` or `en`, MBRSC → `ar`).
3. English.
4. Multi-lingual landing (`*`).

Additive — a non-matching locale never *hides* a link, only re-orders. Native-language pages stay visible to every user.

### Pipeline 4 — Live link health (`scripts/check-learn-links.ts`)

**Goal:** keep the link manifest honest in the face of agency-site reorganisations.

- HEAD-probes every URL; falls back to GET on 405.
- Honours each host's `robots.txt`.
- Captures redirect chains (so a `301 → 200` is recorded as the final URL).
- Flags slow responses (> 5 s), expired TLS, IPv6-only hosts.
- Writes `docs/provenance/last-link-check.md` with a per-source health table.
- `--update` mode rewrites `link-provenance.json` to follow safe 301 redirects.

**When it runs:** `npm run fetch` chain (manual; not in CI). Build does **not** call this (no live network in CI).

`scripts/validate-data.ts` enforces: every `intro` / `core` link returned 2xx in the most recent `last-link-check.md`; 4xx / 5xx on `intro` / `core` fails the build. `deep` 4xx / 5xx warn but don't fail.

### Pipeline 5 — Text-source attribution (`static/data/text-sources.json`)

**Goal:** every paraphrased editorial fragment (`/science` section body, surface-site `credit` field, fleet `best_known_for`, mission CAPCOM notes) is registered with a source row.

**Row shape:**

```json
{
  "id": "science-orbits-keplers-laws__01",
  "section_id": "orbits/keplers-laws",
  "source": "encyclopedia-britannica",
  "license": "fair-use-citation",
  "url": "https://...",
  "last_verified": "2026-05-08"
}
```

15 entries at v0.6 (small surface — most text is original or carries inline link attribution). Schema in `text-sources.schema.json`. Validated by `validate-data.ts`.

### Pipeline 6 — Source logos (`static/data/source-logos.json`)

**Goal:** display the source name + license summary next to every external source on `/credits` and `/library`. No organisation logos ship (operator 2026-12-07: logos are proprietary).

28 entries at v0.6: nasa, esa, roscosmos, cnsa, jaxa, isro, kari, mbrsc, csa, asi, spx, blueorigin, wikipedia, wikimedia, commons, britannica, planetary-society, airandspacehistory, history-nasa, etc.

Each entry: id, display name, kind, url, license summary, base URL pattern. Used by `LinkCredit.svelte` + `/credits` route.

### Pipeline 7 — Diagram authoring (`scripts/validate-diagrams.ts`)

**Goal:** every diagram referenced from a data file is a hand-authored SVG, committed to source.

- 71 `/science` diagrams at `static/diagrams/science/`.
- ~35 `/fleet` ANATOMY SVGs at `static/diagrams/fleet/` (tiered F.1–F.4 per ADR-053).
- ~10 station schematics (`iss-schematic-*.svg`, `tiangong-schematic-*.svg`).
- Section cover SVGs (`_cover-<tab>.svg` for each `/science` tab).

`validate-diagrams.ts` walks the data tree, collects every `diagram` field, and confirms the file exists + parses as XML. Missing or malformed diagram **fails the build** (per ADR-035).

### Pipeline 8 — Science index (`scripts/build-science-index.ts`)

**Goal:** generate `static/data/science-index.json` — the search index for Cmd-K, the tab tree for navigation, and the `?-chip` vocabulary for cross-route chips.

Walks `i18n-src/en-US/science/<tab>/*.json` for the canonical (en-US) section list, joins with `static/data/science/<tab>/<section>.json` base files for the diagram + LEARN tier metadata, and writes a single manifest. Auto-walks: adding a new section file in any tab makes it appear on `/science` + in search + as a chip target on the next build.

### Pipeline 9 — Porkchop pre-computation (`scripts/precompute-porkchops.ts`)

**Goal:** ship pre-computed Lambert grids for every default destination so `/plan` first-paint never spawns a worker.

9 destinations: Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto, Ceres. Each grid is 112 × 100 cells × `dv_kms` (~50 KB JSON gzipped). Committed to `static/data/porkchop/earth-to-<dest>.json` per ADR-016 + ADR-026 + ADR-028.

The Lambert worker stays in the bundle for any future custom-range computation (user-driven date-range editor); dormant on the default scenarios.

### Pipeline 10 — i18n + translation (`scripts/wave23/`)

> **Source relocated (ADR-079 D2 / #377, 2026-07-07):** the raw per-entity overlay tree moved from `i18n-src/<locale>/` to **`i18n-src/<locale>/`** — it is build-time *source*, never a servable asset (~10,360 files, ~60% of the old `static/` file count, that were flaking GH Pages, #373). `build-i18n-bundles.mjs` reads `i18n-src/` and writes the 14 collapsed runtime bundles into `static/data/i18n/{locale}.json` (still served). Consumers repointed via the `$i18nSrc` alias (`svelte.config.js`). References below to `i18n-src/<locale>/…` describe the *logical* overlay path; the physical source is `i18n-src/`.

Three-stage pipeline per ADR-033 + ADR-054:

1. **catalog.ts** — read every en-US overlay (missions, fleet, science, surface sites, ISS modules, Tiangong modules) and write a flat key → en-US-string map.
2. **maps.ts** — translate each en-US string with argos-translate per target locale; merge with any LLM-spot-fix overrides; write a per-locale key → translated-string map.
3. **apply-translations.ts** — read each base file, replace en-US fields with the locale's translations, write the per-locale overlay.

**sr-Cyrl** is hand-authored (no argos model). The pipeline writes a stub overlay; the curator fills it in.

`scripts/wave23/` is reused identically across mission, fleet, and science content — no per-surface forks.

### Pipeline 11 — Build-time compression (W3)

`vite-plugin-compression2` runs at the tail of `vite build` and emits `.br` (Brotli, quality 11) + `.gz` siblings for every text-ish asset (`.js`, `.mjs`, `.cjs`, `.css`, `.html`, `.json`, `.svg`, `.ico`, `.webmanifest`, `.map`) above 1 KiB threshold. Originals are kept (`deleteOriginalAssets: false`) so clients without compression negotiation still get a valid response. GitHub Pages serves the originals as-is; the docker-stack web container (ADR-063) serves the precompiled siblings via nginx `brotli_static on` + `gzip_static on` — zero CPU cost, a file-existence lookup per request. Live brotli compression is intentionally NOT enabled: an earlier attempt to compress `/data/*.json` on the fly tipped docker-e2e past the 45-min cap (rollback documented in `ops/docker/nginx.conf`).

### Pipeline 12 — Audio narration (`scripts/audio/`)

Operator-triggered, per-episode build pipeline. v0.7 ships en-US only. Inputs are markdown scripts under `content/episodes/<locale>/<episode-id>.md` with YAML frontmatter (`id`, `persona`, `route`, `title`, `duration_target_sec`, optional `text_authorship` / `text_author_model`). Outputs are content-addressed audio + caption + transcript triples under `static/audio/<locale>/<persona>/<id>.<hash8>.{mp3,vtt,txt}`.

Stages:

1. **Provider abstraction** (`scripts/audio/tts/provider.ts`) — `TtsProvider` interface; concrete implementations for Google Cloud TTS (`google.ts`, MP3 default ~64 kbps mono) and ElevenLabs (`elevenlabs.ts`, `mp3_44100_96` explicit), each wrapped in `withRetry` (`retry.ts`) for 3-attempt exponential backoff, honouring `Retry-After` on 429.
2. **Cache** — SHA-256 over `(provider, voiceId, ssml)` → 8-char hash in the filename. Identical input never re-generates; a cached row logs `chars: 0, cost_usd: 0` to the ledger.
3. **Cost ledger** (`scripts/audio/cost-ledger.ts`) — append-only `static/data/audio/cost-ledger.json` with per-provider monthly totals. Atomic writes (tmp + rename). UTC ts contract asserted. Thresholds: $50/mo soft warn, $200/mo hard halt. `npm run audio:check-cost` is the operator + CI gate; wired into `npm run preflight`.
4. **Provenance** (`scripts/audio/provenance.ts`) — upsert by `(episode_id, locale, persona, provider)` into `static/data/audio/audio-provenance.json`. Manifest top-level `generated_at` is quiescent — re-running on unchanged input doesn't churn git diffs.
5. **Cross-check** (`scripts/validate-data.ts` audio gate) — every provenance row's mp3/vtt/txt must exist on disk; every script under `content/episodes/` must have at least one provenance row. Mismatches fail-closed at preflight.

Schema: `static/data/schemas/audio-provenance.schema.json`. Voice ID map: `static/data/audio/voices.json`. Runbook: [docs/guides/audio-pipeline-setup.md](../guides/audio-pipeline-setup.md). See PRD-016 + RFC-019.

### Pipeline 13 — Card image generator (`scripts/cards/generate-card-images.mjs`)

Operator-triggered (`npm run build-cards`). Drives the `/cards/[kind]/[id]` render stage with Playwright (existing dev dep) and screenshots each canonical card's `.card` element at deviceScaleFactor 3 into `static/images/cards/<kind>/<id>.jpg` (1080×1440, JPEG q90 — the full 407-card corpus is ~83 MB in-repo vs ~190 MB as PNG). The JPEGs serve the overlay's *Share card* file and the `/c/` stubs' `og:image`; the corpus renders from **en-US** data (one generated set, the in-app card follows the viewer's locale).

Caching (`static/images/cards/cards-manifest.json`): per-card hash over (entity json + en-US overlay + per-kind hero deps + per-kind template version). Two deliberate design points: **`KIND_VERSION`** replaces content-hashing of `card-spec.ts`/the stage (growing a resolver would otherwise re-render all 407 JPEGs — 74 MB binary churn per slice; bump a kind's version when its rendered output changes), and **`KIND_HERO_DEPS`** folds the per-surface `*-hero-overrides.json` + gallery-count manifests into each kind's hash so a hero override automatically re-renders that kind. `--rehash` migrates the manifest after a hashing-scheme change without rendering. The corpus is raw git blobs (not LFS — Pages/docker deploy workflows don't do LFS checkout): a template restyle rewrites ~83 MB that never delta-compresses, so **batch restyles** rather than iterating them in commits. Serves `build/` itself via `scripts/mobile/serve-build.mjs`, or `BASE_URL=<dev server>` renders against `vite dev`. The stage gates `data-card-ready` on spec resolution + hero **and figure** decode (a screenshot before decode ships a black hero / broken figure).

### Pipeline orchestration (`npm run fetch` + `npm run preflight`)

```
npm run fetch         = fetch-assets
                      → build-image-provenance
                      → build-link-provenance
                      → check-learn-links
                      → validate-data

npm run preflight     = typecheck
                      → lint
                      → test
                      → validate-data
                      → build

npm run build         = i18n:compile
                      → validate-data (fail-closed gate)
                      → vite build
```

The husky pre-push hook runs `preflight`. CI mirrors this chain exactly (per ADR-014 / ADR-015). The build is reproducible from a clean checkout in under 6 minutes locally, ~22 minutes in CI on `ubuntu-latest` single-worker per `playwright.config.ts`.

**Deploy tiers — dev → prod (no staging).** Two environments, and analytics are tagged by tier. The staging tier (GitHub Pages) was retired by the 2026-11 no-staging decision; ADR-070, ADR-071, ADR-082 and ADR-083 describe it as history.

| Tier | Host | Trigger | Workflow | URL |
|---|---|---|---|---|
| **dev** | local | `npm run dev` | — | `http://localhost` |
| **prod** | Hetzner VPS (docker stack, ADR-063) | **manual only** — `gh workflow run "Deploy to prod VPS (orrery)" --ref main` | `deploy-prod.yml` | `https://www.orrerylearn.com` |

Release flow: **merge → `gh workflow run "Deploy to prod VPS (orrery)" --ref main` → validate-prod.** Dispatch the deploy only for a commit whose `ci.yml` and `docker-e2e` runs are green. GitHub Pages serves **only the project docs** (`deploy-docs.yml`, CI-gated: a root forwarder to `https://www.orrerylearn.com/` plus the VitePress build under `/orrery/docs/`); it never hosts the app.

**One smoke suite.** `scripts/validate-prod.mjs` is URL-parameterized (`VALIDATE_URL`), so the same suite validates prod after a deploy and a local preview before one. It runs post-deploy in `deploy-prod.yml`'s `validate` job (full nginx header/CSP assertions) and again from `validate-prod.yml` on the deploy's completion plus a daily schedule. Prod runs are a **detector** (post-deploy, no rollback). The script still carries a `VALIDATE_TIER` knob from the staging era; nothing sets it.

**CI trigger map.** `ci.yml` (typecheck · lint · `test:coverage` · validate-data · build) and CodeQL run on `push`/`pull_request` to `main` (CodeQL's scope is `.github/codeql/codeql-config.yml`: it ignores the paths `scripts/_archive`, `scripts/i18n-tools/maps` and `docs/prototypes`, and excludes the rules `js/file-access-to-http` and `js/http-to-file-access` repo-wide); a green `ci.yml` chains the e2e + publish gates via `workflow_run` (`docker-e2e.yml` — sharded per W7/ADR-066 — and `mobile-e2e.yml`), and a green `ci.yml` also triggers the docs publish (`deploy-docs.yml`, ADR-070). `docker-e2e` also runs on a pull request from a `tech-debt/**` arc branch into `main` (against the PR merged into main) and on pushes to `e2e/**`; pushes to an arc branch no longer run it (2026-11-17: a change used to run the suite on every arc push and again on main), and `gh workflow run docker-e2e.yml --ref <branch>` runs it on demand. Nothing chains from `docker-e2e` to a deploy: prod is a manual dispatch, then `validate-prod.yml` (see "Deploy tiers" above). Orrery merges feature branches straight to local `main` (no PRs), so a long-lived branch otherwise gets **zero Linux `npm ci` runs until it's already merged**. `lock-check.yml` closes that gap: on every push to a non-`main` branch it runs a cold `npm ci --ignore-scripts` on `ubuntu-latest`, surfacing lockfile drift on the branch push instead of post-merge. The drift it guards against: a macOS `npm install` silently strips Linux-only optional peer deps (`@emnapi/*`, pulled transitively by the optional `@rolldown/binding-wasm32-wasi` → `@napi-rs/wasm-runtime`) from `package-lock.json`, which then fails the cold Linux `npm ci` with `Missing @emnapi/... from lock file`. Regenerate the lock on Linux (`docker run --rm -v "$PWD":/app -w /app node:22 npm install --package-lock-only`), never macOS. The file lives on `main` so branches cut from it inherit the guard.

---

## §contracts

Data shapes between components. Locked by schemas under `static/data/schemas/`.

### Mission index entry (from `missions/index.json`)

Language-neutral manifest for the catalog grid (no `name`, `type`, `first`).

```json
{
  "id": "curiosity",
  "agency": "NASA",
  "dest": "MARS",
  "status": "ACTIVE",
  "year": 2011,
  "sector": "gov",
  "color": "#0B3D91"
}
```

### Full mission record (base + overlay)

Base file: `static/data/missions/<dest_lower>/<id>.json`. Overlay: `i18n-src/<locale>/missions/<dest>/<id>.json`. Shapes locked by `mission.schema.json`.

```json
{
  "id": "curiosity",
  "agency": "NASA", "agency_full": "...", "sector": "gov", "dest": "MARS",
  "color": "#0B3D91", "year": 2011, "status": "ACTIVE",
  "departure_date": "2011-11-26", "arrival_date": "2012-08-06", "transit_days": 254,
  "vehicle": "Atlas V 541", "payload": "...", "delta_v": "~6.1 km/s",
  "data_quality": "good", "credit": "© NASA / JPL-Caltech — ...",
  "links": [{ "l": "...", "u": "https://...", "t": "intro|core|deep" }],
  "flight_data_quality": "measured",
  "flight": {
    "launch": {}, "cruise": {}, "arrival": {}, "totals": {},
    "events": [],
    "cislunar_profile": {
      "parking_orbit": { "alt_km": 185, "incl_deg": 32.5 },
      "tli": { "dv_kms": 3.1, "epoch_met_days": 0.12 },
      "translunar_type": "direct",
      "lunar_arrival": { "approach_km": 110, "loi_dv_kms": 0.85, "lunar_orbit_alt_km": 100 },
      "tei": { "epoch_met_days": 8.5 }
    }
  },
  "fleet_refs": [
    { "id": "atlas-v-541", "role": "launcher" },
    { "id": "curiosity-rover", "role": "spacecraft" }
  ]
}
```

`flight.cislunar_profile` is **optional**, present only on Moon-destination missions; consumed by the second `/fly` camera per ADR-058. `fleet_refs[]` is the **forward pointer** for the bidirectional fleet contract (ADR-052) and must be matched by a reverse `linked_missions[]` entry on the corresponding fleet entry.

### Fleet entry (from `static/data/fleet/<category>/<id>.json`)

Locked by `fleet-entry.schema.json`. Language-neutral; editorial fields merge from `i18n-src/<locale>/fleet/<category>/<id>.json` per ADR-054.

```json
{
  "id": "saturn-v",
  "name": "Saturn V",
  "category": "launcher",
  "agency": "NASA", "country": "USA", "manufacturer": "Boeing / North American / Douglas",
  "first_flight": "1967-11-09", "last_flight": "1973-05-14",
  "status": "RETIRED", "era": "1969-1981", "epoch": "lunar-era",
  "specs": { "height_m": 110.6, "payload_lEO_kg": 140000, "stages": 3 },
  "linked_missions": ["apollo11", "apollo12", "apollo13", ...],
  "linked_sites": [{ "type": "moon", "site_id": "apollo11" }, ...],
  "flights": [
    {
      "mission_id": "apollo11", "flight_designation": "AS-506",
      "patch_path": "/images/missions/apollo11-patch.png",
      "crew": [{ "name": "Neil Armstrong", "role": "Commander", "portrait_path": "..." }]
    }
  ],
  "explorer_route": "/iss",
  "credit": "© NASA — ...",
  "links": [{ "l": "...", "u": "https://...", "t": "intro|core|deep" }]
}
```

`linked_missions[]` + `linked_sites[]` are the **reverse pointers** matched against the forward `fleet_refs[]` on every mission and surface-site. Symmetric-link drift fails the build per ADR-052.

### Surface site (Moon / Mars)

Schemas: `surface-site.schema.json`, `surface-site-overlay.schema.json`. Used by `static/data/moon-sites.json` + `static/data/mars-sites.json`.

```json
{
  "id": "apollo11",
  "kind": "surface",
  "agency": "NASA", "nation": "USA", "year": 1969,
  "landing_date": "1969-07-20",
  "lat": 0.674, "lon": 23.473,
  "crewed": true,
  "status": "FLOWN",
  "surface_status": "completed",
  "surface_duration_days": 0.92, "samples_kg": 21.55,
  "credit": "© NASA — ...",
  "links": [{ "l": "...", "u": "https://...", "t": "intro" }],
  "fleet_refs": [{ "id": "apollo-lm", "role": "spacecraft" }, { "id": "a7l", "role": "surface-suit" }]
}
```

### Science section (encyclopedia)

Schemas: `science-section.schema.json`, `science-section-overlay.schema.json`, `science-tab-intro.schema.json`, `science-landing.schema.json`. The base file holds only the section id + tab + diagram path + linked LEARN tier; the overlay carries `title`, `subtitle`, `body_paragraphs[]`, optional `formula_latex`, optional `chip_label`, optional photo embed metadata. Per ADR-034, formulas are server-rendered KaTeX at build.

### Provenance manifests

Locked by `image-provenance.schema.json`, `link-provenance.schema.json`, `text-sources.schema.json`, `source-logos.schema.json`, `license-waivers.schema.json`. Each row: source, license, attribution, last-verified, optional waiver-reason. See ADR-047, ADR-051.

### CardSpec (collectible cards, #547)

`src/lib/cards/card-spec.ts` — the single shape every card template renders and every resolver produces:

```ts
{ collection, number, title, kicker, story, stats: [{label, value}] /* ≤6 */,
  fact?, factLabel?, heroUrl?, figureUrl?, figureCaption?, creditLine, slug,
  imagePath? /* generated JPEG */, shareHref? /* /c/<kind>/<id> stub */ }
```

Invariants: one canonical card per real thing (alias helpers `fleetAliasesMission` / `siteAliasMissionId` / `earthObjectCardAlias` decide ownership identically for panels, generator and stubs); hero = the entity's override-blessed `gallery[0]`, never derived; chrome strings are paraglide keys; values keep the mono en-US register (dates, units, status enums). Kinds: `mission · fleet · moon-site · mars-site · planet · moon · small-body`.

### Lambert worker message protocol

Locked by ADR-022 (closes RFC-003); generalised over destination by ADR-026 (closes RFC-007); outer-system destinations added by ADR-028. Every message carries a monotonic `id` for implicit cancellation.

**Main → Worker (request):**
```json
{ "id": 1, "depRange": [0, 1460], "arrRange": [80, 520], "steps": [112, 100], "destinationId": "mars" }
```

`destinationId` optional (defaults to `"mars"`). Valid: `mercury | venus | mars | jupiter | saturn | uranus | neptune | pluto | ceres`.

**Worker → Main (progress, every 10 rows):**
```json
{ "id": 1, "progress": 0.42 }
```

**Worker → Main (final result):**
```json
{ "id": 1, "grid": [[dv, ...], ...], "depDays": [...], "arrDays": [...] }
```

Failed cells: sentinel `28` km/s — clamps into the deepest red of the colour scale.

Note: the worker is dormant for the 9 default destinations because their grids are pre-computed at build time and committed to `static/data/porkchop/earth-to-<id>.json` per ADR-016 + ADR-026 + ADR-028.

### Orbital constants

```js
MU_SUN       = 4 * Math.PI * Math.PI   // AU³/yr²  — IAU
AU_TO_KM     = 149597870.7             // km/AU    — IAU 2012
AU_TO_LMIN   = 8.317                   // light-minutes/AU
AUPYR_TO_KMS = 4.7404                  // km/s per AU/yr
```

### Test readiness contract

Per ADR-056. Every canvas route exposes:

- `window.__pickAt(x: number, y: number): string | null` — synthetic pick at viewport coordinates; returns the picked entity id or null.
- `data-route-ready="true"` on a known element when first paint completes.
- `data-loading="<state>"` for long-running operations (porkchop fetch, fleet-gallery hydration, etc.).

Playwright synchronises on these instead of arbitrary sleeps.

---

## §constraints

Non-negotiables. Cannot be changed without a new ADR that explicitly supersedes the constraint.

- **Browser-only.** No server-side logic. No backend. No API server. The host (the self-hosted VPS behind nginx; any static host in principle, per ADR-014) serves static files only. The application must work as `http://localhost` and from any static host.

- **No user data, with three narrow carve-outs.** No accounts. No login. No `sessionStorage`. **Three permitted cookies, each ADR-gated:** `orrery_locale` (ADR-057, explicit locale-override only), `orrery_tour` (ADR-075, Curator Tour resume `{ep, pos, idx, cmp}` only), and `orrery_analytics_optout` (ADR-092, written only when the visitor switches analytics off on `/privacy`). A small number of `localStorage` keys also exist for device-local rendering preferences (quality tier, debug mode, offline downloads) — narrower than the cookie carve-outs but not zero, so do not repeat "no localStorage" as an absolute. Auto-detected locale, Science Lens, mission filters, install counter, per-episode heard-state, and every other piece of state stay runtime-only. Each future cookie request needs its own ADR.

- **Three.js 0.185.1.** Pinned, local bundle (upgraded from r128 in #203 — ADR-001 amended). Lighting is physically-correct by default post-r155; the legacy r128 look is restored where it mattered via `× Math.PI` light-intensity scaling (`surface-lights.ts`, the /iss / /tiangong / `fly` cislunar scenes). Production bundles locally.

- **AU units in 3D scenes.** All 3D coordinates in the `/explore` heliocentric scene are in astronomical units. Earth orbit = 1.0 AU. Sun sphere radius = 0.06 AU. Do not mix pixel-scale coordinates into 3D scenes. Per-scene local scales (km in `/earth`, world-units in `/moon`/`/mars`) are documented per route.

- **Keplerian two-body mechanics only.** No n-body simulation. No perturbations. Simplifications are documented; they do not produce wrong intuitions.

- **No npm dependencies without ADR.** Every npm package added to `package.json` requires an ADR justifying it. The dependency list must remain minimal.

- **No hidden business logic in the data client.** Parsed JSON is returned as fetched, except for **documented** shallow merges (locale overlays per ADR-017 / ADR-054). Filtering, sorting, physics live at call sites. The client is not an ORM.

- **No runtime third-party URLs.** All external assets (fonts, textures, mission imagery, fleet imagery, crew portraits) are resolved at build time. The production bundle fetches nothing from external URLs at runtime. See ADR-016, ADR-046.

- **Mobile-first.** All UI components designed at mobile size first. Base CSS targets viewports below 768px. Desktop is a progressive enhancement. See ADR-018.

- **i18n from the start.** No hardcoded UI strings in component files. All user-facing text goes through Paraglide-js. Content strings live in locale overlay files, never in base data files. See ADR-017, ADR-031, ADR-054.

- **TypeScript strict mode.** `strict: true` in `tsconfig.json`. No `any` types without explicit justification. See ADR-011.

- **Provenance is fail-closed.** Every image referenced from a data file must have a row in `image-provenance.json` with a valid license; every outbound LEARN link must resolve in `link-provenance.json`; every paraphrased text fragment must register in `text-sources.json`. Missing rows fail the build. See ADR-047, ADR-051.

- **A flown vehicle's hero is a photograph, and a concept says so.** Imagery sources prefer the operating agency's archive first, then Wikimedia Commons under free licence. The blessed hero of a flown vehicle must not be an artist's concept, illustration or computer graphic unless its `status` is `PLANNED` or the slot has an `artistic_impressions` waiver; any gallery slot that is one says so in both its provenance title and its alt text (`not_concept` lists the false positives). `scripts/validate-image-depiction.ts` (a `validate-data` task) enforces both; today's concept heroes are frozen in `static/data/hero-concept-baseline.json`, kept as they are by the operator (plan row L47, 2026-11-14). See ADR-046, ADR-053.

- **Diagram sources committed.** Every science / fleet SVG diagram is hand-authored and the SVG file *is* the source. No AI generation. `validate-diagrams.ts` is fail-closed: missing SVG breaks the build. See ADR-035, ADR-053.

- **Asset size cap: 8 MiB per file.** Enforced by `validate-data.ts`; CI guard tracks aggregate trend.

- **Bidirectional cross-references symmetric.** Every `fleet_refs[]` forward pointer (on missions, sites, earth-objects) must be matched by a reverse `linked_missions[]` / `linked_sites[]` entry on the corresponding fleet entry. Asymmetry fails the build. See ADR-052.

- **Deterministic e2e readiness.** Every interactive screen exposes `data-*` ready attributes; canvas routes expose `window.__pickAt`. No `sleep(N)`-style synchronisation in Playwright tests. See ADR-056.

---

## §mobile — Mobile wrapper (Capacitor · v0.8)

Locked by **ADR-078** (iOS-first + stream-heavy bundle) + **ADR-079** (assetUrl origin spine). Contributor runbook: **[docs/guides/mobile-build-and-deploy.md](../guides/mobile-build-and-deploy.md)**. Integration spec: **[RFC-018](../rfc/RFC-018.md)** (read the v0.5 correction notes — several original sections drifted from shipped code).

**Shape.** Capacitor 8.4.1 wraps the SvelteKit static `build/` in a WKWebView (iOS 15+) / Chromium WebView (Android, JDK 21). No native UI; the web app is the product. `ios/` + `android/` are committed. CI never builds the binaries (no Xcode/Android SDK in runners) — mobile builds are local.

**Stream-heavy bundle (ADR-078 D2).** The naive build is ~1.8 GB (far over the iOS 200 MB OTA cap). `npm run build:mobile` = `MOBILE=1 build` → `prune-streamed-assets.mjs` (strips `build/images`, `build/audio`, `build/credit-thumbs`, the `/diagrams` width rungs, `sitemap.xml`, the `/c/*` card share stubs, the 13 non-default locale HTML trees + bundles + raw i18n, dead `.br/.gz`, and the 4K LOD textures gated off under `__MOBILE__`) → `downscale-diagrams.mjs` (science diagrams to 1000 px in place) → `stamp-splash-version.mjs` → `check-mobile-size-budget.mjs` (fails the build over **77 MB**). Result: **~71 MB on-device** (2026-10-17). Pruned buckets stream from `www.orrerylearn.com` (the default `STREAM_ORIGIN`) at runtime via `assetUrl()`, SW-cached on first view; on-device `srcsetFor` skips `/diagrams` so no pruned rung is chosen. `tests/e2e/mobile/streaming.spec.ts` gates the contract. Cost: galleries + audio need one online view (PRD-015 M5 relaxed).

**assetUrl origin spine (ADR-079 D1).** `src/lib/asset-url.ts` is the single seam that resolves streamed-bucket URLs to the CDN origin under the `__MOBILE__` Vite define (`MOBILE=1`) and to `base` in every browser build (byte-identical off-device):
- `assetOrigin` — images/audio origin.
- `assetUrl(path)` / `streamedUrl(url)` — the latter for load points that build `/images//audio/` URLs without going through `assetOrigin` (surface/hotspot textures, panorama skyboxes).
- `localeBundleOrigin(locale)` — en-US stays on-device (offline default), others stream.
Threaded through ~9 chokepoints (`pickHero`, `data.ts` gallery builders + `loadI18nBundle`, `spacecraft-diagrams`, `image-vision` `pickVariant` → hotspots, `SurfaceScene`/`SurfaceFlatPatch`, `hotspot-surface-patch`, `audio-registry`). **Any new `/images//audio/` consumer must route through it** or it 404s on mobile.

**iOS safe-area — native shim (RFC-018 §11.4 corrected).** Capacitor's WKWebView returns `env(safe-area-inset-*)` = **0**. `SafeAreaViewController` (`ios/App/App/AppDelegate.swift`, wired via `Main.storyboard`) reads native `view.safeAreaInsets` and injects them as CSS vars; CSS reads `var(--safe-area-inset-top, env(...))`. `--nav-height` (tokens.css) folds the top inset in so the nav + `calc(var(--nav-height)+N)` canvas controls move together. The same shim forces `scrollView.isScrollEnabled = true` (the config flag wasn't reliably applied).

**WebGL context-loss recovery (S8, #195).** WKWebView drops the WebGL context on background. `src/lib/native/webgl-recovery.ts` (in `+layout`) detects a lost context (`webglcontextlost`/`restored` + `@capacitor/app` `appStateChange`) and **reloads the route** — reliable, no blank scene. Per-scene `reinit()` (RFC-018 §11.2) deferred pending real-device verification.

**Plugins:** `@capacitor/{app,browser,share,haptics,splash-screen}` + `@capacitor-community/safe-area` (Android edge-to-edge). Deep links `orrery://<route>` (`src/lib/native/deep-links.ts` + Info.plist/Manifest). Share → native sheet / `navigator.share` / copy-link, on a public URL (`src/lib/share.ts`). External links → in-app Safari via `@capacitor/browser` (`src/lib/external-link.ts`, routed from the `+layout` click delegation). Android hardware/gesture back (S7, #194) → `src/lib/native/back-gesture.ts` (`@capacitor/app` `backButton` → `window.history.back()` while WebView history remains, else `App.exitApp()`; iOS/web no-op), per RFC-018 §10.3.

**Icons/splash:** `@capacitor/assets` generates from `assets/icon.png` (1024, from `static/favicon.svg`) + `assets/splash.png` (2732, Higgsfield-reimagined orrery + wordmark).

## §sensory — Sensory layer (sound · vibration · tilt · v0.8)

PRD-017 / RFC-020 (#147), **replanned 2026-07-11** ("good simple" reframe — see `docs/reference/sensory-cue-vocabulary.md`). Cross-platform: desktop gets sound; mobile adds vibration + tilt. All modules under `src/lib/sensory/`. Opt-in — master defaults OFF, in-memory only (ADR-057, resets on reload).

**State + shell.** `state.svelte.ts` — `sensory` rune singleton: master `on`, per-channel `*Wanted` flags, `active(ch)` = master ∧ wanted ∧ capable. `capabilities.ts` (pure, unit-tested per RFC-020 §7.3): desktop → Sound only; iOS-web hides Vibration (no API); reduced-motion hides Vibration + Tilt. UI: one nav `sensory-toggle` opens `SensorySheet.svelte` (dropdown desktop / bottom-sheet mobile) with the master + capability-gated Sound/Vibration/Tilt switches; first-time hint toast in `Nav.svelte`.

**Event cues (Phase 2).** `audio-engine.ts` — one lazy `AudioContext` + master gain; ducks under PRD-016 narration via `audio-bus.ts`; suspends on background. `haptics.ts` — Capacitor Haptics / `navigator.vibrate` / no-op. `feedback.ts` — `cue(kind)` fires a tone **+** haptic together (I-B), each gated by `active()`. Vocabulary: **`select`** is wired app-wide at user-click selection seams (explore bodies, surface sites/objects, earth/mars regime, missions/fleet/iss/tiangong, fly event-jump); `confirm`/`threshold`/`warning` are defined but unwired (no natural triggers in the current cinematic app — see the wip doc).

**Gyroscope (Phase 3).** `device-orientation.ts` — one service, G-C home calibration, low-pass + dead-zone, T-B touch-pause (re-homes 200ms after drag), iOS permission on the toggle tap. `+layout` starts/stops it on `active('gyro')`. Injected per-frame into all 7 scenes: 5 spherical-orbit (`explore`, `fly` helio+cislunar, `SurfaceScene` earth/moon/mars) nudge `camT`/`camP`; 2 OrbitControls (`iss`/`tiangong`) via `gyro-orbit.ts` (three@0.128 keeps `rotateLeft` private, so we orbit the camera manually). Recalibrate-gesture (#173) is redundant here — the service auto-re-homes after every drag.

**Hero sonification (Phase 4).** Two continuous voices on the shared bus (duck automatically): `sonify/kepler-chord.ts` (/explore — a soft pentatonic bed tuned by orbital order, consonant-by-design to dodge the phone-speaker-mud risk) and `sonify/fly-velocity.ts` (/fly — one voice whose pitch tracks live heliocentric km/s). The other 9 per-route sonifications from the original PRD are **dropped**. `audioEngine.muted` is the screen-reader mute hook (M10; auto-detection deferred — opt-in + ducking mitigate).

## §immersive — Immersive Mode (WebXR AR · ARKit · Exhibit · sky-pointing · real-now · v0.8)

PRD-019 / RFC-021 (#150). Two "step into it" modes share the epic: **AR** (place the scene on a real surface) and **Exhibit** (unattended kiosk loop). The AR runtime under `src/lib/ar/` is **excluded from coverage** (device-only — verified on hardware, same policy as `scripts/hotspots/`); the provider-selection seam `src/lib/ar.ts` and `src/lib/exhibit.svelte.ts` are ordinary covered code. Depends on the r128 → 0.185.1 Three.js upgrade (RFC-021 §5 / #203).

**Backend abstraction (RFC-021 §3).** `src/lib/ar.ts` — one `ArBackend` interface (lifecycle · `getCameraPose` · `hitTest` · anchors · events), two implementations chosen by a pure `classifyArPlatform(env)`: iPhone-wrapped → ARKit (`ar/arkit-capacitor.ts`, the `@orrery/ar-bridge` Capacitor plugin); Android wrapped-or-web-with-WebXR → WebXR (`ar/webxr.ts`); everything else (desktop, iOS Safari, non-ARCore Android) → unsupported. `getArBackend()` lazily imports the chosen chunk so neither weighs on the flat bundle — same "abstract over provider, implement once per platform" template as PRD-016 TtsProvider / PRD-018 VisionProvider.

**Capability gate (#213).** `isArSessionSupported()` is the REAL gate, not API-presence: `navigator.xr.isSessionSupported('immersive-ar')` (analogous to a WebGL probe; ARKit-wrapped is assumed supported). `EnterArButton.svelte` resolves `arAvailability()` on mount → **enabled** ("View in AR" on /explore, /earth, /moon, /mars, /iss, /tiangong — wired to `launchArScene`), **ios-fallback** (greyed App-Store link on iOS Safari — the URL is a placeholder pending store-ship #217), or **hidden** (desktop/unsupported; the flat scene is the graceful fallback).

**WebXR backend (RFC-021 §3).** `ar/webxr.ts` runs its own `XRSession` rAF loop caching the latest viewer pose + hit-test so the scene builder reads them synchronously each frame. Per-tap precision via transient-input hit-test (`generic-touchscreen` profile) with a viewer-space centre-aim fallback; real `frame.createAnchor()` anchors (queued from the DOM tap, drained on a live frame, synthetic-id fallback where unsupported). The ARKit plugin (`ios/App/App/Plugins/ar-bridge/*.swift`) needs Xcode → never built in CI, verified on-device.

**Scene + sensory wiring (RFC-021 §1, §6-8).** `ar/ar-scene.ts` splits `buildArSceneContent(type)` (pure tabletop Three.js Group — unit-tested) from `createArScene(...)` (session + tap-to-place + render loop). On placement three senses confirm (NE-B): `arHaptic('anchor-placed')`, a real anchor, per-body HRTF **spatial voices** (`ar-audio.ts` reuses the §sensory audio-engine, pans by world position, `updateArListener` follows the device each frame, `initHeadphoneDetection` toggles HRTF↔equalpower), and the Guide **narration** 2 s later (`ar-narrator.ts` → `launch-ar` drives the app's real audio player, which ducks the voices via `audio-bus`); `arHaptic('narrator-end')` on `ended`.

**Exhibit Mode (RFC-021 §9).** `src/lib/exhibit.svelte.ts` — `?mode=exhibit` (or the in-app Kiosk button) flips any flat route into an unattended chrome-less looping kiosk: an `exhibit-mode` body class hides chrome, `AudioOverlay` runs the Curator Full Tour on a loop with per-route auto-nav, a real QR (`qrcode` dep, dynamic-imported, `?qr=<base64>` override) hands off to the live scene, Escape / hidden-corner exits. In-memory only (ADR-057; reload → off).

### AR-astronomy modes (#393 / #402–#408, July 2026)

Beyond the tabletop scene, AR gained **real-sky + real-time** modes powered by two new **pure, unit-tested** engines (these ARE counted toward the coverage gate, unlike the device-only `ar/` runtime):

- **`src/lib/astronomy/`** — real-time Sun/Moon/planet positions. JPL approximate Keplerian elements (1800–2050, `planets.ts`), a compact lunar perturbation model (`moon.ts` — the Moon had no ephemeris before), obliquity/GMST/LST (`time.ts`), and the geocentric-ecliptic → RA/Dec → **altitude/azimuth** pipeline with topocentric parallax (`horizontal.ts`). `skyPosition(body,date,lat,lon)` + `skyDirectionENU`. Validated against Meeus (Venus alt/az <0.5°).
- **`src/lib/satellite/`** — TLE parse (`tle.ts`) + Keplerian **J2-secular** propagation (`propagate.ts`, *not* full SGP4 — good for LEO over hours/days from a fresh element set) → geocentric ECI; full topocentric look-angles (`look-angles.ts`) + `nextPass()` visible-pass predictor. `tle-source.ts` reads **current** ISS/Tiangong TLEs from the served `/data` overlay (`static/data/station-tles.json`, refreshed server-side per ADR-091), memoised for the session, with the build-baked `stations.ts` bundle as fallback. It does **not** fetch Celestrak at runtime and does not use `localStorage` — that was the pre-ADR-091 design.
- **`src/lib/geolocation.ts`** — observer lat/lon via `navigator.geolocation` in the WKWebView (no extra Capacitor plugin; Info.plist `NSLocationWhenInUseUsageDescription`), timezone fallback, then `[0,0]`. On-device only; never transmitted.

Modes (entered via `EnterArButton`/`EnterSkyButton` on the relevant routes — `EnterSkyButton` on /explore + /earth + /moon + /mars via SurfaceScene; hidden on /iss, /tiangong, desktop):
- **Sky-pointing (#393)** — `ar/sky-scene.ts` is substrate-agnostic: it marks each body at its true ENU alt/az direction and delegates the camera pose + ENU→world mapping to a **`SkyView`** (`ar/sky-view.ts`). Three substrates give **cross-platform parity**: **(a)** ARKit — `worldAlignment = .gravityAndHeading` (true north + gravity, via `startSession({headingAligned})`), ENU maps straight through; **(b)** WebXR (Android/ARCore) — `local` space isn't heading-aligned, so the device **compass** (`DeviceOrientation`) corrects the azimuth each frame (`sky-orientation.ts` `skyYawOffset`); **(c)** the non-XR **magic window** (`createCameraSkyView`) — rear-camera `<video>` backdrop + `DeviceOrientation` driving the camera directly (`deviceQuaternion`), for any mobile with a magnetometer + gyro (no ARCore; also iOS Safari). Reticles for Sun/Moon/planets **+ the ISS/Tiangong** with a "next visible pass" banner (#405). `skyAvailability(xrSupported, magicWindow)` enables `SKY` wherever either substrate exists; `pickSkyView` chooses XR-first, magic-window fallback; hidden on desktop.
- **Night-sky content layers (RFC-041 / #487–#488, Aug 2026)** — one sky, everything on it. On top of the Sun/Moon/planet/station reticles, `ar/sky-scene.ts` overlays **constellation figures + names**, **bright named stars**, **deep-sky objects** (nebulae/galaxies/clusters), a **horizon ring** with **sunrise/sunset markers**, and a **hide-below-horizon** default — all through the *same* equatorial-XYZ → `equatorialToHorizontal` → `skyDirectionENU` pipeline the planets use (pure math + loaders in `ar/celestial-sky.ts`, unit-tested; the celestial data is the existing `static/data/universe/*`). HUD layer toggles (Planets · Stars · Figures · Nebulae · Rise/set · Stations · All-names · Below-horizon) live in `launch-ar.ts`; everything on by default. **Editorial redesign (advisor-led):** box-free tracked shadow-halo labels in tiers, a label budget + screen-space declutter (priority + overlap + edge-fit), hard-core stars w/ diffraction spikes, shaped ice-blue deep-sky glows, a glass HUD strip. **Planets are baked from the shipped `static/textures/2k_*.jpg` maps** (`ar/planet-bake.ts`): each body rendered once as a real 3D sphere lit along its true Sun direction into a `WebGLRenderTarget` → sprite map (real albedo, Jupiter's belts + Red Spot, **Saturn's rings**, correct **Mercury/Venus/Moon phases**, granulated Sun; procedural canvas markers are the pre-bake fallback). Marker **size tracks apparent angular diameter** (log-compressed from live `distanceAu`), **brightness → a per-body aura**, phase → real Sun geometry (one quantity per channel). Stations render as **line-art spacecraft glyphs** (ISS truss + wings, Tiangong T + panels). Desktop-verified via the `/dev/sky-preview` harness (a mock `SkyView` at a fixed location/heading); on-device is the smoke test. Same coverage policy as the rest of `ar/` (excluded — WebGL/render-targets can't run in jsdom; the pure `celestial-sky.ts` keeps its `*.test.ts`).
- **Real-now Earth (#402) / Explore (#403)** — `ar/real-now.ts`. The AR Earth is lit by the **real current Sun** (live day/night terminator, sub-solar + your-location pins) with the stations **orbiting it at their true positions** (#406); /explore planets snap to their **true current heliocentric positions**.
- **Tabletop stations (#407) + assembly replay (#408)** — `ar/ar-scene.ts` `iss`/`tiangong`/`mir`/`skylab` reuse the flat routes' procedural `buildIssPage`/`buildTiangongPage`/`buildMirPage`/`buildSkylabPage` (loaded on demand, `ar/ar-station-model.ts`), fit to the tabletop. On placement the station **replays its own assembly** once — `ar/ar-assembly.ts` reuses the routes' `applyAssembly`/`buildPiecewiseMapping`/`captureHomes` primitives + the shared launch-epoch data (`ISS_DOCK_EVENTS`/`ISS_TRUSS_PHASES`/`TIANGONG_DOCK_EVENTS` + the overlay-free `get*ModulesBase`/`get*VisitorsBase` loaders) to fly each module in on its real launch timeline (empty stage → fully built over ~9 s), so the AR replay and the flat scrubbable timeline stay in lockstep.

**Caveats (honest limits).** Station TLEs live in the served /data overlay `static/data/station-tles.json`, refreshed from Celestrak by the single server-side fetcher `scripts/fetch-station-tles.mjs` — daily on main (`refresh-station-tles.yml`, bot-commit) and every 6h on the prod VPS (`ops/refresh-prod-data.sh`, live overlay, no redeploy), the same pipeline launches use (#404 · H4c #464). The app resolves the fresh served copy at runtime via `resolveStationTle`/`resolveStationTleBlock` (tle-source.ts) — **no browser→Celestrak egress** — and falls back to the build-baked import (`stations.ts`) when offline; the MCP image carries the baked copy. Propagation is J2-secular, not SGP4, and iss-pass discloses `epochAgeDays` vs `staleAfterDays` (H5) so a lagging container is honest about its age rather than silently wrong. Sky-pointing works cross-platform (ARKit heading-aligned, WebXR + compass correction, or the magic window), but the compass sign/offset conventions vary by OS/browser and can't be verified in jsdom — `sky-orientation.ts` exposes `AZIMUTH_CALIBRATION_RAD` as the single knob to nudge if a real device reads the sky rotated/mirrored. The magic window depends on a device magnetometer (uncalibrated compasses drift). **Platform parity:** the Android manifest carries `CAMERA` (#214) + `ACCESS_COARSE_LOCATION` (mirrors iOS `NSCameraUsageDescription` + `NSLocationWhenInUseUsageDescription`); gyro/compass needs no manifest entry on either OS (JS permission APIs — iOS prompts via `DeviceOrientationEvent.requestPermission`).

**Scope note.** RFC-021 §2 (decision S-E) deferred `/iss` + `/tiangong` station AR to v2; it was brought into v1 (#407) because reusing the existing procedural proxy models made it cheap. RFC-021/PRD-019 predate the AR-astronomy modes above — treat this §immersive entry as authoritative for them.

## §stack

Locked technical choices. Each entry points to its ADR.

| Concern | Choice | ADR |
|---|---|---|
| Language | TypeScript, strict mode | ADR-011 |
| Framework | SvelteKit | ADR-012 |
| Bundler | Vite (via SvelteKit) | ADR-012 |
| Routing | History API via SvelteKit router | ADR-013 |
| 3D rendering | Three.js 0.185.1, local bundle | ADR-001 (amended #203) |
| Math rendering | KaTeX, server-rendered at build | ADR-034 |
| Service worker / PWA | @vite-pwa/sveltekit | ADR-029 |
| Mobile wrapper (iOS + Android) | Capacitor 8 · stream-heavy bundle · assetUrl origin spine · native safe-area shim | ADR-078, ADR-079 (see §mobile) |
| Immersive Mode (AR + Exhibit) | `ArBackend` abstraction · WebXR (Android) + ARKit Capacitor (iPhone) · capability-gated · Exhibit kiosk loop · AR-astronomy modes (sky-pointing / real-now / station) on the `$lib/astronomy` + `$lib/satellite` engines + `$lib/geolocation` | PRD-019 / RFC-021 (see §immersive) |
| Documentation site | VitePress + vitepress-sidebar at `/docs/` | ADR-021 |
| CI + deploy | GitHub Actions; the app deploys to the VPS (`orrerylearn.com`, no staging tier); GitHub Pages serves only the docs; see "Deploy tiers" in §pipelines | ADR-014, ADR-082 |
| Unit / integration tests | Vitest (+ jsdom + canvas polyfill) | ADR-015 |
| End-to-end tests | Playwright (Chromium, single-worker CI) | ADR-015, ADR-056 |
| External assets | Resolved at build time via GH Actions | ADR-016 |
| Build-time compression | vite-plugin-compression2 (.br + .gz siblings); nginx brotli_static + gzip_static | W3 / ADR-063 |
| Imagery sourcing | Agency-first (NASA / Roscosmos / CNSA / JAXA / ESA / ISRO archives) then Wikimedia Commons | ADR-046 |
| Provenance manifests | image-provenance + link-provenance + text-sources + source-logos + license-waivers | ADR-047, ADR-051 |
| Outbound LEARN-link policy | Per-link source + language + last-verified; locale fallback chain | ADR-051 |
| i18n UI strings | Paraglide-js compiled message catalogue | ADR-017 |
| i18n content | Locale overlay files (shallow-merge over base data) | ADR-017, ADR-054 |
| Translation pipeline | LLM-first-pass + argos-translate offline-NMT batch fallback; sr-Cyrl manual | ADR-033, ADR-043, ADR-054 |
| Font + script strategy | Wave 1 (Latin+Cyrillic), Wave 2 (CJK), RTL Arabic | ADR-032, ADR-043, ADR-044, ADR-045 |
| Design approach | Mobile-first, bottom sheet panels | ADR-018 |
| Accessibility | Tier-1 contract: reduced-motion, focus mgmt, role=tablist, canvas aria-labels | ADR-025 |
| Locale persistence | `orrery_locale` cookie (narrow exception #1 to "no client storage") | ADR-057 |
| Curator Tour resume | `orrery_tour` cookie (narrow exception #2 to "no client storage"; `{ep, pos, idx, cmp}` only) | ADR-075 |
| Data validation | ajv JSON schema + symmetric cross-reference checks on every build | ADR-019, ADR-052 |
| Mission data format | Static JSON under `static/data/` (served as `/data/...`) | ADR-006 |
| Lambert solver | Web Worker with id-based cancellation + 9-destination protocol | ADR-008, ADR-022, ADR-026, ADR-028 |
| Porkchop grids | Pre-computed at build time per ADR-016; 9 destinations | ADR-026, ADR-028 |
| Default `/fly` scenario | ORRERY-1 free-return Mars flyby | ADR-009 |
| Transfer arcs | Keplerian half-ellipses (heliocentric); cislunar profile for Moon missions | ADR-010, ADR-058 |
| `/fly` math validation | Pure-function isolation + per-mission validation harness | ADR-030 |
| Science encyclopedia structure | base + locale overlay sections; auto-walked tab tree | RFC-011 closed by ADR-034/035/036 |
| Diagram authoring | Hand-drawn SVG; sources committed; AI generation forbidden | ADR-035 |
| ?-chip cross-screen learn pattern | Hover tooltip desktop, click navigates `/science` | ADR-036 |
| Science Lens + multi-layer state | Attribute-on-`<html>` + MutationObserver subscription | ADR-055 |
| Surface map / sites | Per-body 2D projection: Mars equirectangular, Moon orthographic dual-disc | ADR-038 |
| Surface site cross-link | Bidirectional `fleet_refs` ↔ `linked_sites` | ADR-039, ADR-052 |
| ISS Explorer | Diagrammatic model + asset pipeline + module pickability (`userData.moduleId`) + low-end fallback | ADR-040, ADR-041, ADR-042 |
| Tiangong Explorer | Same pattern as ISS — proxy model, pickability, fallback | ADR-048, ADR-049, ADR-050 |
| Fleet schema | Per-category folders + generated index + bidirectional cross-refs | ADR-052 |
| Fleet imagery | Agency-first; hand-authored ANATOMY SVG; mission patches + crew portraits | ADR-053 |
| Fleet i18n | entries × 14 locales × overlay merge | ADR-054 |
| `/fly` cislunar view | Earth-centered second camera; per-mission `flight.cislunar_profile` | ADR-058 |
| Client error tracking | Sentry SDK (`@sentry/sveltekit`) → **self-hosted GlitchTip** (`telemetry.orrerylearn.com`); errors only, PII-scrubbed; env-ladder dev/prod, fork-silent by construction; prod source maps are hidden, shipped as a run artifact and uploaded by the homelab mini, never served (#595) | ADR-067, ADR-082 |
| Usage analytics | **Self-hosted Umami** (`analytics.orrerylearn.com`), cookieless, PII-free, env-var-gated; same dev/prod ladder | ADR-081, ADR-082 |
| Physics kernel | `src/lib/physics/` subtree, pure; ESLint deny-by-default import gate (only `$types/*`, `$data/*`, `$lib/physics/*`), no DOM / dynamic import; `systems/` controller layer | RFC-037 §3, ADR-030, ADR-087 |
| Formula registry + figures | `FormulaDef` registry → Lab, MCP tools and `/ask` schema; `FigureSpec` with `computed \| geometric \| replayed-published` fidelity (kernel emits `computed` only); `Goal` model + coverage CI | RFC-037 §4–§5, A01.2–A01.3 |
| Physics Lab UI | `/lab` prerendered; Notebook · Canvas · Ask over one card-state owner; one codec (URL / localStorage / `.orrlab.json`) | RFC-037 §10, UXS-015, ADR-090 |
| Lab identity + Ask | `lab-api` Node container: OAuth 2.1 AS (PKCE S256, DCR, ES256 JWTs) federating to Google OIDC, email allowlist, `/ask` over LiteLLM; zero cookies | RFC-037 A01.7–A01.8 (no ADR yet) |
| MCP server | `mcp` Node container, Streamable HTTP, tools derived from the registry, JWT-gated via lab-api `/jwks` (`physics:read`), `mcp.orrerylearn.com` | RFC-037 §6, A01.7 |
| Server-side observability | `@sentry/node` → GlitchTip, manual OTel → VictoriaTraces, `prom-client` on an unpublished port, access logs, Umami tool events, LiteLLM→Langfuse metadata; each signal env-gated, lab-api + mcp only | ADR-094 (amends RFC-025 / ADR-067 for servers) |
| Telemetry environments | 2 isolated rungs — prod (`orrerylearn.com`, GlitchTip 18 `orrery-prod`), dev (`vite dev` → tailnet `homelab`, GlitchTip 30 `orrery-dev`); the servers report to GlitchTip 31 `orrery-lab-api` and 32 `orrery-mcp`, tagged `environment`; dev events (browser and the lab-api / mcp dev servers via `ORRERY_WORKTREE` from `scripts/workspace/with-env.mjs`) carry `worktree` = the git branch, read by the `o11y-dev` skill. GlitchTip 6 `orrery` is the retired staging project (plan A3 / A5) | ADR-082, ADR-097 |

---

## §map

State board for all RFCs and ADRs. Authoritative copies live in [`index.md`](index.md) (ADR table) and [`../rfc/index.md`](../rfc/index.md) (RFC table); this section summarises closure status.

### RFCs

| RFC | Title | Status | Closes into |
|---|---|---|---|
| RFC-001 | Router design | Closed (superseded by ADR-013) | ADR-013 |
| RFC-002 | Mission JSON schema | Closed | ADR-020 |
| RFC-003 | Lambert worker protocol | Closed | ADR-022 |
| RFC-004 | Mission URL sharing | Closed | ADR-024 |
| RFC-005 | Accessibility tier-1 | Closed | ADR-025 |
| RFC-006 | Porkchop mobile interaction | Closed | ADR-023 |
| RFC-007 | Multi-destination porkchop | Closed | ADR-026 |
| RFC-008 | Outer planets + dwarf planets | Closed | ADR-028 |
| RFC-009 | Mission flight params + timeline | Closed | ADR-027 |
| RFC-010 | Translation + i18n strategy | Closed | ADR-031, ADR-032, ADR-033 |
| RFC-011 | `/science` render pipeline | Closed | ADR-034, ADR-035, ADR-036 |
| RFC-012 | Mars Surface Map | Closed | ADR-037, ADR-038, ADR-039 |
| RFC-013 | ISS Explorer | Closed | ADR-040, ADR-041, ADR-042 |
| RFC-014 | Tiangong Explorer | Closed | ADR-048, ADR-049, ADR-050 |
| RFC-015 | LEARN-link rollout | Closed | ADR-051 |
| RFC-016 | Spaceflight Fleet | Closed | ADR-052, ADR-053, ADR-054 |
| RFC-017 | Surface Hotspots (LOD + ground views + hardware models) | Open | ADR-059 / 060 / 061 / 062 (planned v0.7) |
| RFC-037 | Physics Kernel — Lab subsystem + MCP server (+ Amendment 01: mechanics, Goals, access control, identity) | Shipped (v0.9) | ADR-087 / 088 / 089 / 090 / 091 / 094 cover parts; the kernel-boundary + `FigureSpec` + MCP-hosting ADR was never written (see §components Physics Lab, Open questions) |

### ADRs

Listed here in numeric order; full title and date in [`index.md`](index.md).

| Range | Status | Notes |
|---|---|---|
| ADR-001 to ADR-005 | Mix accepted / superseded | Foundational; ADR-002/003/004/005 superseded by ADR-011/012/013/014 |
| ADR-006 to ADR-027 | Accepted | Core stack + slice-1 through slice-6 closures |
| ADR-028 | Accepted (closes RFC-008) | Outer planets + dwarf planets |
| ADR-029 | Accepted | Service worker via @vite-pwa/sveltekit |
| ADR-030 | Accepted | /fly trajectory math validation |
| ADR-031 to ADR-033 | Accepted (close RFC-010) | i18n language list, fonts, translation workflow |
| ADR-034 to ADR-036 | Accepted (close RFC-011) | KaTeX, SVG diagrams, ?-chip pattern |
| ADR-037 to ADR-039 | Accepted (close RFC-012) | Surface site type, per-body projection, cross-link contract |
| ADR-040 to ADR-042 | Accepted (close RFC-013) | ISS Explorer model, pickability, fallback |
| ADR-043 to ADR-045 | Accepted | sr-Cyrl font gate, CJK Wave-2 fonts, RTL Arabic |
| ADR-046 to ADR-047 | Accepted | Agency-first imagery + provenance manifests |
| ADR-048 to ADR-050 | Accepted (close RFC-014) | Tiangong Explorer mirror of ISS |
| ADR-051 | Accepted (closes RFC-015) | Outbound learn-link stewardship |
| ADR-052 to ADR-054 | Accepted (close RFC-016) | Fleet schema, imagery, i18n — authored retrospectively May 2026 |
| ADR-055 | Accepted | Science Lens + multi-layer attribute state |
| ADR-056 | Accepted | Deterministic e2e readiness signals |
| ADR-057 | Accepted (closes #73 Gap 2) | Locale-override cookie carve-out |
| ADR-075 | Accepted (PRD-016 §S9, v0.7) | Curator Tour resume cookie — narrow exception #2 |
| ADR-058 | Accepted | Cislunar Earth-centered second camera |
| ADR-059, ADR-060 | _Reserved_ | Planned closure targets for RFC-017 (Surface Hotspots, v0.7) |
| ADR-061 | Accepted | Surface hotspots are regions, not points (`region_bounds` on `SurfaceSite`) — Slice 1 of #283 |
| ADR-062 | Accepted | Sphere → flat ground patch transition at deep zoom — Slice 4 of #283 |
| ADR-072 | Accepted | Surface routes (`/moon`, `/mars`) share `SurfaceScene.svelte`; 8 body-justified knobs, 22 drifts consolidated — Slice 2 of #283 (closes the deferral in ADR-037) |
| ADR-077 | Accepted (v0.7.x; v0.8+ extension point for #341) | /fly throne-of-glory iconic-shot architecture — body wiring + cislunar hold detector + per-event compositions |
| ADR-078 | Accepted (amends PRD-015 / RFC-018) | v0.8 mobile wrapper reshaped — **iOS-first** + **stream-heavy bundle** (galleries + audio stream from the prod origin, §8.1 SW); reverses the 2026-05-16 Android-first + §8.2 locks after `main` grew to a ~2 GB naive build |
| ADR-079 | Accepted (closes #373 root cause; delivers #191) | Asset-origin `assetUrl()` spine (local/CDN configurable) + source/derived separation (i18n source + image masters out of `static/`) + WebP-only delivery, encoded locally + committed. Slices #377/#378/#379 |
| ADR-080 | Accepted (design RFC-030; executes ADR-079 Slice C; #383) | **WebP-only** responsive image **size ladder + `srcset`** for mobile/web/**Google TV** — base `NN.webp` (≤3072 px q80) + smaller `NN-<w>.webp` rungs; full-res **masters kept permanently in git-LFS** (regenerate any derivative losslessly); 3D textures pick by quality-tier; `hotspots/` (zoom) + `posters/` (downloadable art) stay JPEG. Shipped ~1.9 GB→897 MB. Auto-derive `validate-data` invariant is Slice 4 (pending) |
| ADR-087 to ADR-091 | Accepted | **Physics Lab (v0.9).** ADR-087 kernel `systems/` layer (PEG moved out of the ascent integrator); ADR-088 downrange DOF + range-control entry guidance; ADR-089 loft/skip model for lifting super-circular entry; ADR-090 flight-map grand hero per capstone goal; ADR-091 station TLEs in the served `/data` overlay, one server-side fetcher. (ADR-086 is `/plan` moon porkchops, not Lab.) |
| ADR-094 | Accepted | **Server-side observability for `lab-api` and `mcp`** — errors, OTLP traces, internal `/metrics`, access logs, Umami tool events, LiteLLM→Langfuse metadata; amends RFC-025's OTLP non-goal and ADR-067's errors-only scope for the two server processes only |
| ADR-095 | Accepted | **Eccentric planets + JPL reference** — planets and Earth carry `e`/`ϖ` in the model `/fly`, `/plan` and the Lab porkchops share (within 0.6° of JPL, test-guarded); grid epoch offset; prograde long-way Lambert; vector v∞ at both ends (`helio-state.ts`). Supersedes ADR-028's circular-planets line. |
| ADR-073, ADR-074 | Accepted | **Surface imagery.** ADR-073 texture LOD by per-region insets plus one 2K → 4K base swap, no tile streaming; ADR-074 panorama schema v2 and the spatial-context renderer ("exhibit, not embed") |
| ADR-076, ADR-085 | Accepted (ADR-076's Mars-only scope since re-expanded) | **/plan destinations.** ADR-076 shipped the Mars-only porkchop for v0.7; ADR-085 adds the geocentric Earth→Moon porkchop as a tagged destination `kind` on one code path |
| ADR-084 | Accepted | `data.ts` split into `$lib/data/` submodules around one `core.ts` keystone (fetch, cache, i18n overlay) |
| ADR-093 | Accepted (builds on ADR-081) | Journey instrumentation: six milestone-deduped Umami events with fixed names for reports; no session replay |
| ADR-096 | Accepted (0.9.8, amended with decisions 8–12) | **Indexable entity pages + SEO surface** in 14 locales from the panels' data; see §components "Routes" |
| ADR-097 | Accepted (supersedes the staging parts of ADR-014 / ADR-070) | **No staging tier**: merge → deploy to prod → validate-prod; GitHub Pages serves only the docs |
| ADR-098 | Accepted | **Per-locale UI messages**: the client build turns each Paraglide message into a stub and ships the reader's locale only, one shared module plus one per route (`scripts/i18n-split-plugin.mjs`), awaited by the root `+layout.ts` load; dev, SSR and tests keep Paraglide's modules |
| ADR-104 | Accepted (amends ADR-088 for the lunar returns) | **The Apollo CMC's closed-loop entry** — `systems/apollo-entry-guidance.ts` ports the Colossus 249 entry steering (INITROLL, constant drag, HUNTEST, UPCONTROL, KEPLER, the final phase, the g-limiter, roll reversals; 2 s cycle, roll at the sourced 5 deg/s²); the nine lunar returns fly it, the other guided entries keep the constant-bank solve. Apollo 10's dip and P67 start are measured, not gated. The Lab's `entry-closed-loop` card flies a planned bank against the CMC on Apollo 11's entry with the learner's error. |
| ADR-105 | Accepted | **Skip entries** — Artemis I, Chang'e 5 and Chang'e 6 come home on return legs (`<id>-return.json`) flown by the CMC port; `entryComputerNames` names its programs as Orion's PredGuid or Chang'e's skip phases. Gates from AAS 24-174 and CAST's flight results in `skip-entries.test.ts`; Orion's L/D, CD and mass and Chang'e's L/D and drag area are declared settings inside sourced bounds. Amendment: Artemis II's direct entry flies the constant-bank solve (the CMC port lofts it into a 6–7 g pulse). |
| ADR-106 | Accepted (closes RFC-042 for /fly) | **Shader warm-up** — `src/lib/three/shader-warmup.ts` `warmShaders` links every program a /fly scene can show before it is seen: compiles issued one object per slot into the scene's real target, the links forced out of sight (`sliced`) or polled (`parallel`, by capability, never by tier; WebKit links synchronously anyway), one hidden frame through the composer. The six acts call `ar.warm()` at mount and stay `.unpainted` while /fly holds its clock; the cruise and cislunar warm at mission load under the opening card. Past `capMs` the rest links at once, still hidden. `?shaders=lazy` turns it off. Guard: `fly-shader-warmup.spec.ts` counts links per canvas after an act's reveal. |
| ADR-067, ADR-068, ADR-081, ADR-082 | Accepted | **Observability / telemetry.** Sentry SDK → self-hosted **GlitchTip** errors (ADR-067), docker log shipping (ADR-068), self-hosted **Umami** analytics (ADR-081), and the **dev → prod env ladder** (staging retired 2026-11) — isolated GlitchTip project + Umami site per rung, dev via the tailnet `homelab` host, fork-silent by construction (ADR-082) |

---

## Changelog

| Version | Date | Change |
|---|---|---|
| v1.0 | April 2026 | Initial — components, contracts, constraints, stack extracted from `04_Technical_Architecture.md` + six prototypes |
| v1.1 | April 2026 | Stack updated: TS (ADR-011), SvelteKit (ADR-012), History API (ADR-013), GH Actions (ADR-014), Vitest+Playwright (ADR-015), build-time assets (ADR-016), Paraglide (ADR-017), mobile-first (ADR-018), ajv (ADR-019). ADR-002/003/004/005 marked superseded |
| v1.2 | April 2026 | §components rewritten for post-pivot stack |
| v1.3 | April 2026 | RFC-002 closed by ADR-020 |
| v1.4 | April 2026 | ADR-021 added (VitePress docs site) |
| v1.5 | April 2026 | RFC-003 closed by ADR-022; RFC-006 by ADR-023 |
| v1.6 | April 2026 | RFC-004 closed by ADR-024 |
| v1.7 | April 2026 | RFC-005 closed by ADR-025 |
| v1.8 | April 2026 | RFC-007 closed by ADR-026 |
| v1.9 | May 2026 | §map extended through RFC-013 and ADR-033 |
| **v2.0** | **May 2026** | **v0.6.0 catch-up.** Added §components for 5 new routes (`/mars`, `/iss`, `/tiangong`, `/science`, `/fleet`) + 4 new subsystems (Provenance pipeline, Science Encyclopedia, Science Lens + multi-layer state, Cislunar geometry, 3D model builders). Added §contracts for fleet, surface-site, science section, provenance manifests, `flight.cislunar_profile`, e2e readiness. Added §constraints for provenance fail-closed, no artist's impressions, diagram sources, asset cap, symmetric cross-refs, deterministic e2e. Added §stack rows for KaTeX (ADR-034), @vite-pwa/sveltekit (ADR-029), VitePress, argos-translate batch (ADR-033/054), Science Lens (ADR-055), fleet (ADR-052/053/054), cislunar (ADR-058), ISS/Tiangong/Mars/Moon explorers, and 22 other ADRs locked between ADR-034 and ADR-058. §map summarised through RFC-017 and ADR-058 with reserved slots ADR-059–062 for v0.7 surface hotspots. Three fleet ADRs (052/053/054) authored retrospectively in the same commit. |
| **v2.1** | **May 2026** | **v0.7.0 catch-up.** Named `disposeScene` helper in §rendering teardown (centralised in `src/lib/three/dispose-object3d.ts` after audit found 5 routes inlining partial traversals that missed `Line` / `Points` + texture slots). Added §rendering "Long-list rendering perf" subsection for CSS `content-visibility` on `/fleet` / `/library` / `/credits` (W4). Added §pipelines Pipeline 11 for build-time compression — `vite-plugin-compression2` emits `.br` + `.gz` siblings, nginx serves them via `brotli_static` + `gzip_static` (W3). Added §components Test infrastructure note for sharded docker-stack e2e workflow (W7). Added §stack row for build-time compression. Header updated to v0.7.0 reality. (Audio narration system — PRD-016 / RFC-019 — and surface hotspots ship — RFC-017 — referenced in header but not yet fully cross-sectioned; pending §components / §pipelines deepening in follow-up.) |
| **v2.2** | **June 2026** | **Foundational refactors (#332).** §components i18n machinery rewritten for Paraglide 2.x URL-segment routing (`/de/iss` replaces `?lang=de`) + `experimentalMiddlewareLocaleSplitting` — every per-locale route prerenders locale-correct HTML on first byte; client JS ships ~0 KB of message strings instead of all 14 locales' 1.5 MB. §components Data layer extended with `RemoteData<E,T>` (`src/lib/types/remote-data.ts`, #330 C.2) and `useUrlParam<T>` (`src/lib/routes/use-url-param.svelte.ts`, #331) rune. §rendering Animation loop now points at `createAnimateLoop` (`src/lib/three/animate-loop.ts`, #329) which finally enforces the `document.hidden` pause contract across all 7 3D routes — the contract that v2.0 referenced was unimplemented until #329. Companion `createRouteLifecycle` (route-lifecycle.ts) holds the listener + disposable LIFO drain. README at `src/lib/three/README.md` is the discoverability matrix for future contributors. /fly effect-ladder consolidation (#330 C.3) deferred — needs deeper cinematic-timing analysis than fit in #332's scope. |
| **v2.5** | **July 2026** | **v0.8 mobile-plan reshape (ADR-078).** Registered ADR-077 (/fly iconic-shot, was missing) + ADR-078 in the §map ADR table. ADR-078 reshapes the v0.8 Capacitor wrapper: **iOS-first** (reverses the 2026-05-16 Android-first lock) + **stream-heavy bundle** (galleries + `static/audio/` stream from `chipi.github.io` via RFC-018 §8.1 network-aware SW, superseding the §8.2 disable-SW plan) after a re-assessment measured the naive build at ~2 GB (`static/images/` 1.6 GB + audio 97 MB) vs the 355 MB modelled in May. PRD-015 + RFC-018 amended to v0.4. No code changes yet — plan + docs only. (Pre-existing changelog gap v2.3–v2.4 vs header not backfilled — out of scope.) |
| **v2.6** | **July 2026** | **v0.8 mobile subsystem + drift correction (deep review).** Added **§mobile** — the Capacitor wrapper architecture (stream-heavy bundle, `assetUrl` origin spine, iOS safe-area native shim, WebGL context-loss recovery, plugins, deep-links/share) — locked by ADR-078/079. Added a Mobile-wrapper §stack row. Noted the i18n source relocation (`i18n-src/<locale>/` → `i18n-src/`, ADR-079 D2) in Pipeline 10. Companion contributor guide `docs/guides/mobile-build-and-deploy.md`. Fixes the doc-authority gap where mobile existed in code + RFC-018/ADR-078/079 but not in TA.md. |
| **v2.7** | **July 2026** | **a11y + keyboard/TV subsystem (RFC-031, deep review).** Added §components "Accessibility & keyboard/TV navigation" — the roving focus engine (`roving-focus.svelte.ts` + `use:roving`), the canvas object indexes (`/explore` body index, surface site index, `/iss` `/tiangong` module lists) that execute ADR-025's deferred Tier 2, the Cmd/Ctrl-K command palette, and the TV 10-foot layer. Closes the doc-authority gap where RFC-031 shipped S1–S3/S5–S8 in code but was invisible in TA.md; S4 (camera keyboard control) is explicitly deferred. |
| **v2.8** | **July 2026** | **Immersive Mode subsystem (PRD-019 / RFC-021 · #150, deep review).** Added **§immersive** — the `ArBackend` provider abstraction (`src/lib/ar.ts`, pure `classifyArPlatform` → WebXR / ARKit Capacitor), the `isArSessionSupported` capability gate + `EnterArButton`, the WebXR backend (transient-input hit-test + real `frame.createAnchor` anchors), the tap-to-place scene builders with three-sense (haptic + spatial-audio + narration) placement wiring, and Exhibit Mode kiosk. Added an Immersive-Mode §stack row. Closes the doc-authority gap where the whole AR + Exhibit epic shipped in code but was invisible in TA.md. AR runtime is coverage-excluded (device-only); `ar.ts` + `exhibit.svelte.ts` are covered. |
| **v2.9** | **July 2026** | **AR-astronomy + cross-platform parity (#393/#402–#408).** Expanded §immersive for the modes shipped past the original 4-globe scope: **sky-pointing** (`ar/sky-scene.ts` + `ar/sky-view.ts` + pure `ar/sky-orientation.ts` compass math) with three substrates — ARKit heading-aligned, WebXR + compass correction, and the non-XR **magic window** (camera feed + DeviceOrientation) for any mobile incl. iOS Safari; **real-now Earth/Explore** (`ar/real-now.ts`, #402/#403) + **stations in the sky / orbiting Earth** (#405/#406) on new `$lib/astronomy` + `$lib/satellite` engines; **tabletop stations** (#407) + **assembly-on-placement replay** (`ar/ar-assembly.ts`, #408); **daily Celestrak TLE refresh** (#404). Cross-platform gate: `skyAvailability(xrSupported, magicWindow)` + `isMobileSkyCapable`; Android manifest gained `ACCESS_COARSE_LOCATION` (iOS-plist parity). PRD-019 + RFC-021 carry v1.1 amendments where shipped scope overtook them (stations no longer v2-deferred; iPhone Safari gets sky-pointing). |
| **v3.0** | **July 2026** | **/explore v2 S5–S8 subsystems (deep review).** Updated §rendering "/explore v2" header from "Slice 0" to "Slices 0–8" to reflect shipped scope. S5: Milky Way schematic scene (`milky-way-scene.ts` + `milky-way-visual.ts`, `MILKY_WAY_CONTEXT`, `MilkyWayPanel`). S6: black-hole geodesic lensing scene (`black-hole-scene.ts` + `black-hole-visual.ts`, four objects: M87*, Sag A*, Cygnus X-1, Gargantua). S7: property-space / causality overlays (`property-space.ts` — HR diagram + exoplanet mass-vs-period axes, `causality.ts` — light-cone spheres, `LensLayer` integration). S8: Local Group schematic scene (`local-group-scene.ts`, `LOCAL_GROUP_CONTEXT`, `LocalGroupPanel`, 33 real members). All four WebGL builders coverage-excluded per the `explore-scene.ts` policy; their pure math has dedicated `*.test.ts` files. |
| **v3.1** | **July 2026** | **/fly launch/ascent + descent epic (PRD-032 / RFC-034 / #412).** `/fly` becomes one continuous pad→arrival scrubber. **Scene 0 (launch/ascent):** integrated ascent EOM (`ascent-physics.ts`), per-vehicle launch profiles (`launch-profile-registry.ts`), procedural launchers (`launcher-models.ts`), `LaunchScene` + `LaunchTelemetry` HUD, cinematic shot schedule (`ascent-cameras.ts`). **EDL descent:** `descent-physics.ts` (moon/mars/venus/earth bodies), `descent-profile-registry.ts` archetypes incl. `EARTH_CAPSULE_REENTRY`, `DescentScene` + terminal-EDL time-warp (`descent-timewarp.ts`). **Cinematic primitives:** `BoldArrow` force vectors (`bold-arrow.ts`), glowing trajectory/orbit tubes (`glow-line.ts`), separation bursts (`separation-burst.ts`), per-event slow-mo beat + master unified clock (`ascent-clock.ts`). Force-vector Science Lens across ascent/coast/descent/cruise; 2 new /science articles (deorbit-corridor, comms-blackout). Master routes-table `/fly` row updated. |
| **v3.2** | **July 2026** | **Telemetry environment ladder (ADR-082).** Registered the observability cluster (ADR-067/068/081/082) in §map — previously absent from TA.md entirely — and added three §stack rows (client error tracking, usage analytics, telemetry environments). The prod estate is self-hosted (Sentry SDK → **GlitchTip**, **Umami**); telemetry now runs on a **dev → staging → prod** ladder with an isolated GlitchTip project + Umami site per rung (prod=4, staging=6, dev=7), the gh-pages deploy relabelled **staging** (`preview.yml`→`staging.yml`), and `vite dev` reporting to a tailnet-only dev rung tagged by git worktree — fork-silent by construction. Companion: `docs/guides/observability.md` rewritten; README §Privacy + `analytics.ts`/`sentry.ts` aligned. |
| **v3.3** | **September 2026** | **Collectible cards subsystem (#547).** Added §components "Collectible cards" — CardSpec contract + 6 pure resolvers over 7 card kinds, template 01 "cinematic" (`CollectibleCard.svelte`, sole restyle surface; nothing per-entity is ever generated), canonical-card alias rules (fleet↔mission id parity, site `mission_id`/id parity, earth-object dest↔body-guarded mission + `fleet_refs` fleet aliases), the operator-locked hero rule (card hero == app hero via `*-hero-overrides.json`; no panorama heroes), 14-locale chrome keys, and the 7 wired panels (stars/exoplanets deliberately out of scope). Added §pipelines Pipeline 13 (Playwright JPEG generator: per-kind `KIND_VERSION` + `KIND_HERO_DEPS` hashing, `--rehash`, en-US corpus, hero+figure decode gate). Added §contracts CardSpec. Routes note for `/c/[kind]/[id]` (407 prerendered OG share stubs) + `/cards/[kind]/[id]` (render stage). Companion: GH #550 tracks the three galleries that fail the no-panorama bar pending sourcing. |
| **v3.4** | **October 2026** | **Physics Lab (v0.9 · PRD-033 / RFC-037).** Added §components "Physics Lab (v0.9)" and the `/lab` route-table row: the pure kernel boundary (ESLint deny-by-default gate, `systems/` layer per ADR-087, entry guidance per ADR-088/089), `FormulaDef` / `FigureSpec` (fidelity axis) / `Goal` contracts, the Notebook · Canvas · Ask UI and codec, `lab-api` (OAuth 2.1 AS + Google OIDC + email allowlist + `/ask` over LiteLLM), the JWT-gated MCP server, server-side observability (ADR-094), and the two-container deploy topology behind Caddy. Added six §stack rows, RFC-037 to the RFC map, ADR-087–091 + ADR-094 to the ADR map, and eight open questions (notably: no closing ADR for the kernel boundary / identity decisions). |
| **v3.5** | **October 2026** | **Route table catch-up (tech-debt audit #9).** Added rows for the 14 top-level routes the table lacked; `/earth` row rewritten for the unified scene with museums (PRD-027) and observatories (PRD-028); `/missions` and `/moon` / `/mars` counts point at the generated block / data files instead of hand-kept numbers. |
| **v3.6** | **November 2026** | **0.9.7 catch-up.** Hero crop `position` in the `*-hero-overrides.json` files (applied by `heroPositionFor()` on cards, covers and panel heroes); `/missions` FAILED filter from the index's `outcome: "failure"`; Artemis 4 polar-stereographic context square (`polar_half_km`) and the grey context crop for Moon sites past 60° (`HIGH_LAT`); route budget measured with prod's `SENTRY_SOURCEMAPS=1` build in preflight and CI, and the collectible card loaded on demand (`lazy-card.ts`); `/colophon` sections show 10 items with Show all, plus landing-sequence, exploded-view and blueprint sections; `validate-data` checks that `fleet/index.json` name and tagline equal the en-US overlay; CodeQL scoped by `.github/codeql/codeql-config.yml`. |
| **v3.7** | **November 2026** | **No staging tier (2026-11 decision).** §pipelines "Deploy tiers" rewritten: dev → prod only; the release flow is merge → `gh workflow run "Deploy to prod VPS (orrery)" --ref main` → validate-prod; GitHub Pages serves only the docs (`deploy-docs.yml`). `staging.yml` and `validate-staging.yml` removed; `src/lib/target-env.ts` and the ADR-083 mobile switcher removed; `STREAM_ORIGIN` defaults to `https://www.orrerylearn.com`. §stack rows for hosting and telemetry updated to two rungs. |
| **v3.9** | **November 2026** | **One INDEX on every /explore scale (UXD-017).** `ScaleIndex.svelte` (one component, `src/lib/styles/index-panel.css`) replaces `StarIndex` and `ExploreBodyIndex`; the page mounts one instance per scale, hidden unless on screen, with one left-edge handle (`scale-index-toggle`) and one `indexOpen` (kept across a scale jump on a fine pointer, closed on touch). Rows come from `getScaleIndexRows` (server load `scaleIndex`, built by `buildScaleIndexRows` in `$lib/explore/scale-index.ts`, unit-tested against the data files); the prerendered HTML holds the rows with an entity page as links, the button rows join on hydration. The scene host returns `selectLgFn`, `selectLsFn`, `selectVirgoFn`, `selectLaniakeaFn`, `selectCosmicWebFn`; a row does what a canvas click does. Black holes sit in the INDEX of their scale (Sagittarius A* and Cygnus X-1 Milky Way, M87* Virgo, Gargantua a "Fiction" section at the foot of the Cosmic web). `SEED_DATA['/explore']` in `build-route-lastmod.mjs` lists the data behind every row. |
| **v3.8** | **November 2026** | **Authoritative catalogue layer (GitHub #658).** Every catalogue-derived value in `deep-sky-objects.json`, `black-holes.json`, `local-group.json` and `local-group-galaxies.json` has a sibling `catalogue.<field>` = `{ value, source, bibcode, record_url, note? }` (distances: Baumgardt & Vasiliev 2021, Hunt & Reffert 2023 / Cantat-Gaudin 2020, Cosmicflows-4, McConnachie 2012, SIMBAD; V magnitudes: Harris, OpenNGC, SIMBAD; black-hole mass and distance: GRAVITY 2022, EHT 2019, Miller-Jones 2021); named stars and exoplanet hosts carry `records` (SIMBAD, NASA Exoplanet Archive). Refreshed by hand, never at runtime: `refresh-messier-catalog.mjs` → `build-universe-deep-sky.ts`, `refresh-black-hole-catalogue.mjs`, `refresh-local-group-catalogue.mjs` (services and rules in `scripts/lib/catalogue-sources.mjs`, `deep-sky-catalogues.mjs`). `validate-data` fails a sourced value without source / record_url / matching scalar and any magnitude that is not V. Panels and the star / black-hole entity pages show the catalogue next to each value (`$lib/catalogue.ts`, `DataSources.svelte`); `/credits` lists each catalogue with its acknowledgement. |
| **v4.0** | **November 2026** | **0.9.9 catch-up** (at the start of 0.9.10). Header moved from "current as of v0.9.1" to v0.9.9. §components "Routes": a "One UI system (0.9.9)" paragraph — the accent, type scale, page shell, chip and layer-row decisions (UXD-001/002/012/014/015), the shared catalogue-page pattern with era tiles (UXD-048), list thumbnails (UXD-025), the Plan to Fly groups and handoff (UXD-042), the /fly launch director and real pads (UXD-046/047), the deep-sky IN THE SKY tab (UXD-049). §stack "Telemetry environments": the real GlitchTip projects (prod 18, dev 30, lab-api 31, mcp 32; 6 is the retired staging project; the stale "dev 7" corrected) and the `worktree` tag on the dev servers. §map: ADR-073/074, ADR-076/085, ADR-084, ADR-093, ADR-096 and ADR-097, which the table lacked. |
| **v4.1** | **November 2026** | **0.9.11 catch-up.** Header moved to v0.9.11. §components "Physics & math": the booster return scene (UXD-052: `booster-return-scene.ts`, `entryBurnS` recovery data, the `LaunchScene` full-frame gate, the `~` on approximate landing times, ESCAPADE as the 141st mission), the landing-day rule (`landingDay`), the lunar-return lift-up hold and its recorded model limit, the descent-profile count (85). The way home (UXD-053: `fly-return-scene.ts`, `return-profile.ts`, `static/data/return-profiles/`, the `wayHome` flag inside the descent act, `returnComplete`, the splashdown profile swap by `descentDue`), the central showcase models (Falcon 9 and New Glenn boosters, drone ship, Jacklyn, Landing Zone 1, the Apollo CSM Block II with the J-mission SIM bay, the LM stages, the PFS subsatellite, the LRV TV camera). |
