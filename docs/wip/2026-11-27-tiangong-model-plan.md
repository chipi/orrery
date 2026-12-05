# Tiangong: one model for the page, AR and the dockings

2026-11-27. Operator decisions 19–22; the standard is `2026-11-27-station-lod-standard.md`;
sources are in `2026-11-27-tiangong-model-sourced.md`; the contract map is summarised below.

## Model

- **New:** `src/lib/three/tiangong-station.ts` `buildTiangong({ date?, visitors? })`.
- **Frame:** metres, the real frame.
  - +x forward (flight), +y zenith, +z starboard.
  - The origin is on Tianhe's forward docking ring face, as `buildTianhe2021` had it, so the
    /fly docking scene is unchanged.
- **Modules by date:**
  - Tianhe from 2021-04-29.
  - Wentian on the starboard lateral port from its transposition, 2022-09-30.
  - Mengtian on the port side from 2022-11-03.
  - Not drawn: the weeks each lab spent on the forward port before transposition.
- **Ports:** `userData.ports` (Object3D at the mating face, local +x out of the port).
  - `dockingPort` (forward) and `aftPort` stay for the docking scene.
- **Merging:** each module is merged by `merge-static.ts` with its own materials. A shared one
  would let the selection highlight, which writes the material's emissive, light every module
  using it.
  - Wing pairs are merged inside themselves and keep `tracksSun`, `sadaAxis`, `baseRotation`,
    `deployAxis`, `deployAnchor` and `animModuleId`. Their children carry no ids.
  - Tianhe's pair turns about z; the lab pairs turn about x.
- **Visitors** (`visitors: true`, the page and AR): the showcase Shenzhou and Tianzhou.
  - Frozen and merged, then tagged: `moduleId` = the visitor id, `animModuleId` = the dock event,
    `stationPickable` on the group and every mesh.
  - Placed on their sourced ports by `dockAt` (the docking point on the port face, nose into the
    port).

## Consumers

| Consumer | Change |
|---|---|
| `station-route-tiangong.ts` `buildStation` | a wrapper: scale 1/6.4, turned −90 deg about x (labs to ±y, the page's T), centred where the old proxy was; the blueprint regenerated from the model's metre layout |
| `station-assembly-anim.ts` body fly-in | the 3-unit drop measured in world space, not the parent's frame (the modules now sit inside a scaled model); the ISS is unchanged (its modules are direct children of an unscaled root) |
| `ar/ar-scene.ts` | the new builder; it fits by bounding box, so the scale does not matter |
| `DeployScene.svelte` | `buildTiangong({ date: profile.stationDate })` in place of `buildTianhe2021` |
| `lineup-catalog.ts` | drop the dead `shenzhou` / `tianzhou` entries (the showcase models win already) |
| dev pages, `texture-colour-space.test.ts` | the new builder |
| `tiangong-proxy-model.ts`, `tiangong-docking-end.ts` | removed once nothing imports them |

## Found on the way

- **The page puts the 2021 visitors on the wrong ports:** Tianzhou 2 forward and Shenzhou 12 aft.
  - The Shenzhou 12 docking profile (sourced) has Shenzhou 12 forward and Tianzhou 2 aft.
  - The Shenzhou 15 handover's ports are being sourced.
- **The blueprint is hand-copied** and already disagrees with the model: the axis of Tianhe's wings
  and the x offsets.

## Steps

1. The merge helper (done: `merge-static.ts`, 5 tests).
2. The builder with tests in metres: the sourced sizes, the T, ports, ids, wing contract, the
   draw-call budget after the merge (≤ 200 on the page).
3. The page wrapper, the walker drop, the blueprint; look at /tiangong at 1280x800 and 390x844.
4. AR, DeployScene and the Shenzhou 12 docking frames; dev pages; remove the old files.
5. Measure with `runtime.mjs`; the gates; a checkpoint commit.
