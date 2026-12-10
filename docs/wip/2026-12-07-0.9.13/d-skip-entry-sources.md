# Skip-entry sources: Artemis I, Chang'e 5, Chang'e 6

Research for the /fly descent scene. Every number carries its source on the same line.
`[secondary]` = press, Wikipedia or a search-result snippet; replace it with a primary source when one is found.
`[derived: how]` = computed by me, not published. `not found` lists what was searched.
Unit conversions used: 1 ft = 0.3048 m; 1 nmi = 1.852 km; 1 mph = 0.44704 m/s.
Local scratch copies of the PDFs and pages are not in the repo.

Source keys:

- **[AAS24-174]** J. Rea, L. McNamara, M. Kane, "Orion Artemis I Entry Performance", AAS 24-174, 46th AAS GN&C Conference, Breckenridge CO, Feb 2024, NASA JSC. NTRS 20240000024. https://ntrs.nasa.gov/api/citations/20240000024/downloads/AAS_24_174_Orion_Artemis_I_Entry_Performance.pdf (slides: NTRS 20240001314, https://ntrs.nasa.gov/citations/20240001314)
- **[IAC23]** M. Sarafin, L. S. Logan, "Artemis I: Test Flight Buys Down Risk for Humanity's Return to the Moon", IAC-23-B3.1, 74th IAC Baku, 2-6 Oct 2023, NASA HQ. NTRS 20230012789. https://ntrs.nasa.gov/api/citations/20230012789/downloads/IAC%202023Artemis%20I%20paper-FINALSTRIVES.pdf
- **[AAS24-173]** "Orion Artemis I Descent and Landing Performance", AAS GN&C 2024 slides, NTRS 20240001180. https://ntrs.nasa.gov/citations/20240001180
- **[CE5-Chen]** 陈春亮, 张正峰, 盛瑞卿, 杨孟飞, 《深空探测跳跃式再入返回任务设计》 (Mission analysis and design of half-ballistic reentry for deep space exploration), 深空探测学报 (J. Deep Space Exploration) 8(3):269-275, June 2021, DOI 10.15982/j.issn.2096-9287.2021.20210016. https://jdse.bit.edu.cn/fileSKTCXB/journal/article/sktcxb/2021/3/PDF/sktcxb-8-3-chenchunliang.pdf
- **[CE5-Zheng]** 郑永洁, 王泽国, 《嫦娥五号探测器 GNC 系统设计》 (Chang'E-5 GNC system design), 空间控制技术与应用 47(5):68-74, Oct 2021, DOI 10.3969/j.issn.1674-1579.2021.05.009. https://aca.spacejournal.cn/cn/article/pdf/preview/10.3969/j.issn.1674-1579.2021.05.009.pdf
- **[CE5-Meng]** 孟占峰, 高珊, 汪中生, 周文艳, 《月地高速再入返回任务轨道设计与飞行评价》, 中国科学: 技术科学 45(3):249-256, 2015 (design of the CE-5 return orbit; flown first by the 2014 CE-5T1 test). https://www.sciengine.com/doi/pdf/6590b65f7d3746e8812d5492ffbcfc86
- **[CE5-Li]** 李海涛 等, 《"嫦娥五号"任务再入返回段测控布站区域确定方法》, 深空探测学报 8(3):284-289, June 2021. https://jdse.bit.edu.cn/fileSKTCXB/journal/article/sktcxb/2021/3/PDF/sktcxb-8-3-chenshaowu.pdf
- **[CE5-News]** 《嫦娥五号平安回家》, 光明日报 / 中新网, 18 Dec 2020. https://www.chinanews.com.cn/gn/2020/12-18/9365094.shtml
- **[CE6-RM]** 《越星河，携月壤，嫦娥六号逐梦归》, 人民日报, 26 Jun 2024. http://paper.people.com.cn/rmrb/html/2024-06/26/nw.D110000renmrb_20240626_1-08.htm
- **[CE6-Gov]** 《"嫦娥"归来——嫦娥六号返回全景实录》, 中国政府网 (gov.cn), 26 Jun 2024. https://www.gov.cn/yaowen/liebiao/202406/content_6959361.htm
- **[CE6-CNSA]** 《"嫦娥六姑娘"回家了！路上还打了个"太空水漂"》, 来源 北京日报, hosted by CNSA, Jun 2024. https://www.cnsa.gov.cn/n6758823/n6758844/n10518102/n10518157/c10572872/content.html

---

## 1. Artemis I (Orion CM), 11 Dec 2022

### 1.1 Entry interface

- EI definition: "Note that the EI geodetic altitude for Earth was defined as 400 kft". [AAS24-174, p.2]
- Table 1 "Artemis I Entry Interface State" [AAS24-174, Table 1]:
  - Geodetic Altitude: `ft 400000.0` (= 121.92 km [derived: x0.3048]).
  - Geodetic Latitude `deg -25.82847`; Longitude `deg -120.08071`.
  - Inertial Velocity Magnitude: `ft/s 36062.65680` (= 10.992 km/s [derived: x0.3048]). This is the **inertial** speed.
  - Inertial Topocentric Flight Path Angle: `deg -5.66367`.
  - Inertial Topocentric Azimuth: `deg 4.65389`.
  - Total Range-to-Target: `nmi 3176.65` (range from EI to the landing target, not the flown range to splashdown).
  - Lateral Angle: `deg 0.94018`.
- Speed, second statement: "re-entered the atmosphere at approximately 11 km/sec (36,090 ft/sec)". [AAS24-174, p.1] Rounded intro value; Table 1 is authoritative.
- Speed, third statement: "The spacecraft's velocity at entry interface at an altitude of 400,000 feet was 24,581 mph." [IAC23, sec 4.6] (= 10.989 km/s [derived]; agrees with Table 1 within rounding.)
- Relative (Earth-fixed) speed at EI: not found.
- Time of EI (UTC): **not published as a clock time in any source I opened.**
  - [IAC23, sec 4.6]: "CM/SM separation occurred at 09:00 Pacific Standard Time (PST) on December 11" (= 17:00 UTC [derived: PST+8]).
  - [IAC23, sec 4.6]: "The series of parachute deployments began at 09:36 PST, with splashdown at 09:40 PST." (= 17:36 and 17:40 UTC, minute resolution.)
  - [AAS24-174, Table 2]: FBC Pilot Chute Deploy at EI + 950.125 s. [derived: EI ~ 17:20 UTC, from 17:36 minus 15 min 50 s; accuracy about +/-1 min because the 09:36 PST is rounded]
  - [secondary] NASA live-coverage text relayed by a search summary quoted EI at 12:20 EST (= 17:20 UTC); I did not find that sentence on the NASA page I fetched (https://www.nasa.gov/blogs/missions/2022/12/11/artemis-i-flight-day-26-orion-splashes-down-concluding-historic-artemis-i-mission/), which only gives "At 12:40 p.m. EST, Dec. 11, 2022, NASA's Orion spacecraft for the Artemis I mission splashed down". It matches the derived value.
  - NASA blog title: "Artemis I - Flight Day 26: Orion splashes down, concluding historic Artemis I mission", NASA, 11 Dec 2022 (URL above): splashdown 12:40 p.m. EST = 17:40 UTC [derived: EST+5].

### 1.2 The skip

- Skip apogee: "The geodetic altitude at skip apogee was 287.4 kft for the actual flight while the predicted was 293.5 kft." [AAS24-174, "Guidance Results"] (287.4 kft = 87.60 km [derived: x0.3048]). Fig. 10(a) callout: "Skip Altitude (287.40 kft)".
- Why it was lower: "This is likely due to a less dense atmosphere during the first pass and slightly less lift-to-drag (L/D) than predicted." [AAS24-174] and "roughly a 10% less dense atmosphere than the 1976 standard atmosphere. It also had roughly 5% less L/D than predicted." [AAS24-174, p.11]
- Peak g, from the Fig. 10(a) callouts [AAS24-174, p.11]: "1st Peak g (4.05g)" and "2nd Peak g (3.89g)". These are plot callouts; the text has no table of peak g.
- Time of the g peaks: not in a table. Read off Fig. 11(a), sensed acceleration vs time: first peak at about EI+100 s, second at about EI+700 to 720 s [plot reading, +/-30 s]. The pre-flight predicted curve peaks near 3.9 g and 4.1 g.
- Time and altitude of atmosphere exit: not tabulated. The PredGuid phase table gives the boundaries [AAS24-174, Table 2, "Time Relative to EI (s), Artemis I"]:

| Event | EI+ (s), flight | EI+ (s), predicted |
|---|---|---|
| PredGuid Initial Roll | 1.475 | 3.00 |
| PredGuid Energy Management | 83.475 | 82.00 |
| PredGuid Up Control | 102.475 | 100.00 |
| PredGuid Ballistic | 256.450 | 255.00 |
| PredGuid Final | 551.425 | 560.00 |
| PredGuid Terminal | 882.400 | 877.00 |
| FBC Pilot Chute Deploy | 950.125 | 946.15 |

  - "PredGuid Phase 4: Ballistic. This phase corresponds to the exo-atmospheric portion of skip entry". So skip exit is approximately EI+256 s. The minimum altitude of the first pass is about 200 kft (60 km) at about EI+100 to 110 s, read from Fig. 10 [plot reading].
  - Re-entry: "for skip entries such as Artemis I, the transition to Final phase is effectively at the second atmospheric entry since this is the point where the drag acceleration begins to increase." [AAS24-174, p.13] So re-entry is at about EI+551 s. Its altitude is not tabulated (Fig. 15(a) only); about 150 kft (46 km) by plot reading [plot reading, low confidence].
  - The Initial Roll ends "when the altitude rate goes above -700 ft/s"; Up Control ends when drag falls below `D_Upc_Min (6 ft/s2)` (about 0.19 g). [AAS24-174] Both are guidance thresholds, not exit points.
- Bank reversals, Table 3 [AAS24-174]: 115.475, 390.450, 713.425, 793.425, 827.425, 864.400 s after EI (flight); "the entry guidance commanded 6 bank reversals".

### 1.3 Capsule

- Diameter and reference area: "Vehicle Diameter D 16.5 ft (5.0 m); Reference Length Lref 16.5 ft (5.0 m); Reference Area Sref 213.8 ft2 (19.6 m2)". [Murphy, Bibb, Brauckmann et al., "Orion Crew Module Aerodynamic Testing", 29th AIAA Applied Aerodynamics Conf., 2011, Table 3. NTRS 20110013613. https://ntrs.nasa.gov/api/citations/20110013613/downloads/20110013613.pdf]
  - Also "DIAMETER ... 16.5 ft" and "HEIGHT ... 11 ft". [NASA JSC, Orion Quick Facts, FS-2014-08-004-JSC (file revised to carry Artemis I and II columns). https://www.nasa.gov/wp-content/uploads/2015/06/fs-2014-08-004-jsc-orion_quickfacts-web.pdf]
- Mass: Orion Quick Facts crew-module table, column "ARTEMIS I": "WEIGHT AT LIFTOFF 20,600 lbs" and "NOMINAL LANDED MASS 18,200 lbs". [same Quick Facts file] 18,200 lb = 8,255 kg [derived]. The mass at EI is not published: it lies between those two numbers (RCS propellant and water used on the way). Entry mass at EI: not found.
- Hypersonic L/D: not published as a number for Artemis I. The flight estimator ("Lod Est Filt") plots are in Fig. 13(b) of [AAS24-174] with no tabulated value. Text: "Various structural and aeroheating design constraints have resulted in a lower L/D for Orion than Apollo". [AAS24-174, p.3] Static database (L/D vs Mach and alpha, trim near 160 deg) is in Murphy et al. above, as plots only. Flight: about 5% lower than predicted (quote in 1.2).
- Ballistic coefficient: not found.

### 1.4 Parachutes, splashdown

- Table 4 "Miss Distance and Coordinates of Chute Deploys and Splashdown" [AAS24-174, p.11]:

| Parameter | Miss (nmi) | Geodetic alt (ft) | Lat (deg) | Lon (deg) |
|---|---|---|---|---|
| Drogue deployed | 1 | 22273.99 | 27.34817 | -118.12188 |
| Main deployed | 1 | 6352.48 | 27.35166 | -118.11144 |
| Splashdown | 2 | 0 | 27.34852 | -118.10181 |

  - 22273.99 ft = 6,789 m; 6352.48 ft = 1,936 m [derived].
  - Miss distances are rounded to whole nmi in the table. [IAC23]: "Landing was 2.1 nmi from the guided landing, well within expected landing accuracy." Requirement: "Orion is required to land within 5.4 nmi of the landing target, and this requirement was met." [AAS24-174]
  - Site: "Due to weather, a landing site off the western coast of Baja California was selected roughly 300 miles south of the primary landing zone." [AAS24-174, p.2]
- Times: FBC pilot chute at EI+950.125 s; "The series of parachute deployments began at 09:36 PST, with splashdown at 09:40 PST." [IAC23] "The velocity at splashdown under the Main parachutes was 17 mph." [IAC23] (7.6 m/s [derived]). Drogue-deploy and main-deploy times relative to EI: not tabulated (only plotted in [AAS24-173] slides).
- Sequence: "deployed the Forward Bay Cover (FBC) pilot parachutes pulling away the FBC, deployed two drogue parachutes, released the drogue parachutes, and deployed three pilot parachutes that pulled out the three main parachutes". [AAS24-174, p.2] "Drogue mortar fire is initiated 2.0 sec after FBC jettison". [AAS24-173]
- Parachute sizes: "Three 7 ft ... FBCPs; Two 23 ft Do ... drogue parachutes; Three 9.85 ft Do ... main pilot; Three 116 ft Do Quarter Spherical Ringsail main parachutes". [AAS24-173] "The FBC jettison sequence was initiated at the altitude floor for Artemis 1" (the drogue altitude floor was therefore the trigger). [AAS24-173]

### 1.5 Downrange and duration

- "EI to splashdown range ~3200 nmi" [AAS24-174 slides, NTRS 20240001314] (= 5,930 km [derived: x1.852]). Range-to-target at EI was 3176.65 nmi (Table 1).
- Duration EI to splashdown: not tabulated. About 20 min: EI ~17:20 to splashdown 17:40 UTC [derived, see 1.1]. [secondary] NASA live text: "within about 20 minutes, Orion slowed from nearly 25,000 mph to about 20 mph" (search summary of NASA blog; not opened as a sentence).
- Duration EI to FBC pilot chute (end of guided flight): 950.125 s [AAS24-174, Table 2].

### 1.6 Guidance

- "the guidance algorithm PredGuid used a numeric predictor corrector (NPC) paired with the flight-tested Apollo Final Phase guidance algorithm to perform a skip entry and target the desired landing site." [AAS24-174, p.1]
- "PredGuid builds on the heritage of Apollo's entry guidance algorithm... Apollo included a skip entry capability, but it was never flown and was considered a backup capability." Four enhancements: NPC for range prediction; in-flight density and L/D estimation; interpolated Final-phase reference trajectory; Terminal-phase steering. 6 phases (Initial Roll, Energy Management, Up Control, Ballistic, Final, Terminal). Bank angle modulation only; heatshield forward. [AAS24-174, pp.3-7]
- The NPC "propagate[s] a constant bank angle trajectory from the current vehicle state to the appropriate Final phase conditions at second entry".
- Initial Roll bank held at 0 deg but limited to 15 deg to keep lateral capability. Skip-out protection (lift-down if above a skip-out boundary) "was not triggered". [AAS24-174]
- Density and L/D estimators active after Initial Roll when drag is above `D_Estimators (1.6 ft/s2)`; density scale on the 1976 standard atmosphere.
- Related: pre-EI "CM Raise Burn ... to shallow the predicted EI flight path angle to the EI target". [AAS24-174, p.1]
- Later context (not asked, but relevant): Artemis II flew "a modified trajectory without the skip entry" and splashed down 10 Apr 2026. [NASA, "Under Pressure: The Artemis I Heatshield Char Loss Investigation and Artemis II's Successful Entry", AWS 2026 abstract, NTRS 20260006849. https://ntrs.nasa.gov/citations/20260006849]

### 1.7 Conflicts and notes

- Speed: 36,090 ft/s (intro) vs 36,062.66 ft/s (Table 1). Use Table 1.
- Miss distance: "2" (Table 4, integer) vs "2.1 nmi" (IAC23). Use 2.1 nmi.
- The 1st/2nd peak g (4.05/3.89) are plot callouts, while the Fig. 11(a) trace shows slightly lower values for the flight line (about 3.9 and 3.8 by eye). Quote the callouts; the CM telemetry file is not public.

---

## 2. Chang'e 5 return capsule, 16 Dec 2020 UTC (17 Dec 2020 Beijing time)

### 2.1 Entry interface

- Separation: "2020年12月17日1时12分返回器与轨道器在地面高度5 008 km处分离，开始再入返回，初始速度10.654 km/s，再入角-5.718°" ("at 01:12 on 17 Dec 2020 the capsule separated from the orbiter at 5,008 km ground altitude and began reentry; initial speed 10.654 km/s, reentry angle -5.718 deg"). [CE5-Zheng, sec 4 text near Table 4] 01:12 BJT = 17:12 UTC, 16 Dec [derived: BJT-8].
- Different statement of the same flight: "返回器在2020年12月17日距离地球5 000 km高度与轨道器分离，分离后按照预定弹道飞行，20 min后再入地球大气，再入角为-5.748°，偏差为0.002°" ("separated at 5,000 km; 20 min later entered the atmosphere; entry angle -5.748 deg, deviation 0.002 deg"). [CE5-Chen, sec 4]
- EI altitude: 120 km. Design definition: "再入点高度 Hf=120 km(再入点地心距减地球赤道半径 6378.1363 km)" ("reentry-point height 120 km, = geocentric distance minus the equatorial radius 6378.1363 km"). [CE5-Meng, sec 2]. Nominal-trajectory figure label "再入点 h=120 km, v=10.66 km/s". [CE5-Chen, Fig. 6]
- Speed frame: design "再入速度范围: (10.66±0.05) km/s(地固系)" ("reentry speed (10.66 +/- 0.05) km/s, Earth-fixed frame"). [CE5-Meng, sec 2] So the 10.65 to 10.66 km/s numbers are **Earth-fixed (relative)** speeds. The inertial speed at EI is not published. The 11.2 km/s in news is the rounded "approaching second cosmic velocity" figure: "速度达到11.2千米/秒，接近第二宇宙速度" [CE5-News]. Use 10.654 to 10.66 km/s relative for flight; 11.2 is not an engineering value.
- Flight path angle: design "再入角 5.8°(地球固连系)" with tolerance "-5.75° ± 0.2°" [CE5-Meng; CE5-Chen sec 2.4 "确定返回器再入角范围为 -5.75° ± 0.2°"]. Corridor: "不大于-6.2°" lower edge, "不小于-4.9°" upper edge. [CE5-Chen] Flown: -5.748° [CE5-Chen] or -5.718° [CE5-Zheng]. These two flown values conflict by 0.03 deg (see 2.7).
- Time of EI: [secondary] 01:33 BJT (= 17:33 UTC) per Xinhua reporting ("凌晨1时33分，嫦娥五号返回器在距地面高度约120公里处，以接近第二宇宙速度高速进入地球大气层", seen in a search-result summary; the exact Xinhua page was not opened). Consistent with [CE5-Chen] (sep 01:12 + 20 min = 01:32). Primary UTC time of EI: not found. In SpaceNews it is reported as 12:33 p.m. EST 16 Dec (= 17:33 UTC) [secondary, snippet].
- Entry location: "在印度洋上空，返回器以第二宇宙速度进入大气层 ... 从西藏进入国境" ("over the Indian Ocean ... enters Chinese territory over Tibet at the second entry"). [CE5-Li, sec 1] EI lat/lon: not found.

### 2.2 The skip

- Nominal (7,000 km-range) trajectory, Fig. 6 labels [CE5-Chen, Fig. 6, "返回器典型再入弹道示意图"]:
  - "再入点 h=120 km, v=10.66 km/s"
  - "过载动压峰值点：h=60.81 km" (peak load and dynamic pressure point, 60.81 km)
  - "热流峰值点：h=62.77 km" (peak heat-flux point, 62.77 km)
  - "跳出点 v=7.04 km/s" and "二次再入点 v=7.04 km/s" (skip-out point and second-entry point, both 7.04 km/s)
  - "开伞点 h=10 km" (parachute point, 10 km)
  - Time axis 0 to about 1,200 s. Skip-out and second-entry altitudes are not labeled; the apogee is not labeled.
- Apogee altitude: not found as a labeled number in a primary source. The same figure's y-axis runs to 140 km. [secondary] CCTV/CNSA lay description: "初次再入 ... 返回器在深入地球大气层60公里处开始反弹上升，爬升到100公里到140公里的高度后，重新进入大气层" ("bounced at 60 km, climbed to 100 to 140 km, then re-entered"; search-result snippet, source article not opened). A search summary also quoted "自由飞行段最高高度为104.3 km" without a source link I could open; treat as unverified.
- Phase definitions: "大气层外自由飞行段、初次再入段、跳出飞行段、二次再入段" (free flight, first entry, skip flight, second entry). [CE5-Chen sec 2.1] "初次再入段时间短" (short first-entry phase). [CE5-Chen sec 1] A press line gives "本段飞行时间一般不超过300 s，最低飞行高度在60 km左右" for the first entry [secondary, snippet only].
- Skip duration/time of re-entry: not found. Entry to chute: "经过约1 060 s的二次再入飞行抵达高度10 km开伞点" ("after about 1,060 s ... reached the 10 km chute point"). [CE5-Zheng, sec 4] The phrase is attached to "二次再入飞行" but the number is consistent with the nominal Fig. 6 time axis, so I read it as EI-to-chute time [interpretation].
- Peak g per pulse, flown [CE5-Zheng, Table 4 "嫦娥五号返回器再入飞行结果"]:
  - "初次再入最大过载/g: 4.984"
  - "二次再入最大过载/g: 3.973"
  - Chen's text: "最大过载小于5 g" ("maximum overload below 5 g"). [CE5-Chen sec 4] Consistent with 4.984.
  - Design limit: "气动力过载不大于7 g" (at most 7 g). [CE5-Chen sec 2.2]

### 2.3 Capsule

- Mass: "返回器规模小、重量轻、重量仅约300 kg" ("small and light, only about 300 kg") and constraint "重量/kg：约300". [CE5-Chen, sec 0 and 2.2]. Entry mass: not published beyond "about 300 kg".
- Shape: "探月三期返回器采用了类神舟飞船返回舱的球冠钟形体气动外形" ("a spherical-cap bell shape like the Shenzhou return module"). [CE5-Chen sec 2.3] Size relative to Shenzhou: "返回器的体积只有飞船返回舱的约1/7，着陆面积却是神舟飞船的16倍" (1/7 of Shenzhou's volume, 16x its landing area) [CE5-News].
- Diameter and reference area: not found. "大底半径" (big-end radius) was optimized, no value given. Searched: CAST papers (CE5-Chen), Yang Mengfei 2015 (Sci China Tech Sci 45(2):111-123, title found but full text not opened), CNSA pages.
- L/D: "在Ycg ≈ -42 mm的情况下，可保证升阻比不低于0.2" ("with Ycg about -42 mm, L/D is guaranteed no less than 0.2"). [CE5-Chen, sec 2.3] CG constraint "纵向质心 Xcg ≤ 520 mm". A search summary of a comparison table quoted "average L/D 0.23" for CE-5 but I could not open that source, so do not use it.
- Ballistic coefficient: not found.

### 2.4 Parachutes and landing

- Two-stage: "采用了两级降落伞的减速方案，在下降到开伞点高度时，将首先弹出减速伞，减速伞工作达到稳定状态后与返回器脱开，同时拉出主降落伞 ... 最后以小于13 m/s的速度安全着陆" ("two-stage parachute: a deceleration (drogue) chute first, which after stabilising separates and pulls out the main chute ... lands at under 13 m/s"). [CE5-Chen sec 3.4]
- Altitude: nominal 10 km ("开伞点 h=10 km", Fig. 6; [CE5-Zheng]: "抵达高度10 km开伞点"). Flown: "返回器飞行至距地面11.29 km高度时，自动执行了开伞程序" ("at 11.29 km altitude the chute program ran automatically"). [CE5-Chen sec 4] Drogue vs main deploy altitudes separately: not found (only the first chute event is given).
- Chute-point accuracy: "开伞点控制精度达到500 m" (500 m) [CE5-Chen]; Zheng Table 4: "开伞点航程误差/km 0.653", "开伞点横程误差/km 1.577" (down-range and cross-range error at the chute point). Combined 1.71 km [derived: sqrt(0.653^2+1.577^2)].
- Landing: "着陆点精度1.3 km" ("landing accuracy 1.3 km"). [CE5-Chen sec 4] (Note: Zheng's Table 1 "着陆精度 2.33" is the lunar landing of the lander-ascender, not the capsule.)
- Landing time: "在12月17日1时59分，于内蒙古四子王旗预定区域成功着陆" (01:59 on 17 Dec, Siziwang Banner). [CE5-News] = 17:59 UTC 16 Dec [derived: BJT-8].
- Landing coordinates: not found (searched CNSA, Xinhua, People's Daily text, CE5 papers for "北纬/东经"); only "内蒙古四子王旗".

### 2.5 Downrange and duration

- "再入航程为6 515 km" [CE5-Chen sec 4] vs "返回再入航程 6 522 km" [CE5-Zheng sec 4]. Design range band: "再入航程/km：5 600 ～7 000 km" and "再入航程 ... 达到近7 000 km". [CE5-Chen]
- Total time: "整个过程约为50 min" ("the whole process about 50 min"), counted from separation (Fig. 8, "返回器分离后单舱滑行 ... 着陆") [CE5-Chen sec 3.2]. 01:12 to 01:59 is 47 min [derived]. EI to landing: about 26 min [derived: 01:33 to 01:59 BJT, with the secondary 01:33 EI time].

### 2.6 Guidance

- "再入GNC的任务是消除姿态干扰，建立配平姿态，通过控制升力实现跳跃式飞行 ... 制导方案采用了预测–校正法，通过对落点位置进行预测及时调整再入弹道，姿态控制方案采用相平面喷气控制方式" ("eliminate attitude disturbance, set the trim attitude, fly the skip by controlling lift ... predictor-corrector guidance that predicts the landing point and adjusts the trajectory; phase-plane RCS attitude control"). Navigation GPS+SINS. [CE5-Chen sec 3.4]
- Mode flow, bank-angle control: "当高度下降到一定程度时，返回器进入大气层边缘，转入初次再入模式 ... 利用倾侧角进行弹道控制。在初次再入模式中，当轴向过载趋于0时 ... 转入自由飞行模式 ... 自主进入二次再入模式" ("first-entry mode with bank-angle control; when axial load tends to zero, free-flight mode; then autonomously the second-entry mode"). [CE5-Zheng sec 2, modes 2) to 5)]
- Name: CNSA/CAST: "'太空打水漂'依靠全数字全系数自适应预测校正制导技术。为了验证该项技术，2014年，我国专门发射了月地高速再入返回飞行试验器 ... 嫦娥五号任务是第二次采用该项技术，嫦娥六号 ... 再次验证" ("all-digital, all-coefficient adaptive predictor-corrector guidance; first flown on the 2014 flight-test vehicle, CE-5 the second use, CE-6 the third"). [CE6-RM]
- Spokesperson's description: "采用半弹道式，就是以初始的再入速度、姿态、再入角等作为再入的初始条件，通过升力控制实现对飞行轨迹的航向控制和俯仰控制" ("semi-ballistic: initial speed, attitude and entry angle as initial conditions; lift control steers the trajectory in heading and pitch"). Pei Zhaoyu, CNSA. [CE5-News]
- A dedicated guidance paper exists but its text was not reachable: 王勇 等, 《嫦娥五号跳跃式再入制导、导航与控制技术》 ("Skip-reentry guidance, navigation, and control technology for the Chang'e-5 lunar-return vehicle"), Sci Sin Tech 2021, DOI 10.1360/SST-2021-0095, https://www.sciengine.com/SST/doi/10.1360/SST-2021-0095 (page returned no text to my fetch). Search summary says "adaptive numeric predictor-corrector guidance" [secondary].

### 2.7 Conflicts

- Entry angle: -5.748 (Chen) vs -5.718 (Zheng). Both are from CAST/BICE flight-results sections; I cannot tell which is the post-flight best estimate. Use -5.72 to -5.75 (about -5.73) and say so.
- Separation altitude: 5,000 km (Chen) vs 5,008 km (Zheng): rounding.
- Range: 6,515 vs 6,522 km: use about 6,520 km.
- Chute altitude: 11.29 km (actual, Chen) vs 10 km (design). Use 11.29 km for the flown value.
- Entry speed: 10.654 km/s (Zheng, flown, Earth-fixed per Meng's definition) vs 10.66 (design) vs 11.2 (press). Use 10.65 km/s relative.
- Peak g: "<5 g" (Chen) is consistent with 4.984 (Zheng).

---

## 3. Chang'e 6 return capsule, 25 Jun 2024

Beijing time (BJT) to UTC: subtract 8 h.

### 3.1 Entry interface

- Separation: "6月25日13时20分许，北京航天飞行控制中心通过地面测控站向嫦娥六号轨道器和返回器组合体注入高精度导航参数。此后，轨道器与返回器在距南大西洋海平面高约5000公里处正常解锁分离" ("at about 13:20 the BACC injected navigation parameters; the orbiter and capsule then separated at about 5,000 km above the South Atlantic"). [CE6-RM] Another source: "6月25日13时22分，约5000公里高的深邃太空，嫦娥六号返回器正式作别轨道器，开始以接近每秒11.2公里的速度" ("13:22, about 5,000 km up, the capsule left the orbiter at close to 11.2 km/s"). [CE6-Gov] = 05:22 UTC [derived].
- EI: "13时41分许，嫦娥六号返回器在距地面高度约120公里处，以接近第二宇宙速度高速在大约大西洋上空第一次进入地球大气层，实施初次气动减速" ("about 13:41, at about 120 km above the ground, near second cosmic speed, over roughly the Atlantic, entered the atmosphere for the first time"). [CE6-RM] = 05:41 UTC [derived]. Altitude "about 120 km" and "near second cosmic speed" are all the primary text gives.
- Capsule entering China's airspace and tracked: "13时44分左右，嫦娥六号返回器高速进入我国境内 ... 近200秒的连续跟踪" (about 13:44 entered Chinese territory; about 200 s of continuous tracking by the Hotan station). [CE6-Gov] 05:44 UTC [derived]. This is a tracking time, not EI.
- Speed frame: not stated. 11.2 km/s is the rounded press value ("接近每秒11.2公里"). The CE-5 engineering value (10.65 km/s Earth-fixed) is likely similar for CE-6, but no CE-6 figure was found, so this is not stated as fact.
- Flight path angle: CE-6 value not found. The CE-5 design value (-5.75 +/- 0.2 deg) is the only published number; a search summary attributed the same value to CE-6 [secondary, source not opened].
- Time precision: "13时41分许" gives minutes only.

### 3.2 The skip

- Skip statement: "下降至预定高度后，返回器在大约印度洋上空向上跳出大气层，到达最高点后开始滑行下降。之后，返回器再次进入大气层，实施二次气动减速" ("after descending to a set height the capsule skips up out of the atmosphere over roughly the Indian Ocean, glides down from the top, re-enters and decelerates a second time"). [CE6-RM]
- Second blackout: "13时49分左右，嫦娥六号返回器第二次进入黑障区" (about 13:49 second blackout begins; 05:49 UTC [derived]). [CE6-Gov] Blackout speed: "速度高达每秒7公里到11公里" (7 to 11 km/s) [CE6-RM].
- Apogee altitude, skip-out altitude and time: not found. [secondary, unverified] a search summary of a CNSA-hosted article said the capsule rose over the 100 km Karman line at 7.04 km/s; I could not find that sentence on the CNSA page I opened ([CE6-CNSA]); the 7.04 km/s figure matches CE-5's Fig. 6 label, so it is likely a copy of the CE-5 design value.
- Peak g for each pulse: not found. No CE-6 flight-results paper located. A CE-5 pair is in 2.2.
- Rough timeline: EI 13:41, second blackout 13:49, main chute 13:57, landing 14:07 BJT.

### 3.3 Capsule

- Mass, diameter, L/D, ballistic coefficient: not found. "嫦娥六号返回器虽然个头小" ("small"); designed from CE-5 experience ("充分借鉴了嫦娥五号返回任务的经验"). [CE6-RM] [secondary, snippet] "about 300 kg" capsule in English-language reports; not from a source I opened. It is the same design as CE-5 (about 300 kg per [CE5-Chen]); that is a reasonable but unconfirmed carry-over.

### 3.4 Parachutes, landing

- "在降至距地面约20公里高度时，返回器转入开伞姿态。距地面约10公里高度时，嫦娥六号返回器打开降落伞" ("at about 20 km altitude the capsule turns to chute attitude; at about 10 km it opens the parachute"). [CE6-RM]
- "第一级降落伞是一朵只有2平方米的'小花'，即减速伞，它负责'踩一脚刹车'，对返回器进行初级减速，并在踩完刹车后分离拉出主伞。第二级降落伞是一朵约为50平方米的'大花'，即主伞，负责把返回器速度由数百公里每小时降低到不超过50公里每小时" ("first stage: 2 m2 drogue; second stage: about 50 m2 main chute, taking speed from several hundred km/h down to no more than 50 km/h"). [CE6-RM] (50 km/h = 13.9 m/s [derived].)
- Main chute time: "13时57分，主伞打开。面积约50平方米的降落伞减缓了嫦娥六号返回器的速度" (main chute opens 13:57 = 05:57 UTC [derived]). [CE6-Gov] The drogue time and the drogue and main altitudes separately: not found (nominal "about 10 km" for the first chute event).
- Landing: "14时07分，巨响传来、烟尘漫卷，历经了53天地月旅行的嫦娥六号返回器平安着陆" (14:07 landed). [CE6-Gov] = 06:07 UTC [derived]. Xinhua: "6月25日14时7分，嫦娥六号返回器携带来自月背的月球样品安全着陆在内蒙古四子王旗预定区域" (https://www.news.cn/20240626/5979934785c74e07973c07e822a883a3/c.html, 26 Jun 2024).
- Landing lat/lon and miss from target: not found (searched Xinhua, CNSA, People's Daily, gov.cn). Only "内蒙古四子王旗预定区域".

### 3.5 Downrange and duration

- Downrange: not found. A pre-flight bound (design band 5,600 to 7,000 km) belongs to the CE-5 design [CE5-Chen]; no CE-6 value.
- Durations [derived from the BJT times above]: separation to landing 13:22 to 14:07 = 45 min; EI to landing 13:41 to 14:07 = 26 min; EI to main chute 16 min. Minute resolution only.

### 3.6 Guidance

- "'太空打水漂'依靠全数字全系数自适应预测校正制导技术 ... 嫦娥五号任务是第二次采用该项技术，嫦娥六号月背自主采样返回任务的成功，再次验证了该项技术的强适应性、高精准度和高稳定性" ("all-digital, all-coefficient adaptive predictor-corrector guidance; CE-5 the second use; CE-6 validated it again"). [CE6-RM]
- "沿用嫦娥五号'打水漂'式的返回方式，嫦娥六号返回器依旧采用半弹道跳跃式再入返回——第一次高速进入大气层，调整姿态借助大气层提供的升力跃出，第二次进入大气层时，速度、热量逐渐降低" ("same skip method as CE-5: adjust attitude to use lift to exit, then reenter at lower speed and heat"). [CE6-Gov]
- Recovery hardware: "回收控制器 ... 压力高度控制器 ... 弹射器", pressure-altitude controller triggers chute mortars near 10 km; 4 ejectors push the chute-bay cover; a g-switch on the base confirms landing. [CE6-CNSA]
- No detailed CE-6 guidance paper found.

---

## 4. Not found

Artemis I:
- EI time as a clock time (UTC) in any primary source (only derived; see 1.1). Searched NTRS, NASA blogs, IAC-23 paper.
- Relative (Earth-fixed) EI speed.
- Entry mass at EI. Hypersonic L/D numeric flown value. Ballistic coefficient. (Searched Orion Quick Facts, NTRS Orion aerodynamic database papers, AAS 24-174.)
- Tabulated times and altitudes of skip exit and re-entry; times of the two g peaks (only plot readings).
- Drogue and main deploy times relative to EI (only on plots in AAS 24-173).
- EI to splashdown duration as a published number.

Chang'e 5:
- Apogee altitude of the skip as a labeled primary number; exit and re-entry altitudes; skip-out time.
- Inertial EI speed. EI clock time from a primary source (01:33 BJT is secondary).
- Capsule diameter, reference area, entry mass beyond "about 300 kg", flown L/D, ballistic coefficient.
- Separate drogue and main deploy altitudes and times; capsule landing lat/lon.
- Full text of 王勇 et al. (SST-2021-0095) and of the recovery-system paper "Design and Realization of Recovery System of Chang'e-5 Reentry Spacecraft", Space: Science & Technology 2021, DOI 10.34133/2021/9898756 (both blocked: Cloudflare 403 / empty page). Those two are the most likely places for the skip apogee, drogue/main altitudes and the 7 km/s figures.

Chang'e 6:
- Any flight-results paper (no CE-6 GNC or trajectory paper located).
- EI speed (frame), flight path angle, skip apogee and times, g for each pulse, capsule mass, diameter, L/D, ballistic coefficient, drogue and main altitudes (only "about 10 km"), landing lat/lon, miss distance, downrange.

---

## 5. Most useful sources

1. **[AAS24-174]** Rea, McNamara, Kane, "Orion Artemis I Entry Performance" (NTRS 20240000024): EI table, phase times, skip apogee, g peaks, chute altitudes and coordinates, guidance description. Complete for Artemis I except mass and L/D.
2. **[IAC23]** Sarafin & Logan (NTRS 20230012789): clock times in PST, 24,581 mph EI speed, 17 mph splashdown speed, 2.1 nmi landing miss.
3. **[CE5-Chen]** CAST mission design paper (深空探测学报 2021): design constraints (120 km, -5.75 deg, 10.66 km/s, 7 g, 300 kg), Fig. 6 nominal trajectory (60.81 km peak load, 7.04 km/s skip-out), flight results (-5.748 deg, 11.29 km, 6,515 km, 1.3 km, <5 g).
4. **[CE5-Zheng]** BICE GNC paper (空间控制技术与应用 2021): flown values and Table 4 with 4.984 g and 3.973 g, guidance mode flow, 5,008 km, 10.654 km/s, -5.718 deg, 6,522 km.
5. **[CE5-Meng]** Mission-design paper (Sci China Tech Sci 2015): defines EI at 120 km, Earth-fixed speed frame, -5.8 deg.
6. **[CE6-RM]** and **[CE6-Gov]** (People's Daily and gov.cn, 26 Jun 2024): the only CE-6 timeline (13:22, 13:41, 13:44, 13:49, 13:57, 14:07 BJT), chute sizes, guidance name. Press-grade, no engineering table.
7. Murphy et al. 2011 (NTRS 20110013613): Orion CM diameter and Sref; Orion Quick Facts for the 18,200 lb nominal landed mass.

---

## 6. Orion aero and entry mass (second pass)

Second-pass keys (PDFs downloaded and read as text this pass; quotes are from the text layer):

- **[Bibb08]** K. L. Bibb, S. J. Alter, et al., "Aerodynamic Analysis of Simulated Heat Shield Recession for the Orion Command Module", AIAA Paper 2008-0356, 46th AIAA Aerosciences Meeting, Reno NV, Jan 2008. NTRS 20080008345. https://ntrs.nasa.gov/api/citations/20080008345/downloads/20080008345.pdf
- **[Bibb11]** K. L. Bibb, E. L. Walker, G. J. Brauckmann, P. E. Robinson, "Development of the Orion Crew Module Static Aerodynamic Database, Part I: Hypersonic", AIAA, 2011. NTRS 20110013644. https://ntrs.nasa.gov/api/citations/20110013644/downloads/20110013644.pdf
- **[Murphy11]** K. J. Murphy, K. L. Bibb, G. J. Brauckmann et al., "Orion Crew Module Aerodynamic Testing", 29th AIAA Applied Aerodynamics Conf., 2011. NTRS 20110013613 (same as section 1.3).
- **[Rea-CG]** J. R. Rea, "Orion Entry Performance-Based Center-of-Gravity Box", NASA JSC. NTRS 20160011319 (https://ntrs.nasa.gov/api/citations/20160011319/downloads/20160011319.pdf); an earlier version is NTRS 20100005142. I did not find the AIAA venue or date printed in the text I read.
- **[RefGuide]** NASA, "Artemis I Reference Guide", Orion "Quick Facts" table, 2022. https://www.nasa.gov/wp-content/uploads/2023/03/Artemis20I20Reference20Guide_Inter.pdf
- **[EFT1Kit]** NASA JSC, "Orion Exploration Flight Test-1 Press Kit", Nov 2014. https://www.nasa.gov/sites/default/files/files/JSC_OrionEFT-1_PressKit_accessible.pdf
- **[AAS24-174]**, **[IAC23]** as in the key list above.

### 6.1 Hypersonic L/D and trim angle

- Design target of the early (2008) lunar-skip geometry: "The current study is based on the geometries developed by Kinney using a lunar skip trajectory which targeted a hypersonic L/D ratio of 0.3 and had a hypersonic trim angle around 160 deg." [Bibb08, intro]. Also: "analysis was based on a particular trajectory tailored for a hypersonic L/D ratio of 0.3, and corrsponding trim angle of attack of alpha_trim ~ 160 deg." [Bibb08, sec on TPS/heating]. Design (2008), lunar skip, Orion CM, not Artemis I specifically.
- Computed values for the same 2008 geometry, "Figure 7. Comparison of CL, CD, and L/D for baseline and recessed geometries, over the Mach number range, at 160 deg" [Bibb08]: the L/D panel axis spans 0.29 to 0.31 and the plotted points sit near 0.30 over Mach 30 to 5. Table 3 of [Bibb08] lists alpha_trim from CBAero of 160.1 deg (M 28.7), 158.9 deg (M 16.9), 158.0 deg (M 10.4); "alpha_trim = 155.4" at M 2.4. Predicted (CFD + database v0.25). The numbers are a plot reading (axis range and point positions), not a table.
- Entry performance paper: "It is a capsule-type vehicle with a lift-to-drag (L/D) ratio in the range of 0.25-0.27." [Rea-CG, introduction]. Design/predicted, program-level, no Mach given. "A Mach number of 25 is used as a measuring point of the hypersonic L/D." [Rea-CG, sec II]. This is the best sourced single number range for the flown vehicle's design L/D. 0.24 and 0.26/0.27 values from other papers (Broome & Johnson AIAA-2007-6430, Rea AIAA-2007-6424) were not opened: not found.
- Uncertainty: "The database provides a variation in trim angle of attack on the order of +/-2 deg, and a range in lift-to-drag ratio of +/-0.035 for typical vehicle flight conditions." [Bibb11, abstract]. For a changed cg: "This range of trim angle variation results in a range for L/D of approximately +/-0.05." [Bibb11, V.B]. "For the example data shown, the combined variations in CL and CD contribute to a L/D variation of roughly +/-0.01. However, most of the variation in L/D comes from variation in the angle of attack; here the angle of attack variation contributes a variation in L/D of roughly +/-0.06." [Rea-CG].
- Wind-tunnel trim: "Figure 21(c) shows three trim points over the full angle of attack range, with the trim angle near 160 deg producing the highest L/D with a longitudinally stable configuration." [Murphy11]. "L/D values show Mach independence for M>2." [Murphy11]. "Trim points are observed in alpha range of 165-170 deg for data at M 0.7 and above" [Murphy11, sec Mach number effects] (a different, wind-tunnel and subsonic/transonic statement). Database range: "the angle-of-attack range is limited to a shifting trim angle-of-attack range, 147 deg <= alpha <= 172 deg" [Bibb11].
- Bibb11 gives nominal L/D at trim only as Fig. 27/28 (y axis 0.15 to 0.4, nominal curve inside it vs FMV 10 to 40); no table value.
- Artemis I predicted L/D value: **not found.** [AAS24-174] states only "It also had roughly 5% less L/D than predicted" and plots Lod Est Filt in Fig. 13(b); the predicted value is not in the text. [derived: 0.95 x predicted; if the predicted were the 0.25 to 0.27 range above, flown would be 0.24 to 0.26; this is arithmetic on a program range, not a published Artemis I value]
- Artemis I flown L/D as a number: **not found** (see 1.3).
- EFT-1 L/D: not found. Searched the EFT-1 press kit and Orion ESM paper (NTRS 20170009574): no aero numbers.

### 6.2 Drag coefficient, ballistic coefficient

- Drag coefficient, plot reading: [Bibb08] Fig. 7 (CL and CD at 160 deg, Mach 30 to 5, database v0.25 and CFD): CD axis spans 1.31 to 1.35, with points in that band; CL axis 0.39 to 0.41. Predicted. Plot reading, not a table, +/-0.02. No tabulated CA or CD at trim in any paper I read. The database itself is in CA, CN, Cm: "Tables are provided for CA, CN, and Cm" [Bibb11]; the CA numbers are not tabulated in the text.
- Reference area and diameter (unchanged from 1.3): Sref 213.8 ft2 (19.6 m2), D 16.5 ft [Murphy11, Table 3].
- Ballistic coefficient: **not found as a published number.** [derived: beta = m / (CD x Sref), CD 1.33 from the Fig. 7 reading, Sref 19.6 m2]:
  - m = 8,250 kg (landing weight): beta about 317 kg/m2 (= 64 lb/ft2 with 18,200 lb and 213.8 ft2).
  - m = 9,350 kg (liftoff weight): beta about 359 kg/m2 (= 72 lb/ft2 with 20,600 lb).
  - These bracket the entry value; not a published Artemis I figure. CD and mass both carry the caveats above.
- Early 2006 and 2007 papers (Moss, NTRS 20060056443; Murphy, AIAA-2007-1005, NTRS 20070003491) use an older CEV geometry (L/D 0.45 to 0.55 in the latter): not applicable.

### 6.3 Crew module mass

- Artemis I, design/nominal: Orion Summary table, Crew Module column: "Landing weight 18,200 lb (8,250 kg)" and "Gross liftoff weight 20,600 lb (9,350 kg)". [RefGuide, Quick Facts, "Orion Summary"]. The Quick Facts file in 1.3 gives the same 18,200 and 20,600 lb. Both are design/nominal figures, not measured flight values.
- Mass at EI or at CM/SM separation: **not found** in [RefGuide], [AAS24-174] (no mass in text), [IAC23], the ESM paper NTRS 20170009574 (it gives the ESM only: "Its dry mass is 3.5 metric tons and it can carry 8.6 tons of propellant."), or in search results. The CM at EI lies between the landing weight (8,250 kg) and liftoff weight (9,350 kg); I cannot narrow it. Using 8,250 kg is the least bad published number; it is a design landing weight, not an EI measurement.
- Conflict, [secondary] search-engine summary of a NASA page: "liftoff 22,900 lbs (10,387 kg), nominal landed mass 20,500 lbs (9,299 kg)". I did not open the page. These match no Artemis I table I read; they are probably the Artemis II column of the updated Quick Facts. Not used.
- EFT-1, design: "Orion landing weight (crew module only): 19,000 pounds (8,600 kilograms)" and "Orion liftoff weight (including service module and launch abort system): 46,000 pounds (21,000 kilograms)". [EFT1Kit, "Vehicle Data"]. Also differs from Artemis I (18,200 lb).
- EFT-1 entry speed 8.9 km/s and L/D: not re-sourced this pass.

### 6.4 Not found in this pass

- Predicted Artemis I hypersonic L/D, flown L/D as a number, tabulated CA or CD at trim, any ballistic coefficient, CM mass at EI or at CM/SM separation (Artemis I or EFT-1), EFT-1 flight L/D.
- Not opened: Broome & Johnson AIAA-2007-6430; Rea AIAA-2007-6424; Brunner & Lu PredGuid papers; Orion "by the numbers 2022" PDF (download returned no text); NASA AAS 24-173 slides (descent) for a CM mass; the Artemis I post-flight report if one is public. These are the most likely places for 0.24 to 0.27 values and the EI mass.

### 6.5 Best sources

1. [Rea-CG] NTRS 20160011319: L/D 0.25-0.27 range, Mach 25 reference, variation +/-0.01 (CL, CD) and +/-0.06 (alpha).
2. [Bibb08] NTRS 20080008345: L/D 0.3 and alpha_trim about 160 deg design; CD about 1.31 to 1.35 (plot); trim table by Mach.
3. [AAS24-174] NTRS 20240000024: flight about 5% below predicted L/D; no numbers.
4. [RefGuide] Artemis I Quick Facts: CM landing 18,200 lb (8,250 kg), liftoff 20,600 lb (9,350 kg).
5. [EFT1Kit]: EFT-1 CM landing 19,000 lb (8,600 kg).

## 7. Artemis II (item 5), 2026-12-10

- [JSR-855] Jonathan's Space Report No. 855, 13 May 2026, https://planet4589.org/space/jsr/back/news.855.txt:
  "entered the atmosphere at 10.657 km/s (Earth-relative), passing the 122 km entry interface at
  2353:30 UTC"; "the CM forward bay cover was jettisoned at 0003 UTC Apr 11 and the drogue chutes
  were deployed, followed by the three main large chutes at 0004 UTC"; "At 0007:27 UTC Apr 11
  Integrity splashed down at 117.8W 32.3N off the coast of San Diego." Entry to splashdown: 837 s.
  (Wikipedia's infobox gives the same point, citing JSR.)
- No skip: "a modified trajectory without the skip entry" (NTRS 20260006849); the entry range was
  shortened ("shortening the maximum downrange distance", NASA heat-shield page). Entry range
  1,956 statute mi = 3,148 km (NASA FD10 live updates). Drogues 23,400 ft, mains 5,400 ft (same).
  Planned peak "up to 3.9 Gs" (NASA FD10); the flown peak was not found.
- The draft profile with full quotes: `artemis2-entry-draft.json` (this folder) and
  `entry-profile-sources.md` §artemis2.
