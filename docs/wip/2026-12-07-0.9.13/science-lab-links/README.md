# Science <-> Lab links: audit and proposal (2026-12-07, 0.9.13)

Read-only audit. Nothing in src/, static/, tests/ or scripts/ was changed. Machine-readable list: `proposed-links.json`.

## Summary counts

| Item | Count |
|---|---|
| /science sections | 178 (10 tabs, every `_index.json` id has its base JSON) |
| Lab formulas (cards) in the registry | 65 (goals: 25) |
| Existing Lab -> Science links (a card's `citationKey`) | 53 cards -> 34 distinct sections |
| Cards with no `citationKey` | 12 (touchdown-bounce, visibility-window, newton-second-law, weight, momentum, free-fall, projectile, moon-phase, moon-distance, eclipse-seasons, moon-altitude, planet-altitude) |
| Existing Science -> Lab links | 6 hand-written `see_in_app {route:"/lab"}` entries (generic /lab, no goal or card deep link); 5 of the 6 sections are also in the 34, `mission-phases/skip-entry` is not |
| Sections that get a Lab block from the existing links alone | 35 (34 + skip-entry via its hand link) |
| Proposed new pairs | 41 (18 of them on sections with no Lab link today) |
| Sections with a Lab block after the proposal | 52 of 178 |
| Broken links (target section missing) | 0 (all 53 `citationKey` targets exist as `static/data/science/<tab>/<id>.json`; `citations.test.ts` already guards this) |
| Weak or mismatched existing links | 5 (Table C) |

Findings that change the plan:

1. **The Lab -> Science link lives on the card, not the goal.** Source of truth: `FormulaDef.citationKey` (`'tab/section'`) in `src/lib/physics/registry/*.ts`, rendered by `src/lib/lab/Card.svelte:321` (one "Learn" link) and by `src/routes/lab/[id]/+page.server.ts` (the indexable card page). Goals (`registry/goals.ts`) carry no science field; a goal's links are the union of its cards'.
2. **/lab has no goal deep link.** `src/routes/lab/+page.svelte:34` initialises `selectedGoalId = 'launch-a-rocket'` and never reads the URL (only `?nb=` and `?focus=`). A Science -> Lab link can therefore target `/lab/<formula-id>` (prerendered, indexable, 14 locales) today, but not "open goal X in the Lab" without a small `?goal=` addition.
3. **There is no shared "related sections" mechanism on the section page.** `src/lib/science-links.ts` (`pickScienceLinks`, cap 5) serves panels that link INTO science. The section page renders `see_in_app` (route + English `context_key`) and external `links[{l,u,t}]`, nothing computed.
4. **Stale allowlist text.** `src/lib/science-orphan-detector.test.ts:175-205` says "Lab -> article deep-link pending" for six sections; five now have a `citationKey` inbound link. Only `skip-entry` still has none.
5. **Content gap, not a link gap.** The Moon-phases goal (moon-phase, moon-distance, eclipse-seasons, moon-altitude) has no /science article (no section mentions Moon phases or eclipses). Likewise newton-second-law/weight/free-fall/projectile have only history/newton-principia-1687. Linking cannot fix these; they need sections.

## Table A. Existing links, reversed (the minimum bidirectional set)

One row per /science section that a Lab card points at through `citationKey`. The Lab -> Science direction exists today; the Science -> Lab direction exists only for the six sections marked `hand`.

| Science section | Lab cards (formula ids) | Goals that contain them | Reverse today |
|---|---|---|---|
| mission-phases/ascent-guidance | ascent-guidance | apollo-round-trip | hand (generic /lab) |
| mission-phases/deorbit-corridor | deorbit-burn, entry-corridor | land-on-earth, land-on-venus, probe-jupiter | none |
| mission-phases/edl | airbags-check | land-on-mars | none |
| mission-phases/entry-footprint | entry-range-control | entry-computer | hand (generic /lab) |
| mission-phases/entry-heating | entry-heating | land-on-earth, land-on-venus, land-on-titan, probe-jupiter | none |
| mission-phases/gravity-turn | ascent-to-orbit | reach-orbit | none |
| mission-phases/launch | launch-site | launch-a-rocket | none |
| mission-phases/lifting-entry | entry-steering | entry-computer, apollo-round-trip | hand (generic /lab) |
| mission-phases/orbit-insertion | reach-orbit-verdict | launch-a-rocket | none |
| mission-phases/propulsive-landing | descent-burn, powered-descent, soft-landing-check, retro-descent | land-on-the-moon, land-on-mercury, apollo-round-trip, land-on-earth, land-on-mars, land-on-venus, land-on-titan | none |
| mission-phases/terminal-velocity | terminal-velocity | land-on-earth, land-on-mars, land-on-venus, land-on-titan, probe-jupiter, land-on-mercury | none |
| orbits/cislunar-orbits | cislunar-transfer | reach-the-moon, apollo-round-trip | none |
| orbits/escape-velocity | solar-escape-velocity, escape-verdict | leave-the-solar-system, plan-a-mission | hand (generic /lab) |
| orbits/hill-sphere | micro-g-surface | touch-small-world | none |
| orbits/inclination | frozen-orbit, launch-azimuth | choose-an-orbit | none |
| orbits/keplerian-orbit | iss-pass, orbital-velocity | catch-the-iss, reach-orbit, reach-the-moon, land-on-the-moon, land-on-mercury | none |
| orbits/orbit-regimes | orbit-regime, constellation-coverage, ground-track-shift | choose-an-orbit, catch-the-iss | none |
| orbits/special-orbits | geostationary-altitude | choose-an-orbit | none |
| orbits/sun-synchronous | sun-synchronous | choose-an-orbit | none |
| orbits/synodic-period | planet-elongation, max-elongation, retrograde-motion | observe-the-sky | hand (generic /lab) |
| orbits/vis-viva | vis-viva | reach-the-moon | none |
| porkchop/what-is-a-porkchop | launch-window, porkchop | get-to-mars, plan-a-mission | none |
| propulsion/c3 | heliocentric-escape-dv | leave-the-solar-system | none |
| propulsion/dv-budget | dv-to-orbit, delta-v-margin | launch-a-rocket, apollo-round-trip, reach-the-moon, land-on-the-moon, get-to-mars, land-on-mercury | none |
| propulsion/engine-clustering | engine-count, booster-count, cluster-thrust | scale-a-rocket | none |
| propulsion/oberth-effect | oberth-departure-dv | leave-the-solar-system, plan-a-mission | none |
| propulsion/rocket-stages | rocket-sizing, staging | scale-a-rocket | none |
| propulsion/specific-impulse | engine-performance | engines-of-the-world | none |
| propulsion/thrust-and-twr | thrust-from-flow, twr, liftoff-thrust | launch-a-rocket, land-on-the-moon, scale-a-rocket | none |
| propulsion/tsiolkovsky | tsiolkovsky | launch-a-rocket, engines-of-the-world | none |
| scales-time/light-minute | signal-latency | choose-an-orbit | none |
| transfers/gravity-assist | gravity-assist, assist-chain | leave-the-solar-system, plan-a-mission | none |
| transfers/hohmann-transfer | hohmann-transfer | reach-the-moon | none |
| transfers/patched-conics | interplanetary-transfer | get-to-mars, plan-a-mission | none |

Hand-written reverse links with no forward link: mission-phases/skip-entry (no card cites it).

## Table B. Proposed new pairs

`card:` is a formula id (a card, page `/lab/<id>`); `goal:` is a goal id. Confidence is mine, from the card doc comments and section summaries, not from a run.

| Science section | Lab | Confidence | Reason |
|---|---|---|---|
| propulsion/specific-impulse | card:tsiolkovsky | high | Isp is the rocket equation card input; the section explains the number the dial asks for. |
| propulsion/specific-impulse | card:staging | medium | staging card takes Isp as an input (ispS). |
| propulsion/tsiolkovsky | card:staging | high | stage ceiling is the rocket equation dv = ve ln(1/eps) applied per stage. |
| propulsion/tsiolkovsky | card:engine-performance | medium | card derives ve = Isp*g0, "the ONLY engine parameter in the rocket equation". |
| propulsion/tsiolkovsky | goal:launch-a-rocket | high | the goal builds up to and then wires the rocket-equation dv into the verdict. |
| propulsion/engine-types | card:engine-performance | medium | card looks up real engines across the registry (goal engines-of-the-world compares them). |
| propulsion/fuels-and-oxidizers | goal:engines-of-the-world | medium | goal compares engines burning different propellant pairs; verify each engine row names its propellant before shipping. |
| propulsion/throttling-and-gimbaling | card:powered-descent | high | card flies the same throttle schedule (poweredDescentThrottle) the section explains. |
| propulsion/v-infinity | card:oberth-departure-dv | high | card input is the hyperbolic excess speed v-infinity. |
| propulsion/dv-budget | card:reach-orbit-verdict | high | the verdict is a dv budget (capacity vs required) check; replaces the mismatched orbit-insertion link. |
| propulsion/dv-budget | card:interplanetary-transfer | medium | shows the total dv a transfer costs, the budget the section describes. |
| propulsion/thrust-and-twr | goal:launch-a-rocket | medium | goal contains the twr and thrust-from-flow cards (derived from existing card links; no new data needed). |
| history/tsiolkovsky-equation-1903 | card:tsiolkovsky | high | the card is the 1903 equation; the history entry is its story. |
| history/newton-principia-1687 | card:newton-second-law | high | F = ma is Newton second law, the Principia content. |
| history/newton-principia-1687 | card:momentum | medium | momentum is the Principia quantity of motion; rocket thrust derives from it. |
| history/apollo-11-1969 | goal:apollo-round-trip | high | goal replays the Apollo ascent, trans-lunar coast, powered descent and entry. |
| orbits/synodic-period | card:launch-window | high | the card is titled synodic period (lab.f.synodic); the section already links the lesson but not the card. |
| scales-time/sidereal-synodic | card:launch-window | medium | same card; the section contrasts sidereal and synodic periods. |
| orbits/special-orbits | card:frozen-orbit | high | special-orbits lists "frozen" orbits by name; the card currently points at inclination only. |
| orbits/vis-viva | card:hohmann-transfer | medium | the transfer burns come from vis-viva at the two apsides; verify against the kernel (mechanics/orbits hohmannTransfer) before shipping. |
| orbits/cislunar-orbits | goal:reach-the-moon | medium | derived from existing card link (cislunar-transfer). |
| transfers/hohmann-transfer | card:interplanetary-transfer | high | the card is an interplanetary Hohmann transfer (its own doc comment). |
| transfers/hohmann-transfer | card:cislunar-transfer | high | minimum-energy trans-lunar coast is a Hohmann half-ellipse (doc comment). |
| transfers/transfer-ellipse | card:hohmann-transfer | high | card emits the geocentric transfer-ellipse figure. |
| transfers/patched-conics | card:cislunar-transfer | high | TLI/LOI dv are patched-conic values per the card doc comment. |
| transfers/lambert-problem | card:porkchop | high | card runs the real Lambert solver over a departure x time-of-flight grid. |
| transfers/lambert-problem | card:cislunar-transfer | medium | TLI/LOI come from the geocentric Lambert kernel. |
| transfers/coplanar-trajectories | card:interplanetary-transfer | medium | card assumes coplanar circular orbits (lab.assume.coplanar). |
| transfers/free-return | goal:reach-the-moon | medium | goal connection panel tells the Apollo 13 free-return story (lab_conn_rtm_apollo13). |
| porkchop/dv-heatmap | card:porkchop | medium | card renders the dv-coloured porkchop grid. |
| porkchop/contour-reading | card:porkchop | medium | card shows the valleys = launch windows reading. |
| mission-phases/trans-x-injection | card:cislunar-transfer | high | the card computes TLI explicitly. |
| mission-phases/trans-x-injection | card:oberth-departure-dv | high | departure burn from a low parking orbit onto an escape trajectory. |
| mission-phases/orbit-insertion | card:cislunar-transfer | high | the card also computes LOI, the lunar-orbit insertion burn. |
| mission-phases/launch | card:ascent-to-orbit | high | the Launch + Ascent section covers what the card simulates. |
| mission-phases/launch | card:launch-azimuth | medium | azimuth and site bonus are launch planning. |
| mission-phases/launch | card:dv-to-orbit | medium | gravity and drag losses on the way up. |
| mission-phases/skip-entry | card:entry-steering | high | lunar-return entry at ~11 km/s where the skip appears (the section own see_in_app text names this lesson). |
| mission-phases/ballistic-coefficient | card:terminal-velocity | high | card derives vt = sqrt(2mg/(rho A Cd)), the mass-over-drag-area balance. |
| mission-phases/edl | goal:land-on-mars | high | goal is the entry-descent-landing chain on Mars. |
| mission-phases/skycrane | card:airbags-check | medium | card doc comment: airbags do not scale, hence the sky-crane. |


## Table C. Existing links that look wrong or weak

| Card | Points at | Problem | Suggestion |
|---|---|---|---|
| reach-orbit-verdict | mission-phases/orbit-insertion | Mismatch: orbit-insertion is the LOI/MOI braking burn; the card is "does your dv capacity reach LEO". | Re-point to propulsion/dv-budget (in Table B) or mission-phases/launch. |
| frozen-orbit | orbits/inclination | Weak: the card is a frozen orbit; the section lists them under special-orbits. | Keep, add orbits/special-orbits (Table B). |
| micro-g-surface | orbits/hill-sphere | Weak: card is surface gravity on a comet or asteroid. | Keep until a small-body-gravity section exists. |
| ground-track-shift | orbits/orbit-regimes | Weak: generic. | Keep; no ground-track section exists. |
| iss-pass | orbits/keplerian-orbit | Weak: generic. | Keep. |

Not proposed (considered and rejected as not a genuine topic match): sputnik-1957 <- orbital-velocity (loose); keplers-laws <- any card (no card exposes period vs semi-major axis); orbits/disposal-end-of-life <- deorbit-burn (crew capsule vs satellite disposal); scales-time/au and scales-time/frames <- interplanetary-transfer; mission-phases/dsn <- signal-latency; planets/sub-solar-and-terminator <- moon-phase; every propulsion entry for ion, sail, fusion, antimatter, laser (no Lab card models them).

## Implementation proposal (not implemented)

**Where.** In `src/routes/science/[tab]/[section]/+page.svelte`, a new `<section class="try-in-lab">` after the `see_in_app` block and the museums/observatories components, directly before the external `learn-more` block, so the page ends: read, see in the app, try it in the Lab, external links. Same `page-section-label` heading style as its neighbours.

**Source of truth.** Keep `citationKey` as the card's primary link and add one optional field next to it in `FormulaDef` (`src/lib/physics/spec.ts`): `alsoScience?: string[]` (`'tab/section'`). New card pairs from Table B go there; goal pairs are derived from goal membership, so no goal field is needed (the goal-level rows in Table B are shown for reading and come from the cards a goal contains, except where noted as a goal-only pair, which would need a goal `science` field). Both directions then read the same data: the Card renders `citationKey` plus `alsoScience` (cap with `pickScienceLinks`), and the section page renders every card whose `citationKey`/`alsoScience` names it plus the goals containing those cards.

**Do not import the registry into the science page.** The registry pulls the physics kernel into the client bundle. Instead a build script (pattern: `scripts/build-science-index.ts`) writes `static/data/science/lab-links.json` as `{ "tab/section": { cards: [{id, titleKey}], goals: [{id, titleKey}] } }`, chained into `validate-data` so a stale file fails the build. The page loads it with the existing `get<>()` data client in `+page.ts`; card and goal titles come from `_lab-titles.<locale>.json`, written by the same script from the Lab messages (2026-12-07: importing the Lab table cost the page 50 KB and broke the route budget). Both files are now `_`-prefixed so the doc counts do not take them for sections. Targets: cards `localHref('/lab/<id>')`; goals `localHref('/lab?goal=<id>')` once `+page.svelte` seeds `selectedGoalId` from that param (about five lines; until then show cards only).

**Labels and i18n.** One new paraglide key, `science_try_in_lab` ("TRY IT IN THE LAB", beside `science_see_in_app` / `science_learn_more` at `messages/en-US.json:2030-2046`), plus optionally `science_try_in_lab_lesson` ("Lesson") to mark goal rows. Both need all 14 locales: edit `messages/en-US.json` and the 13 others by hand with the `scripts/i18n-tools/` kit, glossary first (AGENTS.md "i18n rules"); `check-i18n-coverage` and `check-i18n-en-source` fail the build otherwise. `scripts/i18n-tools/gen-lab-messages.mjs` regenerates `src/lib/lab/messages/*.ts` from the same files, so run it too. Retire the six hand-written `see_in_app` `/lab` entries once the block ships (their English `context_key` text would duplicate it); update the stale reasons in `science-orphan-detector.test.ts` and extend its Pattern F regex to read `alsoScience`.

**Test (bidirectionality).** New `src/lib/lab-science-links.test.ts`, node env, imports `REGISTRY`, `GOALS` and reads `static/data/science/lab-links.json`:
1. for every formula `f` and every `s` in `[f.citationKey, ...f.alsoScience]`, `lab-links.json[s].cards` contains `f.id` (Lab -> Science implies Science -> Lab);
2. every card id in the JSON has that section in its own `citationKey`/`alsoScience` (no reverse-only links);
3. every goal listed for a section contains a card listed for it;
4. every key resolves to `static/data/science/<tab>/<id>.json` (extends the `citations.test.ts` guard to `alsoScience`);
5. the JSON equals what the build script regenerates (no drift).
Optional Playwright check: `/science/propulsion/tsiolkovsky` shows a link to `/lab/tsiolkovsky`.

**Cost.** About 41 additions across the registry files, the build script, one component block, two message keys x 14 locales, and the test. The `citations.test.ts` ratchet (`>= 52` internal citations) is unaffected.

## What I could not verify

- No code was run (no tsx, vitest or build). Registry data came from regex extraction over `src/lib/physics/registry/*.ts` (65 `FormulaDef` blocks, 53 with `citationKey`, consistent with the `>= 52` ratchet) and goal paths from `goals.ts` (25 goals); I did not diff that against a live `REGISTRY` dump.
- Several Table B reasons rest on card doc comments, not on reading each compute function (notably orbits/vis-viva <- hohmann-transfer, propulsion/fuels-and-oxidizers <- engines-of-the-world, propulsion/specific-impulse <- staging, seen only as the `ispS` input in the signature).
- Human titles for 14 of 25 goals did not resolve in `messages/en-US.json` with my key guess, so goals are named by id.
- transfers/free-return <- reach-the-moon rests on the goal's connection panel text only; the cislunar card itself is a Hohmann coast.
- Section bodies were not read beyond title and intro; "genuine topic match" is judged from titles, intros and registry comments.
- The 13 locale overlays of the six hand-written `see_in_app` `/lab` entries were not inspected.
