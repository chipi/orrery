import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  integrateAscent,
  payloadSeparationDelayFor,
  profileForMission,
  type LaunchProfile,
  type AscentEvent,
} from '$lib/physics/ascent/ascent-physics';
import { buildAscentBeats } from './ascent-hud';

/**
 * Staging timeline of every launcher against its real nominal flight (2026-11-15 audit,
 * docs/research/sources/2026-11-15-launcher-timeline-audit.md). Each row is one event: the model time
 * must land within `tol` seconds of `real`. Tolerances: booster / stage separation and
 * MECO ±10 s, fairing ±10 s, SECO / orbit ±30 s. The source of each `real` is in the
 * comment on its row; "secondary" = Wikipedia or spaceflight101, not an agency document.
 */
const load = (id: string): LaunchProfile =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../../../static/data/launch-profiles/${id}.json`), 'utf-8'),
  ) as LaunchProfile;

const first = (events: AscentEvent[], type: AscentEvent['type'], nth = 0): number | undefined =>
  events.filter((e) => e.type === type)[nth]?.t;

interface Row {
  event: string;
  type: AscentEvent['type'];
  /** Which occurrence of that event type (0 = first). */
  nth?: number;
  real: number;
  tol: number;
}

/** The event time a row reads: Max-Q from the summary (it is not an event), else the event. */
const rowTime = (sum: ReturnType<typeof integrateAscent>, r: Row): number | undefined =>
  r.type === 'max_q' ? sum.maxQ.t : first(sum.events, r.type, r.nth ?? 0);

const TIMELINES: Record<string, Row[]> = {
  'space-shuttle-stack': [
    // NASA STS-68 Space Shuttle Mission Report (NSTS-08294), Table I: SRB separation command
    // T+124 s ("T + 123.96 seconds"), MECO command 514 s, ET separation command 534 s
    // (STS-39: 125, 515, 532; ET separation 17-20 s after MECO across the two flights).
    { event: 'SRB sep', type: 'staging', nth: 0, real: 124, tol: 10 },
    { event: 'MECO', type: 'meco', real: 514, tol: 10 },
    { event: 'ET sep', type: 'staging', nth: 1, real: 534, tol: 10 },
    // Max dynamic pressure T+51 s (STS-68, the flight whose throttle schedule the profile flies;
    // STS-39, with a different schedule, 67 s).
    { event: 'max-Q', type: 'max_q', real: 51, tol: 10 },
    // OMS-2 cutoff 273:11:52:48.2 = T+2208 s, the end of the direct insertion (a silent SECO).
    { event: 'OMS-2 cutoff', type: 'seco', real: 2208, tol: 40 },
    // OMS-2 ignition 273:11:50:50 = T+2110 s (same report). STS-68's MECO altitude is unpublished;
    // the profile flies the generic TD0358A figure, 109.7 km, which lights OMS-2 at 2103 s in the US
    // 1976 air (it lit at 2081 s in the old exponential, when 105 km was calibrated instead).
    {
      event: 'OMS-2 ignition (MECO altitude calibrated)',
      type: 'insertion_burn',
      real: 2110,
      tol: 10,
    },
  ],
  'atlas-v': [
    // Atlas V Launch Services User's Guide Rev 11 (March 2010), Table 2.4.1-1, the 521/531-class
    // columns (the 541 is not tabulated): SRB jettison 116-118, PLF 206-212, BECO 249-252,
    // Atlas booster / Centaur separation 257-260.
    { event: 'AJ-60A jettison', type: 'staging', nth: 0, real: 117, tol: 10 },
    { event: 'PLF jettison', type: 'fairing_jettison', real: 210, tol: 10 },
    { event: 'BECO', type: 'meco', real: 251, tol: 10 },
    { event: 'Centaur separation', type: 'staging', nth: 1, real: 259, tol: 10 },
    // The 541 itself, ULA Mars 2020 mission booklet: SRB jettison 00:01:49.3, PLF 00:03:27.6,
    // Atlas / Centaur separation 00:04:28.1.
    { event: '541 SRB jettison', type: 'staging', nth: 0, real: 109.3, tol: 10 },
    { event: '541 PLF jettison', type: 'fairing_jettison', real: 207.6, tol: 10 },
    { event: '541 Centaur separation', type: 'staging', nth: 1, real: 268.1, tol: 10 },
    // Same booklet: MECO1 00:11:27.9 into the parking orbit, with Mars 2020's 4,040 kg (the
    // profile's payload; nothing fitted).
    { event: '541 MECO1 (Mars 2020)', type: 'seco', real: 687.9, tol: 30 },
  ],
  'delta-ii': [
    // Delta II Payload Planners Guide (Dec 2006), Table 2-1, 7925, eastern range:
    // ground-lit solids sep T+66, air-lit sep T+132, MECO T+264, stage I/II sep M+8,
    // fairing M+39 (T+303), SECO-1 M+353 (T+617, Figure 2-5).
    { event: 'ground-lit GEM sep', type: 'staging', nth: 0, real: 66, tol: 10 },
    { event: 'air-lit GEM sep', type: 'staging', nth: 1, real: 132, tol: 10 },
    { event: 'MECO', type: 'meco', real: 264, tol: 10 },
    { event: 'stage I/II sep', type: 'staging', nth: 2, real: 272, tol: 10 },
    { event: 'fairing sep', type: 'fairing_jettison', real: 303, tol: 10 },
    { event: 'SECO-1', type: 'seco', real: 617, tol: 30 },
  ],
  'saturn-v': [
    // Apollo 8 / SA-503 Saturn V Flight Manual MSFC-MAN-503, Critical Event Sequence:
    // S-IC outboard cutoff 2:31.0, LET jettison 3:07.2, S-II cutoff / S-II-S-IVB separation
    // 8:40.1 / 8:41.0, S-IVB first-burn cutoff 11:21.7.
    { event: 'S-IC cutoff', type: 'meco', real: 151, tol: 10 },
    { event: 'LET jettison', type: 'fairing_jettison', real: 187, tol: 10 },
    { event: 'S-II sep', type: 'staging', nth: 1, real: 521, tol: 10 },
    { event: 'S-IVB cutoff (first burn)', type: 'seco', real: 682, tol: 30 },
  ],
  pslv: [
    // ISRO PSLV-C25 flight events: PSOM-XL ground-lit sep 69.94, air-lit sep 92.04, PS1 sep
    // 112.75, fairing 117.95, PS2 sep 264.74 (PS1 burn time 103 s).
    { event: 'PSOM-XL ground-lit sep', type: 'staging', nth: 0, real: 70, tol: 10 },
    { event: 'PSOM-XL air-lit sep', type: 'staging', nth: 1, real: 92, tol: 10 },
    { event: 'PS1 burnout', type: 'meco', real: 103, tol: 10 },
    { event: 'PS1 sep', type: 'staging', nth: 2, real: 112.75, tol: 10 },
    { event: 'fairing sep', type: 'fairing_jettison', real: 118, tol: 10 },
    { event: 'PS2 sep', type: 'staging', nth: 3, real: 264.74, tol: 10 },
  ],
  'delta-iv-heavy': [
    // ULA Delta IV Heavy Parker Solar Probe mission booklet: port and starboard booster
    // jettison T+3:57.6, first stage separation 5:42.4, fairing jettison 6:05.4, MECO-1 10:37.1.
    { event: 'booster jettison', type: 'staging', nth: 0, real: 237.6, tol: 10 },
    { event: 'core separation', type: 'staging', nth: 1, real: 342.4, tol: 10 },
    { event: 'fairing jettison', type: 'fairing_jettison', real: 365.4, tol: 10 },
    { event: 'MECO-1', type: 'seco', real: 637.1, tol: 30 },
  ],
  'ariane-5': [
    // Ariane 5 VA256 (Webb) launch kit, Arianespace: EAP jettison +02:21, EPC shutdown and
    // separation +08:47 (VA229 per spaceflight101: EAP 143 s).
    { event: 'EAP jettison', type: 'staging', nth: 0, real: 141, tol: 10 },
    { event: 'EPC separation', type: 'staging', nth: 1, real: 527, tol: 10 },
    // VA256 launch kit: the profile's fairingJettisonS.
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 206, tol: 10 },
  ],
  'falcon-9': [
    // NASA CRS-22 press kit: MECO 00:02:26, stage separation 00:02:30 (CRS-9: 141 / 144).
    { event: 'MECO', type: 'meco', real: 146, tol: 10 },
    { event: 'stage separation', type: 'staging', nth: 0, real: 150, tol: 10 },
  ],
  'falcon-heavy': [
    // NASA, key milestones for Europa Clipper's launch (all cores expended; the profile's
    // flight): side boosters separate 3:07, core MECO 4:02, stage separation 4:06, fairing
    // 4:31, SECO-1 7:53. Max Q 1:07 and MECO are what the core throttle (100 % to 20 s, then
    // 46 %) is fitted to; SECO-1 is not fitted. (Psyche, side boosters recovered: 148 / 235 s.)
    { event: 'side booster separation', type: 'staging', nth: 0, real: 187, tol: 10 },
    { event: 'max-Q (fitted)', type: 'max_q', real: 67, tol: 10 },
    { event: 'core MECO (fitted)', type: 'meco', real: 242, tol: 10 },
    { event: 'stage separation', type: 'staging', nth: 1, real: 246, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 271, tol: 10 },
    { event: 'SECO-1', type: 'seco', real: 473, tol: 30 },
  ],
  'h-iia': [
    // JAXA H-IIA brochure 2025, H2A202 flight sequence example: SRB-A separation 107 s (burnout
    // 97 s), fairing 250 s, MECO 396 s, first / second stage separation 404 s.
    { event: 'SRB-A separation', type: 'staging', nth: 0, real: 107, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 250, tol: 10 },
    { event: 'MECO', type: 'meco', real: 396, tol: 10 },
    { event: 'stage separation', type: 'staging', nth: 1, real: 404, tol: 10 },
  ],
  'soyuz-fg-fregat': [
    // Soyuz CSG User's Manual Issue 2 (Arianespace, 2012), Figure 2.3.1a, Soyuz ST-B / Fregat
    // (the guide's only table; Soyuz-FG from Baikonur has none): I-II separation 118.1, III
    // stage cut-off 558.6.
    { event: 'I-II separation', type: 'staging', nth: 0, real: 118.1, tol: 10 },
    { event: 'III stage cut-off', type: 'seco', real: 558.6, tol: 30 },
    // II-III separation: the ST-B guide 287.6 and Soyuz-FG crewed flights 287.30 (secondary:
    // russianspaceweb's crewed-Soyuz sequence) agree; the core thrust is fitted to it (backlog F4).
    { event: 'II-III separation (fitted)', type: 'meco', real: 287.6, tol: 10 },
    // Soyuz CSG guide, ST-B: the profile's fairingJettisonS.
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 208.4, tol: 10 },
  ],
  'saturn-ib': [
    // NASA SP-4029 Apollo 7 timeline: S-IB outboard cutoff 144.32, S-IB/S-IVB separation 145.59.
    { event: 'S-IB cutoff', type: 'meco', real: 144.32, tol: 10 },
    { event: 'S-IB/S-IVB separation', type: 'staging', nth: 0, real: 145.59, tol: 10 },
    // S-IVB cutoff 616.76 s (SP-4029) with the real payload (18,542 kg) and J-2 thrust schedule
    // (AS-205 trajectory, NTRS 19700014017) on a lofted S-IVB ascent, into 228 km.
    { event: 'S-IVB cutoff', type: 'seco', real: 616.76, tol: 30 },
  ],
  lvm3: [
    // ISRO LVM3-M4 / Chandrayaan-3 brochure, nominal flight sequence: 2xS200 separation 127.00,
    // L110 separation 305.56.
    { event: 'S200 separation', type: 'staging', nth: 0, real: 127, tol: 10 },
    { event: 'L110 separation', type: 'staging', nth: 1, real: 305.56, tol: 10 },
    // C25 shut-off 954.42 s into the brochure's injection orbit (GTO perigee 170 +/- 3.5 km, apogee
    // 36,500 +/- 500 km): the profile's injectionOrbit, one continuous burn raising the apogee.
    { event: 'C25 shut-off (injection orbit)', type: 'seco', real: 954.42, tol: 30 },
    // LVM3-M4 brochure: the profile's fairingJettisonS.
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 194.96, tol: 10 },
  ],
  'new-glenn': [
    // NASA ESCAPADE blog, NG-2 launch milestones: MECO T+00:03:05, stage separation 00:03:09.
    { event: 'MECO', type: 'meco', real: 185, tol: 10 },
    { event: 'stage separation', type: 'staging', nth: 0, real: 189, tol: 10 },
    // NASA ESCAPADE milestones: the profile's fairingJettisonS.
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 230, tol: 10 },
    // SECO-1 T+00:12:53 (same blog). GS2 thrust fitted to it: 1,559.5 kN, the published 2x BE-3U
    // (about 1,556 kN); the orbit at SECO-1 is unpublished.
    { event: 'SECO-1 (GS2 thrust fitted)', type: 'seco', real: 773, tol: 30 },
  ],
  'vostok-k': [
    // Vostok 1 launch timeline (secondary: russianspaceweb): stage I separation T+119, stage
    // II separation T+299.
    { event: 'stage I separation', type: 'staging', nth: 0, real: 119, tol: 10 },
    { event: 'stage II separation', type: 'staging', nth: 1, real: 299, tol: 10 },
    // russianspaceweb (secondary): the profile's fairingJettisonS.
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 154, tol: 10 },
  ],
  'titan-iiie-centaur': [
    // Voyager 2 launch sequence (secondary transcription of the JPL sequence): SRM separation
    // T+2:02, stage 1 separation 4:15, stage 2 separation 7:50, Centaur MECO-1 9:48.
    { event: 'SRM separation', type: 'staging', nth: 0, real: 122, tol: 10 },
    { event: 'stage 1 separation', type: 'staging', nth: 1, real: 255, tol: 10 },
    { event: 'stage 2 separation', type: 'staging', nth: 2, real: 470, tol: 10 },
    { event: 'Centaur MECO-1', type: 'seco', real: 588, tol: 30 },
    // Helios A (NTRS 19760006052), primary, the same vehicle: staging 259.6 (stage 1 thrust
    // fitted), MECO-1 584.0. Its shroud (318.6) is that flight's; the profile keeps Voyager's.
    { event: 'Helios A staging (fitted)', type: 'meco', real: 259.6, tol: 10 },
    { event: 'Helios A MECO-1', type: 'seco', real: 584, tol: 30 },
    // Voyager 2 transcription (secondary): the profile's fairingJettisonS.
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 266, tol: 10 },
  ],
  'mercury-redstone': [
    // NASA "The Mercury-Redstone Project" (TM X-53107), Table 3-1, nominal: cutoff 142.5 s,
    // tower separation 143.0, capsule separation 152.0 (fitted, backlog F4).
    { event: 'Redstone cutoff (fitted)', type: 'seco', real: 142.5, tol: 10 },
  ],
  'ariane-5g': [
    // Rosetta (Ariane 5 G+): the boosters burnt ~139 s before being jettisoned (ESA).
    { event: 'EAP jettison', type: 'staging', nth: 0, real: 139, tol: 10 },
  ],
  'proton-m-briz-m': [
    // ExoMars 2016 launch timeline (secondary: spaceflight101): stage 1 shutdown and
    // separation T+1:59.7, stage 2 separation 5:27, stage 3 cutoff 9:31.
    { event: 'stage 1 sep', type: 'staging', nth: 0, real: 119.7, tol: 10 },
    { event: 'stage 2 sep', type: 'staging', nth: 1, real: 327, tol: 10 },
    { event: 'stage 3 cutoff', type: 'staging', nth: 2, real: 571, tol: 10 },
    // ILS Proton Mission Planner's Guide Rev 7, Table 2.3.1-1: PLF jettison 348.2 (backlog F3).
    { event: 'fairing jettison', type: 'fairing_jettison', real: 348.2, tol: 10 },
    // ExoMars (same spaceflight101 timeline): Briz-M first ignition T+0:11:16.0 (the stage's
    // ignitionS), first shutdown T+0:16:xx, so 960-1019 s. Briz-M flies the published 19.62 kN;
    // stages 1-3 fly a pitch table fitted to the guide's fairing altitude, max-Q and this cutoff
    // (scripts/launch-fits/proton-m-briz-m.json). Not matched: the ~175 km parking orbit (the
    // model's is 140 x 807 km; its stage 3 ends ~100-150 m/s too energetic, cause not found).
    // The Briz-M first-burn cutoff (990 s) is a known gap since 0.9.16: see the it.todo below.
    // ILS guide Table 2.3.1-1: maximum dynamic pressure T+65.5 s.
    { event: 'max-Q', type: 'max_q', real: 65.5, tol: 5 },
  ],
  energia: [
    // Buran 1K1, buran.ru's flight timeline, from liftoff at 06:00:01.25 Moscow time: Block A
    // separation 06:02:25.85, core cutoff 06:07:47.80, Buran separation 06:08:02.80, the first ODU
    // burn 06:11:28 for 67 s (the profile's insertionBurn, ending on its 66.7 m/s). The pitch table
    // was fitted with scripts/launch-fits/energia.json on Encyclopedia Astronautica's 905 t core,
    // which then cut off 14 s late; the core's mass was then calibrated to the cutoff (870 t).
    { event: 'Block A sep', type: 'staging', nth: 0, real: 144.6, tol: 10 },
    { event: 'core cutoff', type: 'meco', real: 466.55, tol: 10 },
    { event: 'Buran sep', type: 'staging', nth: 1, real: 481.55, tol: 10 },
    { event: 'first ODU burn', type: 'insertion_burn', real: 686.75, tol: 10 },
    { event: 'first ODU burn ends', type: 'seco', real: 753.75, tol: 30 },
    // The max-q region from the 38th second, where the RD-170s throttle down until 73.75 s (the
    // narrative and the timeline); the peak itself is not given.
    { event: 'max-Q (in the throttle-down window)', type: 'max_q', real: 56, tol: 18 },
  ],
  'long-march-2f': [
    // Strap-ons jettisoned at T+126 s, first stage burn 166 s (secondary: spaceflight101).
    { event: 'booster jettison', type: 'staging', nth: 0, real: 126, tol: 10 },
    { event: 'core burnout', type: 'meco', real: 166, tol: 10 },
  ],
  'titan-ii-glv': [
    // NASA Gemini mission reports (GT-4, -5, -7, -10, -12): BECO 152-156 s (stage 1 thrust fitted
    // to 154), SECO 333-344 s.
    { event: 'BECO (fitted)', type: 'meco', real: 154, tol: 10 },
    { event: 'SECO', type: 'seco', real: 338, tol: 30 },
  ],
  'atlas-lv-3b': [
    // NASA MA-6 results report, Table 6-II: BECO 129.6, SECO 301.4, capsule separation 303.6
    // (booster and sustainer thrust fitted; the "5:20 / 5:24" secondary figures are wrong).
    { event: 'BECO / booster staging (fitted)', type: 'staging', nth: 0, real: 129.6, tol: 10 },
    { event: 'SECO (fitted)', type: 'seco', real: 301.4, tol: 10 },
  ],
  'atlas-agena': [
    // Gemini 12 target vehicle (GATV), NASA mission report: BECO 131.1, SECO 280.1 (fitted).
    { event: 'BECO (fitted)', type: 'staging', nth: 0, real: 131.1, tol: 10 },
    { event: 'SECO (fitted)', type: 'meco', real: 280.1, tol: 10 },
  ],
  'atlas-centaur': [
    // NASA TM X-2278 (AC-20): BECO 147.1, fairing 228.5, sustainer SECO 270.8 (fitted).
    { event: 'BECO (fitted)', type: 'staging', nth: 0, real: 147.1, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 228.5, tol: 10 },
    { event: 'sustainer SECO (fitted)', type: 'meco', real: 270.8, tol: 10 },
  ],
  'titan-ivb-centaur': [
    // JPL Cassini launch press kit: SRMU separation 142, fairing 211, stage 2 ignition 321
    // (stage 1 cutoff), Titan / Centaur separation 553 (thrusts fitted).
    { event: 'SRMU separation (fitted)', type: 'staging', nth: 0, real: 142, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 211, tol: 10 },
    { event: 'stage 1 cutoff (fitted)', type: 'meco', real: 321, tol: 10 },
    { event: 'Titan / Centaur separation (fitted)', type: 'staging', nth: 2, real: 553, tol: 10 },
  ],
  'athena-ii': [
    // Lunar Prospector handbook, Table 6.3-3: stage 1 separation 89 (fitted), fairing 232.
    { event: 'stage 1 separation (fitted)', type: 'meco', real: 89, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 232, tol: 10 },
  ],
  starship: [
    // Secondary only (Everyday Astronaut IFT-2 plan; no SpaceX table published): booster cutoff
    // 159 s (fitted), hot staging 161, ship cutoff 513 (fitted).
    { event: 'booster cutoff (fitted)', type: 'meco', real: 159, tol: 10 },
    { event: 'ship cutoff (fitted)', type: 'seco', real: 513, tol: 30 },
  ],
  'sputnik-8k71ps': [
    // Sputnik 1 (secondary: russianspaceweb, citing its references): strap-on separation 116.38,
    // core cutoff 295.4 (both fitted); the satellite separated 19.9 s later.
    { event: 'strap-on separation (fitted)', type: 'staging', nth: 0, real: 116.4, tol: 10 },
    { event: 'core cutoff (fitted)', type: 'seco', real: 295.4, tol: 10 },
  ],
  'proton-k': [
    // Zvezda (secondary: russianspaceweb): stage 1 separation 126.1 (fitted), stage 3 main
    // cutoff 577. No Proton-K primary exists; the ILS Proton-M guide (sibling) gives 123.4 / 576.4.
    { event: 'stage 1 separation (fitted)', type: 'meco', real: 126.1, tol: 10 },
    { event: 'stage 3 cutoff', type: 'seco', real: 577, tol: 30 },
  ],
  'long-march-3a': [
    // CALT/CGWIC LM-3A user's manual, Table 3-1 (typical GTO): stage 1/2 separation 147.9
    // (fitted), fairing 236.9.
    { event: 'stage 1/2 separation (fitted)', type: 'meco', real: 147.9, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 236.9, tol: 10 },
  ],
  'long-march-3b': [
    // CALT/CGWIC LM-3B user's manual, Table 3-1 (typical GTO): boosters 128.7, stage 1/2
    // separation 146.2 (both fitted), fairing 215.2, stage 3 first shutdown 615.7.
    { event: 'booster separation (fitted)', type: 'staging', nth: 0, real: 128.7, tol: 10 },
    { event: 'stage 1/2 separation (fitted)', type: 'meco', real: 146.2, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 215.2, tol: 10 },
    { event: 'stage 3 first shutdown', type: 'seco', real: 615.7, tol: 30 },
  ],
  'long-march-5': [
    // Y1 (secondary: Spaceflight Now live timing, 2016): boosters 173, fairing 285, core
    // shutdown 475 (thrusts fitted). No CASC per-event table was found.
    { event: 'booster separation (fitted)', type: 'staging', nth: 0, real: 173, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 285, tol: 10 },
    { event: 'core shutdown (fitted)', type: 'meco', real: 475, tol: 10 },
    // The second stage flies the published 2x YF-75D 176.7 kN (operator 2026-11-22, option A; was a
    // calibrated 130 kN): its 752 s first shutdown is the model limit below.
  ],
  'm-v': [
    // JAXA Special Publication (2008), M-V-5 (Hayabusa) sequence: 1/2 separation 75, stage 2
    // burnout 151, fairing 186, 2/3 separation 200, stage 3 burnout 309, 3/4 separation 370
    // (the coasts are the stages' separationDelayS; stage 2 and 3 thrust fitted).
    { event: '1/2 separation', type: 'staging', nth: 0, real: 75, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 186, tol: 10 },
    { event: '2/3 separation (fitted)', type: 'staging', nth: 1, real: 200, tol: 10 },
    { event: '3/4 separation (fitted)', type: 'staging', nth: 2, real: 370, tol: 10 },
  ],
  vega: [
    // Arianespace VV12 (Aeolus) launch kit: P80 separation +1:54, Zefiro 23 separation +3:37,
    // fairing +3:56, Zefiro 9 separation +6:30, AVUM first cutoff +16:37 (the AVUM dry mass is
    // fitted to it; the coasts are the stages' separationDelayS).
    { event: 'P80 sep', type: 'staging', nth: 0, real: 114, tol: 10 },
    { event: 'Zefiro 23 sep', type: 'staging', nth: 1, real: 217, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 236, tol: 10 },
    { event: 'Zefiro 9 sep', type: 'staging', nth: 2, real: 390, tol: 10 },
    // AVUM first cutoff +16:37: the burn ends on VV12's near-circular orbit (perigee 342 km,
    // derived from the kit's cutoff state), not at the 140 km gate (0.9.17).
    { event: 'AVUM first cutoff', type: 'seco', real: 997, tol: 10 },
  ],
  'vega-c': [
    // Arianespace VV25 (Sentinel-1C) launch kit: P120C separation +2:22, Zefiro 40 separation
    // +4:32, fairing +5:04, Zefiro 9 separation +7:08. VV25's AVUM+ cutoff is not printed; the
    // user's manual's typical SSO flight cuts off at 1,090 s.
    { event: 'P120C sep', type: 'staging', nth: 0, real: 142, tol: 10 },
    { event: 'Zefiro 40 sep', type: 'staging', nth: 1, real: 272, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 304, tol: 10 },
    { event: 'Zefiro 9 sep', type: 'staging', nth: 2, real: 428, tol: 10 },
    // The AVUM+ first cutoff (1,090 s) is a known gap since 0.9.16: see the it.todo below.
  ],
  h3: [
    // JAXA H3 / MMX launch plan (H3-24L), Table 2: SRB-3 separation 116 / 118, fairing 197,
    // MECO 292, stage separation 299, SECO1 640 (boosters fitted; stage 1 flies the plan's
    // 2,942 kN and burns its 711 kg/s to MECO, 7 s coast to separation).
    { event: 'SRB-3 separation (fitted)', type: 'staging', nth: 0, real: 117, tol: 10 },
    { event: 'fairing (scheduled input)', type: 'fairing_jettison', real: 197, tol: 10 },
    { event: 'MECO', type: 'meco', real: 292, tol: 10 },
    { event: 'stage separation', type: 'staging', nth: 1, real: 299, tol: 10 },
    { event: 'SECO1', type: 'seco', real: 640, tol: 30 },
  ],
  'sls-block-1': [
    // NASA SLS reference guide: boosters fire "approximately two minutes"; the core stage
    // depletes "approximately six more minutes" after.
    { event: 'SRB sep', type: 'staging', nth: 0, real: 120, tol: 10 },
    { event: 'core MECO', type: 'meco', real: 480, tol: 10 },
  ],
};

describe('launcher staging timelines vs the real nominal flight', () => {
  for (const [id, rows] of Object.entries(TIMELINES)) {
    describe(id, () => {
      const sum = integrateAscent(load(id));
      for (const r of rows) {
        it(`${r.event} at ~T+${r.real} s (±${r.tol})`, () => {
          const t = rowTime(sum, r);
          expect(t).toBeDefined();
          expect(Math.abs((t as number) - r.real)).toBeLessThanOrEqual(r.tol);
        });
      }
    });
  }

  // Known gap (0.9.11 plan F1): sourced, and the model cannot hold it with
  // the published hardware.
  it.todo(
    "long-march-5: Chang'e-5 (Y5) stage-2 first shutdown 752 s (everydayastronaut) and Y1's fairing above 147 km at T+285 (Spaceflight Now). Kept as the model limit (operator 2026-11-22, option A): with the published 176.7 kN the model cuts off at ~681 s on a 141 x 339 km orbit and drops the fairing near 285 km; a pitch-table fit to both stretched the parking orbit to e = 0.15. The real Y5 parking orbit would settle it (not found)",
  );

  // Known gaps (owner, 2026-12-27): the PEG fix of 0.9.16 (the circularising altitude fixed at
  // takeover, not chased) removed a runaway climb that had burned off these stacks' excess energy
  // and so hidden it. (Vega's own gap closed in 0.9.17: VV12's AVUM burned on to a near-circular
  // orbit, not to the 140 km gate.)
  it.todo(
    "vega-c: AVUM+ first cutoff 1,090 s is the user manual's typical SSO flight (Zefiro 9 ignition 249 s, separation 417 s at 190 km and 7,564 m/s), not VV25, whose timeline the model flies (Zefiro 9 ignition 276 s, separation 428 s) and whose cutoff is not printed; the model cuts off at 876 s on 140 x 1,001 km, reaching Zefiro 9 separation at 178 km and 7,781 m/s. VV25's own state data would settle it",
  );
  it.todo(
    'proton-m-briz-m: Briz-M first-burn cutoff 960-1,019 s (ExoMars, spaceflight101); the model cuts off at 935 s, its stage 3 ending too energetic (cause not found), no longer masked by the runaway climb. ILS PMPG Rev 7 Fig. 2.3.1-1 (a typical GTO flight, Earth-relative, 0.9.17): stage separations 123 s / 42 km / 1,724 m/s, 335 s / 120 km / 4,463 m/s, 588 s / 151 km / 7,182 m/s, about 7,470 m/s inertial; the model reaches 7,742 m/s inertial at 572 s (on the derived 63.6 deg azimuth; 7,772 on the old 90 deg), about 270 m/s over, of which the heavier typical payload of the guide explains roughly half',
  );

  // Atlas-Centaur AC-20 (NASA TM X-2278): it launched Mariner VI (412 kg) on 24 February 1969
  // straight onto an escape trajectory, C3 11.185 km²/s² (Table V-II), Centaur MECO T+725.5 s.
  // The shipped profile carries Mariner 9's 998 kg to a parking orbit for the /fly scene, so this
  // flight is the same vehicle with the flight's own payload and injection.
  describe('atlas-centaur AC-20 (Mariner VI, direct escape)', () => {
    const sum = integrateAscent({
      ...load('atlas-centaur'),
      payloadKg: 412,
      injectionOrbit: { perigeeAltM: 91_000, c3Km2S2: 11.185 },
    });
    it('Centaur MECO at the injection energy, ~T+725.5 s (±30)', () => {
      const t = first(sum.events, 'seco');
      expect(t).toBeDefined();
      expect(Math.abs((t as number) - 725.5)).toBeLessThanOrEqual(30);
      const last = sum.states.at(-1)!;
      const r = 6_371_000 + last.altKm * 1000;
      const c3 = (last.speedKms * 1000) ** 2 / 1e6 - (2 * 3.986004418e14) / r / 1e6;
      expect(c3).toBeGreaterThan(11.0);
    });
  });

  // Starship Flight 5 (0.9.11 F3): the flight's own launch (`byMission`): no payload, a
  // suborbital cutoff at about -15 x 212 km (JSR 838). SpaceX's timeline (its clock puts liftoff at
  // T+0:02; these are from liftoff): MECO 2:33, hot staging
  // 2:38, SECO 8:25. The model's SECO comes about 21 s early (the vehicle's stage masses).
  describe('starship-flight-5 (suborbital, -15 x 212 km)', () => {
    const p = profileForMission(load('starship'), 'starship-flight-5');
    const sum = integrateAscent(p);
    it('MECO at ~T+153 s (±10), SECO at ~T+505 s (±30), and no orbit', () => {
      expect(Math.abs(first(sum.events, 'meco')! - 153)).toBeLessThanOrEqual(10);
      expect(Math.abs(first(sum.events, 'seco')! - 505)).toBeLessThanOrEqual(30);
      expect(first(sum.events, 'orbit')).toBeUndefined();
    });
    it('the ship cuts off near the 212 km apogee', () => {
      const t = first(sum.events, 'seco')!;
      const s = sum.states.reduce((b, q) => (Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b));
      expect(Math.abs(s.altKm - 212)).toBeLessThanOrEqual(10);
    });
    it('the vehicle profile itself still flies to orbit', () => {
      expect(first(integrateAscent(load('starship')).events, 'orbit')).toBeDefined();
    });
  });

  // Falcon Heavy flights that land their side boosters (W14, 2026-11-29): the boosters cut off
  // early with a return reserve. NASA Psyche milestones: Max Q 1:09, side boosters separate 2:28,
  // MECO 3:55 (the core throttle's fit), stage separation 3:59, SECO-1 8:26 (not fitted). NASA
  // Roman blog: side-booster cutoff about 2:24, MECO planned 3:51.
  describe('falcon-heavy, side boosters landed (Psyche, Roman)', () => {
    const fh = load('falcon-heavy');
    const psyche = integrateAscent(profileForMission(fh, 'psyche-mission'));
    const roman = integrateAscent(profileForMission(fh, 'roman'));
    it('Psyche: max-Q ~69 s, booster sep ~148 s, MECO ~235 s, stage sep ~239 s, SECO-1 ~506 s', () => {
      expect(Math.abs(psyche.maxQ.t - 69)).toBeLessThanOrEqual(5);
      expect(Math.abs(first(psyche.events, 'staging')! - 148)).toBeLessThanOrEqual(3);
      expect(Math.abs(first(psyche.events, 'meco')! - 235)).toBeLessThanOrEqual(5);
      expect(Math.abs(first(psyche.events, 'staging', 1)! - 239)).toBeLessThanOrEqual(5);
      expect(Math.abs(first(psyche.events, 'seco')! - 506)).toBeLessThanOrEqual(10);
    });
    it('Roman: side boosters away ~3 s after their ~144 s cutoff, MECO ~231 s', () => {
      expect(Math.abs(first(roman.events, 'staging')! - 147)).toBeLessThanOrEqual(3);
      expect(Math.abs(first(roman.events, 'meco')! - 231)).toBeLessThanOrEqual(10);
    });
    it('the boosters leave with their return reserve aboard', () => {
      const before = roman.states.filter((s) => s.t < 146).at(-1)!;
      expect(before.boosterPropRemainingKg).toBeLessThan(2 * 5000);
      const p = profileForMission(fh, 'roman');
      expect(p.boosters!.returnReserveKg).toBe(84000);
      expect(p.boosters!.wetKg).toBe(fh.boosters!.wetKg);
    });
    it('Europa Clipper (the vehicle profile, all cores expended) keeps its 183 s burn', () => {
      expect(Math.abs(first(integrateAscent(fh).events, 'staging')! - 187)).toBeLessThanOrEqual(1);
    });
  });

  // ILS Proton guide: "fairing jettison occurs at approximately 340 to 350 seconds into the flight
  // at an altitude of 121 to 125 kilometers or more". The 0.9.10 profile dropped it at 254 km.
  it('proton-m-briz-m: the fairing goes at 121-125 km or a little more (guide)', () => {
    const sum = integrateAscent(load('proton-m-briz-m'));
    const t = first(sum.events, 'fairing_jettison')!;
    const s = sum.states.reduce((b, q) => (Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b));
    expect(s.altKm).toBeGreaterThanOrEqual(121);
    expect(s.altKm).toBeLessThanOrEqual(135);
  });

  // H3 / MMX launch plan, Table 2 gives altitude and inertial speed per event. The 0.9.10 profile
  // reached MECO 0.7 km/s fast: it burned the 224.5 t maximum load by 292 s at a fitted 3,182 kN.
  // With the plan's own 2,942 kN and the pitch table fitted to these states, the published
  // hardware flies the published trajectory. SRB-3 separation is low (52 km against 59-61) at the
  // right speed; the SRB-3 thrust curve is not published, the profile flies its burn average.
  describe('h3 (MMX plan, Table 2): altitude and inertial speed', () => {
    const sum = integrateAscent(load('h3'));
    const stateAt = (t: number) =>
      sum.states.reduce((b, s) => (Math.abs(s.t - t) < Math.abs(b.t - t) ? s : b));
    const rows = [
      { event: 'fairing', type: 'fairing_jettison', altKm: 131, kms: 3.3 },
      { event: 'MECO', type: 'meco', altKm: 208, kms: 6.2 },
      { event: 'SECO1', type: 'seco', altKm: 329, kms: 7.7 },
    ] as const;
    for (const r of rows) {
      it(`${r.event} at ~${r.altKm} km (±10), ~${r.kms} km/s (±0.15)`, () => {
        const s = stateAt(first(sum.events, r.type)!);
        expect(Math.abs(s.altKm - r.altKm)).toBeLessThanOrEqual(10);
        expect(Math.abs(s.speedKms - r.kms)).toBeLessThanOrEqual(0.15);
      });
    }
  });
});

describe('Space Shuttle ascent: no SECO, the tank leaves 18 s after MECO', () => {
  const sum = integrateAscent(load('space-shuttle-stack'));

  it('the SRBs follow the STS-68 impulse gates and separate at T+123.4 s', () => {
    const srb = load('space-shuttle-stack').boosters!;
    expect(srb.thrustSlKN).toBeLessThan(12000); // the rating the gates scale, not the 12 MN peak
    expect(srb.impulseGates?.length).toBe(3);
    expect(Math.abs(first(sum.events, 'staging', 0)! - 123.4)).toBeLessThan(1);
  });

  it('ET separation trails MECO by the stage separationDelayS', () => {
    const meco = first(sum.events, 'meco')!;
    const et = first(sum.events, 'staging', 1)!;
    expect(et - meco).toBeGreaterThanOrEqual(18);
    expect(et - meco).toBeLessThan(18.5);
  });

  it('the ET stays on the orbiter between MECO and its separation (no thrust, tank mass kept)', () => {
    const meco = first(sum.events, 'meco')!;
    const mid = sum.states.find((s) => s.t >= meco + 5)!;
    expect(mid.thrustN).toBe(0);
    expect(mid.stageIndex).toBe(0);
  });

  it('the beat list has MECO, a STAGE SEP for the tank 18 s later, ORBIT, and no SECO', () => {
    const beats = buildAscentBeats(sum);
    const labels = beats.map((b) => b.label);
    expect(labels).not.toContain('SECO');
    expect(labels.filter((l) => l === 'MECO')).toHaveLength(1);
    // Direct insertion: MECO short of orbit, the tank off, then OMS-2 completes the orbit.
    expect(labels.at(-1)).toBe('ORBIT');
    const meco = beats.find((b) => b.label === 'MECO')!;
    const sep = beats.filter((b) => b.label === 'STAGE SEP').at(-1)!;
    expect(sep.t - meco.t).toBeGreaterThan(17);
  });

  it('the camera/clock bookkeeping event stays in the event list, flagged silent', () => {
    const seco = sum.events.find((e) => e.type === 'seco')!;
    expect(seco.silent).toBe(true);
  });

  it('other vehicles keep their SECO beat', () => {
    const f9 = integrateAscent(load('falcon-9'));
    expect(buildAscentBeats(f9).map((b) => b.label)).toContain('SECO');
    expect(f9.events.some((e) => e.silent)).toBe(false);
  });
});

describe('shared physics: booster jettison delay and a time-scheduled fairing', () => {
  const base = load('delta-ii');

  it('a booster stays attached for separationDelayS after burnout, then the STAGE SEP fires', () => {
    const none = integrateAscent({ ...base, boosters: { ...base.boosters!, separationDelayS: 0 } });
    const held = integrateAscent({
      ...base,
      boosters: { ...base.boosters!, separationDelayS: 3 },
    });
    expect(first(held.events, 'staging', 0)! - first(none.events, 'staging', 0)!).toBeGreaterThan(
      2.5,
    );
  });

  it('fairingJettisonS jettisons the fairing at that mission time, not at the altitude', () => {
    const timed = integrateAscent({ ...base, fairingJettisonS: 200 });
    expect(first(timed.events, 'fairing_jettison')).toBeCloseTo(200, 0);
    const altitude = integrateAscent({ ...base, fairingJettisonS: undefined });
    expect(first(altitude.events, 'fairing_jettison')).not.toBeCloseTo(200, 0);
  });
});

describe('payload separation delay per mission (plan L63)', () => {
  it('a mission entry overrides the vehicle delay; other missions keep the vehicle value', () => {
    const p = { payloadSeparationDelayS: 35, payloadSeparationDelayByMissionS: { a: 198 } };
    expect(payloadSeparationDelayFor(p, 'a')).toBe(198);
    expect(payloadSeparationDelayFor(p, 'b')).toBe(35);
    expect(payloadSeparationDelayFor({}, 'a')).toBeUndefined();
  });

  it('every per-mission key names a mission that exists', () => {
    const dir = resolve(__dirname, '../../../static/data');
    const missionIds = new Set(
      readdirSync(resolve(dir, 'missions'), { recursive: true })
        .map(String)
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.replace(/^.*\//, '').replace(/\.json$/, '')),
    );
    for (const f of readdirSync(resolve(dir, 'launch-profiles'))) {
      const p = load(f.replace(/\.json$/, ''));
      for (const id of Object.keys(p.payloadSeparationDelayByMissionS ?? {}))
        expect(missionIds.has(id), `${f}: ${id}`).toBe(true);
    }
  });
});
