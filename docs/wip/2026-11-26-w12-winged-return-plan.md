# W12 winged returns: plan (2026-11-26)

Sourced facts: `2026-11-26-w12-winged-returns-sourced.md`. Map from a planner pass over the code (file:line
as of `c1a18a6b7a9`); nothing was run for it.

## Today

`sts-1` and `otv-1`..`otv-7` launch, coast in `CoastScene` and stop on its last frame: `startDescent`
returns early without a `descentProfile` (`+page.svelte`), and no file in `static/data/descent-profiles/`
exists for them (`DESCENT_MISSION_IDS`, size pinned by `descent-profile-registry.test.ts`). The
`DescentProfile` shape cannot fly a glide anyway: planar 2-DOF, one constant L/D fraction, a constant
bank, phases without alpha, roll reversals, lateral state or a runway. Buran has fleet entries but no
mission record and no Energia launch profile, so it cannot launch on /fly.

## Chosen defaults

- **Physics: a scripted profile through sourced waypoints**, not a new descent archetype. The sources
  are waypoints already (the workbook's Mach / alpha / range / altitude table, the roll reversals at
  Mach 18.5, 9.8, 4.8 and 2.8, the press kit's final-approach table, the post-flight runway
  distances); the sources give no L/D, so an archetype would be a fit with every input estimated. Like
  the W10 deploy: scene time -> real MET knots, every unsourced value "~" and in `estimatedFields`.
  A test may cross-check the knots with `integrateDescent` and a fitted L/D, without shipping the fit.
- **Scene: a new runway scene** (`fly-winged-return-scene.ts`, `WingedReturnScene.svelte`), not
  `descent-scene.ts` (a vertical descent onto a sphere patch in km). Entry shots on the deploy
  scene's 1/1000 Earth; below ~80 kft a runway-anchored metre frame. Hosted like the way home: a branch
  inside `showDescent`, so the reducer is unchanged; `descentAvailable` also true with a winged profile.
- Profiles in `static/data/winged-profiles/<id>.json` (not `descent-profiles/`).
- Its own scene and Skip, no master-scrubber band (as W10).

## Build order

1. `src/lib/fly/winged-profile.ts` + `static/data/winged-profiles/sts-1.json` (validator, loader,
   MET parsing shared with return/deploy profiles; test: 6,053 + 8,993 = 15,046 ft).
2. Gear rig on `showcase/winged.ts` (`gear?: 'animated'`, `setGear(t)`, default look unchanged);
   the drag chute later (STS-1 flew none).
3. `showcase/runway.ts`: strip, centre line, thresholds, overruns, lakebed plane; sourced sizes only.
4. Scene + page wiring, STS-1 only; deep link `?winged=1`; DEV hook `__flyWingedT`.
5. Labels `fly_winged_*` in 14 locales; tests (profile, scene purity and in-frame at 1280x800 and
   390x844, a registry join guard listing the winged coasts without a profile); e2e desktop + mobile.
6. Docs (TA.md, READMEs, the `earth-orbit-registry.ts` comments), science review.
7. Slices: KSC SLF + X-37B gear (OTV-4..6); Vandenberg (OTV-1..3, OTV-7); drag chute; Buran.

## Needs the operator

1. **Buran on /fly.** No Energia launch profile; the registry test wants a coast for every flown
   mission with a launcher and flight data. (i) a record without a launcher ref and no Fly, only a
   landing deep link (default); (ii) source and write an Energia launch profile (large).
2. X-37B approach speeds and deorbit times are not found, and the note forbids Shuttle-class speeds
   for it: default no airspeed on its HUD, the track marked "~".
3. Runway ends: STS-1 runway 23 (sourced); X-37B 12 (Vandenberg), 15/33 (KSC); Buran 06/24 with
   the end not found (default 06, estimated).

## Conflicts carried (do not smooth over)

- The plan row says KSC from OTV-4 on; OTV-7 landed at Vandenberg (7 Mar 2025). The row is wrong.
- The row's Buran "unplanned turn to the other approach": the source says extra turns, an overflight
  to the north and a right turn onto final, no runway reversal.
- EI 400,000 ft vs 390,000 ft ([WS1]): use 400,000. TAEM 82,000 / 83,000 / 85,000 ft: 83 kft "~".
- Main-gear touchdown 2,600 ft long ([WS1]) vs 3,050-3,100 ft ([SYM], primary): use [SYM].
  Touchdown 185 KEAS planned vs 183 flown: use flown.
- The press kit's "5 degrees glide path" beside gear-down: a typo next to the 1.5 deg inner glideslope.

## Status (2026-11-26, night)

- Built: steps 1-6 for STS-1 (profile, gear rig, runway, scene + `WingedReturnScene.svelte` +
  page wiring, `fly_winged_*` in 14 locales, `fly-winged.spec`, the join guard in
  `earth-orbit-registry.test.ts`, TA.md and READMEs).
- Checked: unit tests (profile 5, scene 9 incl. in frame at 1280x800 and 390x844 and wheels on the
  runway at touchdown), typecheck, `fly-winged.spec` on desktop and mobile against the dev server,
  frames at both sizes (`winged-shot.mjs`).
- Science review (sonnet): 0 blockers. Applied: the pitchover now starts near Mach 14, not after
  Mach 4.8; the approach values, the reversal Mach numbers and the runway length are in
  `estimatedFields` and show "~" on the HUD; the 210 deg left turn is sourced (NASA, Wikipedia);
  the final starts at the press kit's 18,500 ft turn onto final; the bank is the workbook's generic
  figure. Not verified by the reviewer: the SYM PDF's numbers (too large to open), the OFP.
- Not yet: a production build for the route budget of the lazy chunk; slices of step 7.

## Status (2026-11-28): the X-37B slice, the light and the runway

- X-37B OTV-1..7: profiles (`static/data/winged-profiles/otv-*.json`, landing time and runway as
  flown, the rest Shuttle spacing marked "~"), no airspeed on the HUD, a note that the track is
  estimated. The X-37B model rebuilt from the landing photos (the old one was half the body's
  height): 1.6 m body, black tile cap and lower sides, 50 deg V-tails, single-wheel gear with open
  doors; its stance in `orbiter-stance.ts` (`X37B_*`).
- Operator 2026-11-28: the landing seen from the cockpit and from beside the runway, as in the
  photos, a corner view allowed; real-looking runways and surroundings; day and night matching
  the real landing times. Done: every profile has `touchdown.utc` (Wikipedia) and the runway's
  coordinates (AirNav, Wikipedia); the Sun at that instant lights the scene. `buildRunway` draws
  the FAA precision markings, overruns, lights with ALSF-2 flashers, and the site.
- Night landings: STS-93, OTV-1, OTV-5, OTV-6, OTV-7; dawn OTV-2; low sun STS-31, STS-37, OTV-4.
- Still to do: the drag chute; Buran.

## Status (2026-11-29): Buran 1K1, Energia and the drag chute

- Operator 2026-11-28: "Continue" after the X-37B: Buran with an Energia launch, "do your best".
- **Runway end changed: 24, sourced, not 06 estimated.** buran.ru (flight.htm) gives the true landing
  course 246 deg 36 min and the approach from the north-east, wind 210 deg 15 m/s gusting 18-20,
  cloud 10/10 at 550 m.
- Energia: `static/data/launch-profiles/energia.json`, fitted to buran.ru's cyclogram
  (`scripts/launch-fits/energia.json`). Block A separation 144.6 s, MECO 466.55 s, Buran separation
  481.55 s, ODU-1 at 686.75 s for 66.7 m/s; the model ends at 108 x 263 km (flown 114 x 256).
  New physics: `LaunchProfile.insertionBurn` (a final-stage burn at a flown time and delta-v).
  Carried mismatch: the model separates Block A at ~61 km and 2.39 km/s inertial against the real
  53 km and ~2.06 km/s; the core is calibrated to 870 t wet (sources 905 t) to hit MECO.
  Conflict carried: flight.htm gives the RD-0120 throttle-up at 77 s, the cyclogram 129.75 s; the
  cyclogram is used (77 s puts max-q at 70 kPa).
- Landing: `static/data/winged-profiles/buran-1k1.json` (deorbit 08:20:07, 158 s, 162.4 m/s; EI;
  the 20 km key point at M1.9, 32.7 km out; 17.7 deg outer glide path; touchdown 09:24:42 MSK about
  200 m short of the 1,000 m diamond; three chutes 9.2 s after the main gear, 2 s before the nose
  gear; stop 42 s and ~1,620-1,635 m after touchdown). Overcast scene, right-hand turn onto final.
- Not done / not covered (superseded by the next section): no launch-site card for Site 110 (the mission's fleet refs are the
  launcher and the spacecraft only); Shuttle profiles with a drag chute (STS-49 on) do not draw
  theirs yet (only `chuteAfterMainS` draws one: the Shuttle chute timings are not sourced in the
  profiles); the chute size and colour, the strip and diamond sizes, the cloud greys are estimates.

## Status (2026-11-29, later): the Shuttle chute, measured values, Site 110

- Operator 2026-11-29 ("non-negotiable"): Shuttle chutes from STS-49 on; a Site 110 card; the chute,
  runway marks and cloud colours sourced, not estimated.
- Shuttle chute (STS-71, STS-93): NASA's 40 ft ribbon canopy placed from photo STS071-S-070; deploy
  and jettison times from the mission reports' event tables (`chuteJettisonAfterMainS`). Commit
  `5a9e03d49d7`.
- Buran's chutes measured on the 1K1 landing film (pale, cruciform, about 4 m; ±25 %); Yubileyniy's
  touchdown strips and threshold stripes measured on Esri World Imagery; sky and concrete colours
  sampled from buran.ru's landing-day photo (its date inferred from its place in flight.htm).
- Still estimated: the diamond's size, the centre-line dashes, the threshold stripes' count and
  width, the fog distances.
- Site 110: fleet `baikonur-110` (launch-site card, 14 locales, gallery, Tier-2 tiles, sidecar);
  buran-1k1 names it in `fleet_refs`; the five launches carry it (pad mapping), with the launcher
  (N1 / Energia, rocket mapping) and Buran 1K1's mission ref (curation); Polyus 1987 now carries
  Energia too. Pad model: generic (`pad-family.ts` null; no model of its towers).
