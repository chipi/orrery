# Orrery

The orbital mechanics tools NASA uses to reach Mars, rebuilt for anyone who's curious. Real physics, real missions from Sputnik to Artemis II, in **14 languages**. Beautiful, educational, self-hostable.

[![CI](https://github.com/chipi/orrery/actions/workflows/ci.yml/badge.svg)](https://github.com/chipi/orrery/actions/workflows/ci.yml)
[![docker-e2e](https://github.com/chipi/orrery/actions/workflows/docker-e2e.yml/badge.svg)](https://github.com/chipi/orrery/actions/workflows/docker-e2e.yml)
[![Live](https://img.shields.io/badge/live-orrerylearn.com-4ecdc4?style=flat)](https://www.orrerylearn.com/)
[![Latest tag](https://img.shields.io/github/v/tag/chipi/orrery?label=release&color=4ecdc4)](https://github.com/chipi/orrery/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev/)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8)](docs/adr/ADR-029.md)
[![Privacy: aggregate only](https://img.shields.io/badge/privacy-aggregate%20only-success)](#privacy)
[![i18n](https://img.shields.io/badge/i18n-14%20locales-blue)](docs/guides/i18n-style-guide.md)

![Orrery — solar system explorer](docs/screenshots/hero-explore-3d.png)

## What it is

A browser-based **solar system explorer**, **mission simulator**, **encyclopedia**, and **station explorer** rolled into one. It uses the same orbital mechanics behind real mission planning — Keplerian orbits, Lambert solvers, porkchop plots, vis-viva, Tsiolkovsky — and presents them in a way that a curious person can understand by doing.

The name comes from a mechanical model of the solar system. That is exactly what Orrery does, at the scale of a screen.

**No backend. No database. No personal data.** A static SPA you can self-host, install as a PWA, and use offline after first load. The only telemetry on the live site (`orrerylearn.com`) is **self-hosted**, aggregate-only usage analytics via [Umami](#privacy) plus crash reports — cookieless, no fingerprinting, no PII, no cross-site tracking, and never used to identify you.

## Live

**<https://www.orrerylearn.com/>** — every screen, fully offline-capable after first load. (`chipi.github.io/orrery` forwards here; GitHub Pages serves only the project docs.)

First-time visitors land on a 30-second orientation page (`/`) — what Orrery is, three ways in (explore the solar system, take the Curator Tour, how it works), and a grid of cards linking to every route. Returning users skip past in one click via the nav.

Every mission, spacecraft and launcher, landing site, planet, moon and small body, star, deep-sky object, and Lab calculator also has its own page — `/missions/apollo11`, `/fleet/saturn-v`, `/moon/apollo11`, `/explore/europa`, `/lab/tsiolkovsky` — in all 14 languages, so search engines and shared links reach it directly ([ADR-096](docs/adr/ADR-096.md)).

![](docs/screenshots/00-landing.png)

Available in **14 languages, all at 100% UI parity**: English · Español · Français · Deutsch · Português (BR) · Italiano · Nederlands · 中文 · 日本語 · 한국어 · हिन्दी · العربية (RTL) · Русский · Српски (Cyrillic). Browser locale is auto-detected on first visit (per ADR-057, locale picks persist via a small functional cookie — no tracking; see [Privacy](#privacy) for the full, non-PII client-state list).

## The screens

The nav (left to right): **HOME** · **EXPLORE** · **WORLDS** · **FLY** · **PLAN** · **CATALOG** · **LEARN**. EXPLORE, WORLDS, CATALOG and LEARN open a menu; each also has a hub page of its own (`/explore/hub`, `/worlds`, `/catalog`, `/learn`).

| Group | Routes |
|---|---|
| EXPLORE | `/explore` — the eight scales, from the solar system to the cosmic web |
| WORLDS | `/earth` · `/moon` · `/mars` · `/venus` |
| FLY · PLAN | `/fly` · `/plan` |
| CATALOG | `/programs` · `/missions` (and `/missions/launches`) · `/fleet` · `/iss` · `/tiangong` · `/mir` · `/live` |
| LEARN | `/essays` · `/science` · `/lab` |
| Footer | `/gallery` (`/gallery/deep-sky`, `/posters`, `/patches`) · `/credits` · `/colophon` · `/library` · glossary · about |

| Screen | What it shows |
|---|---|
| **Solar System Explorer** (`/explore`) | Real-time 3D / 2D orrery across **eight nested scales** — Solar System · Stellar Neighborhood · Milky Way · Local Group · Local Sheet · Virgo Supercluster · Laniakea · Cosmic Web — with one level picker, one scale bar (KM · AU · LY · PC) and the same left-edge **INDEX** panel at every scale (search, kind chips, a ↗ to the object's own page). The solar-system scale draws 8 planets + 5 dwarf planets + 2 comets + ʻOumuamua, with togglable visibility layers and clickable bodies; a planet's panel has OVERVIEW · GALLERY · TECHNICAL · MISSIONS tabs. Stars and deep-sky objects open a panel with an **IN THE SKY** tab: the constellation figure with the object marked, its position, the nearest bright star, the best months, how high it climbs from your latitude, and what shows it (naked eye, binoculars, telescope) — all computed from the object's own RA / Dec and magnitude. Live physics overlays behind the Science Lens (gravity, velocity, centripetal, apsides + true anomaly, sphere-of-influence rings, hover info cards). |
| **Mission Configurator** (`/plan`) | 11,200-cell Lambert porkchop plot per destination — Earth → 22 destinations in five groups (Inner system · Asteroids · Jupiter system · Saturn system · Outer system; the planetary moons fly their host planet's arc) with LANDING / FLYBY toggle. **Mission Sandbox**: pin one cell, click another → ΔDEP / ΔTOF / Δ∆v compare. 13 rockets to choose from, real ∆v budget. **FLY MISSION** (enabled only while the rocket's ∆v holds) opens `/fly` with the picked dates, destination and rocket carried over. |
| **Mission Arc** (`/fly`) | Fly a mission — live telemetry, transfer arc as a true Keplerian two-point ellipse with Sun at focus, fuel model, timeline scrubber. Every flight opens on a briefing card (START WITH LAUNCH · SKIP TO LANDING · PROCEED TO SIMULATION). **The launch** plays the ascent under a seeded camera director — the same launch always replays the same shots, different launches differ — from a vertical rise off the real pad of the launch site and year (16 pad models: the Apollo launch umbilical tower, the Shuttle service structures, the Soviet R-7 and Proton pads, the Falcon transporter-erector, the SLS mobile launcher, …), lit by the Sun at the pad at the real launch time where the data has one (`?cam=classic` keeps the old fixed camera; reduced motion gets hard cuts). The 2D view fits the flight and draws only the active destination. Heliocentric missions auto-zoom across DEPARTURE → CRUISE → APPROACH, with the camera close to Earth at launch, pulled back across cruise, then pulled in toward the destination as it arrives. At each flyby and arrival the camera cuts into a **multi-camera cinematic montage** (#371) — wide establish → chase → hero → pulled-back "catapult" — with the close passage in slow motion so the gravity-assist swing reads. Moon missions auto-switch into a dedicated **cislunar view** (ADR-058) anchored at Earth — every mission's per-profile trajectory geometry (Apollo free-return figure-8, Artemis II hybrid free-return at 9,200 km periselene, Chandrayaan-3 multi-burn spiral, Chang'e 5 LOR, etc.), with the camera zooming in as Orion / the lander / the orbiter reaches the Moon. **Phase markers** mark every mission event (launch, TLI, LOI, descent, EDL, arrival, ...) — click any dot to jump the sim to that moment, with a science chip linking to the matching `/science` chapter. The same overlay works on Mars + outer-system missions (Mariner 4 → Voyager 2 Grand Tour → New Horizons → Hope Probe) via `flight.interplanetary_profile` waypoints. **Flight Director banner** narrates 5 physics phases. CAPCOM panel with mission events. **Conic-section side panel** detects ellipse / parabola / hyperbola live. |
| **Mission Catalog** (`/missions`) | **141** historical, planned, and concept missions, 1957 → 2031 — Earth orbit (46), Moon (37), Mars (24), Venus (6), Jupiter (5), Saturn (4), Mercury (3), the Sun (3), plus comets, asteroids, Neptune and Pluto — every agency, every outcome, replayable. One page pattern shared with the fleet, the programs and the launches: a nine-tile **era strip** (First Steps 1957–61 → Mars Era 2030+, each tile a flagship photo with its count and agency dots) over agency chips that carry one palette (dot, name, count), search, sort and a GRID / LIST toggle, and photo cards with an agency bar, a status pill and a one-line story. Per-mission flight params with caveat banners (RECONSTRUCTED / SPARSE / UNKNOWN). Sub-page **[`/missions/launches`](https://www.orrerylearn.com/missions/launches)** — a live upcoming-launch calendar (PRD-020) sourced from Launch Library 2 + GCAT with per-row provenance, on the same pattern (month-grouped list or grid, era strip by launch year, provider chips). |
| **Programs** (`/programs`) | **42** national and commercial programs — Apollo, Artemis, Ariane, Buran, Cassini, Chandrayaan, the commercial stations, Project Kuiper and more — on the same era strip (by start year), agency chips and grid / list pattern. Each program page carries its missions, hardware and milestones. |
| **Earth Orbit** (`/earth`) | ISS, Tiangong, Hubble, JWST, Gaia, Chandra, XMM, LRO + the four GNSS constellations on a logarithmic scale around a 3D Earth, with SURFACE · LAUNCHPADS · MUSEUMS · OBSERVATORIES · ORBITERS chips and an orbit ruler (LEO → L2). Real inclinations, real altitudes. Atmosphere shell layer (Kármán line, 100 km) and **ozone-hole layer** (polar depletion zones) lens-gated. |
| **Moon Map** (`/moon`) | 21 surface sites across 7 nations plus 9 orbiters — Apollo through Chandrayaan-3, the capability ladder that made Mars possible. Eight rover and astronaut **traverses** are drawn in the Mars line style (colour ramp by distance driven, kilometre milestones, a landing ring; the Chang'e 3 and Chandrayaan-3 routes are labelled approximate). **4-tier zoom-aware surface hotspots** (PRD-014): Tier 0 silhouettes at overview → Tier 1 3D models at mid-zoom → Tier 2 LROC-NAC patches at close-zoom → Tier 3 equirectangular panoramas via **"Stand at site"**. Orbital-regime ruler + tidal-lock indicator lens-gated. |
| **Mars Surface Map** (`/mars`) | Equirectangular 2D map + 3D globe — 16 surface sites (rovers, landers, sample-return) + 11 orbital probes, with rover traverse paths overlaid as cross-linked routes. The same **4-tier hotspot stack** (silhouette → 3D model → HiRISE patch → "Stand at site" panorama) runs across the Moon and Mars hotspot set (74 entries). Atmosphere shell (~120 km) + orbital-regime ruler lens-gated. |
| **ISS Explorer** (`/iss`) | The full station — **18 modules** (every USOS + ROS module + visitors) with raycast pickability, hover outlines, sun-tracking solar arrays, microgravity-axes overlay (zenith/nadir, prograde/retrograde, port/starboard). Per-module ANATOMY tabs with hand-drawn schematics. **9 visiting-spacecraft diagrams** (Crew Dragon, Cargo Dragon, Cygnus, Soyuz MS, Progress MS, HTV-X, Starliner, Shenzhou, Tianzhou). |
| **Tiangong Explorer** (`/tiangong`) | China's space station — Tianhe core + Wentian + Mengtian labs (4 module overlays) with sun-tracking gallium-arsenide arrays. 2D blueprint views (top + side). Same module-pickability + microgravity-frame overlays as `/iss`. |
| **Mir Explorer** (`/mir`) | The Soviet and Russian station as completed in 1996 — the core, Kvant-1, Kvant-2, Kristall, Spektr, Priroda and the Docking Module, with Soyuz TM, Progress M and Space Shuttle Atlantis docked. The same model flies the Soyuz T-15 and STS-71 dockings on `/fly` (ADR-099).
| **Science Encyclopedia** (`/science`) | **175 sections across 13 tabs** — Scales & Time · Planets · Exoplanets · Orbits · Transfers · Porkchop · Propulsion · Mission Phases · Space Stations · Life in Space · Observation · Cosmology · History (plus a Glossary, a Space-101 editorial landing page, and Reading-list / Watch-list cards). KaTeX-rendered formulas. Hand-coded SVG diagrams with a fail-closed integrity gate on every build. Cmd-K search. Cross-screen `?`-chips deep-link from any other screen straight to the relevant chapter. |
| **Spaceflight Fleet** (`/fleet`) | **299 entries × 12 categories** (crewed spacecraft, cargo spacecraft, launchers, engines, landers, orbiters, rovers, observatories, stations, space suits, constellations, launch sites) bidirectionally cross-linked to missions + sites, on the catalogue page pattern (era strip, agency chips, search, sort) with a GRID / LIST / LINE-UP toggle — LINE-UP compares the launchers, or the capsules and spacecraft, at scale. Per-entry detail panel with GALLERY + **ANATOMY** (198 hand-generated cutaways: 158 spacecraft and 40 launcher sketches) + TECHNICAL + LEARN tabs, and one **MISSIONS** tab listing every mission the craft flew. Locale overlays for all 299 × 14 = 4,186 entries. |
| **Essays** (`/essays`) | **13** long-form essays in one spiral story, *The Long View* — how we find our way out there, get off the ground, go farther, and what seventy years of it adds up to. |
| **Physics Lab** (`/lab`) | First-principles physics, one goal at a time ("Launch a rocket", …): a notebook of calculator cards with live figures on the blueprint grid, share links, a lab report and save / load. Every calculator also has its own page (`/lab/tsiolkovsky`). |
| **Live** (`/live`) | The permanent ISS stream and launches happening now or soon, watched in-app and credited to the official channels. |

The **`/gallery`** hub collects the visual collections — **deep-sky** images from Webb, Hubble and Chandra (`/gallery/deep-sky`), the **posters**, and **insignia** (`/patches`: authentic public-domain NASA program and mission patches, credited in full; where a program never had a patch, or none exists under a free licence, the sourcing wall says so). Plus read-only pages: **`/credits`** (per-image provenance manifest + text-source attributions), **`/library`** (bill-of-links across the entire app — every outbound LEARN link with native-language priority and freshness gating), **`/posters`** (27 original art-print posters in three style families — vintage screen-print, modern comic, photoreal & future — AI-generated, then captioned and ORRERY-wordmarked in-house; click any poster for the full-resolution JPG), and **`/colophon`** (the bill-of-materials for Orrery's *original* content — every hand-made poster, diagram, anatomy plate, and 3D model, with how each was produced).

| Explorer | Configurator | Mission Arc (heliocentric) |
|---|---|---|
| ![](docs/screenshots/01-explore.png) | ![](docs/screenshots/02-plan.png) | ![](docs/screenshots/03-fly-curiosity.png) |
| **Launch director (Apollo 11, LC-39A)** | **Mission Arc (cislunar)** | **Mission Catalog** |
| ![](docs/screenshots/19-fly-launch-director.png) | ![](docs/screenshots/03-fly-artemis2-cislunar.png) | ![](docs/screenshots/04-missions.png) |
| **Spaceflight Fleet** | **Programs** | **Launches** |
| ![](docs/screenshots/16-fleet-catalogue.png) | ![](docs/screenshots/17-programs-catalogue.png) | ![](docs/screenshots/18-launches-catalogue.png) |
| **Earth Orbit** | **Moon Map** | **Moon traverse (Apollo 17)** |
| ![](docs/screenshots/05-earth.png) | ![](docs/screenshots/06-moon.png) | ![](docs/screenshots/22-moon-traverse.png) |
| **Mars Surface** | **ISS Explorer** | **Tiangong Explorer** |
| ![](docs/screenshots/07-mars.png) | ![](docs/screenshots/08-iss.png) | ![](docs/screenshots/09-tiangong.png) |
| **Deep-sky: IN THE SKY** | **Science Encyclopedia** | **Science Lens (live physics)** |
| ![](docs/screenshots/20-explore-in-the-sky.png) | ![](docs/screenshots/10-science-landing.png) | ![](docs/screenshots/11-science-lens-iss.png) |
| **Gallery** | **Credits** | **Library** |
| ![](docs/screenshots/21-gallery.png) | ![](docs/screenshots/14-credits.png) | ![](docs/screenshots/15-library.png) |

## The Science Lens — turning the simulator into a textbook

Toggle the lens (top-nav icon) and every 3D scene gets a layer of live physics annotations:

- **Spheres of influence** — translucent rings showing where each body's gravity dominates.
- **Hover info cards** — live numbers (heliocentric speed, distance, gravity, light-time) on any planet.
- **Gravity vectors · Velocity vectors · Centripetal arrows** — log-scaled arrows so all are visible at once, with values printed at the tip so you can compare magnitudes across planets.
- **Apsides + true anomaly** — perihelion / aphelion markers + a live `ν = 42°` callout that travels with the body.
- **Engine-off coast preview** — dotted projection of where the spacecraft would drift if the engine cut right now.
- **Conic-section family** — names the current arc shape (circle / ellipse / parabola / hyperbola) live from specific orbital energy.
- **Microgravity axes** — zenith/nadir, prograde/retrograde, port/starboard on station scenes.
- **Atmosphere shells**, **tidal-lock indicator**, **ozone holes** — lens-gated atmospheric and rotational layers.

The **Flight Director banner** on `/fly` adds 5-phase narration (Departure · Trans-X Injection · Cruise · Approach · Arrival), each phase deep-linking to the corresponding `/science` section. **Why? popovers** explain individual numeric labels in context across every panel, and the **Mission Sandbox** layered onto the porkchop lets you pin one cell and click another to compare ΔDEP / ΔTOF / Δ∆v side-by-side.

Eight of these layers are wired into both `/fly` scenes — heliocentric for interplanetary, cislunar for Moon missions — so the same physics overlay reads correctly whether you're watching Curiosity coast to Mars or Apollo 17 swing around the far side of the Moon.

Casual users see clean scenes. Curious users opt-in to the entire physics layer.

## Try a mission

The 141 missions in the catalog include flown classics, outer-system landmarks, recent flights, and a handful of concept missions. Moon missions open in the cislunar view (Earth at origin, real Earth-Moon scale); everything else stays heliocentric:

| Pick | Why |
|---|---|
| `?mission=apollo11` | First crewed lunar landing — cislunar view shows the free-return figure-8, parking orbit, lunar orbit, descent + ascent |
| `?mission=apollo13` | Aborted lunar landing — free-return flyby + no LOI; closest-approach altitude visible past the Moon's far side |
| `?mission=artemis2` | The 2026 lunar flyby that inspired this project — hybrid free-return at 9,200 km periselene |
| `?mission=chandrayaan3` | Multi-burn Earth-bound spiral up to TLI, then a lunar spiral down to soft landing |
| `?mission=change5` | Lunar-orbit-rendezvous sample-return — orbiter stays in orbit while lander descends, ascends, docks |
| `?mission=curiosity` | One-way Mars landing — watch the live Mars dot meet the spacecraft at arrival |
| `?mission=mariner4` | First Mars flyby (1964) — short transit, real launch window |
| `?mission=galileo` | Outer-system gravity assist via Venus + Earth + Earth en route to Jupiter |
| `?mission=starship-mars-crew` | SpaceX's long-term crewed Mars round-trip architecture |
| `?mission=tianwen1` | China's first Mars mission |

## Why it matters

Orrery makes a few claims a screen reader can verify:

- **Real physics.** Keplerian two-body orbital mechanics. Lagrange-Gauss short-way Lambert solver. Vis-viva for heliocentric velocity. Tsiolkovsky for fuel. KaTeX-rendered formulas in the encyclopedia. All constants from IAU + JPL + agency mission reports — every number cited.
- **Real missions.** 141 base mission JSON files with editorial overlays in 14 locales. ∆v ledgers from NASA mission reports, JPL trajectory reconstructions, agency press kits. Moon missions carry a `flight.cislunar_profile` block (parking orbit, TLI ∆v + C3, translunar geometry type, lunar arrival altitude / periselene, return ∆v); Mars + outer-system missions carry a parallel `flight.interplanetary_profile` block (heliocentric waypoints, transfer type). Both are parsed by the trajectory builders to render each mission's actual flight architecture (ADR-058). Every entry has a `data_quality` honesty flag (MEASURED / RECONSTRUCTED / SPARSE / UNKNOWN).
- **Real images.** Agency-first build-time imagery sourcing per [ADR-046](docs/adr/ADR-046.md): NASA / ESA / ISRO / CNSA / JAXA / KARI / Roscosmos before Wikimedia fallback. Per-image provenance manifest. Public [`/credits`](https://www.orrerylearn.com/credits) page. Lightbox attribution on every gallery thumbnail.
- **Real outbound links.** Per-link provenance per [ADR-051](docs/adr/ADR-051.md): every external LEARN link is sourced, validated, and freshness-gated. Native-language priority for non-US entities (Roscosmos before NASA's mirror, ISRO before press releases). Public [`/library`](https://www.orrerylearn.com/library) bill-of-links.
- **Real translation.** Each language follows its own space-agency glossary (ESA Spanish, JAXA Japanese, CNSA Mandarin, etc.) — not literal machine translation. See [`docs/guides/i18n-style-guide.md`](docs/guides/i18n-style-guide.md).
- **Real accessibility.** Axe-core CI gate across 11 routes at zero critical violations. Screen-reader-only parallel navigation on the 6 canvas routes (every clickable marker reachable as a `<button>`). `prefers-reduced-motion` honoured everywhere; full RTL for Arabic. Locale-aware alt-text auto-generated from the image-provenance manifest.

## Audio narration (v0.7 ship — en-US)

Every primary route has a Guide-persona screen episode plus, on the high-density routes, additional Atmospheric Moves (`/`, `/moon`, `/mars`, `/plan`, `/missions`) and Enthusiast object-level deep-dives. **33 logical episodes, each voiced in two providers (Google Cloud Neural2 + ElevenLabs) so the overlay's A/B switcher lets you compare on the fly.**

Open the audio overlay via the waveform icon in the nav (between the menu hamburger and the locale switcher). The overlay surfaces:

- **For-this-screen inventory** — episodes anchored to the current route, persona-tagged.
- **All-episodes inventory** — the full 33 with route + duration + heard-state tags.
- **Take a tour** — two auto-advancing playlists: the **Curator Tour** (21 episodes, ~66 min) and the longer **Curator Extended Tour** (31 episodes, ~87 min, interleaving 10 enthusiast deep-dives). Route-by-route auto-navigation, prev / stop / next controls, timed directive banners, and resume-where-you-left-off (the `orrery_tour` cookie, ADR-075). The complete episode inventory is on [`/colophon`](https://www.orrerylearn.com/colophon).
- **Provider A/B switcher** — flip between Google and ElevenLabs mid-playback; position preserved.
- **Captions** (CC button) — VTT track with auto-on triggers for `prefers-reduced-motion`, muted-at-start, and slow `effectiveType`. Transcript `.txt` download per episode.
- **Deep-link share** — `?audio={episode-id}` opens the overlay + auto-loads the matching episode.

Every episode carries its origin on /credits — text authorship (Claude-drafted / human-authored / etc.) and voice provider per row. Operator-side details: [`docs/guides/audio-pipeline-setup.md`](docs/guides/audio-pipeline-setup.md). v0.8 adds Anthropic translation pipeline + 12-locale Curator Tour.

## Privacy

**Analytics — [Umami](https://umami.is/), self-hosted, aggregate-only.** The live site at `orrerylearn.com` loads a single Umami `script.js` from our **self-hosted** Umami at `analytics.orrerylearn.com` (behind Cloudflare, origin-locked — the data never leaves our own infrastructure to a third party). It records anonymous **page-view counts per route** and a handful of structured custom events (`mission-load`, `lens-toggle`, `science-section-view`, `locale-switch` — see [`src/lib/analytics.ts`](src/lib/analytics.ts) for the full list). That is the entire collected dataset, and it **never identifies individuals** — it is aggregate usage only.

Umami is **cookieless**, does **no fingerprinting**, captures **no PII**, has **no cross-site tracking**, and is GDPR / CCPA-compliant out of the box. Telemetry runs on a **two-rung environment ladder** so the public prod dataset only ever reflects real visitors: **prod** (`orrerylearn.com`) reports to its own Umami site, and the maintainer's **local `vite dev`** reports to a *separate*, dedicated dev site reachable only over our private Tailscale network. `vite preview`, the screenshot pipeline, and e2e runs stay silent (no baked config). Self-hosters who clone Orrery get **zero analytics by default** — the prod env vars aren't in their CI, and the dev site's host resolves only on our tailnet, so a fork is silent *by construction* until they point it at their own Umami ([ADR-081](docs/adr/ADR-081.md)).

**No IndexedDB, no third-party fonts at runtime** (every asset resolved at build time per [ADR-016](docs/adr/ADR-016.md)). Client-side state is deliberately minimal and carries no PII: **three functional cookies** — `orrery_locale` (1-year, written *only* when you click a locale chip; auto-detected locales never write it — [ADR-057](docs/adr/ADR-057.md)), `orrery_tour` (30-day, Curator-Tour resume position — [ADR-075](docs/adr/ADR-075.md)), and `orrery_analytics_optout` (1-year, written only if you switch analytics off on [/privacy](https://www.orrerylearn.com/privacy) — [ADR-092](docs/adr/ADR-092.md)), each written only on a deliberate action (`orrery_tour` and `orrery_analytics_optout` are `SameSite=Lax`; `orrery_locale` is written by Paraglide, which sets only `path` + `max-age` — see the [ADR-057](docs/adr/ADR-057.md) amendment) — plus a few device-local `localStorage` keys for rendering preferences (`orrery.qualityTier`, debug mode, offline downloads); settings, no PII. Locale preference also lives in the URL — bookmark `?lang=ja` and you have your locale; share it and they have theirs.

**Error tracking — [Sentry SDK](https://sentry.io/) → self-hosted [GlitchTip](https://glitchtip.com/), errors only, no PII, fork-silent.** The SDK sends only unhandled JavaScript exceptions and unhandled promise rejections to our **self-hosted GlitchTip** at `telemetry.orrerylearn.com` — not a third-party SaaS — on the same two-rung ladder as analytics: **prod** and the maintainer's **local `vite dev`** each report to a *separate* GlitchTip project (tagged `environment=prod|dev`, and in dev also by git worktree), so an error's origin is never ambiguous and dev noise never lands in the prod project. No performance tracing, no Web Vitals, no session replay. `sendDefaultPii: false` is set explicitly, and a `beforeSend` hook strips URL query parameters and hash, nulls request headers + cookies, and sets `user.ip_address` to `0.0.0.0` (the discard sentinel); `ui.input` breadcrumbs are dropped entirely. Self-hosters who clone Orrery and build their own fork get **zero error traffic by default** — the prod DSN isn't in their CI secrets, and the dev DSN's host resolves only on our tailnet, so the SDK stays silent *by construction* before any network request fires ([ADR-067](docs/adr/ADR-067.md)). See [`src/lib/observability/sentry.ts`](src/lib/observability/sentry.ts) for the full scrubber.

## Getting started

Requirements: Node 22+, npm 10+.

```bash
git clone https://github.com/chipi/orrery
cd orrery
npm install
```

### Development

```bash
npm run dev              # dev server at http://localhost:5273
npm run test             # Vitest unit tests
npm run test:e2e         # Playwright e2e (build runs first)
npm run typecheck        # svelte-check + i18n compile
npm run lint             # prettier + eslint
npm run validate-data    # ajv schema + image provenance + license allowlist + diagram integrity
npm run preflight        # full CI mirror: typecheck + lint + test + validate-data + build (run before pushing)
```

### Build

```bash
npm run build            # production SPA in ./build (adapter-static); ends with the link and SEO gates
npm run preview          # serve ./build at http://localhost:5273
npm run docs:build       # VitePress docs site at docs/.vitepress/dist
```

### Docker (local stack)

A `docker-compose.yml` stack runs the production-shape artefact locally — an nginx image (`ops/docker/Dockerfile.web`) serving the built bundle, plus an on-demand pipeline-runner container with the full Node + gdal toolchain. See **[docs/guides/docker-stack.md](docs/guides/docker-stack.md)** for setup, troubleshooting, and the architecture (RFC-024).

```bash
npm run docker:e2e       # build, (re)create web, smoke-check, run Playwright (http://localhost:8080 in the primary)
npm run docker:e2e -- --skip-build --smoke-only   # just recreate + check web on the current build/
npm run docker:down      # stop the stack
```

On-demand pipeline runs without needing system gdal on your host:

```bash
npm run docker:fetch-launches      # refresh launches manifest
npm run docker:images:hotspots     # Mars/Moon orbital imagery
npm run docker:validate-data       # ajv + provenance + diagrams
```

First pipeline invocation builds the runner image (~10-15 min on Apple Silicon — `gdal-async` source-compile against system gdal); subsequent invocations start in seconds. Web tier production deploy (VPS + Caddy + GHCR) is deferred to a future RFC.

### Deploy

Merge to `main`, then `gh workflow run "Deploy to prod VPS (orrery)" --ref main` — the app goes straight to the self-hosted VPS and `validate-prod` checks it (there is no staging tier). GitHub Pages serves only the project docs (`.github/workflows/deploy-docs.yml`). See [`docs/ops/deploy-prod-vps.md`](docs/ops/deploy-prod-vps.md).

## Documentation

The full architecture and concept documentation is published at **<https://chipi.github.io/orrery/docs/>** — VitePress with local search and sidebar navigation.

| Document | Read it for |
|---|---|
| [User guide](docs/guides/user-guide.md) | How each of the eleven screens works — the read-this-first guide for the live app |
| [00 Introduction](docs/concept/00_Introduction.md) | What this package is and how to read it |
| [01 Vision](docs/concept/01_Orrery_Vision.md) | Why Orrery exists — the Moon-to-Mars narrative |
| [02 Project Concept](docs/concept/02_Project_Concept.md) | Full synthesis — what Orrery is, does, and means |
| [03 Data Catalog](docs/concept/03_Data_Catalog.md) | Every source, constant, mission schema, credit format |
| [05 Design System](docs/concept/05_Design_System.md) | Colour, typography, components, screen patterns |
| [Mission trajectories](docs/guides/mission-trajectories.md) | Operator guide for adding a new mission's waypoints + phase markers (cislunar + heliocentric) |
| [i18n style guide](docs/guides/i18n-style-guide.md) | Per-language glossary for translators |
| [`docs/adr/`](docs/adr/) | 95 ADRs (ADR-001 through ADR-097) — locked decisions (Status / Decision / Rationale / Consequences). ADR-058 covers the cislunar `/fly` view (third amendment extends to Mars + outer-system via `interplanetary_profile`). See **[`docs/adr/TA.md`](docs/adr/TA.md)** for the single-page architecture map. |
| [`docs/rfc/`](docs/rfc/) | RFCs for technical questions; closed RFCs become ADRs |
| [`docs/prd/`](docs/prd/) | Product requirements per screen (PRDs 008–011 cover the four routes added in v0.4–v0.5: /science · /mars · /iss · /tiangong) |
| [`docs/uxs/`](docs/uxs/) | UX specifications per screen, the [information architecture](docs/uxs/IA.md), the UX decision records ([`decisions/`](docs/uxs/decisions/README.md), UXD-001 to UXD-049) and the [change inventory](docs/uxs/CHANGE-INVENTORY.md) |
| [`CLAUDE.md`](CLAUDE.md) | Engineering constraints + locked decisions for AI / human contributors |

**If you read one document:** read [02 Project Concept](docs/concept/02_Project_Concept.md). It is the complete synthesis.

**If you want to add a mission:** read [03 Data Catalog](docs/concept/03_Data_Catalog.md) for the JSON schema; then [Mission trajectories](docs/guides/mission-trajectories.md) for the waypoint + phase-marker workflow.

**If you want to translate Orrery:** read [the i18n style guide](docs/guides/i18n-style-guide.md) and follow any locale's overlay tree under `static/data/i18n/<code>/` as a template.

## Physics

- Keplerian orbital mechanics, J2000 epoch (correct enough to teach, fast enough for a browser)
- Lambert solver: Lagrange-Gauss short-way formulation, 52 iterations, 11,200 cells
- Two-point Keplerian transfer ellipse with Sun at focus (`transferEllipse`) — both endpoints pin to live planet positions
- Earth-Centred-Inertial cislunar trajectory builder (`buildCislunarTrajectory`, ADR-058) — parking orbit → TLI coast → lunar-arrival phase (orbit / spiral / flyby / impact / orbit-and-land) → optional TEI coast → re-entry, with the lunar phase rendered in a moon-frame group that tracks the Moon's heliocentric drift each frame
- Vis-viva for heliocentric velocity telemetry
- Tsiolkovsky rocket equation for payload / fuel calculations
- Logarithmic radial scale for Earth orbit: `EARTH_VIS_R + LOG_K × log₁₀(1 + alt_km / 100)`
- Specific orbital energy ε for live conic-section classification on `/fly`

All constants documented in [03 Data Catalog](docs/concept/03_Data_Catalog.md) with IAU sources. The `/science` encyclopedia carries the same numbers and derivations with KaTeX-rendered proofs.

## Data

Mission data lives in plain JSON files — one per mission — served statically. No database, no backend. Adding a mission is editing a JSON file. Adding a language is adding a folder under `static/data/i18n/<code>/`.

Image sourcing per [ADR-046](docs/adr/ADR-046.md): **agency-first** — NASA Images API + ESA + ISRO + CNSA + JAXA + KARI + Roscosmos before Wikimedia Commons fallback. Per-image provenance manifest at `static/data/image-provenance.json` (auto-generated, AJV-validated). Every credit is accurate. Public [`/credits`](https://www.orrerylearn.com/credits) page lists every image, every text source, every logo.

Outbound LEARN links per [ADR-051](docs/adr/ADR-051.md): per-link provenance manifest at `static/data/link-provenance.json` (AJV-validated), agency-portal native-language priority, freshness-checked by `scripts/check-learn-links.ts`. Public [`/library`](https://www.orrerylearn.com/library) page lists every outbound link.

## Stack (production)

| Concern | Tool | ADR |
|---|---|---|
| Framework | SvelteKit (adapter-static) | [ADR-012](docs/adr/ADR-012.md) |
| Language | TypeScript, `strict: true` | [ADR-011](docs/adr/ADR-011.md) |
| Bundler | Vite | [ADR-012](docs/adr/ADR-012.md) |
| 3D rendering | Three.js r128, local bundle | [ADR-001](docs/adr/ADR-001.md) |
| 2D rendering | Canvas API |  |
| Mission data | Static JSON files | [ADR-006](docs/adr/ADR-006.md) |
| Schema validation | ajv | [ADR-019](docs/adr/ADR-019.md) |
| i18n | Paraglide-js + locale-overlay JSON | [ADR-017](docs/adr/ADR-017.md) |
| Encyclopedia math | KaTeX server-rendered at build | [ADR-034](docs/adr/ADR-034.md) |
| Encyclopedia diagrams | Hand-coded SVG with integrity gate | [ADR-035](docs/adr/ADR-035.md) |
| Lambert solver | Web Worker | [ADR-008](docs/adr/ADR-008.md) |
| External assets | Resolved at build time | [ADR-016](docs/adr/ADR-016.md) |
| Imagery sourcing | Agency-first; NASA = fallback | [ADR-046](docs/adr/ADR-046.md) |
| Image provenance | Per-image manifest, fail-closed validate | [ADR-047](docs/adr/ADR-047.md) |
| LEARN-link stewardship | Per-link provenance + freshness gate | [ADR-051](docs/adr/ADR-051.md) |
| Tests | Vitest unit + Playwright e2e | [ADR-015](docs/adr/ADR-015.md) |
| Deployment | GitHub Actions + Pages | [ADR-014](docs/adr/ADR-014.md) |

## Contributing

Orrery is open source. Contributions welcome in three areas:

**Data** — add a mission, correct a date, update a status. Edit the JSON; no JavaScript required. See [03 Data Catalog](docs/concept/03_Data_Catalog.md).

**Translation** — add a locale by adding `messages/<code>.json` plus `static/data/i18n/<code>/`. The [i18n style guide](docs/guides/i18n-style-guide.md) is the binding glossary.

**Physics + code** — file a correction if a number is wrong (every constant has a source in 03). New screens, performance improvements, accessibility, mobile layout. Read the [architecture map](docs/adr/TA.md) and [`CLAUDE.md`](CLAUDE.md) before opening a PR.

## License

- **Code:** MIT — see [LICENSE](LICENSE). MIT covers the code only.
- **Orrery's own text, translations, diagrams and artwork:** CC BY 4.0 — see [CONTENT-LICENSE.md](CONTENT-LICENSE.md).
- **Agency and third-party images, textures, audio and models:** each keeps its own licence, named per file in the provenance records and on [`/credits`](https://www.orrerylearn.com/credits). Nothing here relicenses them.

All agency logos, mission imagery, scientific data, and outbound links used in Orrery remain the property of their respective owners. They are used here for educational identification and attribution only, in a non-commercial context. See the [`/credits`](https://www.orrerylearn.com/credits) page in the live app and [03 Data Catalog](docs/concept/03_Data_Catalog.md) for full credit format and licensing details per source.

### Bill of materials

Three complete inventories of "what is in this app and where it came from", each maintained as code so they cannot drift from reality:

- **[Tech BOM](docs/TECH-BOM.md)** — every npm package shipped or used at build time, with version + license. Auto-generated from `node_modules` by `npm run build-tech-bom`; license-audited fail-closed in CI ([`scripts/build-tech-bom.ts`](scripts/build-tech-bom.ts)).
- **[Image BOM](static/data/image-provenance.json)** — every image, with source URL, license, attribution. Generated by `npm run build-image-provenance` (ADR-047). Browse the human-readable view at [`/credits`](https://www.orrerylearn.com/credits).
- **[Link BOM](static/data/link-provenance.json)** — every outbound LEARN link, with source agency + locale. Generated by `npm run build-link-provenance` (ADR-051). Browse at [`/library`](https://www.orrerylearn.com/library).
