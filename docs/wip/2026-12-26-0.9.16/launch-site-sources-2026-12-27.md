# Launch-site ranges and flown lunar Δv: search of 2026-12-27

A research agent's report, kept as found. Its quotes and URLs were not re-checked, except: the Wenchang
quote (cast.cn/news/4624) could not be opened here (TLS certificate not verifiable), so it stays
unverified.


Method: WebSearch plus direct download (curl) and pdftotext of the PDFs, so quotes below are from the
text of the files I opened, except where marked "search-snippet only". Downloads are in
a local download folder (not kept).

Bottom line: no primary source giving an allowed launch azimuth RANGE was found for any of the four
sites. Per-mission azimuths from primary documents were found for Sriharikota and Tanegashima (they
bound the range from inside, they do not define it). Wenchang has a 90-175 deg statement by the
range operator's deputy director, carried in a news article (not an operator document). For Part B,
Artemis I has primary NASA numbers in speed terms (not a delta-v), and an ESA (agency) delta-v figure.
Chang'e 5 and the Soviet Luna missions: nothing primary found.

---

## A1. Sriharikota (SDSC SHAR): allowed azimuth range. NOT FOUND (primary)

No ISRO document I opened states a range-safety azimuth corridor. Primary per-mission values
(each is one mission, NOT a range):

| Mission | Azimuth | Issuer, document, URL opened | Where |
|---|---|---|---|
| PSLV-C44 | 140 deg | ISRO launch kit; URL seen in search only: https://new1.isro.gov.in/media_isro/pdf/Missions/PSLV_C44_LaunchKit.pdf (not downloaded by me; value is from search snippet) | n/a |
| PSLV-C45 | 140 deg | already ruled out by caller | |
| PSLV-C53 | 104 deg | ISRO mission brochure, https://www.isro.gov.in/media_isro/pdf/Missions/PSLV_C53.pdf (opened) | line "Launch Azimuth       104°" |
| PSLV-C60 | 136 deg | ISRO mission brochure, https://www.isro.gov.in/media_isro/pdf/Missions/PSLVC60/PSLVC60-mission-brochure-english.pdf (opened) | "Launch Azimuth (deg.)             136°" |
| PSLV-C62 | 140 deg | ISRO brochure, https://www.isro.gov.in/media_isro/pdf/PSLVC62/PSLV_C62_Brochure080126.pdf (opened) | "Launch Azimuth (deg)               140°" |
| GSLV-F15 / NVS-02 | 106 deg | ISRO brochure, https://www.isro.gov.in/media_isro/pdf/GSLVF15/GSLV-F15_NVS-02_EngBrochure240125.pdf (opened) | "Launch Azimuth                  106 deg." |
| LVM3-M4 (Chandrayaan-3) | 107 deg | ISRO brochure, https://new1.isro.gov.in/media_isro/pdf/Missions/LVM3/LVM3M4_Chandrayaan3_brochure.pdf (opened) | "Launch Azimuth              107⁰" (Second Launch Pad, 21.3 deg inclination per snippet) |
| LVM3-M5 / CMS-03 | 107 deg | https://www.isro.gov.in/media_isro/pdf/CMS-03-LVM3M5_Brochure.pdf (search-snippet only, not opened) | |

Consequence: the observed primary range is 104-140 deg across these missions. That is an observed
envelope of what flew, not an allowed range. The LVM3-M3 brochure was not found (M3 was the OneWeb
India-2 mission, 2023-03-26, not a lunar mission; I found no brochure for it). The caller's lead that
"LVM3-M3 says 138" is unverified.

Not found: PSLV User's Manual Issue 4 (1999; Scribd only, not opened), any GSLV/LVM3 user's manual,
any ISRO range-safety paper.

## A2. Tanegashima: allowed azimuth range. NOT FOUND (primary)

- H3 User's Manual: not found online. MHI's H-IIA manual v4.0 (https://www.mhi.com/jp/products/pdf/manual.pdf) already ruled out. A NASASpaceflight forum thread (https://forum.nasaspaceflight.com/index.php?topic=59727.0) says an H3 manual would follow after test flights (forum, not primary, only snippet read).
- JAXA's 2010 fishermen press release: not found (Japanese query returned only Kagoshima prefecture PDFs about the Tanegashima Space Development Promotion Council, which do not mention azimuths).
- Primary per-mission azimuths, JAXA press kits (opened, Japanese):
  - H3 TF1 (ALOS-3): "ロケットは打ち上げ後まもなく、機体のロール軸を回転させてピッチ面を方位角 90.8 度へ向け、所定の飛行計画に従って太平洋上を飛行する。" = "Soon after liftoff the rocket rolls its pitch plane to azimuth 90.8 deg and flies over the Pacific per the flight plan." Source: JAXA, H3 F8 press kit, https://fanfun.jaxa.jp/countdown/h3f8/files/h3f8_presskit_20251201.pdf (section 22.x, text near the "試験機 1 号機" flight sequence).
  - H3 F3 (ALOS-4): azimuth 90.5 deg, same document.
  - H3 F8 (QZS-5): "方位角 90 度" = 90 deg, same document (section 26.3 "飛行シーケンス").
  - English versions in JAXA H3 F10 press kit, https://fanfun.jaxa.jp/countdown/mmx_h3f10/files/h3f10_presskit_en_20261016.pdf: "pitch plane to azimuth 90.8°", "azimuth 90°" (opened; grep hits at four places).
  - JAXA H3 launch plan, https://www.jaxa.jp/press/2025/11/files/20251112-1_01.pdf: "方位角９０度" (opened). It also gives the launch-pad 3 km warning circle (centred on the first pad), not an azimuth range.
- None of these gives a range. They only show H3 flies near 90 deg for these payloads. Dogleg-to-polar from Tanegashima is mentioned in an AIAA vehicle-guide page (https://aiaa.org/vehicle-guide/vehicles/h-iia-h-iib/production-and-launch-operations, snippet only).

## A3. Vostochny: allowed azimuth range. NOT FOUND (primary)

- Arianespace/Starsem Soyuz manuals cover Guiana/Baikonur; I found no Vostochny manual. Soyuz-2 manual for Vostochny: not found.
- Roscosmos/TsENKI documents: none found.
- Russian-language papers: none found with azimuth degrees. RussianSpaceWeb's Vostochny drop-zone page (https://www.russianspaceweb.com/vostochny-downrange.html) returned an empty body to my fetch. Not primary anyway.
- Only second-hand statements: see below.

## A4. Wenchang: allowed azimuth range. Operator quote in a news article; no CALT/CGWIC manual found

- Value: 90 to 175 deg ("射向范围覆盖90度至175度").
- Quote (original): "易自谦告诉记者，在发射能力方面，海南文昌航天发射场射向范围覆盖90度至175度。" Translation: "Yi Ziqian told reporters that, in launch capability, the Hainan Wenchang launch site's launch-direction range covers 90 to 175 degrees." Context: 西昌卫星发射中心副主任易自谦 (Deputy Director, Xichang Satellite Launch Center, which manages Wenchang), interviewed 23 June 2016 before the Long March 7 maiden flight; also "二是射向宽、安全性好，火箭残骸落区均在海上".
- URL opened (curl -k; WebFetch failed on the certificate): https://www.cast.cn/news/4624 , title "为了飞向深空——解码海南文昌航天发射场", hosted on the China Academy of Space Technology (CAST) site, a reprint of a China Youth Daily / 中青在线 report (reporter credit 李隽辉 for the photo). Year 2016.
- Primary status: the speaker is the range operator's deputy director, but the document is a newspaper report, not an operator or CALT document. Treat as "operator official, quoted in press". Also says "射向" (launch direction, = azimuth), and this is a capability statement, not a per-vehicle table.
- Same 90-175 appears in a 2022-12-31 CCTV report (narration, not an official quote), reprinted at https://news.sciencenet.cn/htmlnews/2022/12/491943.shtm: "射向范围覆盖90~175度". Not independent.
- CGWIC/CALT LM-5/7/8 user manuals: not found online (search returned LM-2C, LM-3A manuals on Scribd, not Wenchang). The UNOOSA CGWIC presentation (https://www.unoosa.org/documents/pdf/psa/activities/2019/UNChinaSymSDGs/Presentations/Yuanying_Zhou.pdf) appeared in search; not opened.

---

## B1. Artemis I (ICPS TLI)

No NASA document I opened gives the TLI burn delta-v as a number. What is primary:

1. NASA, Artemis I Reference Guide, https://www.nasa.gov/wp-content/uploads/2023/03/Artemis20I20Reference20Guide_Inter.pdf (opened, pdftotext).
   - "Maximum speed 22,600 mph (36,371 km per hour [kph]) at ICPS trans-lunar injection (TLI) main engine cutoff" (SLS facts table). 22,600 mph = 10,103 m/s: velocity at injection (inertial-style speed as NASA states it, frame not stated).
   - "the power to help Orion reach a speed of 22,600 mph, the speed needed to send it to the Moon."
   - Earlier: "SLS accelerates from 0 to 17,500 mph and soars to more than 100 miles above Earth in just 8 minutes". 17,500 mph = 7,823 m/s (orbital speed, rounded). Difference 22,600-17,500 = 5,100 mph = 2,280 m/s: this is a rounded-speed difference, NOT the burn delta-v (the parking orbit is a 16 x 975 nmi ellipse, so speed at perigee raise/TLI is not 17,500 mph).
2. Batcha et al. (NASA JSC), AAS 20-649 "Artemis I Trajectory Design and Optimization", NTRS 20205005150, https://ntrs.nasa.gov/api/citations/20205005150/downloads/AAS20649_Artemis1_Trajectory_Design_Optimization.pdf (opened, full text). Parking orbit: "The trajectory begins at SLS Core Separation which places the ICPS/Orion stack into a 16 x 975 nmi orbit (30 x 1806 km). The ICPS performs a Perigee Raise Maneuver (PRM) to raise the perigee to 100 nmi (185 km). Then ICPS performs a Trans Lunar Injection (TLI) burn". Also "The TLI burn begins prior to the next perigee passage and occurs at a true anomaly between -40 and -95 deg". No delta-v number or C3 stated for TLI.
3. Harpold et al., AAS 23-129, NTRS 20230010126 (opened): gives "AMT-Hi ... 19x741-km orbit, after which the ICPS would raise the perigee to 187 km" for a contingency, and Table 5 delta-vs for later burns (OPF 178.681 m/s, DRI 110.490, RPF 293.104 ...), but not TLI. Not the TLI delta-v.
4. Stein et al., AAS 2025 SFMM "The Return of the ICPS", NTRS 20240015515 (opened): "targets a C3 >= 0.1 km^2/s^2 10 days after the Lunar Closest Approach" (disposal constraint, not TLI C3).

Agency (not NASA) figure: ESA Orion blog, Julien, "Artemis I short mission overview", 15 Nov 2022, https://blogs.esa.int/orion/?p=12529 (opened): "Around 90 minutes after launch the ICPS will fire its engine to propel Orion to the Moon... This is a massive boost that lasts just under 18 minutes of firing, and will change Orion's velocity by 2802 m/s." Definition: delta-v of the burn (planned, pre-flight). Issuer: ESA (the agency that supplies Orion's service module), a blog post, not a technical paper, and it does not state the parking orbit. The 2802 m/s is the only burn-delta-v number found. Treat as agency-issued, not a flown measurement.

Parking orbit for the delta-v: 100 nmi (185 km) perigee after PRM, from the AAS 20-649 paper above (planned design, not flown telemetry). Not found: flown TLI delta-v / actual flown C3 (NASA post-flight evaluation report not located).

## B2. Chang'e 5 (CNSA/CAST). NOT FOUND

- Opened: Pei Zhaoyu et al. (Lunar Exploration and Space Engineering Center and others), "嫦娥五号"任务总体方案权衡设计, 深空探测学报 Vol. 8 No. 3, June 2021, https://jdse.bit.edu.cn/sktcxb/cn/article/pdf/preview/10.15982/j.issn.2096-9287.2021.20210028.pdf (full text via pdftotext). Only relevant number: "长征五号二级滑行时间1 000 s时，地月转移轨道运载能力不大于8 200 kg" = "with a second-stage coast of 1,000 s, the Long March 5 trans-lunar-transfer-orbit capacity is no more than 8,200 kg." No Delta-v, no parking orbit, no TLI perigee.
- Snippet only (not opened): a 深空探测学报 2015 paper on the Chang'e-5 re-entry FLIGHT TEST (CE-5T1, 2014, not CE-5) says the launcher put the vehicle in a transfer orbit with perigee about 200 km, apogee about 410,000 km, inclination 28.5 deg: "近地点200km、远地点约41万km、倾角28.5°" (URL seen: https://jdse.bit.edu.cn/sktcxb/cn/article/pdf/preview/10.15982/j.issn.2095-7777.2015.02.001.pdf). That is CE-5T1, Long March 3C. Do not use for CE-5.
- Science China Tech paper SST-2021-0112 "Lunar trans-Earth trajectory design and practice for the Chang'e-5 mission": covers the RETURN leg (abstract only; not opened in full).

## B3. Soviet Luna missions from Baikonur (Proton-K/Block D). NOT FOUND

- No primary source (Lavochkin, Energia, Keldysh/IKI, Soviet-era papers) found with TLI delta-v or parking-orbit data.
- Second-hand: ru.wikipedia / epizodsspace say for Luna 16: reference orbit "высотой 212,2 км и наклонением 51°36'", second Block D burn about 70 minutes later (see leads). No delta-v.
- Caution on one search tool output: a summary claimed Luna 16 flew on "Molniya-M with Blok L". I believe that is wrong (the Ye-8 sample-return series, Luna 16/20/24, and Luna 17/21 launched on Proton-K/Block D) but I have not verified it from a primary source.
- NASA SMA PDF https://sma.nasa.gov/LaunchVehicle/assets/proton-kd.pdf: download did not yield text; not read.

---

## Second-hand leads (non-primary; what they claim to cite)

- Spaceport aggregator (spaceodysseyhub.com): Sriharikota 102-140 deg; no citation found; already ruled out.
- GlobalSecurity, https://www.globalsecurity.org/space/world/china/sanya.htm: Wenchang "launch range covers 90 to 185 degrees", "Within a range of 1,000 kilometers ... only vast ocean". No cited document (snippet only). Note 185 differs from CAST/CCTV 175.
- Wikipedia (Wenchang page / mirror cavac.at): "inclinations between 90 and 175 degrees", conflates inclination with azimuth; no primary cited by me.
- Forbes.ru / otvaga2004.ru on Vostochny: only a few fixed base azimuths yielding inclinations 51.8, 63, 72, 83, 98 deg without yaw manoeuvre; reason: land alienation for stage drop zones ("связано с необходимостью отчуждения новых территорий под районы падения отработанных фрагментов ракет-носителей"). otvaga2004.ru also says azimuths limited to "46-59" in preliminary site analysis, context unclear. Neither cites a document I could find.
- RussianSpaceWeb (russianspaceweb.com/vostochny-downrange.html, /vostochny_soyuz.html): drop zones (stage 1 in Amur Oblast, fairing in Yakutia; inclinations 51.8, 63, 72, 83, 98); search snippet only.
- Eastrussia.ru / vesti.ru etc.: 51 deg track drop zones in Khabarovsk Krai and Sea of Okhotsk; 64 deg track (GLONASS) Khabarovsk and Magadan; "по данным страховой документации" (snippet only).
- ru.wikipedia Luna-16 and epizodsspace.airbase.ru/01/3u/luna/ka-lyna/l-16/l-16.html: parking orbit 212.2 km, 51 deg 36 min; second Block D burn after about 70 min. Not opened by me, from search summary.
- NASASpaceflight forum on H3 user manual timing (see A2).
- Everand "User Manual Long March 5" (https://www.everand.com/article/449115661/User-Manual-Long-March-5): appeared in search, not opened; may be an article or a copy of CGWIC material. Unverified.

## Searched, nothing found

Queries (WebSearch standard/extended), all 2026-12-27:
- Sriharikota: "Sriharikota launch azimuth range safety allowed 102 140 PSLV GSLV user manual"; "launch azimuth Sriharikota range safety azimuth corridor / azimuth range ISRO SHAR"; "PSLV Launch Vehicle user manual ISRO Antrix issue launch azimuth SHAR 1999 pdf"; "LVM3-M3 OR LVM3 M4 mission brochure ISRO launch azimuth"; "Sriharikota launch azimuth range 90 to 140 range safety Sri Lanka SHAR paper". Sites that came up: isro.gov.in, antrix.co.in, nsilindia.co.in, wikipedia, scribd (AIP ENR 5, garbled, not opened).
- Tanegashima: "H3 launch vehicle user's manual Tanegashima launch azimuth range"; "H3 ロケット ユーザーズマニュアル 打上げ方位角 種子島 範囲"; "H3 Launch Service User's Manual MHI pdf"; "種子島宇宙センター 打上げ 方位角 範囲 漁業関係団体 ... 2010 プレスリリース". Sites fetched: global.jaxa.jp centers02_e.pdf and TNSC guide (no azimuth), mhi.com launch-site pages (no azimuth), JAXA press kits (per-mission only), mhi.com technical review e624120.pdf (no azimuth), mhi.com/launch-vehicles page (no manual link in HTML).
- Vostochny: "Восточный космодром азимуты пуска диапазон районы падения Союз-2"; "Soyuz-2 Vostochny user's manual azimuth range ..."; "космодром Восточный диапазон азимутов пуска ... научная статья". Sites: russianspaceweb, eastrussia, forbes.ru, otvaga2004.ru, astronaut.ru Stromsky book chapter (not opened).
- Wenchang: "Long March 5 user's manual Wenchang launch azimuth range CALT"; "Wenchang launch site azimuth 90 to 120 ... paper"; "文昌航天发射场 发射方位角 范围 长征五号 射向 度 论文"; "CGWIC Long March 7 OR 5 OR 8 User's Manual Wenchang launch azimuth pdf". No CGWIC LM-5/7/8 manual online in results; CGWIC site itself not fetched.
- Artemis I: "Artemis I ICPS trans-lunar injection delta-V burn parking orbit NTRS". Files opened: NASA Reference Guide, AAS 20-649, AAS 23-129, IAC 2023 (STRIVES; no delta-v hits), AAS 2025 disposal paper, ESA blog. NASA Artemis I press kit not opened separately (snippet states 17,500 to 22,600 mph).
- Chang'e 5: "嫦娥五号 地月转移 入轨 近地点高度 速度增量 ...", "Chang'e-5 trans-lunar injection Long March 5 Wenchang 200 km parking orbit ...", "嫦娥五号 地月转移轨道 长征五号 入轨 近地点 200km ...", "嫦娥五号 长征五号遥五 ... 入轨参数 ...". Sites: jdse.bit.edu.cn, sciengine, hkxb.buaa.edu.cn, eoportal (not opened).
- Luna: "Луна-16 Блок Д разгонный блок ... характеристическая скорость Лавочкин", "Proton-K Block D lunar mission Luna 16 ... velocity increment ...". Sites: ru.wikipedia, epizodsspace, laspace.ru (Lavochkin project page https://www.laspace.ru/ru/activities/projects/luna-16/ appeared in results, NOT opened: worth a direct read), astronautix, sma.nasa.gov.

Suggested next reads not done: laspace.ru Luna-16 page; CGWIC site LM-5/LM-7 manual downloads; NASA Artemis I post-flight report / ULA ICPS TLI paper; Chinese 宇航学报 / 航天器工程 CE-5 launch-phase papers; JAXA H3 manual via MHI Launch Services directly.
