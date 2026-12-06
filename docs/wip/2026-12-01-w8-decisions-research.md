# W8 S-items: research for the operator's decisions (2026-12-01)

Three Sonnet research passes (about 45 web searches) and local checks. "Read" means the page was
opened; "snippet" means only a search summary was seen, which is not a source.

## Closed without a decision

- **F11 waivers:** landed. `static/data/license-waivers.json` has SR75 01, ICEYE 01-02 and
  Spectrum 01-02 with reviewer "chipi", decision 16 (2026-11-27). Plan line 136 was stale.
- **S2, the desktop GPU part:** headless Chromium reaches the Radeon through ANGLE/Vulkan
  (`AMD Radeon 8060S Graphics (RADV STRIX_HALO)`). Apollo 11 and Falcon Heavy launches, the
  Perseverance descent and the Apollo 15 launch hold 60 fps (rAF p50 16.7 ms, p95 16.8 ms, max
  17 ms over 5 s) at 1440x900 and at 390x844 @3x. Frames look as they do in SwiftShader. The
  phone's own GPU is not measured: that needs the iPhone (operator).
- **New finding:** on the 390x844 frame of the Falcon Heavy launch, the speed/altitude strip sits
  half under the play bar ("12 041 km/h" cut). Not yet checked whether it is DPR-specific.

## Sourced findings per item

| Item | What the research found | Recommended decision |
|---|---|---|
| S3 catch estimates | Nothing new. The 13-to-3 time, the divert distance and the ~1 km burn start are still snippet-only (NSF returns 403). One snippet says the booster fired 13 engines "for most of the way down": the current ~3 s at 13 may be too short | Accept as ESTIMATE (labels already say so); no further pass |
| S23d leg cam | The IM-1 wide imager is ILO-X (Canadensys), a **186-degree fisheye** (ILOA, read). Mounted "near the top of the lander" (snippet), not on a leg. That the leg frame is from ILO-X is not confirmed | Decide: keep the 80-degree rectilinear look as an artistic shot, or redo it as a fisheye from the top deck |
| S9 Mars 3 braking rocket | One snippet (Wikipedia-derived, not on the page when read): a single ~10 tf motor on the parachute lines, fired at ~30 m for ~1 s. The read Mars 3 page names only four solid pitch/yaw motors on the cone. Voskhod used the same parachute-lines pattern (russianspaceweb, read) | Draw no nozzle under the lander (removes the three floating placeholder cones, true either way); a lines-mounted motor only after the Perminov monograph is read |
| S12 Chandrayaan-2 | Read: Lok Sabha reply, "reduction in velocity was more than the designed value", hard landing within 500 m. Engine state after signal loss: not sourced (Planetary Society telemetry reading, snippet) | Keep: no flame after the loss |
| S13 propellants | Chang'e 3-6: hypergolic N2O4 + a hydrazine fuel (which one not found). Hakuto-R: "bi-propellant" (ispace, read), pair not named. Voskhod: solid (read); Shenzhou: six solid motors at ~1 m (snippet). SLIM: MON-3 bipropellant (snippet). Luna 16-24: nitric acid/UDMH (snippet) | Chang'e, Hakuto-R, SLIM, Luna: hypergolic class (not kerosene orange). Voskhod/Shenzhou: solid class, a short burst at ~1 m. Mars 3: per S9 |
| S8 TPI light | NASA TN D-7388 (read): TPI was planned in darkness, braking at orbital sunrise; the short rendezvous (Apollo 14-17) put TPI ~7 min after the optimum. Apollo 10 and 15 journals: terminal phase in darkness, braking in daylight; Scott (15): "We saw you in the daylight all the way in." | The near-black TPI frame is true to life. Keep it dark; let the shot carry the LM tracking light; brighten only at braking |
| S6 / S11 exhaust | LM ascent (A15-17 TV): no visible flame, Aerozine 50/N2O4 plume "essentially colorless" (snippet; consensus). Blue Ghost (NASA SCALPSS, read): dust kicked up from ~15 m, no flame described. Perseverance (JPL): plumes "kicked up swirling clouds of dust"; no flame described. InSight: no landing video exists. HLS, Blue Moon: no landing footage | Decide true to life vs. readable. Recommended: true to life for hypergolic and hydrazine (a faint glow at the nozzle, dust as the visible sign), which also settles S11 as correct |
| S4 Perseverance plumes from above | No source either way beyond S6: the real down-look shows dust, not plumes | Keep hidden (consistent with S6) |
| S5 deck cut | Nothing to source; pacing | Operator looks at Inspiration4 at T+552-563 s |
| S17 route budget | Measured only after a push (CI uses SENTRY_SOURCEMAPS=1) | Stays open until the ship run |
| soyuz-t-15/01 waiver | A NASA line drawing (Portree, Mir Hardware Heritage); reviewer "agent (operator review pending)" | Operator: approve or drop the slot |
| F8 phase 2 | Scrubber layout for the activity clock; not designed yet | Operator: look at phase 1 first, then a layout proposal |
| MMX RETURN badge | /fly has no stay at the destination; the return leg starts at MOI. Giotto shows ARRIVED at day 265 with the Earth flyby still ahead (same family) | Operator: a stay phase in `spacecraftPos` (fixes MMX, Hayabusa2, OSIRIS-REx, Giotto), a planned earth_return event, or leave |
| Juno at JOI | Thin light-grey craft over the bands; it was darker earlier and that was called weak too | Operator: leave, or a rim/outline on the hero ship |

## Operator decisions (2026-12-01)

1. S6/S11/S4: true to life (faint nozzle glow, dust as the sign); Perseverance plumes stay hidden.
2. S8: not full dark; light the TPI frame for the audience.
3. S13: as recommended (hypergolic class for Chang'e, Hakuto-R, SLIM, Luna; solid burst for
   Voskhod and Shenzhou).
4. S9: remove the placeholder cones.
5. S12: keep.
6. S23d: redo the leg cam as a fisheye.
7. S3: accept as ESTIMATE.
8. Return badge: add a stay at the destination.
9. Juno at JOI: find another way to make it more visible.
10. S5, soyuz-t-15/01, F8 phase 2: left for the end.
11. S17: on CI.
Also: fix the Falcon Heavy speed/altitude strip under the play bar on a phone.
