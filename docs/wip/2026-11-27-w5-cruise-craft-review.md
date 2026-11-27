# W5: the /fly cruise craft review (2026-11-27)

Operator 2026-11-24: review every mission's /fly cruise craft against its showcase model; list
which to swap, which need a new model, and the render cost; decide per craft with the operator.

## Where it stands

`fly-craft.ts` (`FLY_CRAFT`) already flies the showcase model for **106 of 155 missions** (the
"central models" work of 2026-11-23 and the flyby session of 2026-11-26). The other **49** fall back
to the older stand-ins (`lander-cruise-models.ts` `buildLanderCruiseCraft`, then
`interplanetary-spacecraft-models.ts`): 4 to 14 primitives each, or nothing.

Sheets: `w5-0.png` … `w5-4.png` in the session scratchpad (`cruise-sheet.mjs`), each mission's
stand-in beside its showcase candidate with the mesh counts.

## Render cost

/fly draws a showcase craft as built: one draw call per mesh, no merge. Showcase meshes: Orion 818,
Perseverance 488, Spirit/Opportunity 595, Vikram 532, Zhurong 536, Apollo LM 153, CSM 123, X-37B
52. Stand-ins: 4 to 14. The 106 missions already on showcase models pay this today (Cassini, Juno
…). **Recommendation:** merge the cruise craft by material at load (`mergeStatic`, as the station
models do since ADR-099/100), which brings any of them to tens of draw calls; do it before adding
the 49, and the 106 benefit too.

## The 49, by what they need

**A. The showcase model is the cruise configuration: swap (19).**

| Missions | Showcase | Note |
|---|---|---|
| Artemis I, II, III, IV, V | `orion` (capsules-commercial) | stand-in: white cylinder and four blue panels |
| OTV-1 to OTV-7 | `x37b` (winged) | /fly draws no craft today |
| Beresheet, Blue Moon MK1, SLIM | own models (lunar-landers-west) | flew to the Moon as themselves |
| Chang'e 3, Chang'e 4 | `change-3`, `change-4` | direct transfer, lander alone (Yutu on top in the showcase) |
| Luna 16, Luna 24 | `luna-16`, `luna24` | lander with the ascent stage on top |

**B. A stack of showcase parts (10), some with one new part.**

| Missions | Stack | New part |
|---|---|---|
| Apollo 10 to 17 | CSM Block II docked nose to nose with the LM (after transposition) | none: both are showcase models |
| Luna 17, Luna 21 | Lunokhod on its descent stage | the Ye-8 descent stage (Luna 16's lower stage is close) |

**C. Needs a cruise model that the showcase does not have (17).** The showcase draws these as
landed; in cruise they flew inside an aeroshell or on a bus, which the stand-ins get right in
outline but at 4 to 7 primitives.

| Missions | Cruise configuration |
|---|---|
| Curiosity, Perseverance | MSL cruise stage + 4.5 m aeroshell |
| Spirit, Opportunity, Mars Pathfinder, Phoenix, InSight | cruise stage + 2.65 m aeroshell |
| Schiaparelli | on the ExoMars Trace Gas Orbiter |
| Viking 1, Viking 2 | the Viking orbiter with the bioshield capsule below |
| Mars 2, Mars 3 | the M-71 bus with the descent capsule on top |
| Tianwen-1 | the orbiter with the entry capsule |
| Chang'e 5, Chang'e 6 | the four-module stack (orbiter, returner, lander, ascender) |
| Chandrayaan-3 | the propulsion module with Vikram |
| Luna 9 | the Ye-6 bus with the lander sphere (the showcase is the opened lander) |

**D. No model (3).** Starship Flight 5 (draws nothing), Starship demo, Starship Mars crew (a grey
cylinder with fins). The launch stack's ship (F5) could serve as the cruise model.

## Done (2026-11-27, operator: all four groups)

- Correction: OTV-1 to OTV-7 already flew the X-37B (`FLY_CRAFT` builds them with a generated
  line the inventory script missed), so the gap was 42, not 49, and group A is 12.
- Merge: `fitCraft` merges a cruise craft by material (`mergeStatic` `intoPinned`, which also keeps
  vertex colours now): the 106 showcase craft went from 16,183 meshes to 2,823 (Voyager 316 → 7,
  Cassini 236 → 15, Hubble's orbiter 308 → 49); a test caps every one at 120.
- Group A: Artemis I–V fly Orion (still in the open after the abort tower, as the stand-in did),
  Beresheet, Blue Moon MK1, SLIM, Chang'e 3/4 (ramps stowed), Luna 16/24.
- Group B: Apollo 10–17 cruise as the CSM docked nose-down on the LM (`flyCruiseCraft`); the
  launch and the parking orbit fly the CSM alone. Apollo 8 and 10–17 now launch as Apollo 9 does:
  the CSM seated on the SLA taper under the escape tower (before, a Moon flight with no Earth-orbit
  coast rode the CSM as a fairing payload: a stowed stand-in on top, the CSM hidden). Luna 17/21
  fly Lunokhod on its E-8 stage, ramps and lid stowed. `STOWED` and `lunokhodOnStage` moved to
  `lander-stacks.ts`, shared by the descent and the cruise.
- Group D: Starship demo and Mars crew cruise as the launch stack's ship (`starshipShip`, a
  neutral rim as the showcase craft get).
- Group C: Viking 1/2, Mars 2/3 and Tianwen-1 fly their showcase orbiters, which already carry
  the lander. The other twelve fly new cruise stacks (`showcase/cruise-stacks.ts`, sizes and
  sources in `2026-11-27-w5-cruise-sourced.md`): Curiosity and Perseverance (MSL), Spirit and
  Opportunity (MER), Pathfinder, Phoenix, InSight, Schiaparelli on top of the TGO, Chang'e 5/6
  (orbiter, returner, lander, ascender), Chandrayaan-3 (Vikram on the propulsion module) and
  Luna 9 (Ye-6). Every group C model is 5 to 35 meshes merged. Open: Chang'e 5/6 and
  Chandrayaan-3 geometry is unsourced (estimates), and Starship Flight 5 still draws no cruise
  craft (the launch scenes draw it).
- The stand-ins in `lander-cruise-models.ts` no /fly path reached any more are removed (the
  build had /fly JS 346 > 345 KB after the groups above); kept: the line-up's Orion, the three
  small-body craft the asteroid descents draw, Starship. /colophon's cruise thumbnails are
  recaptured from what /fly draws (`/dev/models` cruise cards build through `fly-craft.ts`), and
  the Curiosity and InSight descriptions, which said "disk", are rewritten in all 14 locales.

## Proposed order

1. Merge cruise craft at load (all missions; measure draw calls before and after).
2. Group A swaps (19): a line each in `FLY_CRAFT`, checked on /fly desktop and phone.
3. Group B stacks: Apollo first (8 missions, the most played), then Luna 17/21.
4. Group D: the Starship ship from the launch stack.
5. Group C: one shared cruise-stage-and-aeroshell builder sized per mission (sources per mission),
   then the buses; the largest piece of work.
