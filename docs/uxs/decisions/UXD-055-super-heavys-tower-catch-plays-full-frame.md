# UXD-055 — Super Heavy's tower catch plays full frame

- **Status**: accepted (built; unit tests and dev-server screenshots, see Verification; the production build and /fly e2e run with the checkpoint commit; docker-e2e and a real GPU not run, see Not done)
- **Date**: 2026-11-30 (proposed) · 2026-11-30 (decided)
- **Decider**: the operator, approving W8's shot list (`docs/adr/ADR-101.md`, the 0.9.12 plan row W8): shot 1, "The Super Heavy tower catch, full frame", needs "UXD-052 amendment"; and on 2026-11-30, on the first frames: "make it better and more realistic", "I need same level of quality across all frames"
- **Answers**: 0.9.12 plan row W8, shot 1
- **Builds on**: [UXD-052](UXD-052-booster-returns-play-full-frame-when-the-entry-burn-is-sourced.md) (the full-frame return and its gate), [UXD-050](UXD-050-booster-landing-inset-on-fly.md) (the inset)
- **Changes**: [UXD-052](UXD-052-booster-returns-play-full-frame-when-the-entry-burn-is-sourced.md) (its "tower catches keep the inset" now has an exception), `src/lib/three/tower-catch-scene.ts` (new), `rocket-flame.ts` (new), `booster-return-timing.ts`, `landing-inset.ts`, `engine-plume.ts`, `ascent-scene.ts`, `launcher-models.ts`, `src/lib/components/LaunchScene.svelte`, `src/lib/physics/ascent/ascent-physics.ts` (`boostbackS`, `boostbackEndS`), `static/data/launch-profiles/starship.json`

## Context

UXD-052 gates the full-frame return on a sourced entry burn, and keeps tower catches as an inset.
Super Heavy has no entry burn: after the boostback it falls on its grid fins to the landing burn.
Under UXD-052 no catch could ever play full frame, yet the catch is the moment the arms close on
a 71 m booster, which a 280 px inset cannot show.

## Options

1. **Keep the inset (UXD-052).** Declined: the arms, the booster and the tower do not read at
   inset size.
2. **Full frame for every tower catch.** Declined: a catch without a sourced return would invent
   its whole descent.
3. **Full frame when the catch's boostback and landing burn are sourced.** Chosen.

## Decision

Option 3. A tower catch (`site: 'tower'`, `outcome: 'caught'`, `timeClass: 'sourced'`) with a
sourced boostback (`boostbackEndS`) plays full frame. Today that is Starship Flight 5 (B12, 13 Oct
2024): boostback T+163-219 s, landing burn T+388 s, catch T+412 s
(`docs/wip/2026-11-30-starship-flight-5-return-sourced.md`).

1. **Window.** It opens 22 s before the landing burn (Flight 5's "Super Heavy is supersonic" mark)
   and holds after the catch (`catchWindow`).
2. **What it shows.** The booster without its hot-staging ring (jettisoned at T+3:41), falling,
   then the landing burn on 13 engines and then the centre 3, diverting in from offshore, the
   chopsticks closing on it, and the cloud the jet throws off the mount (pad-smoke.ts).
3. **Camera and light.** A fixed long lens from South Padre Island across the pass. What must be in
   frame sets its aim and zoom: the booster and its flame always, the tower once the booster is
   low enough for both to read; fitted to the frame's width and height. The sun is the real one
   at the catch time (about 3 minutes after sunrise).
4. **Flames, everywhere.** The operator asked for one quality across all frames: every engine
   flame (launch, booster returns, descents, deploys) is shaded as glowing gas, soft at its
   silhouette and white-hot at the nozzle (`engine-plume.ts`), and the launch plume grows wider
   and longer as the air thins (`plumeShapeAt`).
5. **Sourced and estimated.** Sourced: the boostback, the landing burn start, the catch, no entry
   burn, the sunrise. Estimated: the altitude at the landing burn, the divert, when 13 engines
   drop to 3, the lean, the camera's place and lens, the shoreline, the plume shapes.

## Consequences

- UXD-052's "tower catches keep the inset" holds only for a catch without a sourced boostback.
- Recovery data grows `boostbackS` and `boostbackEndS`.
- The scene module loads only for a flight with a full-frame return, warmed when its launch opens.

## Verification

Unit tests: `tower-catch-scene.test.ts` (window; pose; the whole booster in frame and at least a
fifth of its height on every half second, desktop and phone), `pad-smoke.test.ts`. Dev-server
screenshots of Flight 5 at T+374 to T+415 at 1280 x 800 and 390 x 844.

## Not done

- Docker-e2e and a real GPU or phone not run.
- On a seek straight into the catch, the software GPU takes a few seconds to build the scene; a
  played launch builds it 20 s ahead.
- The 13-to-3 engine time, the landing-burn altitude and the divert have no source.
- The other Starship catches (Flights 7 and 8 were not caught; later ones) are not in the
  catalogue with sourced boostbacks.
