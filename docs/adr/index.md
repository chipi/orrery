# ADR Index

| Doc | Title | Status | Date |
|---|---|---|---|
| TA | Technical Authority | v3.2 | Jul 2026 |
| ADR-001 | Three.js 0.185.1 as 3D renderer (upgraded from r128, #203) | Accepted (amended Jul 2026) | Apr 2026 |
| ADR-002 | Vanilla JS, no framework | Superseded by ADR-011, ADR-012 | Apr 2026 |
| ADR-003 | Vite as bundler | Superseded by ADR-012 | Apr 2026 |
| ADR-004 | Hash-based client-side routing | Superseded by ADR-013 | Apr 2026 |
| ADR-005 | nginx + Docker Compose deployment | Superseded by ADR-014 | Apr 2026 |
| ADR-006 | JSON files for mission data | Accepted | Apr 2026 |
| ADR-007 | Separate nginx volume for data | Accepted | Apr 2026 |
| ADR-008 | Lambert solver in Web Worker | Accepted | Apr 2026 |
| ADR-009 | Free-return flyby as mission scenario | Accepted | Apr 2026 |
| ADR-010 | Keplerian half-ellipses for transfer arc | Accepted | Apr 2026 |
| ADR-011 | TypeScript throughout | Accepted | Apr 2026 |
| ADR-012 | SvelteKit as application framework | Accepted | Apr 2026 |
| ADR-013 | History API routing | Accepted | Apr 2026 |
| ADR-014 | GitHub Actions CI + GitHub Pages preview | Accepted | Apr 2026 |
| ADR-015 | Vitest + Playwright testing | Accepted | Apr 2026 |
| ADR-016 | All external assets resolved at build time | Accepted | Apr 2026 |
| ADR-017 | Paraglide-js i18n + locale overlay architecture | Accepted | Apr 2026 |
| ADR-018 | Mobile-first design, bottom sheet panels | Accepted | Apr 2026 |
| ADR-019 | JSON schema validation on PR via ajv | Accepted | Apr 2026 |
| ADR-020 | Canonical mission JSON schema | Accepted (closes RFC-002) | Apr 2026 |
| ADR-021 | Documentation site at /docs/ via VitePress | Accepted | Apr 2026 |
| ADR-022 | Lambert worker message protocol | Accepted (closes RFC-003) | Apr 2026 |
| ADR-023 | Porkchop plot mobile interaction (RFC-006 Option C) | Accepted (closes RFC-006) | Apr 2026 |
| ADR-024 | Mission URL sharing | Accepted (closes RFC-004) | Apr 2026 |
| ADR-025 | Accessibility tier-1 contract | Accepted (closes RFC-005) | Apr 2026 |
| ADR-026 | Multi-destination porkchop | Accepted (closes RFC-007) | Apr 2026 |
| ADR-027 | Mission flight params + timeline navigator | Accepted (closes RFC-009) | Apr 2026 |
| ADR-028 | Outer planets + dwarf planets in /plan | Accepted (closes RFC-008) | May 2026 |
| ADR-029 | Service worker via @vite-pwa/sveltekit | Accepted (closes Theme C.C1) | May 2026 |
| ADR-030 | /fly trajectory math: pure-function isolation + per-mission validation | Accepted | May 2026 |
| ADR-031 | i18n language list and rollout waves | Accepted (closes RFC-010) | May 2026 |
| ADR-032 | Font and script strategy (Wave 1) | Accepted (closes RFC-010) | May 2026 |
| ADR-033 | Translation workflow: LLM-only first-pass | Accepted (closes RFC-010) | May 2026 |
| ADR-034 | Math rendering: KaTeX server-rendered at build | Accepted (closes RFC-011) | May 2026 |
| ADR-035 | Diagram authoring pipeline: hand-drawn SVG, sources committed | Accepted (closes RFC-011) | May 2026 |
| ADR-036 | `?`-chip cross-screen pattern: click navigates, hover tooltip on desktop | Accepted (closes RFC-011) | May 2026 |
| ADR-037 | Shared `surface-site` type, deferred shared `<SurfaceMap>` component | Accepted (closes RFC-012 OQ-1) | May 2026 |
| ADR-038 | Per-body 2D projection: Mars equirectangular, Moon orthographic dual-disc | Accepted (closes RFC-012 OQ-2) | May 2026 |
| ADR-039 | Bidirectional cross-link contract: site panels ↔ mission cards | Accepted (closes RFC-012 OQ-4) | May 2026 |
| ADR-040 | ISS Explorer diagrammatic model + asset pipeline | Accepted (closes RFC-013 OQ-1) | May 2026 |
| ADR-041 | ISS module pickability contract (`userData.moduleId`) | Accepted | May 2026 |
| ADR-042 | ISS Explorer low-end fallback (list + perf heuristics) | Accepted | May 2026 |
| ADR-043 | Serbian Cyrillic font gate for `sr-Cyrl` | Accepted | May 2026 |
| ADR-044 | CJK font strategy for Wave 2 locales | Accepted | May 2026 |
| ADR-045 | RTL strategy for Arabic locale | Accepted | May 2026 |
| ADR-046 | Agency-first build-time imagery sourcing | Accepted | May 2026 |
| ADR-047 | Provenance manifests + license stewardship | Accepted | May 2026 |
| ADR-048 | Tiangong Explorer asset pipeline and nav placement | Accepted (closes RFC-014 OQ-1) | May 2026 |
| ADR-049 | Tiangong module pickability and scene graph | Accepted | May 2026 |
| ADR-050 | Tiangong Explorer low-end fallback (`?view=list` + heuristics) | Accepted | May 2026 |
| ADR-051 | Outbound learn-link stewardship | Accepted (closes RFC-015) | May 2026 |
| ADR-052 | Spaceflight Fleet schema + bidirectional cross-reference contract | Accepted (closes RFC-016) | May 2026 |
| ADR-053 | Fleet imagery: hero, anatomy SVG, mission patch, crew portrait sourcing | Accepted (closes RFC-016) | May 2026 |
| ADR-054 | Fleet i18n strategy: locale overlay parity at 137 × 14 | Accepted (closes RFC-016) | May 2026 |
| ADR-055 | Science Lens + multi-layer attribute-on-`<html>` state | Accepted | May 2026 |
| ADR-056 | Deterministic e2e readiness signals: `data-*` attributes + `window.__pickAt` test hooks | Accepted | May 2026 |
| ADR-057 | Narrow exception to "no client storage": one functional cookie for explicit locale override | Accepted (closes #73 Gap 2) | May 2026 |
| ADR-058 | Cislunar view: Earth-centered second camera + per-mission Moon trajectory profiles | Accepted | May 2026 |
| ADR-061 | Surface hotspots are regions, not points (axis-aligned `region_bounds` on `SurfaceSite`) | Accepted | May 2026 |
| ADR-062 | Sphere → flat ground patch transition at deep zoom | Accepted | May 2026 |
| ADR-063 | Web container: nginx:alpine with host bind-mounts (no custom Dockerfile after Amendment) | Accepted | May 2026 |
| ADR-064 | Pipeline runner: single `tsx`-entrypoint image, `docker compose run --rm` on-demand, no scheduler service | Accepted | May 2026 |
| ADR-065 | Live `/data` surface: host bind-mount of `./static/data`, pipelines write, web reads, no rebuild between refreshes | Accepted | May 2026 |
| ADR-066 | Docker-stack e2e CI workflow — Playwright against the running compose stack | Accepted | May 2026 |
| ADR-067 | Sentry as client-side error-tracking layer (errors only, env-var-gated, no committed secrets) | Accepted | May 2026 |
| ADR-068 | Grafana Cloud Agent as docker-stack log shipper (profile-gated, env-var-gated, silent without credentials) | Superseded (→ shared node Alloy + VictoriaLogs, ADR-121) | May 2026 |
| ADR-069 | Three-layer overlay-completeness policy (validate-data check + opt-in smoke pre-push + AGENTS.md rule) | Accepted | May 2026 |
| ADR-070 | Split docs deploy from app deploy (CI-gated docs, e2e-gated app) | Accepted | May 2026 |
| ADR-071 | Consolidate e2e workflows: docker-e2e becomes the canonical Playwright gate; delete e2e.yml | Accepted | May 2026 |
| ADR-072 | Shared `SurfaceScene.svelte` for rocky-body surface routes + 23 drift consolidations between /moon and /mars | Accepted | May 2026 |
| ADR-073 | Surface texture LOD via per-region insets (Layer A) + 2K → 4K base swap (Layer B); no tile streaming | Accepted | May 2026 |
| ADR-074 | Panorama schema v2 + spatial-context renderer; commit to "exhibit, not embed" | Accepted | May 2026 |
| ADR-075 | Narrow exception #2 to no-client-storage — `orrery_tour` cookie for Curator Tour resume | Accepted | Jun 2026 |
| ADR-076 | /plan ships Mars-only porkchop in v0.7; multi-destination deferred to v0.8 | Accepted | Jun 2026 |
| ADR-077 | /fly throne-of-glory iconic-shot architecture (body wiring + cislunar hold detector + per-event compositions + race-free test hooks) | Accepted | Jun 2026 |
| ADR-078 | Mobile wrapper reshaped: iOS-first + stream-heavy bundle (reverses RFC-018 Android-first + §8.2) | Accepted | Jul 2026 |
| ADR-079 | Asset-origin spine + source/derived separation + WebP delivery | Accepted | Jul 2026 |
| ADR-080 | Responsive image size ladder + srcset delivery (mobile · web · Google TV) | Accepted | Jul 2026 |
| ADR-081 | Self-hosted Umami analytics (env-var-gated, no committed IDs) | Accepted | Jul 2026 |
| ADR-082 | Telemetry environment ladder (dev → staging → prod, isolated GlitchTip + Umami projects) | Accepted (staging rung superseded by ADR-097) | Jul 2026 |
| ADR-084 | Decompose the `data.ts` mega-client into `$lib/data/` submodules | Accepted | Aug 2026 |
| ADR-085 | Geocentric Earth→Moon porkchop on `/plan` (μ-parameterized Lambert + `kind: helio\|geo` tag + TLI/LOI ∆v, reuses `geocentricMoon`) | Accepted | Aug 2026 |
| ADR-086 | Earth→(planetary moon) multi-leg porkchops on `/plan` | Accepted | Aug 2026 |
| ADR-087 | Kernel "systems" layer: guidance/control controllers separated from physics engines | Accepted | Aug 2026 |
| ADR-088 | Downrange DOF + range-control entry guidance (the entry computer flies the flight) | Accepted | Aug 2026 |
| ADR-089 | Super-circular loft/skip model for lifting atmospheric entry | Accepted | Aug 2026 |
| ADR-090 | Flight-map grand hero: a whole-mission scientific diagram per capstone/milestone | Accepted | Aug 2026 |
| ADR-083 | Mobile runtime environment switcher (internal builds only; release prod-locked) | Superseded by ADR-097 | Jul 2026 |
| ADR-091 | Station TLEs in the served /data overlay, one server-side fetcher (no browser→Celestrak) | Accepted | Sep 2026 |
| ADR-092 | Analytics opt-out + GPC/DNT signals + `/privacy` disclosure page; no consent banner | Accepted | Sep 2026 |
| ADR-093 | Journey instrumentation, event naming for Umami reports, no session replay | Accepted | Sep 2026 |
| ADR-094 | Server-side observability for lab-api and mcp (GlitchTip errors, OTLP traces, internal `/metrics`, access logs, Umami tool events, LiteLLM→Langfuse metadata) | Accepted | Oct 2026 |
| ADR-095 | Eccentric planets, the JPL reference and vector v∞ in the shared transfer model (`/fly`, `/plan`, Lab porkchops) | Accepted | Nov 2026 |
| ADR-096 | Indexable entity pages (missions, fleet, sites, bodies, Lab formulas) and the SEO surface: head tags, JSON-LD, split sitemaps, mirror noindex, the `check-seo` gate | Accepted | Nov 2026 |
| ADR-097 | No staging tier: releases go straight to prod, GitHub Pages serves only the docs (supersedes the staging parts of ADR-014, 070, 071, 082, 083) | Accepted | Nov 2026 |
| ADR-098 | Per-locale UI message catalogues: Paraglide output split into per-locale modules loaded before render, stubs keep `m.<key>()` | Accepted | Nov 2026 |
| ADR-099 | Mir: one station model in metres, built up by date, shared by /mir, its AR replay and the T-15 and STS-71 dockings | Accepted | Nov 2026 |
| ADR-100 | ISS: one station model in metres, built up by date, shared by /iss, its AR replay, the line-up and the Demo-2 and TM-31 dockings; replaces the diagram model | Accepted | Nov 2026 |
| ADR-101 | /fly direction: every mission its own film; a per-mission table (era look, real onboard cameras, signature moment, tone) steers the directors, shots only where their facts hold | Proposed | Nov 2026 |
| ADR-102 | Skylab: the showcase model, tagged and merged by module, as the /skylab station page; its timeline is the launch and the three crews | Accepted | Dec 2026 |
| ADR-103 | Salyut 7: one dated model in metres, two parts (the station and Kosmos 1686) and Soyuz T-14, as the /salyut-7 station page; its timeline is the launch, ten crews and Kosmos 1686 | Accepted | Dec 2026 |
| ADR-104 | The Apollo CMC's closed-loop entry guidance (a port of the Colossus entry steering) flies the nine lunar returns; the constant-bank solve stays for the other guided entries | Accepted | Dec 2026 |
| ADR-105 | Skip entries: Artemis I and Chang'e 5 and 6 came home on the CMC port (amended 2026-12-27: Chang'e on the predictor-corrector, Artemis on PredGuid, ADR-113), named as Orion's PredGuid and Chang'e's skip phases, on declared aerodynamics inside sourced bounds | Accepted | Dec 2026 |
| ADR-106 | Shader warm-up: no shader program links while a /fly scene is in view; `warmShaders` (issue, force, one hidden frame; sliced or parallel by capability), acts revealed after it, a link-counting guard spec (closes RFC-042) | Accepted | Dec 2026 |
| ADR-107 | One mission event list: `flight.events` in the base record, each event with an id, `time_precision` and a `source` (baseline for the unsourced); overlay text keyed by id; folds the editorial `events`, `flight_events` and `mergeFlightEvents`; amends ADR-020 | Proposed | Dec 2026 |
| ADR-108 | One 3D Lambert solver in the kernel (Izzo 2015) and a universal-variable propagator for every caller; porkchops in 3D, grids unclamped with `null` for no transfer, checked against NASA Glenn's handbook, JPL Small-Body Mission Design and flown missions at their own dates, shown and credited on /plan, the Lab and MCP (closes RFC-043) | Accepted | Dec 2026 |
| ADR-109 | The /fly arrival act: a planet-centred act (a cut, wide-close-wide, through one kernel) for every /plan flight, moon trip, landing and catalog orbiter, from JPL Horizons conics; the timeline takes a list of acts; supersedes UXD-042's host-arc statement | Accepted | Dec 2026 |
| ADR-110 | Transfers that loop the Sun: the kernel's Lambert solver takes `{ revs, branch }`; /plan's LOOPS charts for Mercury, Venus, Mars and Bennu from 16 baked family grids, each on its own axis; `loops` and `branch` in the URL, /fly, the Lab and MCP; Magellan's Type IV as the flown reference (closes RFC-045) | Accepted | Dec 2026 |
| ADR-111 | One Moon from JPL Horizons (1900–2100, 20 decade files, mobile streams the decades outside 2000–2049) for the sky, the Lab, /plan and /fly; the Earth→Moon chart in 3D from six launch sites (six baked grids, five streamed on mobile; `site` in /plan, /fly, the Lab and MCP); /fly flies a /plan Moon flight in the real planes from its site's window; Apollo 11 the only flown reference (closes RFC-046) | Accepted | Dec 2026 |
| ADR-112 | One home in the kernel for every core calculation: constants, time and frames, Kepler, vis-viva, azimuth and Earth's rotation, the US 1976 atmosphere for ascent and descent, μ/R² surface gravity, the integrator's Moon-landing price, the flown entry corridor; every surface (/plan, /fly, the Lab, MCP) imports it | Accepted | Dec 2026 |
| ADR-113 | A predictor-corrector entry guidance, run at build time: the bank it commands baked into the profile (`entryBankSchedule`), flown by the browser; Chang'e 5 and 6 on it, Apollo and Artemis on the CMC (closes RFC-047) | Accepted | Dec 2026 |
