# UXD-055 — Super Heavy's tower catch plays full frame

- **Status**: accepted (built; unit tests and dev-server screenshots, see Verification; the production build and /fly e2e run with the checkpoint commit; docker-e2e and a real GPU not run, see Not done)
- **Date**: 2026-11-30 (proposed) · 2026-11-30 (decided)
- **Decider**: the operator, approving W8's shot list (`docs/adr/ADR-101.md`, the 0.9.12 plan row W8): shot 1, "The Super Heavy tower catch, full frame", needs "UXD-052 amendment"; and on 2026-11-30, on the first frames: "make it better and more realistic", "I need same level of quality across all frames"
- **Answers**: 0.9.12 plan row W8, shot 1
- **Builds on**: [UXD-052](UXD-052-booster-returns-play-full-frame-when-the-entry-burn-is-sourced.md) (the full-frame return and its gate), [UXD-050](UXD-050-booster-landing-inset-on-fly.md) (the inset)
- **Changes**: [UXD-052](UXD-052-booster-returns-play-full-frame-when-the-entry-burn-is-sourced.md) (its "tower catches keep the inset" now has an exception), `src/lib/three/tower-catch-scene.ts` (new), `rocket-flame.ts` (new), `booster-return-timing.ts`, `booster-return-scene.ts`, `landing-inset.ts`, `engine-plume.ts`, `ascent-scene.ts`, `ascent-renderer.ts` (`prepare`), `launch-conditions-scene.ts`, `fly-deploy-scene.ts`, `fly-winged-return-scene.ts`, `showcase/drone-ship.ts`, `launcher-models.ts`, `src/lib/components/LaunchScene.svelte`, `src/lib/physics/ascent/ascent-physics.ts` (`boostbackS`, `boostbackEndS`), `static/data/launch-profiles/starship.json`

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
(`docs/research/sources/2026-11-30-starship-flight-5-return-sourced.md`).

1. **Window.** It opens 22 s before the landing burn (Flight 5's "Super Heavy is supersonic" mark)
   and holds after the catch (`catchWindow`).
2. **What it shows.** The booster without its hot-staging ring (jettisoned at T+3:41), falling,
   then the landing burn on 13 engines and then the centre 3, diverting in from offshore, the
   chopsticks closing on it, and the cloud the jet throws off the mount (pad-smoke.ts), steam
   white because the deluge was on.
3. **The landing burn, from its sources.** About 1 km up at about 1200 km/h the 13 centre engines
   light; the 10 outer of them cut "soon after"; it comes in at an angle, straightens up, slows to
   a near hover and slides sideways into the arms (the sourced table in
   `docs/research/sources/2026-11-30-starship-flight-5-return-sourced.md`). The profile is derived, not keyed:
   13 engines brake at about 10 g (ESTIMATE) from 333 m/s to 40 m/s in about 3 s over about 550 m,
   then the centre 3 slow it evenly to the catch, which puts the light at about 970 m, in line
   with the 1 km source (`catchBurnAltM`).
4. **Camera and light.** A fixed long lens from South Padre Island across the pass. What must be in
   frame sets its aim and zoom: the booster and its flame always, the tower once the booster is
   low enough for both to read; fitted to the frame's width and height. The sun is the real one
   at the catch time (about 3 minutes after sunrise).
5. **Flames, everywhere.** The operator asked for one quality across all frames: every engine
   flame (launch, booster returns, descents, deploys) is shaded as glowing gas, soft at its
   silhouette and white-hot at the nozzle (`engine-plume.ts`), and the launch plume grows wider
   and longer as the air thins (`plumeShapeAt`). Burns in vacuum or thin air (a deploy's upper
   stage, the Shuttle's OMS, a Falcon booster's entry burn) open from the nozzle into a fan
   (`thinAirPlume`); every landing burn uses the catch's jet with its nozzle glow
   (`rocket-flame.ts`). At liftoff a fireball, scaled by how hard the jets still hit the deck
   (`jetStrength`), lights the base and the nearby smoke.
6. **Every frame in shot.** The drone-ship and landing-zone returns cut from the chase to the
   deck view at the first moment the deck view shows the whole booster at a readable size,
   instead of gliding between the two (the glide threw the booster out of frame). The far sea is
   the near sea's water, so its edge never shows from the chase camera high up.
7. **No stall on a seek.** A full-frame return is built as its launch opens and readied on the
   renderer (environment and shaders compiled, posed inside its window), so a seek straight into
   it cuts to a finished frame.
8. **Sourced and estimated.** Sourced: the boostback, the landing burn start, about 1 km and about
   1200 km/h at the light, 13 then 3 engines, the angled approach and the slide, the deluge, the
   catch, no entry burn, the sunrise. Estimated: the 10 g braking, the 40 m/s hand-off, the divert
   distance, the lean angles, the camera's place and lens, the shoreline, the plume shapes.

## Consequences

- UXD-052's "tower catches keep the inset" holds only for a catch without a sourced boostback.
- Recovery data grows `boostbackS` and `boostbackEndS`.
- The scene module loads only for a flight with a full-frame return, warmed when its launch opens.

## Verification

Unit tests: `tower-catch-scene.test.ts` (window; pose; the burn altitude between 850 and
1150 m; continuous at the 13-to-3 hand-off; falling at the burn speed before it; the whole
booster in frame and at least a fifth of its height on every half second, desktop and phone),
`booster-return-scene.test.ts` (the booster in frame and readable on every half second from the
entry burn to touchdown for Inspiration4, IM-1 and ESCAPADE, desktop and phone; the far sea in
the near sea's water), `pad-smoke.test.ts`. Dev-server screenshots of Flight 5 at T+374 to T+415
and of Inspiration4 at T+452 to T+572, at 1280 x 800 and 390 x 844; a seek to T+374 renders the
catch after a 1.5 s wait, where it needed 8 s before the scene was readied ahead.

## Not done

- Docker-e2e and a real GPU or phone not run.
- The 13-to-3 engine time and the divert distance have no source; the landing-burn altitude is
  derived and agrees with a search snippet whose page was not read.
- The rippled sea still shows a moire at a grazing angle in the software GPU, which ignores the
  anisotropic filtering set for it; not checked on a real GPU.
- The other Starship catches (Flights 7 and 8 were not caught; later ones) are not in the
  catalogue with sourced boostbacks.
