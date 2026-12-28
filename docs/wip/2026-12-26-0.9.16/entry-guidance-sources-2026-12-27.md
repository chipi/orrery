# Capsule entry guidance objectives: search of 2026-12-27

A research agent's report for item 8 (step 1, sources first), kept as found; its quotes and URLs were
not re-checked. Numbers read from OCR scans want checking against the page image before use.


Research date 2026-12-27. Web only. Local copies of the PDFs I read are under
(a local folder, not kept) (text extracted with pdftotext; the
Gemini scans are OCR, so quotes keep OCR typos and I mark them).

Summary of strength of evidence:

| Program | Objective found | Primary? |
|---|---|---|
| Gemini | Guide to a targeted landing point by nulling downrange and crossrange error with bank-angle commands; 0 deg bank (max lift) until the 0.05 g/1 ft/s^2 point, then computed bank; flown peak g for Gemini V | Yes (NASA mission reports, NASA conference paper) |
| Shenzhou | Standard-trajectory ("标准弹道") adaptive guidance via roll (bank) control of a ~0.2 L/D trim lift; max entry load 4 g; landing accuracy about 5 km | Yes (CAST authors, 2015 paper) for the method, L/D and 4 g; CMSE official page for the phase sequence |
| Soyuz | Nominal controlled-entry load 4-5 g (agencies); ballistic backup up to 8.1 g (Energia); bank-angle guidance with load factor limit n <= 3 in one Energia-affiliated paper (abstract only, not opened) | Partly. No primary document giving the guidance law or a g-hold value was readable |
| Crew Dragon | Nothing primary found | No |

---

## 1. Gemini (3-12), bank-angle range-control entry

### 1a. Guidance objective and method (primary)

Source A. R. R. Carley, N. Schulze, B. R. Drone, D. W. Camp, J. F. Hanaway (NASA Manned Spacecraft Center),
"4. Guidance, Control, and Propulsion Systems", in Gemini Summary Conference (NASA SP-138 family), 1966. NTRS
19660020339. URL opened: https://ntrs.nasa.gov/api/citations/19660020339/downloads/19660020339.pdf (redirected to
the NTRS S3 copy; read with pdftotext). Pages 34-36 of the volume.

- "The inertial guidance system also generates commands which, together with a cross-range and down-range
  steering display, are used to reach a landing point from dispersed initial conditions. Either an automatic mode,
  using the displays for monitoring, or a man-in-the-loop reentry-guidance technique can be flown."
  (Guidance system description, p. 31.)
- "The cross-range and down-range error indications of the flight director indicator permitted both flight crews
  to control the spacecraft landing point to well within the expected tolerance of 1-2 nautical miles." (p. 35;
  OCR read "1"2nautical").
- "Gemini III was planned and flown so that a fixed-bank angle, based on the postretrofire tracking as commanded
  from the ground, was held until the cross-range error was brought to zero." (p. 35). The text goes on to say
  the aerodynamic characteristics and retrofire velocity differed from expected, which "reduced the spacecraft
  lifting capability to such an extent that, with the open-loop procedure flown, the targeted landing area could
  not be reached".
- Table 4-VI (p. 35), planned minus best-estimate trajectory difference at touchdown: Gemini II 18, III 64,
  IV 47, VII 6.6 n. mi. (Gemini II unguided; III open-loop fixed bank; IV flown "without guidance" from a circular
  orbit).
- "Gemini V ... The flight crew determined that a discrepancy existed in the system and, at that time, started
  flying a constant bank-angle reentry." (p. 35).

Source B. Gemini Program Mission Report, Gemini V, NASA Manned Spacecraft Center, August 1965 (cover date).
URL opened: https://www.ibiblio.org/apollo/Documents/Gemini5MissionReport.pdf (NASA report hosted by ibiblio;
read with pdftotext, OCR text).

- Objective, section "Mission objectives": "to demonstrate a controlled reentry to a predetermined landing point".
- Section 5.1.5.2.3 "Retrofire - reentry phase": "From retrofire to an altitude of 400 000 feet, a 0 deg bank
  angle (maximum lift) trajectory was flown as planned. At the proper time (190:42:04 g.e.t.) the computer
  commanded a 60 deg right bank angle, and at 190:44:20 g.e.t, began to generate a predicted half-lift range.
  The density altitude parameter at this time was 8.75786 (nondimensional) which is the time associated with an
  acceleration of 1.0 ft/sec^2 and indicates a proper entry into the guidance logic."
- Same section, the failure case: "the normalized downrange error used in the bank-angle command equation
  exceeded the overflow value of +-128.0", so the bank-angle command is a function of normalized downrange error;
  "the computer correctly terminated guidance" at density altitude 4.6132.
- Section 4.3.1.3 "Reentry": "The planned trajectory ... [was] a half-lift reentry according to Math Flow 6".
  So the planning reference was a half-lift (about 60 deg bank) trajectory.
- Section 7 (crew account): nominal backup bank angle 54 deg, flown "left" with reversal: "the command pilot flew
  the back-up bank angle of 54 deg-left using the flight director indicator as a reference until the
  deceleration started to rise rapidly ... went back to the nominal back-up bank angle of 54 deg-left and held this
  for about 40 seconds, after which he rolled to 60 deg right" (the OCR prints "D4" and "i" for 54 and 1).
- Planned vs flown peak g, Table 4.3-1 "Comparison of planned and actual trajectory parameters", Gemini V:
  "Reentry deceleration, g (tracking data): planned 4.9, preliminary actual 6.5, final actual 6.4; Reentry
  deceleration, g (telemetry data): 7.1" (the OCR labels the column heads imperfectly; the row layout is what I
  read). Crew account of the same flight: "By the time the deceleration reached 6g ... In a short time the
  deceleration reached 7-5g" (that is "7.5 g" in the crew narration, section 7). Exit acceleration 7.3 planned,
  7.6 actual is the launch-vehicle exit row and does not apply to reentry.

Source C. Gemini Program Mission Report, Gemini X, NASA MSC (1966). URL opened:
https://www.ibiblio.org/apollo/Documents/19750067644_1975067644.pdf (NASA report on ibiblio).

- "At 70:34:55.6 g.e.t., the spacecraft acceleration passed through a level of 1.0 ft/sec^2 (density-altitude
  factor of 8.73971) and the computer began to calculate the bank-angle commands necessary to guide the spacecraft
  to the desired target." Backup bank angle 45 deg flown until guidance initiation. Guidance terminated at
  density-altitude factor 4.625; final downrange error minus 4.34 n. mi., crossrange 1.82 n. mi.
- Summary: "The Gemini X spacecraft accomplished a precision controlled reentry to within 3.4 nautical miles of the
  planned landing point. This is the fifth consecutive mission in which a precision controlled reentry has been
  achieved".
- A planned "nominal bank" is an input from the ground (RTCC) after retrofire: "the RTCC indicated that a
  spacecraft bank angle of 51 degrees should be used in order to hit the target" (that is the Gemini X passage in
  the same report; the retrofire velocity and the lifting capability shift the number each flight).

Source D (partially legible, treat with care). "Gemini G&CS" training charts (NASA/McDonnell training material),
https://ibiblio.org/apollo/Documents/GeminiTrainingCharts.pdf. OCR is poor. Readable fragments: "COMPUTE DESIRED BANK
ANGLE AND ACTUAL BANK ANGLE ... COMP & DISPLAY DOWNRANGE & CROSSRANGE ERROR ... MAX LIFT COMMAND AT 80,000 FT" and
a "RE-ENTRY CONTROL LOGIC" chart with "WHEN Rr > Rp ... B = f(Er, Rr)" and "WHEN Rr < Rp: Re > 1: B = -70 deg; Re < -1:
B = +90 deg; -1 < Re < 1: COMMAND CONSTANT ROLL" (OCR; the exact signs and numbers could be wrong). Pre-drogue
(80 000 to 60 000 ft) the bank is commanded to 0 (max lift). I did not verify these against a clean copy.

### 1b. What this gives a simulator

- Objective: a targeted landing point (downrange error and crossrange error nulled), not a g-limit. Bank is
  computed once atmospheric deceleration exceeds 1.0 ft/s^2 (about 0.03 g), with 0 deg bank (full lift) before that
  and 0 deg again below 80 000 ft after guidance termination.
- Reference bank: half-lift (about 60 deg) planning trajectory; ground backup bank angles of 45-54 deg with a
  scheduled reversal time (Gemini V 54 deg, Gemini X 45 deg).
- The Gemini "g-hold" is not a documented objective. Peak g is a result: Gemini V 6.4-7.1 g flown vs 4.9 g planned
  (the shortfall came from the erroneous update and the 90 deg bank / zero lift flown for about 1.5 min).
- Mission-by-mission planned and flown g for Gemini 3, 4, 6A, 7, 8, 9A, 10, 11, 12: not found. The SP-121 and
  SP-138 summary documents are not reachable from here (nasa.gov alsj link 404/empty); the Gemini III, VI-A and X
  documents I downloaded are the inertial-guidance supplements (NASA-CR / TM-X-61009 etc.) which give errors,
  not peak g.

---

## 2. Shenzhou

### 2a. Primary

Source E. Ye Peijian (叶培建), Yang Mengfei, Peng Jing, Li Qi, Dong Yanzhi, Zhang Zhao, Jiang Changhong, Xu Baobi,
Zou Leyang (CAST, Beijing Institute of Spacecraft System Engineering, Beijing Institute of Control Engineering,
Beijing Institute of Space Mechanics and Electricity), 中国深空探测进入/再入返回技术的发展现状和展望 ("Status and
prospects of entry/reentry technology for Chinese deep-space exploration"), 中国科学: 技术科学 (Scientia Sinica
Technologica) 2015, vol. 45, no. 3, pp. 229-238, doi 10.1360/N092015-00049. URL opened (PDF, read with pdftotext):
https://files.sciengine.com/pdfs/1674-7259/PEuFGC9Npur3LN6Ms.pdf (via https://www.sciengine.com/doi/pdf/4c50688b9f634678a280f9e3d8a8cc37).

- Section 3 (re-entry vehicle shape and trim): "神舟飞船返回舱采用半弹道直接再入方式, 再入速度 7.8 km/s, 热流密度峰值约为
  1.3 MW/m2, 气动加热时间 530 s, 最大再入过载 4g." Translation: "The Shenzhou return capsule uses a semi-ballistic
  direct entry, entry speed 7.8 km/s, peak heat flux about 1.3 MW/m2, aerodynamic heating time 530 s, maximum
  entry load 4 g." (p. 232, section on thermal protection.) Compare the same paragraph for the retrievable
  satellite: "最大再入过载约 14g" ("about 14 g", ballistic).
- Lift: "...轴一小段距离, 产生一定配平攻角, 从而提供一定的升力(升阻比 0.2 左右), 因此可用于半弹道式甚至跳跃式再入" ("[the center of mass
  is offset from the] axis by a small distance, giving a trim angle of attack and so some lift (L/D about 0.2), so
  it can be used for semi-ballistic or even skip reentry"). Table 3 row 配平升阻比 for the Shenzhou capsule: "~0.2"
  (compare 0.2~0.25 for the Chang'e-5 return vehicle).
- Control: "通过对返回舱(器)进行滚转控制调节升力的垂直与水平分量, 可以控制返回舱(器)在大气中的运动轨迹, 实现较大程度上的纵、
  横向航程调节和落点精度提升" ("By roll control of the capsule, adjusting the vertical and horizontal components of
  lift, the trajectory can be controlled, giving large adjustment of downrange and crossrange and better landing
  accuracy.")
- Section 3.3 GNC: "制导系统负责再入弹道控制以满足落点要求, 而姿态控制系统则能够完成姿态稳定与倾侧角跟踪控制." ("The
  guidance system controls the entry trajectory to meet the landing-point requirement; the attitude control system
  does attitude stabilization and bank-angle tracking.")
- Guidance law: "受 20 世纪 90 年代飞船计算机能力和国内敏感器水平的限制, 在飞船的返回制导方案设计时放弃了精度水平更高的预测制导方法,
  而选用了计算代价更低的标准弹道法作为返回再入制导规律" ("Limited by 1990s computer and sensor capability, the
  higher-accuracy predictive guidance was abandoned in the capsule's reentry guidance design and the lower-cost
  standard-trajectory method was chosen as the guidance law"). Then: "通过开展大量精细工作, 例如升阻比估计自适应控制等,
  神舟飞船取得了国际上采用标准弹道制导方法的同类飞船最好的控制结果 ... 制约了神舟飞船能够达到的精度, 例如稳定在 5 km 以内"
  ("With L/D estimation adaptive control, Shenzhou achieved the best result internationally among capsules using
  standard-trajectory guidance ... the medium-accuracy navigation and standard-trajectory method limit the
  accuracy, e.g. settling within 5 km"). They then developed an adaptive predictive method.

Source F. China Manned Space Engineering Office (CMSE) official site, 神舟飞船是如何返回的 ("How the Shenzhou
spacecraft returns"), published 2011-11-17, "信息来源: 《中国载人航天科普丛书》". URL opened:
https://www.cmse.gov.cn/art/2011/11/17/art_1395_23642.html. Official but a popular-science page.

- "两舱分离后, GNC消除返回舱姿态分离干扰, 建立并保持再入飞行所需的配平姿态, 随后, GNC开始再入升力返回控制, 直至20km高度结束;
  升力控制结束后, GNC使返回舱的倾侧角保持为0°(Ⅲ象限朝上), 俯仰、偏航通道按速率阻尼模式稳定, 直至10km高度开伞点". Translation:
  "After module separation the GNC removes separation disturbances, establishes and holds the trim attitude needed
  for entry, then starts the lifting-entry return control, ending at 20 km; after lift control the GNC holds bank
  at 0 deg (quadrant III up), pitch and yaw rate-damped, until the parachute point at 10 km." Also "返回舱与推进舱的分离...
  飞行高度降低至约145千米" (module separation at about 145 km).

### 2b. Second-hand (agency statements reported by press)

- 科技日报 (Science and Technology Daily), 2025-11-15 (reprinted at https://tech.huanqiu.com/article/4PA6jAOGjvt
  and https://china.huanqiu.com/article/4P9cYxW9uzv), quoting CASC 5th Academy / Institute 502: "神舟一号到神舟十一号采用标准
  弹道自适应制导方法, 从神舟十二号开始采用自适应预测制导方法。" and "再入段控制, 主要是大气层内的升力控制。" So Shenzhou 1-11 flew
  standard-trajectory adaptive guidance, Shenzhou 12 on predictive guidance. Press reprint, not the original CAST
  document. No g value in it.
- A "长文详解" popular article (Sina Finance 2024-11-04, https://finance.sina.com.cn/tech/2024-11-04/doc-incuxccs3001661.shtml)
  was reported by the search tool to say: lift control begins around 100 km, trim angle about 20 deg, load held
  within 4 g, lift control ends about 20 km. I did not open it; marked second-hand, and the 4 g also appears in
  Source E.
- People's Daily 2023-06-05 (http://paper.people.com.cn/rmrb/html/2023-06/05/nw.D110000renmrb_20230605_1-10.htm), per the
  search tool: Shenzhou 12-15 use adaptive predictive guidance, second generation. Not opened.

### 2c. What this gives a simulator

- Objective: landing point (downrange and crossrange) via roll modulation of ~0.2 L/D trim lift; guidance law is a
  precomputed standard trajectory tracked with adaptive L/D estimation (Shenzhou 1-11), a predictor-corrector
  for Shenzhou 12 and later. Lift control starts at the end of the plasma blackout region (about 100 km entry
  interface) and ends at 20 km, then bank held 0 deg.
- Max entry load 4 g (design/flown order of magnitude), landing accuracy "within about 5 km" for the standard method.
- Not found: the nominal reference bank angle value, the planned peak g of an individual flight, the landing range
  target in km.

---

## 3. Soyuz (Soyuz, T, TM, TMA, MS) controlled descent

### 3a. Agency and manufacturer statements

Source G. RSC Energia press release via SpaceRef, posted 2003-05-28, on the Soyuz TMA-1 ballistic descent.
URL opened: http://www.spaceref.com/news/viewpr.html?pid=11630 (reprint of the Energia release; I trust it as
Energia text but could not check the original Energia site).
- "The ballistic descent has been performed nominally, in accordance with the pre-programmed control logic."
- "The maximum g-loads during descent did not exceed 8.1g. The descent vehicle landing system performed nominally
  and g-loads stayed within the design limits."
- Cause: "the descent vehicle yawed to the limit angle, which caused the gyroscope end switch to issue the command"
  (the control system switches automatically from controlled to ballistic mode).

Source H. Canadian Space Agency, "Canadian astronaut David Saint-Jacques returns to Earth" (Soyuz MS-11 landing,
2019-06-24, page modified 2019-06-21). URL opened:
https://www.asc-csa.gc.ca/eng/missions/expedition58/david-saint-jacques-returns-to-earth.asp.
- "Entry into Plasma and entry guidance begins" at about 80.4 km (22:26:49 ET); "Exit from Plasma and maximum
  G-loads (4-5 G's) on the crew" at about 35.3 km (22:31:36 ET). Gives the nominal peak g (4-5) and that guidance
  starts at about 80 km.

Source I. European Space Agency, "The return home", 2015-09-24 (Soyuz TMA-16M). URL opened:
https://www.esa.int/articles/the-return-home-2. "the crew are pushed back into their seats with a force of 4-5 g."

### 3b. Technical paper (abstract only, not opened)

Source J. S. N. Evdokimov, E. A. Mikrin, A. N. Korchagin, Yu. G. Sikharulidze, S. I. Klimanov, "Control of downrange
and crossrange motion of a descent module in a certain range of reentry angles with load factor constraints",
Journal of Computer and Systems Sciences International 2012, vol. 51, no. 6, pp. 802-817,
doi 10.1134/S1064230712060020. URL: https://link.springer.com/article/10.1134/S1064230712060020. I could not open
it (Springer returned 503 to both WebFetch and curl). The summary I have is the WebSearch tool's rendering of the
abstract, so treat as unverified until read: terminal guidance algorithm that cancels predicted downrange and
crossrange deviations simultaneously; load factor limited to n <= 3 (the tool's wording); reentry angles -1.5, -1.9,
-1.2 deg; downrange maneuver zone 1240-1890 km, crossrange 210-220 km on one side; TsNIIMash atmosphere model.
Mikrin led RSC Energia, so this is likely the Soyuz-family algorithm, but the summary does not say "Soyuz"; I did not
confirm it. A second search hit (Cosmic Research, same topic) was described as using "up to three bank angle
reversals" and numerical prediction of the remaining trajectory; I did not identify or open that paper.

Source K. Ye. I. Popov, "Descent Vehicles" (Spuskayemyye apparaty, Znaniye 1985), NASA TM-77654 (May 1985).
URL opened: https://ntrs.nasa.gov/api/citations/19850019621/downloads/19850019621.pdf. A Soviet popular booklet, so only
semi-primary. Quotes: "This structure has a lift/drag ratio of 0.35 ... This shape is typical for the descent
vehicles of the Soyuz, Mercury, Gemini, and Apollo spacecraft" (the "0.35" is a generic headlight shape number,
not a Soyuz measurement) and "A motion control system is widely used which is based on a method of controlling the
descent vehicle by programmed rotation at the list angle (if the angle of attack is constant) which, during flight,
ensures change in effective force -- the projection of lift on a vertical plane." Gives the method (bank
modulation at fixed trim alpha), no g number.

### 3c. What this gives a simulator

- Nominal controlled descent: 4-5 g peak (CSA, ESA); ballistic backup max 8.1 g flown (Energia, TMA-1);
  no objective in terms of a g-hold was found. The guidance starts about 80 km (CSA timeline).
- Guidance objective for Soyuz is landing-point accuracy; one Energia-authored paper (abstract only) gives a load
  factor cap n <= 3 for its algorithm, which is lower than the 4-5 g flown, so do not treat 3 g as the Soyuz flown
  limit without reading the paper (it may be a study cap, and it may not be Soyuz).
- The "3-4 g" and "8-9 g" figures in the task statement were not found in a primary source. "8-9 g" ballistic
  appears in second-hand coverage only (see Leads).

---

## 4. SpaceX Crew Dragon (Demo-2 onward)

No primary source found for the entry guidance objective, the bank angle, L/D or the peak g. Not found at NASA's
Demo-2 pages, the Commercial Crew press kit, or the OCHMO acceleration-limits page (details under "Searched").

Facts that are primary but not relevant to guidance: NASA, "Top 10 Things to Know for NASA's SpaceX Demo-2 Return"
(Anna C. Heiney, 2020-07-24, https://www.nasa.gov/humans-in-space/top-10-things-to-know-for-nasas-spacex-demo-2-return)
gives entry speed and temperature but no acceleration statement (I read the page by fetch; it has none).

Second-hand:
- Phys.org (AP reprint) 2020-08, https://phys.org/news/2020-08-america-crewed-spaceship-decade-splashdown.pdf: "top G
  forces felt by the crew: four to five times the force of Earth's gravity" (pre-flight expectation, not measured).
- Abstract of "SpaceX Dragon Re-Entry Vehicle: Aerodynamics and Aerothermodynamics with Application to Base
  Heat-Shield Design" (ResearchGate publication 27541479; page returned 403 to me): per the search tool, L/D about 0.18
  and deceleration loading on the crew below about 5 g. This is the cargo-era Dragon aerodynamic paper (authors not
  verified), not Crew Dragon, and I could not read it.

---

## Leads not read

- Soyuz: Cosmic Research / JCSSI papers on descent-module terminal guidance (Evdokimov, Mikrin and co-authors) and
  the companion "Terminal control algorithm for the downrange motion of a descent module with load factor
  constraints"; Springer blocked me. Next step: get via a library or Semantic Scholar/Keldysh Institute preprints.
- Soyuz: Human Physiology 2015 (https://link.springer.com/article/10.1134/S0362119715070051), comparison of tolerance
  of ballistic vs automatically controlled descents; paywall/503; may contain measured g profiles.
- Soyuz: BMSTU Engineering Journal articles, https://engjournal.bmstu.ru/articles/2268/2268.pdf (ballistic limits on the
  atmospheric descent leg, effect of bank-angle changes) and .../2328/2328.pdf; timed out. Not Soyuz-confirmed.
- Soyuz second-hand 8-9 g / 4-5 g statements: IEEE Spectrum, "Internal NASA documents give clues to scary Soyuz return
  flight" (https://spectrum.ieee.org/aerospace/space-flight/internal-nasa-documents-give-clues-to-scary-soyuz-return-flight)
  claiming "4 to 5 g" normal and "8 to 9 g" ballistic for TMA-11 (Whitson: "I saw 8.2 Gs on the meter"). Press, claims
  to quote NASA documents; I did not read the originals.
- Soyuz second-hand: Russian Space Web, https://www.russianspaceweb.com/soyuz-landing.html (landing accuracy 28 km at
  0.9997 in the automated aerodynamic mode, per search tool); Orbital Focus
  https://www.orbitalfocus.uk/Diaries/Soyuz/Soyuz4-5/Landing.php (zero bank for max L/D, then pre-programmed bank
  correction). Enthusiast sites that say they follow Soviet sources; not verified.
- Soyuz design: "L/D 0.2 sufficient, 0.3 with guidance accuracy" claim attributed to Encyclopedia Astronautica
  (https://astronautix.com/s/soyuzwasthedesignstolen.html), not opened.
- Gemini: NASA SP-138 and SP-121 summaries (e.g. https://www.nasa.gov/wp-content/uploads/static/history/alsj/GeminiSummaryConf_SP-138.pdf)
  returned 404/empty; the full text should hold flown reentry g for each flight. The Gemini VIII mission report
  (https://www.nasa.gov/wp-content/uploads/static/history/alsj/43455667-Gemini-Program-Mission-Report-Gemini-Viii.pdf)
  also returned 404 to curl; Gemini 4, 6A, 7, 9A, 11, 12 mission reports not found as files.
- Gemini: MIT/NASA material on Gemini bank logic: https://web.mit.edu/digitalapollo/Documents/Chapter4/geminimanned.pdf
  ("Gemini manned flight program to date"), https://apps.dtic.mil/sti/pdfs/AD0856691.pdf (L/D 1.0, bank-angle control,
  general analysis); Gemini V technical debriefing (uapbrowser.com mirror, second-hand). Not opened.
- Gemini: NASA TN D-1511 (Baradell, 1962, lateral range control by banking, https://ntrs.nasa.gov/api/citations/19630000454/downloads/19630000454.pdf)
  and TN D-787 (https://ntrs.nasa.gov/api/citations/20040006458/downloads/20040006458.pdf) are pre-Gemini studies, not
  Gemini flight guidance. Not opened.
- Dragon: CCT-REQ-1130 (ISS Crew Transportation and Services Requirements Document), Appendix H acceleration limits (about
  pp. 225-231 in Rev F, per search tool). If openable, would give the entry acceleration limit the vehicle must meet.
  I did not find the PDF URL.
- Dragon: NASA ASAP minutes, Crew-1/Crew-2 press kits (nasa.gov Commercial Crew Program press kit
  https://www.nasa.gov/commercial-crew-program-press-kit/ was returned by search, I did not read it for a g value).
- Shenzhou: 《航天器工程》 2004 "神舟飞船返回舱气动设计综述" and 《航天返回与遥感》 2013 "飞船返回舱再入稀薄流域配平特性研究" (titles
  seen only as reference entries); the 5th Academy 502 Institute papers on 自适应预测制导 (Shenzhou 12). Not opened.
- Shenzhou: Harbin Institute of Technology Journal 2017 (https://hit.alljournals.cn/hitxb_en/article/pdf/20170413) and Beihang
  analytical predictor-corrector paper (https://bhxb.buaa.edu.cn/CN/abstract/abstract15307.shtml) are for lunar-return
  crewed capsules (about 6.5 g), not Shenzhou; useful only as general method.
- Shenzhou: 载人航天 2008 "载人飞船回收着陆分系统简介" (Li Huikang, https://www.cmse.gov.cn/uploadfile/cha_qkwx/uploadfile/200809/20080901105200765.pdf)
  is about the parachute system, not the lifting entry.

## Searched, nothing found

- Dragon, WebSearch (several, standard and extended): "Crew Dragon entry guidance bank angle peak g-load Demo-2 AIAA
  paper"; "NASA SpaceX Demo-2 press kit reentry g's"; "Crew Dragon Commercial Crew Program entry landing guidance bank
  lift L/D cross range"; "SpaceX Dragon capsule lifting reentry lift-to-drag 0.18 ... AIAA SpaceX authors"; "CCT-REQ-1130
  entry acceleration limit"; "Crew Dragon Endeavour reentry NASA Behnken Hurley g's peak entry lift vector guidance";
  "Dragon spacecraft reentry guidance algorithm bank angle modulation SpaceX". Domains opened: nasa.gov (Demo-2 top 10,
  OCHMO acceleration-limits library: no Dragon numbers), NASA TM-2020-5008196 (Artemis sustained acceleration limits:
  no Dragon entry numbers). Nothing from spacex.com, no NTRS paper on Crew Dragon entry.
- Soyuz, WebSearch: English and Russian ("Союз спускаемый аппарат управляемый спуск аэродинамическое качество 0,24
  угол крена перегрузка ..."), "Soyuz TMA descent control system guidance algorithm", "Apollo-Soyuz test project Soyuz
  reentry", "NASA Soyuz TMA descent g load crew handbook". No ASTP technical document on Soyuz entry guidance was
  surfaced; no NASA Soyuz crew return document with a g value surfaced. The value 0.24 appears only for the MSL entry
  vehicle in these results.
- Shenzhou, WebSearch in Chinese ("神舟飞船 返回再入 制导 升阻比 配平攻角 倾侧角 过载 论文" and variants): found Source E/F and
  press items; no CAST paper that states the reference bank-angle or planned g of a specific Shenzhou flight.
- Gemini, WebSearch: "Gemini reentry guidance bank angle range control NASA technical note ntrs" and variants: surfaced
  Source A and general bank-angle studies; no dedicated NTRS technical note on the Gemini reentry guidance equations.
  Planned vs flown g per mission for Gemini 3, 4, 6A-12: not found (only Gemini V).
- Tool limits: Springer (503), ResearchGate (403), BMSTU engjournal (timeout), core.ac.uk (403), nasa.gov alsj SP-138
  (404). Local pdftotext reads of scanned PDFs are OCR with errors; check the page image before citing a number.
