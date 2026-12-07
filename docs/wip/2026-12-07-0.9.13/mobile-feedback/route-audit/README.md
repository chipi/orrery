# Route audit at phone widths (item 5), 2026-12-07

Operator: "rows neat on every screen; audit all routes at phone widths". Chromium, `isMobile`, `hasTouch`, DPR 2 (PNGs saved at 1x),
dev server 127.0.0.1:5199. 57 routes x (360x780 en, 393x852 en, 360x780 de) = 171 pages; a dynamic route uses a real id
(`/cards/mission/apollo11`, `/c/mission/apollo11`, `/essays/delta-v`, `/explore/mars`, `/explore/black-holes/sagittarius-a-star`,
`/explore/deep-sky/m31`, `/explore/galaxies/lmc`, `/explore/stars/vega`, `/explore/structures/laniakea`, `/fleet/atlas-v`,
`/lab/vis-viva`, `/mars/mars2`, `/missions/apollo11`, `/moon/luna9`, `/programs/apollo`, `/science/orbits`,
`/science/orbits/vis-viva`, `/venus/venera-13`). `/dev/*` and `/lab/callback` are not reader routes and were not audited.

Per page: wait for `html[data-hydrated]` (+2.2 s on scene pages), screenshot the first screen, measure (a) elements past the right edge
outside an overflow scroller, (b) flex rows of chips / buttons / links on more than one line, (c) overlapping interactive boxes,
(d) text clipped by `overflow:hidden` with no ellipsis, (e) interactive controls under 44 px in the first screen, (f) text under 11 px.
Every screenshot was looked at (360 en one by one, de at 230 px wide, 393 as a sheet), because the measures miss the visual cases.
Measuring limits: (c) reports only the closed INDEX list and the `.sr-only` site list on the scene pages (not visible, no issue);
a control whose 44 px comes from a `::before` / `::after` strip (`.ui-chip--sub`, `.ui-hit`, `.mdg-tab`, `.page-crumb a`, the panel
close) is excluded, because its own box is smaller by design.

## Result

First pass: the scene top rows (Earth, Moon, Mars, Venus, ISS, Mir, Skylab, Salyut 7, Tiangong, /explore) were already one line in
en, de at 360 and en at 393 (item 6). The rows that were not neat were elsewhere.
After the fixes: 171 pages, 129 measure clean, 42 report something; what remains in the 42 is intentional wrapping, the lab and science owners' items, the share-card render stage and the open items below (the table gives each one's reason). Mobile-chromium, mobile-landscape-chromium and
desktop-chromium e2e green (see the end).

## Fixed

| # | Where | Problem (measure, before screenshot) | Cause and fix |
|---|---|---|---|
| 1 | /fleet, /programs, /missions, /patches, /c cards (two-column phone grid) | Agency line cut mid-word ("AXIOM SPA", a lone "B", "JA" at the card edge); "CREWED CAMPAIGN" pill cut at the border; the kind pill an ellipsis stub ("SU…", "LA…"); German compounds and credit lines cut mid-word. `before/360_fleet.png`, `before/360_programs.png`, `before/360_patches.png`, `before/360de_fleet.png` | `src/lib/styles/entity-card-grid.css:388` the agency row wraps and clips whole agencies (the title lists all) and a lone long name ends in an ellipsis (`card-agency-name`, `EntityCard.svelte`); `:424` on a phone the first pill ellipsizes, a second pill that does not fit whole is not drawn; `card-first` / `card-extra` break long words. The programs page's own `flex:none` override of the old clip is removed. |
| 2 | /fly opening (default and every mission) | Actions wrapped into buttons of different widths (227 / 266 px), the launch one 38 px tall. `before/360_fly.png` | `src/routes/fly/+page.svelte:6282` one column, equal width, 44 px, at 600 px and under. |
| 3 | /fly?mission=... opening | The briefing card covered the lower half of the top bar (card top at y 31, bar 52 px). | `+page.svelte:6016` the card's max-height leaves the bar's height plus 8 px above and below; it scrolls inside. |
| 4 | /credits (Blue Origin, others) | A photo entry ran 74 px past the right edge (`li.photo` right 434 at 360), scrollWidth hid it; text cut ("Upright View.jp"). | `src/routes/credits/+page.svelte:1147` `minmax(0, 1fr)` and `overflow-wrap:anywhere` on title, rows, paths. |
| 5 | /missions/launches in de (and any long badge) | The launch row's three columns left the name 110 px; "HERVORGEHOBEN" ran to x 381. | `src/lib/components/launches/LaunchRow.svelte:114` phone row = date and state on a line of their own, then name beside badges; three columns from 600 px. |
| 6 | /c and the fleet panel in de | "TRÄGERRAKETE" tile label cut at 102 px. | `MissionPanel.svelte:1318`, `FleetEntryPanel.svelte:1049` tracking 1.2 px at 480 px and under, ellipsis. |
| 7 | /library/episodes foot | "Audio provenance on /credits" wrapped inside its link beside "back to Library". | `+page.svelte:417` two left-aligned 44 px lines on a phone. Transcript button 44 px, route links a 44 px strip. |
| 8 | Every scene's bottom tabs (RULER / LAYERS / NATIONS / SCAN, LIST / ASSEMBLY / MODULES, RULER / MISSIONS / CONTROLS) | 40 px (landscape 34) under the 44 px rule. | `MobileDrawerGroup.svelte:337` a `::before` strip makes the tap target 44 px with no layout move (the `ui-chip--sub` manner). |
| 9 | Crumb links on every entity page (16 px) | Under 44 px. | `src/lib/styles/page-shell.css:40` 44 px tap strip on touch. |
| 10 | "All missions A-Z" index (27 links at 26 px), "All launches", "Back to missions" | Under 44 px. | `EntityIndex.svelte:77`, `LaunchesBanner.svelte:165`, `missions/launches/+page.svelte:642`. |
| 11 | /fly?mission=... opening on a phone | Launch / skip buttons below the whole mission story (apollo11: launch at y 958 in a 660 px card, a scroll away). `fixes/fly-before-360.png` | `src/routes/fly/+page.svelte:6279` the actions column is `position: sticky` at the bottom of the scrolling card (600 px and under); DOM and Tab order unchanged (actions last). Launch now y 544..588, skip 656..700 inside the card (bottom 720). `fixes/fly-after-360.png` |
| 12 | /fly scrubber track and its ticks (30 px, ticks 10-14 px) | Under 44 px on touch. | `+page.svelte:6861` on `html[data-touch]` the range input is 44 px (inset -7 px around the unchanged 30 px track) and the milestone / stage / journey ticks are 44 px tall. The ticks keep their 10-14 px width: they sit as close as 10 px, a 44 px square each would swallow the track between them (an exception, not 44x44). |
| 13 | /fly "Planets: NASA JPL" source link (15 px) | Under 44 px. | `+page.svelte:5855` a 44.8 px `::before` tap strip, no layout move (a clear 38 px above the MISSION / EVENTS strip). |
| 14 | /explore scale panel "Data: ..." link (15 px) | A 44 px strip would overlap the rows around it. | `src/routes/explore/ScaleStrip.svelte:226` on touch the row itself is 44 px in flow (the panel grows 29 px), so it overlaps no row; e2e asserts it starts at the context row's bottom and ends at the note's top. `fixes/explore-scale-de-360.png` |
| 15 | /library/episodes route links (17 px) | Listed open, but the 44.8 px `::after` strip was already in place from fix 7 (`+page.svelte:328`); the audit's "open" line was stale. | Pinned now in `phone-no-sideways-overflow.spec.ts` (strip >= 44 px, and it stops above the transcript button); the strip is measured `19x44.8` / `68x44.8` and does not reach the 44 px transcript button below (strip y 453..497, button 516..560). |
| 16 | /credits wrapped rows with a leading or trailing "·" | Separators were spans or text inside wrapping flex rows, and "·" inside single strings (agency lists, "spacecraft · instrument", the totals line, license summaries). | `src/routes/credits/+page.svelte:1233` `.dots`: a separator is an empty span and the NEXT item draws the dot in the gap before it; an item that starts a line has its dot left of the row, hidden by `overflow-x: clip`, and no dot follows a line's last item. Strings: `glue()` (`:23`) glues " · " to both neighbours with no-break spaces; license summaries are item lists (`:295`). "Used on" is a label with an aligned list beside it. Probe before: 20+ TRAIL hits (e.g. "Mars Reconnaissance Orbiter · CTX"); after: 0. `fixes/credits-wrap-b.png` |
| 17 | /lab Notebook: `div.nb__add` 3 lines (en, de at 360), de `nb__tools` 2 ragged lines | | `src/lib/lab/Notebook.svelte:1224` at 560 px and under: the select and the button take a row each (the label stays for screen readers; the button says "Add cell" itself); `:1216` the five tools fill whole rows edge to edge (en one row, de 3 + 2 stretched). `fixes/lab-de-add.png`, `lab-de-tools.png` |
| 18 | /lab "Learn more" footers (`footer.card__learn`, `p.learn`) wrapping 2 to 4 lines | | `src/lib/lab/Card.svelte:480`, `src/lib/components/entity-page.css:147` at 600 px and under: the label is its own line and the links a list under it, one per line, aligned left; each link a 44 px row on touch. `fixes/lab-de-learn.png` |
| 19 | /lab Notebook / Canvas buttons 26 px, `nb__act` 27 px | Under 44 px. | `src/routes/lab/+page.svelte:225` a vertical `::before` strip (44 px; look stays 26 px); `Notebook.svelte:1071` `nb__act` keeps 27 px with a 44 px strip and the two buttons 44 px apart so the strips do not overlap. |
| 20 | /science/glossary A-Z strip 32x32 x 22 | Under 44 px. | `src/routes/science/glossary/+page.svelte:112` 44x44 letters on touch, bar padding 4 px (53 px bar). `fixes/sci-en-glossary.png` |
| 21 | /science/<tab>[/<section>] crumb links 16 px | Own `.crumb` instead of the page shell's. | `src/routes/science/[tab]/+page.svelte:57`, `[section]/+page.svelte:132` also carry `page-crumb`, so the shell's 44 px strip applies (`SCIENCE 68x44`, `ORBITS 60x44`). |
| 22 | de science banner "18 ABSCHNIT..." ellipsized | `.banner-meta` was nowrap + ellipsis in a 110 px box. | `src/routes/science/+layout.svelte:588` the count wraps ("18" / "ABSCHNITTE"); the banner is 79 px (en 63). `fixes/sci-de-orbits.png` |
| 23 | /science/reading-list title on two lines beside TOPICS | The name was sized by its longest word only, so two words wrapped at 26 px. | `+layout.svelte:105` the box width is measured; a name that fits one line at 16 px or more is sized to fit whole (READING LIST: one line, 17.9 px, banner 62 px as on other pages), a longer one wraps as before. `fixes/sci-en-reading-list.png` |

New e2e: `missions-filters-cards.spec.ts` ("a card at 360 px: nothing is cut mid-word", red on the old CSS: "Axiom Space / UC Berkeley SSL /
Arianespace"), `fly-opening-early-skip.spec.ts` (two tests at 360), `phone-no-sideways-overflow.spec.ts` (15 text routes; /credits red
without fix 4: `li.photo ... 434`). Items 11-23: `fly-opening-early-skip.spec.ts` (briefing actions on screen unscrolled; scrubber, ticks and source link 44 px), `explore-scale-panel.spec.ts` (Data row 44 px, no overlap), and in `phone-no-sideways-overflow.spec.ts` /credits no line starts or ends with a dot, /lab en and de (rows, 44 px areas, learn lists), /lab/vis-viva, /science (glossary, crumbs, banner count, reading list).

## Open (decisions or small leftovers, not fixed)

- **The not-to-scale note on /explore is 10 px** (`ScaleStrip.svelte:156`, operator 2026-12-07 "smaller than the rest"), under the
  11 px floor (UXD-002); `explore-scale-panel.spec.ts:95` asserts it is smaller than the 11 px lines. Either the floor or the note
  moves; I did not choose.
- /missions/launches agency filter: 17 chips on 7 to 8 lines (a third of the first screen); /gallery/deep-sky observatory chips on 3.
  Both start aligned and are filter lists, so kept; a one-line scroller or a "Show all" cap (as /fleet has) would be the alternative.
- /explore scale panel in de at 360: the unit ladder (KM / AE / LICHTJAHRE / PC) is wider than the 190 px box and "PC" is cut at its edge (seen in
  `fixes/` while checking item 14; not in the audit's measures, not touched).
- /lab at 393: the card's "Focus this cell" button sits over the end of a long card title ("FORCE, MASS & ACCELERATION"); seen while checking
  item 19, not touched.
- /cards/[kind]/[id] is the share-card render stage (fixed card for the generator), not a reader route: its content is clipped by design.

## For the science / lab owners

Done in the second pass (items 17-23 above). Kept: the /lab/vis-viva crumb "Physics Lab" 88x16 is covered by fix 9.

## Pages and results (final pass of the first pass; rows marked open, owner or LAB / SCIENCE OWNER were fixed afterwards, items 11-23)

Screenshots are in this folder; `before/` keeps the fixed pages as they were. `de` rows are 360 px in German. (owner) = lab or science.

| Route | Width | Status | Issues | Screenshot |
|---|---|---|---|---|
| / | 360 | clean | | 360_home.png |
| /catalog | 360 | clean | | 360_catalog.png |
| /cards/mission/apollo11 | 360 | clean | | 360_cards_mission_apollo11.png |
| /c/mission/apollo11 | 360 | issues | wrap: div.ui-chip-group.panel-actions.svelte-16g48h3 "On the lunar surface FLY" 3 items on 2 lines (flex-wrap:wrap) at y=204 → kept: the status button takes its own row, FLY THIS MISSION and SHARE share the next (intentional)<br>target: 1 under 44: a.all-link.svelte-xg5e47 "All launches →" 105x16 → fixed: 44 px tap strip (screen-reader and layout unchanged); the measured box is the 16 px text | 360_c_mission_apollo11.png |
| /colophon | 360 | clean | | 360_colophon.png |
| /credits | 360 | clean | | 360_credits.png |
| /earth | 360 | clean | | 360_earth.png |
| /essays | 360 | clean | | 360_essays.png |
| /essays/delta-v | 360 | clean | | 360_essays_delta_v.png |
| /explore | 360 | issues | target: 1 under 44: a.scale-source.svelte-17k1m7y "Data: NASA JPL" 170x15 → open: 15 px source link in the scale panel; a 44 px strip would overlap the rows around it | 360_explore.png |
| /explore/hub | 360 | clean | | 360_explore_hub.png |
| /explore/mars | 360 | clean | | 360_explore_mars.png |
| /explore/black-holes/sagittarius-a-star | 360 | clean | | 360_explore_black_holes_sagittarius_a_star.png |
| /explore/deep-sky/m31 | 360 | clean | | 360_explore_deep_sky_m31.png |
| /explore/galaxies/lmc | 360 | clean | | 360_explore_galaxies_lmc.png |
| /explore/stars/vega | 360 | clean | | 360_explore_stars_vega.png |
| /explore/structures/laniakea | 360 | clean | | 360_explore_structures_laniakea.png |
| /fleet | 360 | clean | | 360_fleet.png |
| /fleet/atlas-v | 360 | clean | | 360_fleet_atlas_v.png |
| /fly | 360 | issues | target: 8 under 44: a.fly-source.svelte-o2w4cm "Planets: NASA JPL orbita" 98x15 / input.scrub.svelte-o2w4cm "Mission timeline scrubbe" 242x30 / button.fd-stag → open: the scrubber (30 px track) and its 10 px stage ticks, the 15 px source link; the scrub input takes drag, the ticks are secondary | 360_fly.png |
| /gallery | 360 | clean | | 360_gallery.png |
| /gallery/deep-sky | 360 | issues | wrap: div.ui-chip-group "Filter by observatory" 7 items on 3 lines (flex-wrap:wrap) at y=347 → kept: filter chips are a tag list; they wrap left-aligned, every line starts at the margin | 360_gallery_deep_sky.png |
| /iss | 360 | clean | | 360_iss.png |
| /lab (owner) | 360 | issues | wrap: footer.card__learn.svelte-1kossul "Learn more Newton's Prin" 3 items on 2 lines (flex-wrap:wrap) at y=1751 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more Newton's Prin" 3 items on 2 lines (flex-wrap:wrap) at y=3453 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 3 lines (flex-wrap:wrap) at y=4216 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=5414 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 5 items on 4 lines (flex-wrap:wrap) at y=6465 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=7469 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 4 items on 2 lines (flex-wrap:wrap) at y=8618 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=9797 → LAB OWNER<br>wrap: div.nb__add.svelte-4jog1i "Add cell The Rocket Equa" 3 items on 3 lines (flex-wrap:wrap) at y=10022 → LAB OWNER<br>target: 2 under 44: button.lab__view-btn.svelte-9xkyrc.lab__view-btn--on "Notebook" 81x26 / button.lab__view-btn.svelte-9xkyrc "Canvas" 69x26 → LAB OWNER | 360_lab.png |
| /lab/vis-viva (owner) | 360 | issues | wrap: p.learn "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=1466 → LAB OWNER | 360_lab_vis_viva.png |
| /learn | 360 | clean | | 360_learn.png |
| /library | 360 | clean | | 360_library.png |
| /library/episodes | 360 | issues | target: 1 under 44: a.ep-route.svelte-1uahafj "/" 7x17 → open: 17 px in-text route link inside an episode card | 360_library_episodes.png |
| /live | 360 | clean | | 360_live.png |
| /mars | 360 | clean | | 360_mars.png |
| /mars/mars2 | 360 | clean | | 360_mars_mars2.png |
| /mir | 360 | clean | | 360_mir.png |
| /missions | 360 | issues | target: 1 under 44: a.all-link.svelte-xg5e47 "All launches →" 105x16 → fixed: 44 px tap strip (screen-reader and layout unchanged); the measured box is the 16 px text | 360_missions.png |
| /missions/apollo11 | 360 | clean | | 360_missions_apollo11.png |
| /missions/launches | 360 | issues | wrap: div.ui-chip-group.filter-group.agency-filter "AGENCY" 17 items on 8 lines (flex-wrap:wrap) at y=338 → kept: filter chips are a tag list; they wrap left-aligned, every line starts at the margin | 360_missions_launches.png |
| /moon | 360 | clean | | 360_moon.png |
| /moon/luna9 | 360 | clean | | 360_moon_luna9.png |
| /patches | 360 | clean | | 360_patches.png |
| /plan | 360 | clean | | 360_plan.png |
| /posters | 360 | clean | | 360_posters.png |
| /privacy | 360 | issues | target: 1 under 44: input.svelte-7ke6fz 18x18 → kept: 18 px checkbox inside a full-width label row (the label is the target) | 360_privacy.png |
| /programs | 360 | clean | | 360_programs.png |
| /programs/apollo | 360 | clean | | 360_programs_apollo.png |
| /salyut-7 | 360 | clean | | 360_salyut_7.png |
| /science | 360 | clean | | 360_science.png |
| /science/glossary (owner) | 360 | issues | target: 22 under 44: a.svelte-1s3w7zc "A" 32x32 / a.svelte-1s3w7zc "B" 32x32 / a.svelte-1s3w7zc "C" 32x32 / a.svelte-1s3w7zc "D" 32x32 / a.svelte-1s3w7zc "E"  → SCIENCE OWNER | 360_science_glossary.png |
| /science/reading-list | 360 | clean | | 360_science_reading_list.png |
| /science/orbits (owner) | 360 | issues | target: 1 under 44: a.svelte-1k6bmt9 "SCIENCE" 56x16 → SCIENCE OWNER | 360_science_orbits.png |
| /science/orbits/vis-viva (owner) | 360 | issues | target: 2 under 44: a.svelte-mk168d "SCIENCE" 56x16 / a.svelte-mk168d "ORBITS" 48x16 → SCIENCE OWNER | 360_science_orbits_vis_viva.png |
| /science/watch-list | 360 | clean | | 360_science_watch_list.png |
| /skylab | 360 | clean | | 360_skylab.png |
| /sourcing | 360 | clean | | 360_sourcing.png |
| /stations | 360 | clean | | 360_stations.png |
| /tiangong | 360 | clean | | 360_tiangong.png |
| /venus | 360 | clean | | 360_venus.png |
| /venus/venera-13 | 360 | clean | | 360_venus_venera_13.png |
| /worlds | 360 | clean | | 360_worlds.png |
| / | 393 | clean | | 393_home.png |
| /catalog | 393 | clean | | 393_catalog.png |
| /cards/mission/apollo11 | 393 | clean | | 393_cards_mission_apollo11.png |
| /c/mission/apollo11 | 393 | issues | wrap: div.ui-chip-group.panel-actions.svelte-16g48h3 "On the lunar surface FLY" 3 items on 2 lines (flex-wrap:wrap) at y=204 → kept: the status button takes its own row, FLY THIS MISSION and SHARE share the next (intentional)<br>target: 1 under 44: a.all-link.svelte-xg5e47 "All launches →" 105x16 → fixed: 44 px tap strip (screen-reader and layout unchanged); the measured box is the 16 px text | 393_c_mission_apollo11.png |
| /colophon | 393 | clean | | 393_colophon.png |
| /credits | 393 | clean | | 393_credits.png |
| /earth | 393 | clean | | 393_earth.png |
| /essays | 393 | clean | | 393_essays.png |
| /essays/delta-v | 393 | clean | | 393_essays_delta_v.png |
| /explore | 393 | issues | target: 1 under 44: a.scale-source.svelte-17k1m7y "Data: NASA JPL" 170x15 → open: 15 px source link in the scale panel; a 44 px strip would overlap the rows around it | 393_explore.png |
| /explore/hub | 393 | clean | | 393_explore_hub.png |
| /explore/mars | 393 | clean | | 393_explore_mars.png |
| /explore/black-holes/sagittarius-a-star | 393 | issues | target: 1 under 44: a.src.svelte-e6peca "GRAVITY Collaboration 20" 319x18 → open: 18 px credit line link under a figure | 393_explore_black_holes_sagittarius_a_star.png |
| /explore/deep-sky/m31 | 393 | clean | | 393_explore_deep_sky_m31.png |
| /explore/galaxies/lmc | 393 | clean | | 393_explore_galaxies_lmc.png |
| /explore/stars/vega | 393 | clean | | 393_explore_stars_vega.png |
| /explore/structures/laniakea | 393 | clean | | 393_explore_structures_laniakea.png |
| /fleet | 393 | clean | | 393_fleet.png |
| /fleet/atlas-v | 393 | clean | | 393_fleet_atlas_v.png |
| /fly | 393 | issues | target: 9 under 44: a.fly-source.svelte-o2w4cm "Planets: NASA JPL orbita" 98x15 / input.scrub.svelte-o2w4cm "Mission timeline scrubbe" 275x30 / button.fd-stag → open: the scrubber (30 px track) and its 10 px stage ticks, the 15 px source link; the scrub input takes drag, the ticks are secondary | 393_fly.png |
| /gallery | 393 | clean | | 393_gallery.png |
| /gallery/deep-sky | 393 | issues | wrap: div.ui-chip-group "Filter by observatory" 7 items on 3 lines (flex-wrap:wrap) at y=324 → kept: filter chips are a tag list; they wrap left-aligned, every line starts at the margin | 393_gallery_deep_sky.png |
| /iss | 393 | clean | | 393_iss.png |
| /lab (owner) | 393 | issues | wrap: footer.card__learn.svelte-1kossul "Learn more Newton's Prin" 3 items on 2 lines (flex-wrap:wrap) at y=1712 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more Newton's Prin" 3 items on 3 lines (flex-wrap:wrap) at y=3429 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=4151 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 3 lines (flex-wrap:wrap) at y=5359 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 5 items on 3 lines (flex-wrap:wrap) at y=6412 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=7370 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 4 items on 2 lines (flex-wrap:wrap) at y=8454 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=9588 → LAB OWNER<br>wrap: div.nb__add.svelte-4jog1i "Add cell The Rocket Equa" 3 items on 2 lines (flex-wrap:wrap) at y=9795 → LAB OWNER<br>target: 3 under 44: button.lab__view-btn.svelte-9xkyrc.lab__view-btn--on "Notebook" 81x26 / button.lab__view-btn.svelte-9xkyrc "Canvas" 69x26 / button.nb__act → LAB OWNER | 393_lab.png |
| /lab/vis-viva (owner) | 393 | issues | wrap: p.learn "Learn more In the encycl" 3 items on 2 lines (flex-wrap:wrap) at y=1371 → LAB OWNER | 393_lab_vis_viva.png |
| /learn | 393 | clean | | 393_learn.png |
| /library | 393 | clean | | 393_library.png |
| /library/episodes | 393 | issues | target: 2 under 44: a.ep-route.svelte-1uahafj "/" 7x17 / a.ep-route.svelte-1uahafj "/explore" 56x17 → open: 17 px in-text route link inside an episode card | 393_library_episodes.png |
| /live | 393 | clean | | 393_live.png |
| /mars | 393 | clean | | 393_mars.png |
| /mars/mars2 | 393 | clean | | 393_mars_mars2.png |
| /mir | 393 | clean | | 393_mir.png |
| /missions | 393 | issues | target: 1 under 44: a.all-link.svelte-xg5e47 "All launches →" 105x16 → fixed: 44 px tap strip (screen-reader and layout unchanged); the measured box is the 16 px text | 393_missions.png |
| /missions/apollo11 | 393 | clean | | 393_missions_apollo11.png |
| /missions/launches | 393 | issues | wrap: div.ui-chip-group.filter-group.agency-filter "AGENCY" 17 items on 7 lines (flex-wrap:wrap) at y=338 → kept: filter chips are a tag list; they wrap left-aligned, every line starts at the margin | 393_missions_launches.png |
| /moon | 393 | clean | | 393_moon.png |
| /moon/luna9 | 393 | clean | | 393_moon_luna9.png |
| /patches | 393 | clean | | 393_patches.png |
| /plan | 393 | clean | | 393_plan.png |
| /posters | 393 | clean | | 393_posters.png |
| /privacy | 393 | issues | target: 1 under 44: input.svelte-7ke6fz 18x18 → kept: 18 px checkbox inside a full-width label row (the label is the target) | 393_privacy.png |
| /programs | 393 | clean | | 393_programs.png |
| /programs/apollo | 393 | clean | | 393_programs_apollo.png |
| /salyut-7 | 393 | clean | | 393_salyut_7.png |
| /science | 393 | clean | | 393_science.png |
| /science/glossary (owner) | 393 | issues | target: 22 under 44: a.svelte-1s3w7zc "A" 32x32 / a.svelte-1s3w7zc "B" 32x32 / a.svelte-1s3w7zc "C" 32x32 / a.svelte-1s3w7zc "D" 32x32 / a.svelte-1s3w7zc "E"  → SCIENCE OWNER | 393_science_glossary.png |
| /science/reading-list | 393 | clean | | 393_science_reading_list.png |
| /science/orbits (owner) | 393 | issues | target: 1 under 44: a.svelte-1k6bmt9 "SCIENCE" 56x16 → SCIENCE OWNER | 393_science_orbits.png |
| /science/orbits/vis-viva (owner) | 393 | issues | target: 2 under 44: a.svelte-mk168d "SCIENCE" 56x16 / a.svelte-mk168d "ORBITS" 48x16 → SCIENCE OWNER | 393_science_orbits_vis_viva.png |
| /science/watch-list | 393 | clean | | 393_science_watch_list.png |
| /skylab | 393 | clean | | 393_skylab.png |
| /sourcing | 393 | clean | | 393_sourcing.png |
| /stations | 393 | clean | | 393_stations.png |
| /tiangong | 393 | clean | | 393_tiangong.png |
| /venus | 393 | clean | | 393_venus.png |
| /venus/venera-13 | 393 | clean | | 393_venus_venera_13.png |
| /worlds | 393 | clean | | 393_worlds.png |
| / | 360 de | clean | | 360de_home.png |
| /catalog | 360 de | clean | | 360de_catalog.png |
| /cards/mission/apollo11 | 360 de | issues | clip: div.stat.svelte-1a9bpqb "TRÄGERRAKETE Saturn V" scrollW 98 > clientW 96 → kept: /cards is the share-card render stage (fixed 1:1 card for the generator), not a reader route | 360de_cards_mission_apollo11.png |
| /c/mission/apollo11 | 360 de | issues | wrap: div.ui-chip-group.panel-actions.svelte-16g48h3 "Auf der Mondoberfläche D" 3 items on 2 lines (flex-wrap:wrap) at y=204 → kept: the status button takes its own row, FLY THIS MISSION and SHARE share the next (intentional)<br>target: 1 under 44: a.all-link.svelte-xg5e47 "Alle Starts →" 97x16 → fixed: 44 px tap strip (screen-reader and layout unchanged); the measured box is the 16 px text | 360de_c_mission_apollo11.png |
| /colophon | 360 de | clean | | 360de_colophon.png |
| /credits | 360 de | clean | | 360de_credits.png |
| /earth | 360 de | clean | | 360de_earth.png |
| /essays | 360 de | clean | | 360de_essays.png |
| /essays/delta-v | 360 de | clean | | 360de_essays_delta_v.png |
| /explore | 360 de | issues | target: 1 under 44: a.scale-source.svelte-17k1m7y "Daten: NASA JPL" 170x15 → open: 15 px source link in the scale panel; a 44 px strip would overlap the rows around it | 360de_explore.png |
| /explore/hub | 360 de | clean | | 360de_explore_hub.png |
| /explore/mars | 360 de | clean | | 360de_explore_mars.png |
| /explore/black-holes/sagittarius-a-star | 360 de | clean | | 360de_explore_black_holes_sagittarius_a_star.png |
| /explore/deep-sky/m31 | 360 de | clean | | 360de_explore_deep_sky_m31.png |
| /explore/galaxies/lmc | 360 de | clean | | 360de_explore_galaxies_lmc.png |
| /explore/stars/vega | 360 de | clean | | 360de_explore_stars_vega.png |
| /explore/structures/laniakea | 360 de | clean | | 360de_explore_structures_laniakea.png |
| /fleet | 360 de | clean | | 360de_fleet.png |
| /fleet/atlas-v | 360 de | clean | | 360de_fleet_atlas_v.png |
| /fly | 360 de | issues | target: 8 under 44: a.fly-source.svelte-o2w4cm "Planeten: Bahnelemente d" 105x15 / input.scrub.svelte-o2w4cm "Zeitschieber der Mission" 242x30 / button.fd-sta → open: the scrubber (30 px track) and its 10 px stage ticks, the 15 px source link; the scrub input takes drag, the ticks are secondary | 360de_fly.png |
| /gallery | 360 de | clean | | 360de_gallery.png |
| /gallery/deep-sky | 360 de | issues | wrap: div.ui-chip-group "Nach Observatorium filte" 7 items on 3 lines (flex-wrap:wrap) at y=370 | 360de_gallery_deep_sky.png |
| /iss | 360 de | clean | | 360de_iss.png |
| /lab (owner) | 360 de | issues | wrap: div.nb__tools.svelte-4jog1i "Teilen Laborbericht Kart" 5 items on 2 lines (flex-wrap:wrap) at y=470 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren Newtons Pr" 3 items on 3 lines (flex-wrap:wrap) at y=1841 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren Newtons Pr" 3 items on 3 lines (flex-wrap:wrap) at y=3681 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren In der Enz" 3 items on 2 lines (flex-wrap:wrap) at y=4549 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren In der Enz" 3 items on 2 lines (flex-wrap:wrap) at y=5807 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren In der Enz" 5 items on 4 lines (flex-wrap:wrap) at y=6951 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren In der Enz" 3 items on 2 lines (flex-wrap:wrap) at y=8031 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren In der Enz" 4 items on 2 lines (flex-wrap:wrap) at y=9280 → LAB OWNER<br>wrap: footer.card__learn.svelte-1kossul "Mehr erfahren In der Enz" 3 items on 2 lines (flex-wrap:wrap) at y=10537 → LAB OWNER<br>wrap: div.nb__add.svelte-4jog1i "Zelle hinzufügen Die Rak" 3 items on 3 lines (flex-wrap:wrap) at y=10761 → LAB OWNER<br>target: 2 under 44: button.lab__view-btn.svelte-9xkyrc.lab__view-btn--on "Notizbuch" 84x26 / button.lab__view-btn.svelte-9xkyrc "Arbeitsfläche" 103x26 → LAB OWNER | 360de_lab.png |
| /lab/vis-viva (owner) | 360 de | issues | wrap: p.learn "Mehr erfahren In der Enz" 3 items on 2 lines (flex-wrap:wrap) at y=1589 → LAB OWNER | 360de_lab_vis_viva.png |
| /learn | 360 de | clean | | 360de_learn.png |
| /library | 360 de | clean | | 360de_library.png |
| /library/episodes | 360 de | issues | target: 1 under 44: a.ep-route.svelte-1uahafj "/" 7x17 → open: 17 px in-text route link inside an episode card | 360de_library_episodes.png |
| /live | 360 de | clean | | 360de_live.png |
| /mars | 360 de | clean | | 360de_mars.png |
| /mars/mars2 | 360 de | clean | | 360de_mars_mars2.png |
| /mir | 360 de | clean | | 360de_mir.png |
| /missions | 360 de | issues | target: 1 under 44: a.all-link.svelte-xg5e47 "Alle Starts →" 97x16 → fixed: 44 px tap strip (screen-reader and layout unchanged); the measured box is the 16 px text | 360de_missions.png |
| /missions/apollo11 | 360 de | issues | wrap: p.actions "→ In Orrery öffnen DIESE" 2 items on 2 lines (flex-wrap:wrap) at y=3569 → kept: two buttons stacked, left-aligned (intentional wrap) | 360de_missions_apollo11.png |
| /missions/launches | 360 de | issues | wrap: div.ui-chip-group.filter-group.agency-filter "RAUMFAHRTAGENTUR" 17 items on 8 lines (flex-wrap:wrap) at y=338 → kept: filter chips are a tag list; they wrap left-aligned, every line starts at the margin | 360de_missions_launches.png |
| /moon | 360 de | clean | | 360de_moon.png |
| /moon/luna9 | 360 de | clean | | 360de_moon_luna9.png |
| /patches | 360 de | clean | | 360de_patches.png |
| /plan | 360 de | clean | | 360de_plan.png |
| /posters | 360 de | clean | | 360de_posters.png |
| /privacy | 360 de | issues | target: 1 under 44: input.svelte-7ke6fz 18x18 → kept: 18 px checkbox inside a full-width label row (the label is the target) | 360de_privacy.png |
| /programs | 360 de | clean | | 360de_programs.png |
| /programs/apollo | 360 de | clean | | 360de_programs_apollo.png |
| /salyut-7 | 360 de | clean | | 360de_salyut_7.png |
| /science | 360 de | clean | | 360de_science.png |
| /science/glossary (owner) | 360 de | issues | target: 23 under 44: a.svelte-1s3w7zc "A" 32x32 / a.svelte-1s3w7zc "B" 32x32 / a.svelte-1s3w7zc "C" 32x32 / a.svelte-1s3w7zc "D" 32x32 / a.svelte-1s3w7zc "E"  → SCIENCE OWNER | 360de_science_glossary.png |
| /science/reading-list | 360 de | clean | | 360de_science_reading_list.png |
| /science/orbits (owner) | 360 de | issues | target: 1 under 44: a.svelte-1k6bmt9 "WISSENSCHAFT" 96x16 → SCIENCE OWNER | 360de_science_orbits.png |
| /science/orbits/vis-viva (owner) | 360 de | issues | target: 2 under 44: a.svelte-mk168d "WISSENSCHAFT" 96x16 / a.svelte-mk168d "BAHNEN" 48x16 → SCIENCE OWNER | 360de_science_orbits_vis_viva.png |
| /science/watch-list | 360 de | clean | | 360de_science_watch_list.png |
| /skylab | 360 de | clean | | 360de_skylab.png |
| /sourcing | 360 de | clean | | 360de_sourcing.png |
| /stations | 360 de | clean | | 360de_stations.png |
| /tiangong | 360 de | clean | | 360de_tiangong.png |
| /venus | 360 de | clean | | 360de_venus.png |
| /venus/venera-13 | 360 de | clean | | 360de_venus_venera_13.png |
| /worlds | 360 de | clean | | 360de_worlds.png |

## Validation

Specs run on mobile-chromium, mobile-landscape-chromium, desktop-chromium (`--workers=1`): missions-filters-cards, catalogue-pattern-programs-launches,
catalogue-pattern, fly-opening-early-skip, mobile-controls-drawer, mobile-invariants, page-shell, credits, launches-banner, launches-timeline,
launches-i18n-de, mission-panel-action-row, index-links, phone-no-sideways-overflow, fleet, programs-page. mobile: 185 passed, 14 skipped;
landscape: 170 passed, 1 flaky (a first-attempt 30 s wait for `div.launches[data-route-ready]` on a cold dev server, green on retry), 28 skipped;
desktop: 182 passed, 17 skipped. `npm run typecheck`: 0 errors, 5 warnings (none in changed files). eslint and prettier on the changed files: clean.
