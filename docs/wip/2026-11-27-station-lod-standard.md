# Station level-of-detail standard (W3 + W11)

**Signed off by the operator, 2026-11-27:** the budgets (1) as a starting point to try; the
modelled / texture lines (2); one metre model scaled by each page (3). The phone check (4) is
dropped: the operator's phone is not a reference device, so a reading from it adds nothing.

2026-11-27. Operator decisions 19–21 (`2026-11-27-operator-decisions.md`): one model per station,
used on its page, in AR, in the lineup and in every docking scene, and raised in detail; this
standard first, signed off; then Tiangong, Mir (with /mir), the ISS.

## 1. What was measured

Tools, both in `2026-11-27-station-lod/`:

- `census.ts`: builds each model headless and counts meshes (one draw call each, before any
  merging), triangles, distinct materials and geometries.
  Run it with `npx tsx docs/wip/2026-11-27-station-lod/census.ts`.
- `runtime.mjs`: counts every WebGL draw call and triangle per frame on the live route, plus frame
  times over 5 s.
  - Profile: the Pixel 5 viewport (393 x 851, DPR 2.75) and a CPU throttle.
  - `LOD_GPU=1` uses the host GPU through Vulkan; without it Chromium falls back to SwiftShader.
  - `LOD_UNCAP=1` lifts the 60 fps cap, so the frame time is the frame's real cost.
  - Needs the dev server on :5199.

### Model census (today)

| Model | Meshes | Triangles | Materials | Units |
|---|---:|---:|---:|---|
| ISS proxy (/iss, AR, ISS dockings) | 326 | 11,896 | 118 | 1 unit = 12.7 m |
| Tiangong proxy (/tiangong, AR, lineup) | 61 | 2,740 | 29 | 1 unit ≈ 6.4 m |
| Tianhe 2021 (Shenzhou 12 docking only) | 46 | 10,784 | 9 | metres |
| Mir core 1986 (Soyuz T-15 docking only) | 43 | 9,928 | 15 | metres |
| Skylab (showcase) | 316 | 23,660 | 20 | metres |
| **Crew Dragon (the bar the operator named)** | 253 | 21,608 | 14 | metres |
| Apollo CSM Block II | 123 | 19,580 | 16 | metres |
| Apollo LM | 153 | 9,520 | 15 | metres |
| Shenzhou | 208 | 29,720 | 15 | metres |
| Tianzhou | 185 | 28,552 | 13 | metres |
| Falcon 9 booster | 116 | 3,964 | 9 | metres |

No model uses instancing or merged geometry today: every part is its own mesh and draw call.

### Runtime (Pixel 5 viewport, host GPU, frame rate uncapped)

| Route | Draw calls / frame | Triangles / frame | Frame ms, CPU 1x (median) | Frame ms, CPU 6x (median / p95) |
|---|---:|---:|---:|---:|
| /iss | 652 | 26,892 | 1.0 | 6.3 / 10.1 |
| /tiangong | 134 | 8,608 | 0.4 | 2.0 / 3.2 |
| /fly Shenzhou 12 docking | 215 | 42,923 | 1.0 | 6.2 / 18.5 |
| /fly Soyuz T-15 docking | 367 | 70,533 (max) | 1.2 | 8.4 / 21.8 |

**What the numbers say:**

- **Capped at 60 fps,** all four routes held 16.7 ms at 1x, 4x and 6x CPU throttle.
- **Draw calls are the cost.**
  - /iss to /tiangong: about 0.8 ms per 100 draw calls at 6x throttle ((6.3 − 2.0) ms over 518 calls).
  - The triangle counts are small next to what any current phone GPU draws.
- **SwiftShader runs** (software GL, the default headless Chromium) were fill-rate bound and are not
  used for decisions. There, /iss ran at 30 fps at 4x throttle and /fly at 12–15 fps even
  unthrottled.

**Not covered:**

- **No real phone.**
  - The GPU is a desktop Radeon 8060S. The CPU throttle stands in for a phone CPU, not a phone GL
    driver.
  - Mobile GL drivers cost more per draw call than desktop Vulkan, so the draw-call budget below
    is set with margin. It is not a measured phone limit.
  - The check that closes this: the `?debug=1` Rendering tab (it shows `renderer.info`) on the
    operator's phone, on /iss and on one rebuilt station.
- **Not measured:**
  - memory and GPU memory;
  - load time (`station-mount-perf.spec.ts` covers time-to-interactive);
  - thermal throttling over minutes;
  - AR sessions;
  - iOS Safari.
- **/fly:** the docking scenes were measured at their settled frame. The draw calls include the
  Earth, the sky and the visiting craft, not the station alone.

## 2. What a Dragon-level station would cost

At Dragon's density (about 250 meshes and 20k triangles a vehicle), built the way models are built
today (one mesh per part):

| Station | Elements drawn | Meshes, unmerged | Triangles |
|---|---:|---:|---:|
| Tiangong 2022 (Tianhe, Wentian, Mengtian, arrays) | ~6 | ~1,000 | ~80k |
| Mir 1996 (core + 6 modules, arrays) | ~10 | ~1,800 | ~150k |
| ISS 2024 (~16 pressurised modules, 11 truss segments, 8 + 6 arrays, radiators) | ~45 | ~6,000–8,000 | ~400k |

Unmerged, the ISS would be ten times today's 652 draw calls. That is the no-go.

Merged at build time into one mesh per material per module (`BufferGeometryUtils.mergeGeometries`,
already in three), with repeated parts instanced (truss bays, array blankets, radiator panels):

| Station | Draw calls, merged | vs today |
|---|---:|---|
| Tiangong | ~60–90 | below today's 134 |
| Mir | ~120–160 | built: 110 on /mir with the visitors (136,808 triangles); 58 as of STS-71 (31,412) and 18 in 1986 (9,504), the station alone (census.ts, 2026-11-27) |
| ISS | ~350–450 | below today's 652 |

## 3. The standard

### 3.1 One model per station, everywhere

- Built in **metres**, with +x along the station's main axis and +y zenith.
  - The page scales the group to its diagram size, so the ISS page keeps 1 unit = 12.7 m through a
    group scale.
  - Docking scenes use the model at scale 1.
- One builder per station:
  - `buildIss({ date })`, `buildTiangong({ date })`, `buildMir({ date })`, `buildSkylab({ date })`;
  - `date` picks the modules, ports and visitors as of that day, the way `configureStation` does
    for the ISS today.
  - The page's assembly walker and the dockings call the same builder.
- What every model must keep:
  - **Page hooks:**
    - each module a group tagged `userData.moduleId` / `animModuleId`;
    - `stationPickable`.
  - **Assembly phases:** `iss-assembly-phases.ts` / `tiangong-assembly-phases.ts` ids.
  - **AR:** the AR replay (`ar-scene.ts`, `ar-assembly.ts`).
  - **Ports:** every docking or berthing port is an `Object3D` at the mating face, +x out of the
    port, listed in `userData.ports[portId]`.
    - The docking scenes, the visiting-craft events and the page's visitor placement read the
      ports from there, not from hand-placed offsets.
- **Picking:** a low-poly invisible proxy per module (box or cylinder) carries the pick. Picks stay
  cheap and stable however detailed the hull gets.

### 3.2 Budgets (whole station in view)

| | Page (/iss, /tiangong, /mir) | Docking scene (station + 2–3 craft) |
|---|---|---|
| Draw calls | ≤ 450 (ISS), ≤ 200 (others) | ≤ 500 for the whole frame |
| Triangles | ≤ 400k | ≤ 500k |
| Materials per station | ≤ 24, shared across modules | — |
| Textures per station | one canvas atlas per material family, ≤ 2048², painted at build | — |

- **Raise a budget only with a measured reason**, the operator's standing rule.
- **The gate:** `census.ts` turns into a unit test that fails a station over its budget, after the
  merge.

### 3.3 Per object class: what is modelled, what is texture, what is left out

| Class | Modelled (geometry) | Texture (painted) | Left out |
|---|---|---|---|
| **Station** (assembly) | each module as below; truss bays (instanced); arrays and radiators with their gimbals and booms; the robotic arms; every port | — | anything under the module rule |
| **Module** | hull sections with their real steps and cones; docking and berthing ports and their mechanisms (probe or drogue, CBM petals, IDSS ring); hatches at ports; arrays, radiators, antennas and booms ≥ 0.5 m; the external stowage, experiments and airlocks a scene or a page names; windows and their covers | MLI blanket seams and quilting, panel lines, handrails, small labels and flags, array cell grids, micrometeoroid-shield texture | interiors; bolts and fasteners; cables and fluid lines < 0.3 m; handrails as geometry (except on a close-up docking target) |
| **Capsule** (Dragon, Soyuz, Shenzhou, CSM) | today's level (Dragon 253 meshes, 21.6k triangles): hull, heat shield, thrusters, nose cone or docking system, arrays, trunk | thermal-tile and blanket patterns, labels | interior |
| **Lander** | today's level (the extended LM, the descent pass-2 landers): legs and pads, engines, tanks, RCS quads, antennas | blanket foil, labels | interior, wiring |
| **Orbiter / probe** | bus, arrays, dish, booms, instruments ≥ 0.3 m | MLI, cell grids | anything below 0.3 m |

The size rule:

- A part is geometry when it changes the silhouette at the page's default camera, or a scene shows
  it close up (a docking port, an arm, a hatch). Everything else is texture.
- One close-up exception: the docking target's port end (2–3 m around the port) may carry
  handrails, targets and fixtures as geometry. That part is built only when a docking scene asks
  for it (`detail: 'close'`).

### 3.4 How the parts are built

- **Merging is the pattern for every station, wherever possible** (operator, 2026-11-27): one
  shared helper (`src/lib/three/merge-static.ts`), applied by every station builder.
- Each module is **merged once at build time**: its static parts become one mesh per material.
  Moving parts stay separate, among them array and radiator gimbals, arms, docking rings,
  hatches and anything a walker or a scene animates.
- **Repeated parts are instanced:** truss bays, array blankets, radiator panels, handrail runs.
- **Materials come from one shared palette per station,** never a material per mesh. Today's ISS
  proxy has 118.
- **Sourcing,** as for the craft:
  - every dimension is sourced or listed as an ESTIMATE in the builder's header comment;
  - the station's provenance file lists the sources;
  - the dates of each configuration are sourced.

## 4. Go or no-go, per station

| Station | Verdict | Why |
|---|---|---|
| **Tiangong** | **Go** | Three modules plus arrays and visitors. Merged, about 60–90 draw calls, below today's 134. It replaces both `tiangong-proxy-model.ts` and `tiangong-docking-end.ts` (the Shenzhou 12 docking's Tianhe, the start of the new Tianhe module). |
| **Mir** | **Go** | Core plus six modules, 1986–1996 by date. About 120–160 draw calls merged. It serves /mir (W11), Soyuz T-15 (replaces `mir-core-1986.ts`) and STS-71. Built (ADR-099): 110 draw calls on the page, under the 200 budget. |
| **ISS** | **Go, on condition** | Only with the merge and instancing of 3.4: unmerged it is about ten times today's draw calls. The largest job: about 45 elements, 38 module ids, the assembly walker, the AR replay, three docking ports already in use. Last, as agreed. |
| **Skylab** | Go (merge pass) | The showcase model is 316 meshes; it needs the merge, the ports and the page hooks, not a rebuild. |

## 5. For the operator to decide

1. **The budgets in 3.2:**
   - ≤ 450 draw calls for the ISS page and ≤ 200 for the others;
   - ≤ 500 for a docking frame;
   - ≤ 400k / 500k triangles.
2. **The modelled / texture / left-out lines in 3.3.** In particular: handrails as texture, except
   at a docking target's port end.
3. **The scale switch:** the pages keep their look through a group scale on a metre model. The
   alternative is two models, which decision 19 rules out.
4. **The phone check:** whether one look at the Rendering tab on your phone (/iss today, then the
   new Tiangong) is required before the ISS step starts.
