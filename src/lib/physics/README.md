# `src/lib/physics/` — the shared physics kernel

The pure, framework-free spaceflight-physics kernel liberated from Orrery's scripted
surfaces (`/fly`, `/plan`, `/explore`). Two consumers import it unchanged: the SvelteKit app
(the `/lab` Physics Lab) and a standalone Node process (the MCP server).

**Governing docs:** PRD-033 + RFC-037 (both incl. Amendment 01) · boundary classification in
epic #458.

## The one rule: this subtree is PURE

Kernel = a **physical quantity** produced by a formula (force, velocity, position, Δv,
time-of-flight, atmosphere, orbit geometry). NOT: cameras, HUDs, shots, framing, sim-clocks,
scene-geometry shapes, or anything about *how Orrery presents/animates* physics.

Enforced by the ESLint `no-restricted-imports` gate on `src/lib/physics/**` (warn during the
S1 move, **error from S1.5**): no `three`, no `svelte`, no `$app/*`, no app-internal `$lib/*`
(components/three/stores/fly/data/…), no DOM globals. Shared `$types/*` and intra-kernel
`$lib/physics/*` imports are allowed.

## Subdirectories (filled during S1.1–S1.4)

| dir | domain |
|---|---|
| `ephemeris/` | JD/GMST/obliquity, JPL-Standish planet positions, alt-az, precession; the Moon (ADR-111): `moon-phases.ts` places the planets' major moons along their orbits (a JPL Horizons fit, 1950–2100, `scripts/ephemeris/bake-moon-phases.ts`); `moon-horizons.ts` is the one Moon, `moonState(jd)` over the JPL Horizons decade files `static/data/ephemeris/moon-<decade>.json` (1900–2100; `null` outside it or before a decade is registered), `moon-horizons-disk.ts` `loadMoonFromDisk` registers them in Node (scripts, tests), `moon.ts` `geocentricMoon` is that Moon in the ecliptic of date and throws `MoonNotLoaded` for an unloaded decade. The app loads decades with `$lib/data/moon` `ensureMoon`, the servers with `server/moon.ts` |
| `transfer/` | Lambert, porkchop grid (`lambert-grid.constants.ts` also holds /plan's destination list and groups, which the Lab's mission card reads), `arrival-path.ts` (the planet-centred arrival: approach hyperbola, capture, flyby or entry, and the act's warped clock, for /fly's arrival act), vis-viva, Kepler, mission-arc, injection, patched-conic; `lambert-geocentric.ts` `geoTransferDv(depDay, tof, site)`, the Earth→Moon cell in 3D in Earth's equatorial frame of date (the Moon's declination sets the plane, the site's parking inclination, plane change and ascent cost the rest), and `moon-launch-sites.ts`, the six sites (`MOON_SITES`, `parseMoonSite`, the sourced azimuths or inclinations, R46–R51; Vostochny and Wenchang are secondary and marked); `free-return.ts`: the circumlunar free return flown in 3D (Earth, Moon and Sun point masses, the Moon on `ephemeris/moon.ts` (the Horizons Moon) and the Sun on the JPL elements from the injection date; the parking orbit in the Moon's plane or inclined as from Kennedy), shot for a perilune height and the entry angle at the entry interface |
| `ascent/` | powered-ascent integrator, Tsiolkovsky, staging, profiles; `escape-curves.ts`: what each rocket sends to a launch energy C3 (published escape performance, RFC-044) |
| `descent/` | per-body EDL integrator, drag, dynamic pressure, atmospheres, Earth's rotation; `capsule-entry.ts`, the Lab entry cards on that integrator; `entry-schedule-bake.ts`, the build-time bake of a predictor-corrector's or PredGuid's bank schedule (`scripts/descent/bake-entry-schedules.ts`; ADR-113); `entry-lookahead.ts`, the Lab's look-ahead fan for Chang'e 5 and Artemis I |
| `cislunar/` | *(real cislunar compute is `transfer/lambert-geocentric`; Tier-1 scene shapes stay app-side)* |
| `satellite/` | TLE parse, Kepler + J2 propagator, look-angles, next-pass |
| `propulsion/` | engine registry, launcher↔engine cross-refs |
| `util/` | Δv parse, per-body gravity/escape tables, light-time, regime bounds, constants |
| `systems/` | the flight computers that steer the engines (ADR-087): `ascent-guidance.ts` (the pitch table, the closed-loop insertion law, lofted boost, direct insertion and the latch onto PEG; one `steerAscent` step returns pitch, engine and the mode that flew), `peg.ts` (Powered Explicit Guidance), `entry-guidance.ts` (range control: the bank solve over the descent integrator and the lift-up hold through a lunar return's first pulse), `apollo-entry-guidance.ts` (the Apollo CMC's closed-loop entry, Comanche 055; its `direct` mode never skips; ADR-104), `entry-predictor.ts` (the numeric predictor-corrector and its shared bank solve `solveBankCos`, run at build time; ADR-113), `powered-descent.ts` (the landing throttle). Pure; each runs on its own in its test |

**One home per core calculation (ADR-112).** Constants in `util/constants.ts`; JD and sim-day in
`sim-day.ts`; sidereal time, obliquity and frames in `ephemeris/`; Kepler's equation in
`ephemeris/kepler.ts`; vis-viva, circular speed and plane change in `mechanics/orbits.ts`; azimuth,
inclination and Earth's rotation speed in `ascent/azimuth.ts`; Earth's atmosphere (US 1976, ascent and
descent) in `descent/descent-atmosphere-tables.ts`; the planets' μ and equatorial radii in
`transfer/planet-gm.ts` (a leaf), surface gravity μ/R² from them; the entry corridor in
`descent/capsule-entry.ts`. Import these; do not re-derive them or copy their constants.

`mechanics/` (classical-mechanics foundation — F=ma, weight, momentum, energy, gravitation)
is **greenfield, added at S2b**, demand-driven per goal — not part of the S1 move.

## Provenance (RFC-037 §4, Amendment 01 A01.2a)

Kernel formulas emit `FigureSpec` figures tagged `provenance.fidelity: 'computed'` ONLY.
App-side producers emit `'geometric'` (analytic scene shapes) or `'replayed-published'`
(authored waypoints); the kernel may not. This is the honesty line, made structural.
