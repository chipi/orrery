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
| `ephemeris/` | JD/GMST/obliquity, JPL-Standish planet positions, Moon, alt-az, precession |
| `transfer/` | Lambert, porkchop grid (`lambert-grid.constants.ts` also holds /plan's destination list and groups, which the Lab's mission card reads), `arrival-path.ts` (the planet-centred arrival: approach hyperbola, capture, flyby or entry, and the act's warped clock, for /fly's arrival act), vis-viva, Kepler, mission-arc, injection, patched-conic; `free-return.ts`: the circumlunar free return flown in 3D (Earth, Moon and Sun point masses, the Moon on the `ephemeris/moon.ts` model and the Sun on the JPL elements from the injection date; the parking orbit in the Moon's plane or inclined as from Kennedy), shot for a perilune height and the entry angle at the entry interface |
| `ascent/` | powered-ascent integrator, Tsiolkovsky, staging, profiles; `escape-curves.ts`: what each rocket sends to a launch energy C3 (published escape performance, RFC-044) |
| `descent/` | per-body EDL integrator, drag, dynamic pressure, atmospheres; `capsule-entry.ts`, the Lab entry cards on that integrator |
| `cislunar/` | *(real cislunar compute is `transfer/lambert-geocentric`; Tier-1 scene shapes stay app-side)* |
| `satellite/` | TLE parse, Kepler + J2 propagator, look-angles, next-pass |
| `propulsion/` | engine registry, launcher↔engine cross-refs |
| `util/` | Δv parse, per-body gravity/escape tables, light-time, regime bounds, constants |
| `systems/` | the flight computers that steer the engines (ADR-087): `ascent-guidance.ts` (the pitch table, the closed-loop insertion law, lofted boost, direct insertion and the latch onto PEG; one `steerAscent` step returns pitch, engine and the mode that flew), `peg.ts` (Powered Explicit Guidance), `entry-guidance.ts` (range control: the bank solve over the descent integrator and the lift-up hold through a lunar return's first pulse), `powered-descent.ts` (the landing throttle). Pure; each runs on its own in its test |

`mechanics/` (classical-mechanics foundation — F=ma, weight, momentum, energy, gravitation)
is **greenfield, added at S2b**, demand-driven per goal — not part of the S1 move.

## Provenance (RFC-037 §4, Amendment 01 A01.2a)

Kernel formulas emit `FigureSpec` figures tagged `provenance.fidelity: 'computed'` ONLY.
App-side producers emit `'geometric'` (analytic scene shapes) or `'replayed-published'`
(authored waypoints); the kernel may not. This is the honesty line, made structural.
