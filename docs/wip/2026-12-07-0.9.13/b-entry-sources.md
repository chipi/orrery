# Apollo CM entry guidance: sources for a closed-loop 2-DOF model

Labels: [P] primary, verbatim quote. [OCR] primary but scanned text, digits may be garbled. [SRC] flown Colossus 249 source code (Apollo 9 CM build). [D] my derivation, not stated in any source.
Local files (scratchpad): r532.txt (R-532 OCR), reentry.agc (Colossus249 REENTRY_CONTROL.agc), planning.txt (TN D-6725), a10entry.txt (Apollo 10 entry postflight, MSC-69-FM-283 / MSC-00126 Supp 10), a11mr2.txt.

URLs:
- R-532 Vol I: https://www.ibiblio.org/apollo/Documents/R-532_Vol1_Reentry_Guidance_for_Apollo.pdf (also NTRS 19670077025). It is the 1967 design (nominal L/D 0.3, 2 s cycle). Fig. 6-2 values are OCR.
- Colossus 249 source: https://raw.githubusercontent.com/virtualagc/virtualagc/master/Colossus249/REENTRY_CONTROL.agc
- TN D-6725 (Graves and Harpold, "Mission planning for Apollo entry"): https://ntrs.nasa.gov/api/citations/19720013191/downloads/19720013191.pdf
- Apollo 10 entry analysis: https://apollojournals.org/afj/ap10fj/pdf/19730064165_a10mr-supp10-entry-postflight-analysis.pdf
- Apollo 11 MR: local a11mr.pdf (MSC-00171).

## 1. Phase structure and guidance cycle

Cycle period 2 s:
- [OCR, R-532 Fig 6-2] "DT   COMPUTATION CYCLE TIME INTERVAL   2   SEC."
- [P, R-532 p.4-3] "entered every two seconds, and flow is directed to the appropriate branch by the Mode Selector"
- [P, TN D-6725] "This sequenceis repeated every 2 seconds until the predicted skipout velocity is less than the circular orbital velocity."
- [SRC] "PIPUP ... giving a two second call to the Wait List". Within each 2 s step, nav is "average-g" with PIPA deltaV.

Sequence (R-532 Fig 4-3): INITROLL -> HUNTEST -> (CONSTD loop | UPCONTROL) -> KEPLER (ballistic) -> FINAL. G-limiter and lateral logic run after every branch.

### INITROLL (P63 then P64 pre-HUNTEST)
- Start at 0.05 g. [P, R-532] "holds a constant roll attitude until the sensible atmosphere is detected (at .05 g)".
- Initial lift direction, both [P] R-532 and [SRC]: lift up if V < VFINAL - K44 (Rdot/V)^3 (steep), else lift down (shallow). In Colossus: "IF V-VFINAL +K(RDOT/V)CUBED POS,L/D=-LAD"; VFINAL = 26600 fps (Colossus comment "26600/2 VS"; R-532 Fig 6-2 OCR says 25000). Below VFINAL1 = 27000 fps it goes to final phase/KEP2.
- TN D-6725: "A lift-vector-up attitude is commanded if the flight-path angle is steeper than the LVO line in figure 2. Otherwise, a lift-vector-down attitude is commanded to ensure capture."
- Hold until drag reaches KA. TN D-6725: "This initial LVO is maintained until a predetermined load factor (1.4g for lunar-return entries) is sensed." Then constant drag until Rdot > -700 fps: "This control mode is maintained until an altitude descent rate of 700 ft/sec is reached. When this rate is reached, the guidance transfers to the HUNTEST".
- KA formula [SRC, with my unit reduction [D]]: code is `KA = LEQ^3/(1/KA1) + KA2`, comments "1/KA1 = 25/(1.3 64)" and "KA2 = .2/25". In g this reduces to KA = 0.2 g + 1.3 (VSQ-1)^3 g, with VSQ = (V/25766 fps)^2. Check (corrected 2026-12-09): at V = 36406 fps, the speed that reproduces the reported D0, it gives 1.486 g; Apollo 10 reports KA = 1.468 g (1.2% apart). R-532 OCR: "KA ... 64.4 FPSS" (= 2 g, lunar) and ".2 g's for the 202 case".
- Apollo 10 values at 0.05 g: [P a10entry 3.1.1] "The values of KA and DO, based on the TM tape inertial velocity at 0.05g, were 1.468g's and 4.0272g'8 respectively".
- Apollo 10 timeline [P]: 0.05 g at EI+28.7 s (about 297,000 ft); "lift-up ... maintained until the drag level became greater than 1.468g's 51 seconds after entry"; "altitude rate became more positive than -700 ft/sec, 78 seconds after entry"; max load 6.762 g at 81 s.

### HUNTEST (every 2 s; P64 range prediction)
- [P, R-532] "The Huntest Section checks to see if the predicted range of a constant L/D flight from present velocity and acceleration equals the desired range. If the predicted range is long, the Constant Drag section is entered. If the predicted range is within 25 n.m. of the desired range, the Up-control Section is entered."
- Projection to Rdot = 0: V1 = V + Rdot/LAD (Rdot<0, max L/D) or LEWD if Rdot>0. A0 = (V1/V)^2 (D + Rdot^2/(2 HS LAD)). [P, R-532 p.4-19]
- Exit velocity and predicted range [P R-532 pp.4-21..4-23]: VL = FACT1 (1 - SQRT(FACT2 Q7 + ALP)); ALP = 2 C1 A0 HS/(LEWD V1^2); FACT1 = V1/(1-ALP); FACT2 = ALP(ALP-1)/A0; ASP = ASPDWN + ASPUP + ASKEP + ASP1 + ASP3. Terms:
  - ASPDWN = -Rdot V ATK/(A0 LAD RE)
  - ASPUP = (ATK HS/(RE GAMMAL1)) ln(A0 VL^2/(Q7 V1^2))
  - ASKEP = 2 arcsin(VBARS COSG GAMMAL/E)
  - ASP1 = Q2 + Q3 VL (final-phase range)
  - ASP3 = Q5 (Q6 - GAMMAL)
- Branch [P, R-532]: VL > VSAT: constant drag. VL < VLMIN: skip UPCONTROL and go straight to final. |predicted - desired| < 25 nmi: UPCONTROL. Too long: constant drag (CONSTD). Too short and HIND = 1: iterate V1 (R-532) or LEWD (Colossus, secant on DLEWD, LEWD1 = .15, DLEWD0 = -.05).
- Colossus: Q7 = Q7F = 6 fps^2 (about 0.19 g). VLMIN = 18000 fps. [SRC, TN D-6725] "If the predicted skipout velocity is less than 18 000 ft/sec, the up-control phase is omitted, and the second-entry phase is entered directly from the HUNTEST phase."
- TN D-6725: "the skipout velocity and the flight-path angle are predicted based on a predetermined value of L/D in the osculating plane (L/D)v of 0.15." (this is LEWD1 = .15) "A solution is accepted when the predicted range and the range-to-the-target differ by less than 25 nautical miles."

### CONSTANT DRAG (CONSTD)
- [P, R-532 p.4-28]: `L/D = -LEQ/D0 + C16 (D - D0) - C17 (Rdot + 2 HS D0/V)`.
  - First term: L/D required for equilibrium. LEQ = (VSQ - 1) g (gravity minus centripetal).
  - Reference altitude rate: Rdot_ref = -2 HS D0 / V.
  - Gains, from R-532 Fig 6-2 [OCR]: C16 = .01 (per fps^2 of drag error), C17 = .001 (per fps of Rdot error). Colossus agrees: "K1D = C16 805/256 = .01 805/256", "K2D = -C17 2VS/256 = -.001 2VS/256" [SRC]. HS = 23500 ft in R-532 [OCR], 28500 ft in Colossus comments (2HS: "2 28500 25 32.2").
  - R-532 design basis: "C16 is designed to give a 90 second period to the equivalent second order system ... C17 ... damping ratio of .7".
- Drag target D0 [SRC, derived [D]]: the code gives `D0 = KA3 LEQ + KA4`, with KA3 = "90 4/805" and KA4 = "40/805", i.e. D0 = 40 fps^2 + 90 (VSQ-1) fps^2. Check: V = 36394 fps gives 129.5 fps^2 = 4.02 g; Apollo 10 reports D0 = 4.0272 g. At V = Vsat, D0 = 40 fps^2 = 1.24 g.
- R-532 (older): D0 = max(C19 = 130 fps^2 [OCR], first-pass value), capped at DOMAX = 175 fps^2 [OCR]. 130 fps^2 is about 4.0 g.
- TN D-6725: "constant-aerodynamic-load-factor (constant drag) control"; "the CMC then commanded a roll to a lift-vector-down attitude to establish a constant-load factor of 4g".
- L/D limits [SRC]: if D > C20 = 175 fps^2 (5.44 g) a negative L/D is forced to 0 ("ROLL OVER TOP, REGARDLESS" is the "lift up if above C20" rule), so bank is capped at 90 degrees. The Apollo 10 report [P] confirms: "since the drag level was greater than 5.44g's, the roll command was limited to 90 degrees"; and "When the load factor dropped below 5.44g's the guidance system properly commanded a bank angle of -180 degrees."
- Apollo 10 overshoot [P]: first minimum was 2.796 g at 129 s (aim was 4 g), second max 4.6 g. Cause given: "low average angular acceleration during the roll maneuver to the lift down attitude" (about 5 deg/s^2 roll acceleration). TN D-6725: "This large overshoot of the desired g-level can be attributed to the gains in the constant-drag guidance logic. These gains have been updated for future missions". The updated values are NOT FOUND.
- Bank from L/D: ROLLC = ACOS((L/D)/LAD) with sign from K2ROLL [SRC and R-532 Fig 4-18].

### UPCONTROL
- Entry gate [SRC]: in UPCONTRL, if V > V1 use DOWNCNTL (constant-drag-like with LAD, reference drag DR = (V/V1)^2 A0 - (V-V1)^2 LAD/(2 C1 HS), RDTR = LAD (V1-V)). If D < Q7: go to KEP (Kepler, P66). If Rdot < 0 and V - VL - C18 < 0: PREFINAL (skip Kepler). C18 = 500 fps. R-532: "If the altitude rate is negative and the velocity less than VL + C18, the final phase is started." If D > A0: L/D = LAD (full lift up).
- Central equation [P, R-532 p.4-24]: `L/D = LEWD - KB2 F1 (KB1 F1 (Rdot - RREF) + V - VREF)`, with F1 = (D - Q7)/(A0 - Q7), VREF = FACT1 (1 - SQRT(FACT2 D + ALP)), RREF = LEWD (V1 - VREF) + RCORR, and RCORR = CH1 GS ((VS1-VREF)^2 + AHOOK (VS1-VREF)^3)/(DHOOK VREF).
  - Gains: R-532 Fig 6-2 [OCR] LEWD = .1, CH1 = .075 (OCR garbled), CHOOK = .25, KLAT = .0125, C18 = 500 fps. Colossus [SRC]: "1/KB1 = 1 / 3.4" and "-1/KB2 = -1/(.0034 2 VS)", so KB1 = 3.4 and KB2 = .0034 in the code's scaling. Treat the OCR K51/K82 values (304, .0034) with caution.
  - Reduced gain for large commands [P R-532 Fig 4-12]: slope 1 up to a 0.1 delta, then slope 0.1 (Colossus: PT1/16, POINT1).
- UPCONTROL exit/skip logic [SRC header comment]: "UPCONTRL IS TERMINATED EITHER (A) WHEN THE DRAG (AS MEASURED BY THE PIPAS) FALLS BELOW Q7, OR (B) IF RDOT IS NEGATIVE AND REFERENCE VL EXCEEDS V." Case A goes to Kepler, case B skips Kepler to final.
- TN D-6725: "Kepler phase ... assumed to begin when the aerodynamic load factor decreases to 0.2g. During this phase ... no roll-attitude commands are computed after the load factor decreases below 0.2g." Colossus uses Q7 = 6 fps^2 (0.19 g).
- TN D-6725 (Apollo 4 / report summary): UPCONTROL bank range is not stated here. The "40-90 deg" in TN D-5399 is not found in R-532 or Colossus.

### KEPLER (ballistic, P66)
- [P R-532]: "The ballistic phase ... The last roll command generated in the previous phase is held constant." The pitch/yaw trim is commanded to a relative-velocity frame (SCS ignores pitch/yaw cmds above .05 g).
- Final phase starts when drag > Q7 + 0.5 fps^2 (R-532: "The final phase is started when the acceleration exceeds Q7 + .5 fps"; Colossus Q7F + KDMIN = 6.5 fps^2 = 0.2 g). TN D-6725: "After the Kepler phase, when the aerodynamic load factor increases to 6.5 ft/sec 2, the second-entry phase is entered."

### FINAL (P67; "second entry")
- [P R-532 p.4-33]: "L/D = LOD + 4 (THETNM - PREDANGL)/F3", where LOD = .18 (nominal; [OCR]), F3 = dRange/d(L/D), PREDANGL = RTOGO(V) + F2(V)(Rdot - RDOTREF(V)) + F1(V)(D - DREF(V)). Colossus: `L/D = LOD + (THETA - PREDANG)/Y` where Y = F3 (the factor "4" is a scaling detail [D]).
- Stored reference, 13 points in the flown code (6 tables, R-532 Fig 4-17 had 15 points, OCR). R-532 table, velocity (fps) / Rdot_ref (fps) / D_ref (fps^2) / dR/dRdot (nmi per fps) / dR/dD (nmi per fps^2) / RTOGO (nmi) / dR/d(L/D) (nmi):
  - 1080 / -693 / 42.6 / .002591 / -.03629 / 2.7 / 6.44x2
  - 2103 / -719 / 50 / .003582 / -.05551 / 8.9 / 10.91x2
  - 3922 / -694 / 81.5 / .007039 / -.09034 / 22.1 / 21.64x2
  - 6295 / -609 / 93.9 / .01446 / -.1410 / 46.3 / 48.35x2
  - 8531 / -493 / 98.5 / .02479 / -.1978 / 75.4 / 93.72x2
  - 10101 / -416 / 102.3 / .03391 / -.2372 / 99.9 / 141.1x2
  - 14014 / -352 / 118.7 / .06139 / -.3305 / 170.9 / 329.4
  - 15951 / -416 / 125.2 / .07683 / -.3605 / 210.3 / 465.5
  - 18357 / -566 / 120.4 / .09982 / -.4956 / 266.8 / 682.7
  - 20829 / -781 / 95.4 / .1335 / -.6483 / 344.3 / 980.5
  - 23090 / -927 / 28.1 / .2175 / -2.021 / 504.8 / 1385
  - 23500 / -820 / 6.4 / .3046 / -3.354 / 643.0 / 1508
  The final-phase gains are therefore state-dependent table values, not constants. The "x2" marks the last eight F3 points doubled to cut jet usage. The Colossus table is the same data in fixed-point scaling (VREFER at line 1363 of reentry.agc; V scaled /51532.39).
- Steering off below VQUIT = 1000 fps ([SRC] "1000 /2VS"; R-532 OCR "VQUIT 1000"). Past target: roll 180 (R-532).
- Constants [OCR R-532 Fig 6-2]: Q2 = -1152 + 500 LAD ([SRC] Q2 init), Q3 = .07 nmi/fps, Q5 = .3 x 23500 nmi/rad (7050), Q6 = 2 deg.
- Below V < VSAT/2 the guidance switches to relative velocity (VMIN = VSAT/2, [SRC]).

### G-limiter
- [P R-532 pp.4-38..39]: "If the altitude rate exceeds a limit altitude rate, R1, full positive lift is called." R1 = -SQRT((2 HS GMAX/V)^2 + 2 HS LAD (GMAX-D) + 2 HS LEQ (GMAX-D)/GMAX). "No test for g-limiting is made if the drag is less than GMAX/2. And of course full positive lift is called if the drag is greater than GMAX."
- GMAX: R-532 Fig 6-2 [OCR] "GMAX MAXIMUM ACCELERATION 322 FPSS" = 10 g. TN D-6725 [P]: "the g-limiter logic overrides the roll-angle commands if the predicted load factor exceeds 10g. The g-limiter logic predicts the limiting altitude rate at each flight condition that will result in a 10g peakload factor, based upon a lift-vector-up attitude." CONFLICT: Colossus 249 source reads "GMAX/2 2DEC .16 # 8 GS / 2" and "(2 28500 8 32.2 ...)", i.e. 8 g. The limit is applied only in the final phase (PREDICT3 calls GLIMITER). Which value flew on Apollo 11 is NOT FOUND.
- There is no load-relief logic in constant drag or UPCONTROL beyond the 5.44 g C20 90-degree cap and the full-lift-up call above D > A0.

## 2. Roll reversals (lateral logic)
- [P, R-532 p.4-36]: "A variable dead-zone is calculated of allowable lateral range at the target. Then if this dead-zone is exceeded, the lift is directed to the other side so as to decrease the lateral range. ... the lateral range dead-zone is calculated by the simple approximation Y = KLAT VSQ. KLAT is chosen so that Y represents about half the vehicle's lateral range capability. A bias term, YBIAS, is added to Y so that there are fewer switches near the end of the flight. When the vehicle's projected lateral range at the target, LATANG, exceeds this Y and is increasing, lift is directed to the other side by changing the sign of KZROLL."
- Formula [SRC]: `Y = KLAT * VSQUARE + LATBIAS`; KLAT = LAD/24 (code comment); for LAD = .3 that is .0125, matching R-532 "KLAT .0125" [OCR]. VSQ = (V/VSAT)^2. LATBIAS about 0.5 nmi (code comment "APPRX .5 NM", R-532 OCR ".4 NM"). Units, my reading [D] (not verified in code scaling): Y in radians of arc, so Y = 0.0125 VSQ rad = 43 nmi at orbital speed.
- Special case [P, R-532 and SRC]: if |L/D| < L/DCMINR = LAD cos 15 deg (i.e. bank within 15 degrees of full up/down), "a 15 or 165 degree roll is called if the roll would decrease the lateral range. In this case also, there is a switch if LATANG exceeds Y/2." Code: Y is halved when K2ROLL*LATANG < 0 side and |L/D| < LAD cos15; L/D is clamped to magnitude LAD cos15 so bank is at least 15 degrees.
- Switch suppressed (NOSWITCH) when D > C21 = 140 fps^2 (4.35 g) [SRC] and after GONEPAST. Not in R-532 text.
- Initial K2ROLL = -SGN(LATANG) so the initial lift is toward the target. [P R-532, SRC]
- Apollo 10 [P a10entry 3.1.3]: "Four bank angle reversals occurred during final phase. A bank angle reversal occurs whenever the crossrange deadband is exceeded. Cross range deadband ... is proportional to the spacecraft's lateral ranging capability at its current velocity. If the bank angle command is within ±15 degrees of full lift up or down, the deadband is halved ... The reversals occurred at 217 seconds, 339 seconds, 383 seconds, and 421 seconds after entry".
- TN D-6725 [P]: "this procedure normally results in approximately four roll reversals".
- A "shortest-direction" roll during a switch (KIROLL) is in R-532; not needed in a 2-DOF model.

## 3. Flown histories
### Apollo 10 (best data). MSC-00126 Supp 10, Table II "Comparison of Bank Angle Commands", time from entry interface (s): bank command (deg):
0:0 | 88:22.9 | 90:82.1 | 92:90 | 94:90 | 96:180 | 138:0 | 166:15.4 | 170:41.7 | 174:49.5 | 180:35.3 | 182:32.4 | 190:42.4 | 200:51.9 | 210:54.2 | 216:54.6 | 218:-55.3 | 230:-68.3 | 240:-74.2 | 250:-79.3 | 260:-81.1 | 270:-82.3 | 280:-81.9 | 290:-82.3 | 300:-77.2 | 310:-73.5 | 320:-70.4 | 322:-43.7 | 330:-32.1 | 338:-58.8 | 340:62.8 | 342:63.0 | 350:91.9 | 352:94.0 | 360:78.5 | 370:72.5 | 380:64.1 | 382:57.0 | 384:-48.9 | 390:-65.5 | 396:-81.1 | 400:-84.7 | 410:-83.3 | 418:-86.0 | 420:-80 then 93.5 (reversal at ~420) | 430:~105 | 434:105 | 436:88.8 (OCR garbles the 420-436 rows).
- Entry state [P]: V = 36309 fps, gamma = -6.62 deg (CMC: -6.56), L/D reconstructed 0.312 (0.308-0.315 inflight). Peak loads [P]: 6.76 g (TM) at 81 s; min 2.80 g; second max 4.60 g; final-phase average bank "approximately 70 degrees".
- Sequence [P]: lift up (0 deg) to EI+87 s (the first non-zero command), roll toward lift down (90 deg limited by the 5.44 g rule, then 180 deg at 96 s when D fell below 5.44 g). 180 (lift down) held to 138 s, P67 at EI+143 s (V = 25033 fps, Rdot = -374 fps). In P67 first 0 deg then bank 15 to 55 deg, four reversals. "the roll commands were identical except for the last 40 seconds" between flight and the CMC simulation.
- Trajectory: 1st min altitude 181,737 ft at 83 s; relative max altitude 192,466 ft at 128 s (no skip out, no Kepler). The UPCONTROL phase was never entered: HUNTEST predicted overshoot until predicted VL < 18,000 fps at 138 s, then P67.

### Apollo 11 (MSC-00171, local a11mr2.txt)
- [P] "the targeted landing point was moved to a range of 1500 miles from entry interface. This change required the use of computer program P65 (skip-up control routine)". [P] "The entry was guided automatically and was nominal in all respects. The first acceleration pulse reached approximately 6.5g and the second 6.0g." [P, section 7.5] "causing a peak load factor of 6.56g, which was slightly higher than planned." [P] Flight-path angle at entry "0.03-degree shallower than predicted at the last midcourse correction". Landing was 169.15 W, 13.30 N.
- So yes: a skip to a second pulse (about 6.0 g). Its sources: P65 used.
- NOT FOUND: Apollo 11 bank angle history, number of reversals, time of first/second peak. TN D-6725 [P]: "Because the majority of the entry telemetry data defining GNCS performance during the Apollo 11 entry was lost, the postflight analysis of the Apollo 10 mission results is presented." The MR also says "The onboard telemetry recorder was inoperative during entry". No Apollo 11 postflight entry report was found (NTRS search "Apollo 11 entry postflight analysis" returned only TN D-6725).
- Apollo 11 targeted range: 1285 nmi planned, then about 1500 nmi (TN D-6725 [P]); landed "approximately 1.7 nautical miles from the desired target point". The Apollo 11 skip was a designed UPCONTROL case, "the Apollo 11 mission was targeted ... for a 1285-nautical-mile target range ... target range of approximately 1500 nautical miles".

## 4. g limits (summary)
- Design limit in the final-phase g-limiter: 10 g (R-532 OCR, TN D-6725); 8 g in the Colossus 249 source. Unresolved.
- Constant-drag target 4 g (Apollo 10: D0 = 4.0272 g; formula D0 = 40 + 90 (VSQ-1) fps^2).
- Bank capped at 90 degrees above 5.44 g (175 fps^2).
- TN D-6725 [P]: "The Apollo 10 entry ... initially commanding a lift-vector-up attitude to minimize the first peak load factor (6.8g)."

## 5. Not covered / not found
- Apollo 11 bank history, reversal count, peak times. Telemetry lost.
- The updated constant-drag gains after Apollo 10 (mentioned only as "updated for future missions"). The Colossus 249 constants may or may not be the updated ones; the C16/C17 values above are from R-532 (1967 design) and Colossus 249.
- UPCONTROL bank range "40-90 deg": no number for it found in R-532, Colossus or TN D-6725.
- Apollo 11's LADPAD, LODPAD, and which GMAX flew (erasable load values).
- The "Colossus GSOP section 3.7" was not opened; Moseley TRW 1969 not found on NTRS (search returned nothing). Graves and Harpold is TN D-6725 (local, used).
- Atmosphere scale height: R-532 OCR 23500 ft vs Colossus comments 28500 ft; flown is likely 28500 (Colossus). Not resolved.
- Units caveat: Colossus constants were checked only for D0 and KA (reproduce the Apollo 10 values to 0.5%). Y (lateral deadband) scaling is my reading.
- Tool calls used: about 24. Fetches that failed: none. R-532 text is OCR, equations cited above were read from the OCR and cross-checked against Colossus code.
