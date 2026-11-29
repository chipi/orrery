# W14 — Roman and SPHEREx on /fly: plan (2026-11-28)

Operator, 2026-11-28 (two calls): Roman gets **a new L2 transfer view** (launch, separation, a
zoomed-out Earth-Moon view with the arc out to Sun-Earth L2 and a halo loop, labelled schematic);
SPHEREx gets **launch, coast, stays up** (ascent from SLC-4E, polar loops at 650 km, separation with
PUNCH drawn, the flight ends in orbit). Both fleet cards and models exist (`showcase/observatories.ts`
`buildRoman`, `buildSpherex`); neither has a mission record. Sources:
`2026-11-26-roman-spherex-sourced.md` and the list below.

## SPHEREx (first: its "stays in orbit" ending is reused)

Sourced (opened pages):

- Launch 2025-03-12 03:10 UTC (11 Mar 8:10 p.m. PDT), Falcon 9 from SLC-4E, Vandenberg (Spaceflight
  Now; NASA SPHEREx blog).
- Booster B1088, third flight, back at Landing Zone 4 "a little less than eight minutes after
  liftoff" (Spaceflight Now).
- Second-stage timeline (JPL press kit, mission overview): MECO, staging and SES1 at 2:14; fairing
  3:05; SECO1 7:09, then a coast; SES2 at 39 min, a roughly 40 s burn, SECO2; separation at 42 min.
- PUNCH: four satellites on a gold ESPA ring below SPHEREx (NASA PUNCH blog), deployed in pairs at
  about 52 and 53 min (Spaceflight Now).
- Orbit: about 650 km, polar and Sun-synchronous over the terminator, about 98 min, about 14.5 orbits
  a day (JPL press kit; JPL first-map news). Inclination is not on an opened page: derived from the
  Sun-synchronous condition at 650 km and listed as derived.
- Dust cover ejected 2025-03-18 (SPHEREx blog); mapping began in May 2025; first all-sky map
  completed December 2025 (JPL news, 2025-12-18). Mass 502 kg (JPL quick facts).

Build:

1. `launchSiteByMission` on `LaunchProfile` (as `recoveryByMission`), `launchSiteFor(profile, id)`
   used by `LaunchScene` and the ascent physics (rotation credit). SPHEREx: SLC-4E (the Vandenberg
   ground crop already exists, used by Titan II G). The downrange heading faces south.
2. `falcon-9.json`: `recoveryByMission.spherex` (booster, landed, landing zone LZ-4, touchdown about
   470 s, `timeClass: approx`), `payloadSeparationDelayByMissionS.spherex` from SECO to separation.
3. `FLY_CRAFT.spherex = ['observatories', 'spherex']`; on the ascent the payload is SPHEREx over an
   ESPA ring with four PUNCH satellites.
4. `earth-orbit-registry.ts` entry: 650 km circular, the derived inclination, revolutions and
   duration from launch to the first all-sky map (2025-12-18, the news date: the completion day is
   not given). No descent and no winged profile: the coast act holds at its end, which is the
   "stays up" ending; the end card says the mission continues.
5. Mission record `static/data/missions/earth/spherex.json`, the index row, 14 locale overlays,
   `linked_missions` on the fleet card, science review, the mission count tests.

## Roman (second)

- New destination `L2` ("Sun-Earth L2") in `Destination`, its name in 14 locales, the missions
  filter; reusable for later L2 observatories (JWST, Gaia, Euclid have fleet cards, no missions).
- Launch: Falcon Heavy from LC-39A 2026-08-30 11:26 UTC, side boosters at LZ-2 and LZ-40,
  separation about 31 min (sourced). Centre core's fate not confirmed on a NASA page: not drawn.
- The transfer view: Earth-centred, rotating with the Sun-Earth line, Earth, the Moon's orbit, L2 at
  1.5 million km; the arc over about 100 days, then a halo loop drawn schematic (its size is not
  published) and labelled so. A lazy chunk: /fly's JS is at 344 of 345 KB.

### Roman: what was built (2026-11-28)

- Sources (NASA unless named): launch 7:26 a.m. EDT; TDRS at 7:33; SECO-2 after a ~2 min burn, a
  5 min coast, separation T+31:31 (7:57); side boosters at LZ-2 and LZ-40 (centre core expended:
  NASASpaceFlight; landing ~T+7:40: Space.com, so `approx`); Solar Array Sun Shield from 1 h 23 min;
  first correction 31 Aug 12:02 EDT, ~3 min, ~40 of 441 lb of fuel; high-gain antenna by 2:03 p.m.
  EDT 31 Aug; aperture cover by 6:05 a.m. EDT 1 Sep; Wide Field Instrument 11 to 14 Sep;
  Coronagraph first light 22 Sep; insertion "approximately 100 days after launch, or about early
  December" (planned: not flown on 2026-11-28). The second correction burn has no published date
  and is not drawn. Only SpaceX-credited photos exist of the pad and the booster landings: not used.
- The view is the coast act's lazy `fly-l2-transfer-scene.ts`; pacing in log time; the Moon by date.
- ~~Open: the master scrubber's coast band stays linear in days, so the first days take a sliver of
  the bar while playback gives them seconds.~~ Done 2026-11-29 (`157d10fbcf0`): every L2 cruise's
  band is even in the same log time as its playback. ~~The ascent models the side boosters' cutoff at 183 s
  (Europa Clipper's, expended), not Roman's ~144 s with boostback.~~ Done 2026-11-29 (`65b2ec711b5`):
  landed side boosters keep an 84 t return reserve and cut off at the published time (Roman 144 s,
  Psyche 145 s, OTV-7 Psyche's); the core throttle is fitted to Psyche's MECO.

### Next L2 and L1 missions (operator asked 2026-11-28: "should we bring l2 view to some other missions?")

Proposed: JWST, Euclid and Gaia first (fleet cards exist, no missions; JWST's transfer and insertion
are well documented); then Planck, Herschel, WMAP, Spektr-RG. L1 (SOHO, DSCOVR, Aditya-L1, IMAP)
needs the view mirrored sunward. **Operator's pick (2026-11-28): "Bring l2 view to them also"**:
JWST, Euclid and Gaia, built the same day (research: `2026-11-28-l2-missions-research.md`).

- **JWST:** Ariane 5 ECA from ELA-3; separation about 27 min; MCC-1a, MCC-1b and MCC-2 (the
  insertion) at their published times; the halo at STScI's size (800,000 × 520,000 km drawn).
- **Euclid:** Falcon 9 from SLC-40, B1080 on A Shortfall of Gravitas (approx, second sources);
  separation 15:53 UTC; two corrections known by date only (`burnsApprox`, shown "~T+N d"); no
  insertion burn, so the HUD reads "arrival at L2" for every mission now.
- **Gaia:** Soyuz-STB/Fregat-MT from ELS, drawn with the Soyuz-FG/Fregat profile (approximate core
  and third stage, said in the credit); a Lissajous orbit at the Gaia Collaboration's amplitudes.
- **Pictures:** no allowlisted launch photo of Euclid or Gaia exists (ESA's launch photos are under
  the ESA Standard Licence); their galleries lead with what the craft saw (Euclid's Messier 78,
  Gaia's first sky map) and an ESO photo of Gaia in flight; JWST has three NASA launch photos.
- **Open:** JWST's model is drawn fully deployed from separation, though its sunshield and mirror
  unfolded over two weeks (no stowed model); Gaia's Soyuz variant (above). Next: Planck, Herschel,
  WMAP, Spektr-RG; L1 needs the mirrored view.

## Closing W14: the observatory gap (operator, 2026-11-28)

The observatories on /fly: Hubble, Compton, Chandra, SPHEREx, Roman, JWST, Euclid, Gaia. The
operator agreed to close W14 with the four that fit a view /fly already has:

| Mission | Launch | Rocket profile | View | Card / model |
|---|---|---|---|---|
| Spektr-RG | 2019, Baikonur | `proton-m-briz-m` (flew Blok DM-03: vehicle approximate, as Gaia's) | L2 | have both |
| Hitomi | 2016, Tanegashima | `h-iia` | low-orbit coast, ends with its loss | have both |
| XMM-Newton | 1999, Kourou | `ariane-5` (flew Ariane 5G) | coast on its 48 h ellipse | have both |
| Planck + Herschel | 2009, Kourou, one launch | `ariane-5` | L2, two craft | new cards and models |

Status:

- **Spektr-RG: done.** It flies the `proton-k` profile (`LAUNCHER_ID_CANON` maps proton-m to it),
  with its 16,072 kg payload and a 6,590 s separation delay. The hero is the 2011 Paris Air Show
  photo of the model; the DLR render is slot 03.
- **Hitomi: done.** It flies the `h-iia` profile with its 2.7 t payload and a 117 s separation
  delay. The coast ends at the breakup JAXA estimated in its final report (8 June 2016, slide
  30): about 01:37 UTC on 26 March 2016, 565 revolutions. A new registry flag, `breakup`, swaps
  the coast HUD's deorbit row for a "BREAKUP IN" countdown (`hud_breakup_in`, 14 locales).
- **XMM-Newton: done.** It flies the `ariane-5g` profile (flight 504 was a 5G; the profile is the
  G+, vehicle approximate) with 3,800 kg and a 1,154 s separation delay (released at T+29 min).
  The coast flies the 1999 working orbit, 7,000 x 114,000 km at 40 deg, for 40 days to the EPIC
  cameras' first views on 19 January 2000. The coast camera gained high-orbit shots for it (apogee
  above 50,000 km): wides over the orbit plane and close shots aimed between craft and Earth.
  No free photo of the flight unit or the launch exists on Commons: the hero is the full-size
  mock-up at ESOC.

- **Planck + Herschel: moved to a later release** (operator, 2026-11-28). Two craft on one
  launch need the L2 view and the ascent to carry both, and both need new fleet cards and
  models. W14 closes for 0.9.12 with Spektr-RG, Hitomi and XMM-Newton.

### For a later release (operator: keep on the to-do list)

- Planck + Herschel (2009, Ariane 5 ECA, one launch to L2): two craft in the L2 view and on
  the ascent; new cards and models.

Fits a view /fly has, but needs a card and a model (and some a rocket profile):

- IXPE (2021, Falcon 9, low equatorial orbit, stays up).
- XRISM (2023, H-IIA, low orbit, stays up).
- WISE / NEOWISE (2009, Delta II, polar orbit).
- CHEOPS (2019, Soyuz, polar orbit).
- NuSTAR (2012, Pegasus XL: no profile).
- Einstein Probe and SVOM (2024, Long March 2C: no profile).

Needs a new view:

- Kepler and Spitzer (Earth-trailing orbits round the Sun; both have card and model).
- TESS (lunar flyby into the 2:1 lunar-resonant orbit; has card and model).
- SOHO, DSCOVR, Aditya-L1 (Sun–Earth L1: the L2 view mirrored sunward).

## Not in scope / flagged

- DART also launched from SLC-4E. Step 1 was built as `launchSiteForPad` (the flight's resolved pad
  wins when it lies more than 0.6° from the profile's site) rather than a per-mission table, so DART
  moved to Vandenberg with no data change; a pad probe over every mission found no other.

## SPHEREx: what landed (2026-11-28)

- Steps 1–5 as above, plus `flight.launch.azimuth_deg` (189.7°, derived from the 97.99° orbit) that
  turns the globe and the pad patch, `ASCENT_STACK` / `showcase/rideshare.ts` for the PUNCH ring, and
  `CoastScene` without the deorbit row for `satellite: true`.
- Gallery: four NASA pictures (`scripts/link-fixes/2026-11-28-spherex-images.json`): the launch and
  the booster's return (NASA/Jim Ross), the rocket on SLC-4E, the first-light frames (PIA26280). The
  SpaceX-credited launch photos on NASA Images were passed over. Card hero crop "50% 95%".
- Trajectory thumbnail: the end marker reads IN ORBIT for a satellite (was DEORBIT BURN).
- `fleet/spherex` card pruned: the mission card is canonical, the fleet URL an alias stub.
- Science review: SHIP, 0 must-fix.

Open, for the operator:
- The card footer URL overflows the card for ids with no hyphen (spherex, akatsuki, apollo11 …):
  a template defect, not fixed here (every such card re-renders).
- The card title upper-cases "SPHEREx" to "SPHEREX" (template `text-transform`).
- The ascent does not draw SES2's circularisation burn: the stage stays near 180 km until separation.
- The ascent physics credits Earth's rotation as for an eastward launch; a southward launch gets
  almost none in reality.
