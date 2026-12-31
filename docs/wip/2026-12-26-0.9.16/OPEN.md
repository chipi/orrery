# 0.9.16: what is open (2026-12-26)

0.9.15 shipped on 2026-12-26: squash-merged as #683 (`ffb83a44eaf`, admin merge on the operator's
go), deployed (run 51974285898), `validate-prod` 77 passed / 0 failed with footer v0.9.15, tag
`v0.9.15` on `ffb83a44eaf`, GitHub Release "Latest", IndexNow 17,388 URLs sent (both batches 200).
Its list, with the evidence behind each item: [0.9.15 OPEN.md](../2026-12-17-0.9.15/OPEN.md);
its decisions: ADR-108 to ADR-112.

## Close-out: shipped 2026-12-28

0.9.16 is merged, deployed, tagged and released.

- PR #684, squash-merged as `3512e536` (all 35 PR checks green: 30 success, 1 neutral, 4 skipped).
- Main on `3512e536`: CI, CodeQL, native-build, mobile-e2e and docker-e2e (20 shards, run
  52317318223) green.
- Deploy run 52326635329: deploy and validate succeeded. `validate-prod` against
  www.orrerylearn.com: `77 passed · 0 warn · 0 failed`, `footer version == package.json (v0.9.16)`;
  a live chunk carries its Sentry debug id.
- Tag `v0.9.16` on `3512e536`; Release https://github.com/chipi/orrery/releases/tag/v0.9.16.

Fixed on the way (all on the PR): the close-out script builds with source maps; the moons' fit
loads after the page (/explore back under budget); svelte-check null narrowing in `moon-phases.ts`;
CodeQL's star-pages sanitiser; the Commons provenance code moved to
`scripts/lib/commons-provenance.ts`, so the coverage floors hold again (lines 93.01 %); the entry
predictor flies its baked flight once per flight.

Gate changes, with the operator's go on 2026-12-28: route budgets /fly 428 KB and /lab 162 KB; the
entry-predictor 400 ms bound skipped under coverage only.

Timing tests that miss under heavy machine load (all pass alone and in CI): moon-transfer "Galilean
gradient" (5,033 ms on one CI run, passed on re-run), free-return Apollo 11 (5.2 s), and the
entry-predictor Lab budget (1,515 ms at load 54). Two tag pushes failed on these while other
sessions' jobs held the machine at load 39–54; the third, at load 11, passed. Open for the
operator: whether the free-return and moon-transfer tests get a measured timeout.

## Start here (handoff from the 0.9.15 session)

**Done 2026-12-27:** `npm ci` run; the 0.9.15 worktree and local branch deleted (checked unused first).

This worktree is fresh: run `npm ci` first (no node_modules yet). Branch `tech-debt/0.9.16`
from `ffb83a44eaf`. One PR for the batch, at the end.

**Delete, approved by the operator 2026-12-26** (exact targets; check nothing uses them first):
the worktree `/work/orrery/worktrees/0.9.15` (`git -C /work/orrery/worktrees/0.9.16 worktree
remove /work/orrery/worktrees/0.9.15`) and the local branch `tech-debt/0.9.15`. Its tree equals
main's (the 191 commits it lists are the pre-squash history of #683), so nothing is lost. The
remote branch `origin/tech-debt/0.9.15` was deleted by the 0.9.15 session.

The operator's order (2026-12-26): **1. PEG's erratic loft, 2. prod containers without swap,
3. the flaky e2e tests, 4. the small leftover.** Each is below with what is known.

## 1. The Lab's ascent-guidance card: PEG's lowest pitch flips (first)

**Done 2026-12-27:** PEG freezes its steering near the orbit gate and the card reports the loft's peak altitude (`1275bde1a32`); the lofted stage's circularising altitude is latched at takeover (`636d1de2233`).

The card (`src/lib/physics/registry/ascent.ts`, `ascentGuidance`, input `upperThrustKN` 150-320,
default **210**, was 220) flies `integrateAscent` on `buildGenericProfile('peg-demo')` with
`loftBoost: true` and reports `minPitchDeg`: the minimum commanded pitch over every state above
the handover altitude (`GUIDANCE.handoverAltM`). PEG is `src/lib/physics/systems/peg.ts`
(`pegSolve`, linear-tangent `sin γ = A + B·t`, clamp `PEG.maxSinPitch: 0.5` = −30°, major cycle
1 s, freeze A,B below tgo 8 s); the guidance is `src/lib/physics/systems/ascent-guidance.ts`.

Measured, 200 km target, `minPitchDeg` per thrust (kN), the old single-exponential air (at
`ef2ac16b17f`) and the US 1976 air (now):

```
kN    150   160   170   180   190   200   210   220   230   240   250   260   270   280   290   300   310   320
old  -30.0 -30.0 -30.0 -12.4 -30.0 -30.0 -30.0 -12.4 -30.0 -30.0 -12.5 -12.4 -30.0 -12.6 -13.5 -14.7 -30.0 -17.7
new  -30.0 -12.4 -30.0 -30.0 -30.0 -12.3 -12.4 -30.0 -30.0 -30.0 -12.4 -30.0 -12.3 -30.0 -30.0 -15.0 -16.5 -18.2
```

Not monotonic either way: the card's lesson ("lower the upper-stage thrust and watch it loft
harder") does not hold. 150 km and 200 km give identical rows (the target altitude barely acts:
worth checking why). The first look had begun when the operator moved it here: since `minPitchDeg`
is a minimum over all closed-loop states, one clamped step (a cold PEG solve, a re-solve near
`freezeTgoS`, a transient after the handover) sets it. Next: dump the commanded pitch per step for
a clamped case (e.g. 220 kN) against a calm one (210 kN) and see where the −30° comes from; then
decide (operator) between fixing PEG, reporting the loft differently, or changing the lesson.
e2e pin: `tests/e2e/lab-figures.spec.ts` "the guidance figure" expects
`Open→closed handoff T+2:22. Deepest lofted pitch -12.4°` at the default.

## 2. Prod containers without swap

**Done in code 2026-12-27:** `memswap_limit` set (`2afb6a9d8e2`).

Homelab's audit (2026-12-26): in `compose/docker-compose.prod.yml` no service sets
`memswap_limit`, so each may swap as much again as its memory limit. cAdvisor on svc-1 at about
11:55Z: orrery-lab-api 384M limit, 23M swap in use; orrery-mcp 384M, 33M; orrery-web 192M, 6M.
Infra sets `memswap_limit = mem_limit` on its own services. A change to the prod compose is a
deploy-pipeline change: the operator's go for the change itself, then a deploy (its own go).

## 3. Flaky e2e tests (all passed on retry; none in code 0.9.15 changed)

**Done 2026-12-27:** the lightbox test taps again if its first tap is swallowed (`410cd11d232`); the mission is looked for inside its own panel (`b976550439f`); `fly-launch.spec.ts:105` was the phone opening card growing under the tap, fixed by holding it full height from the first frame (`2ba3e7d5a59`). Not re-run: the e2e (close-out gates).

- `tests/e2e/universe-panels.spec.ts:168` "black holes (MW3, Q1) › the hero opens the lightbox":
  first-try failures on mobile and landscape in the 0.9.15 release e2e (click, no `.lightbox`
  within 5 s). Repeats on landscape: branch 3/10 once, then 20/20 alone; main 10/10 and 20/20.
- `tests/e2e/select-focus.spec.ts:515` "/explore mission links and iconic rows › a mission in a
  body panel opens in place, newest first; the body stays selected": FLAKY after 2 attempts on
  docker-e2e desktop 7-of-8 on #683's head `f34438257d2`.
- `tests/e2e/fly-launch.spec.ts:105` "a phone scrubbed back into the launch with a panel open
  keeps the compact frame": FLAKY on docker-e2e mobile 6-of-6 on main `ffb83a44eaf`; already in
  the 0.9.15 OPEN.md Watch list (the MISSION tap hit Apollo 11's descent scene; 10/10 locally).
- Also watch: CI-runner timeouts near the 5 s default under `test:coverage` (0.9.15 hit
  `i18n-parity` and `moon-transfer` "Galilean gradient"; the first was fixed by computing once per
  file, the second passed on a rerun). Raising a test's timeout is a gate change: the operator's
  go first (an attempt after the gate's verdict was refused).

## 4. Small leftover

**Done 2026-12-27:** `fly-arrivals.json` regenerated (`c5e047a30b6`).

`static/data/fly-arrivals.json`'s `_doc` sentence is stale: `scripts/fly/horizons-arrival-conics.ts`
changed it in `d3c06dfe36a` and the data was never regenerated. `npx tsx
scripts/fly/horizons-arrival-conics.ts` (from the committed raw cache, no network) rewrites it;
every number came out identical on 2026-12-26, only `_doc` differs.

## Carried from 0.9.15 (see its OPEN.md for detail)

**Done 2026-12-27:** the unsourced values (Apollo CM drag area from NASA TN D-5399, Galileo's angle, the Apollo 11 powered-descent Δv), the launch-site leads (searched again, `a823cef9ca0`), ADR-112's items (corridor, moons, radii, scripts audit). Left: the route budgets, measured by the close-out gates.

The science review's unsourced values (the Apollo CM's 17.7 m² drag area, Galileo's −8.6°, the
2.1336 km/s powered descent); the three launch sites' primary-source leads; ADR-112's not-done
items (entry corridor for Mars and Titan, wall-clock moons, Earth's two equatorial radii,
`scripts/` not audited); the route budgets' headroom (/plan 75.8 of 77 KB, mobile 91.8 of 92 MB).

## New items (2026-12-27)

- ~~**Sea-level ratings for Vega's solid stages.**~~ **Done in 0.9.17** (P80 and Zefiro 23 from their nozzles; P120C and Zefiro 40 closed, no nozzle data). P80, Zefiro 23, P120C and Zefiro 40 carry only a
  vacuum thrust and Isp, so the model flies them at vacuum ratings from the pad. Find sourced
  sea-level thrust and Isp (or nozzle exit data) and set `thrustSlKN` / `ispSlS`. Measured effect
  of an assumed 10 % sea-level loss on the first stage: about -24 m/s and -34 km at Zefiro 9
  separation (Vega), so it is not what moves the AVUM cutoffs below.
  Searched 2026-12-27: no primary sea-level value (Avio's P80 and Vega C pages and the P120C
  test-firing releases give one Isp, 278.5-280 s, with no sea-level/vacuum split); the only
  sea-level thrust found, P80 2,261 kN, is RussianSpaceWeb's (secondary). Nozzle exit data would
  let it be derived.
- ~~**Per-flight state data for VV12 and VV25.**~~ **Done in 0.9.17** (VV12's kit page 8 used, cutoff 995 s against 997; VV25 closed, not published). The PEG fix removed a runaway climb that had hidden
  these stacks' excess energy; Vega's AVUM first cutoff is now 709 s (VV12 kit: 997 s), Vega C's
  876 s (the manual's typical flight: 1,090 s; VV25's own is not printed), Proton's Briz-M 942 s
  (960-1,019 s). The three rows are `it.todo` known gaps in `launch-timeline.test.ts`. The model
  reaches Zefiro 9 separation about 220 m/s fast against the manual's typical flight, which is not
  the flight it flies. A flight's own altitude and speed at Zefiro 9 separation or AVUM cutoff
  would settle whether the excess is real.
  Searched 2026-12-27: the VV25 launch kit gives event times only (P120C +2:22, Zefiro 40 +4:32,
  fairing +5:04, Zefiro 9 +7:08), no altitudes, speeds or first AVUM+ cutoff; VV12's likewise.
- **Launch-site ranges and flown lunar Δv (RFC-046), searched again 2026-12-27.** Report:
  [launch-site-sources-2026-12-27.md](launch-site-sources-2026-12-27.md). No primary allowed-azimuth
  range for Sriharikota, Tanegashima or Vostochny: agency kits give single-mission azimuths only
  (ISRO 104–140°, JAXA H3 90–90.8°); the PSLV Issue 4 manual (Scribd), an H3 manual and JAXA's 2010
  release were not found online; the LVM3-M3 "138°" lead stays unverified. Wenchang: 90–175°,
  quoted from Xichang centre's deputy director in a 2016 China Youth Daily report reprinted on
  cast.cn, so second-hand, and the page could not be opened here (TLS); against the model's due
  east to polar it would cap the inclination at about 85° instead of 90°, so the model is unchanged.
  Flown TLI Δv: none primary for Artemis I (NASA gives 22,600 mph at TLI cutoff, a speed; ESA's
  blog the planned 2,802 m/s), Chang'e 5 or the Luna missions. Unread lead: Lavochkin's Luna 16
  page (laspace.ru).
- **[Resolved: ADR-088 amendment, ADR-113] Entry guidance for the low-orbit capsules (item 8; ADR-088's deferred predictor-corrector).**
  Sources first (owner's go 2026-12-27): report
  [entry-guidance-sources-2026-12-27.md](entry-guidance-sources-2026-12-27.md). Shenzhou: CAST's
  4 g design entry limit, L/D ~0.2, bank modulation tracking a standard trajectory (primary).
  Soyuz: agency statements of a 4–5 g nominal descent only, no guidance law or target. Gemini:
  NASA's range-targeting law (primary); peak g is a result. Dragon: nothing primary. Owner's
  choice: research each Gemini flight's planned landing point before building (running), then
  build for Shenzhou and Gemini; Soyuz and Dragon keep the fixed bank.
- **[Resolved: ADR-088 amendment, ADR-113] Gemini targets found; Earth entries mix two speed frames (found 2026-12-27).** Report:
  [gemini-targets-2026-12-27.md](gemini-targets-2026-12-27.md): planned and actual landing points
  for IV, V, VI-A, VII, VIII, X, XII; 400,000 ft states for VI-A, VII, VIII, X; flown peaks IV 7.7,
  V 6.4–7.1, VII 4.5, VIII 5.34–5.41, X 5.5–6.1, XII 6.2–6.4 g. Their tabulated speeds are
  Earth-relative (Gemini VIII 7.441 km/s; a post-retro entry at 400,000 ft moves about 7.85 km/s
  inertially, less Earth's 0.41 km/s eastward at 28.8°), not inertial as the report labels them.
  The descent integrator has no Earth rotation, one speed for drag and for the orbital terms, and
  the Earth profiles mix frames: Gemini VI-A and VII carry 7.43 km/s (relative), the other LEO
  capsules 7.82 km/s and Apollo its inertial entry speeds. Measured 2026-12-27: every LEO capsule's
  "fixed bank" is the range-targeting constant-bank solve and reaches its (mostly estimated)
  target; the peaks run high from the estimated targets and entry states, not from a missing
  controller.

## Status after items 2–13 (2026-12-27)

Done: item 2 (Mars and Titan in the entry corridor), 3 (true moon phases, capped), 4 and 5 (Earth
radius, scripts audit), 9 (Apollo 14 explained by its PAD), 10 and 11. Item 8 grew into Earth's
rotation in the descent integrator (ADR-088 amendment) and the predictor-corrector (RFC-047).

Open from that work (all followed up in 0.9.17, see [its OPEN.md](../2026-12-28-0.9.17/OPEN.md):
Chang'e's frame and band, Shenzhou's 4 g via the entry peak, the inclinations, the low-orbit
peaks, the lunar first pulses; Shenzhou's predictor stays decided, not built):
- **Chang'e 5's first pulse** reads 5.86 g against 4.98 flown (+18 %, band opened): after its
  initial roll the predictor flies one bank, and Chang'e's own law is unpublished. Its L/D 0.35 is
  above the published trim 0.2–0.25.
- **Shenzhou's 4 g** (CAST) is unreachable at L/D 0.2 (5.25 g at any angle): the drag/L/D model,
  not the guidance.
- **Artemis I and II: done** (ADR-113 amendment): PredGuid, the CMC with the numeric predictor
  through the skip (Artemis I), its direct mode (Artemis II).
- ~~**Shenzhou and the predictor: decided, not built.**~~ **Closed as documented in 0.9.17.** No landing range is published (searched twice);
  a predictor aimed at the 3,000 km estimate would only reproduce it.
- ~~**Six Earth profiles fly without rotation**~~ **Done in 0.9.17** for Freedom 7, Liberty Bell 7 and Hayabusa 2; Artemis II and Luna 16/24 closed as documented. (no inclination found): Artemis II, Hayabusa 2, Luna
  16 and 24, Freedom 7, Liberty Bell 7.
- **The low-orbit capsules' peaks** still run above flown (Gemini VII 5.36 vs 4.5 g with sourced
  state and target; Soyuz and Dragon on estimated targets).
- **Lunar first pulses** read 2–18 % below flown (drag model; Apollo 14 the outlier, explained by
  its PAD).
- **Gate runs not done:** production build (route budgets: /lab, /fly, /explore grew), full e2e on
  the three projects.
