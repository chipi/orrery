/**
 * Real missions as cited numbers, for the Lab figures to draw beside the kernel's own results
 * (lab-visuals proposals v2, house rule 3: every figure shows one real case). A value is either
 * read from its source as printed (`original` keeps the source's unit, e.g. ft/s) or computed here
 * from such a value, and says which. Ids R1–R53 (R19, a secondary source, retired) are the reference ledger (R36–R45: the porkchop references, RFC-043 and RFC-045; R46–R51: the Moon chart's launch sites, RFC-046; R52: the Apollo lunar-orbit flights; R53: past Venus entries; R54: the Galileo probe's entry angle; R55: the Apollo command module's drag; R56-R58: the Mars and Titan entries)
 * . Numbers only: no imagery from any
 * source is used (operator rule, 2026-12-07).
 */
import { VOYAGER2_FLYBYS } from './voyager2-flybys.data';
import { EQUATORIAL_RADIUS_KM as PLANET_EQUATORIAL_RADIUS_KM } from './transfer/planet-gm';
import { R_EARTH_EQ_KM } from './util/constants';

const V2_JUPITER = VOYAGER2_FLYBYS.find((f) => f.planet === 'jupiter')!;

export interface RefSource {
  title: string;
  url: string;
  /** NASA / JPL / ESA / launch-provider record, or a secondary summary (Wikipedia, press). */
  primary: boolean;
}

export const REF_SOURCES = {
  R3: {
    title: 'NASA MSC Internal Note 70-FM-20, "The Apollo 11 Adventure" (1970)',
    url: 'https://www.ibiblio.org/apollo/NARA-SW/TheApollo11Adventure.pdf',
    primary: true,
  },
  R4: {
    title: 'NASA SP-4029, Apollo by the Numbers: Apollo 11 ascent phase',
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11d_Ascent_Phase.htm',
    primary: true,
  },
  R5: {
    title: 'NASA SP-4029, Apollo by the Numbers: Apollo 11 timeline',
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11i_Timeline.htm',
    primary: true,
  },
  R6: {
    title: 'NASA SP-4029, Apollo by the Numbers: Apollo 11 summary',
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11a_Summary.htm',
    primary: true,
  },
  R7: {
    title: 'NASA SP-4029, Apollo by the Numbers: translunar injection table',
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_18-24_Translunar_Injection.htm',
    primary: true,
  },
  R8: {
    title: 'ULA, Atlas V Mars 2020 mission booklet',
    url: 'https://www.ulalaunch.com/docs/default-source/launch-booklets/mars2020_mobrochure_200717.pdf',
    primary: true,
  },
  R10: {
    title: 'JPL, Mars 2020 press kit: mission',
    url: 'http://www.jpl.nasa.gov/news/press_kits/mars_2020/launch/mission/',
    primary: true,
  },
  R11: {
    title: 'Orion Artemis I Entry Performance, AAS 24-174 (NASA NTRS)',
    url: 'https://ntrs.nasa.gov/api/citations/20240000024/downloads/AAS_24_174_Orion_Artemis_I_Entry_Performance.pdf',
    primary: true,
  },
  R12: {
    title: 'NASA Earth Observatory, Catalog of Earth Satellite Orbits',
    url: 'https://science.nasa.gov/earth/earth-observatory/catalog-of-earth-satellite-orbits',
    primary: true,
  },
  R14: {
    title: 'USGS / IAU Gazetteer of Planetary Nomenclature: Mare Tranquillitatis',
    url: 'https://planetarynames.wr.usgs.gov/Feature/Mare%20Tranquillitatis',
    primary: true,
  },
  R16: {
    title: 'JPL Solar System Dynamics, Planetary Physical Parameters',
    url: 'https://ssd.jpl.nasa.gov/planets/phys_par.html',
    primary: true,
  },
  R17: {
    title: 'NASA, International Space Station facts and figures',
    url: 'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/',
    primary: true,
  },
  R25: {
    title: 'NASA, International Space Station (reference page)',
    url: 'https://www.nasa.gov/reference/international-space-station/',
    primary: true,
  },
  R26: {
    title: 'JPL, Mars 2020 press kit: quick facts',
    url: 'https://www.jpl.nasa.gov/news/press_kits/mars_2020/launch/quick_facts/',
    primary: true,
  },
  R27: {
    title: 'JPL Horizons, Voyager 2 (spacecraft -32) trajectory',
    url: 'https://ssd.jpl.nasa.gov/horizons/',
    primary: true,
  },
  R28: {
    title: 'NASA SP-4029, Apollo by the Numbers: entry, splashdown and recovery',
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_18-40_Entry_Splashdown_and_Recovery.htm',
    primary: true,
  },
  R29: {
    title:
      'NASA SP-4029, Apollo by the Numbers (PDF): Apollo 11 translunar, lunar orbit and ascent tables',
    url: 'https://www.nasa.gov/wp-content/uploads/2023/04/sp-4029.pdf',
    primary: true,
  },
  R30: {
    title: 'NASA MSC-00171, Apollo 11 Mission Report (1969), NTRS 19700008096',
    url: 'https://ntrs.nasa.gov/api/citations/19700008096/downloads/19700008096.pdf',
    primary: true,
  },
  R31: {
    title:
      'Wakefield & Pitts (NASA Ames), Analysis of the Heat-Shield Experiment on the Pioneer-Venus Entry Probes, AIAA 80-1494',
    url: 'https://discovery.larc.nasa.gov/pdf_files/36_PV_heatshield.pdf',
    primary: true,
  },
  R32: {
    title: 'Tauber et al., A Fast Code for Jupiter Atmospheric Entry Analysis, NASA/TM-1999-208796',
    url: 'https://ntrs.nasa.gov/api/citations/20040081035/downloads/20040081035.pdf',
    primary: true,
  },
  R33: {
    title: 'NASA JPL Education, How Far Away Is Space?',
    url: 'https://www.jpl.nasa.gov/edu/resources/teachable-moment/how-far-away-is-space/',
    primary: true,
  },
  R34: {
    title: 'NASA SP-4029, Apollo by the Numbers: Apollo 11 Earth orbit phase',
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11e_Earth_Orbit_Phase.htm',
    primary: true,
  },
  R35: {
    title:
      'NASA MSC Mission Planning and Analysis Division, Apollo 11 Entry Postflight Analysis (MSC Internal Note 70-FM-30, Feb 1970)',
    url: 'https://apollojournals.org/afj/ap11fj/pdf/19740072963_as11-entry-analysis-19700220.pdf',
    primary: true,
  },
  R36: {
    title:
      'Burke, Falck & McGuire (NASA Glenn), Interplanetary Mission Design Handbook: Earth-to-Mars Mission Opportunities 2026 to 2045 (NASA/TM-2010-216764, Oct 2010)',
    url: 'https://ntrs.nasa.gov/citations/20100037210',
    primary: true,
  },
  R37: {
    title: 'ULA, Atlas V MSL mission overview booklet (2011)',
    url: 'https://www.ulalaunch.com/docs/default-source/news-items/av_msl_mob.pdf',
    primary: true,
  },
  R38: {
    title: 'ULA, Atlas V MAVEN mission overview booklet (2013)',
    url: 'https://www.ulalaunch.com/docs/default-source/news-items/av_maven_mob.pdf',
    primary: true,
  },
  R39: {
    title: 'ULA, Atlas V InSight mission overview booklet (2018)',
    url: 'https://www.ulalaunch.com/docs/default-source/launch-booklets/mob_insightfinal.pdf',
    primary: true,
  },
  R40: {
    title: 'NASA, Mars InSight launch press kit (May 2018)',
    url: 'https://solarsystem.nasa.gov/system/downloadable_items/2705_mars_insight_launch_presskit.pdf',
    primary: true,
  },
  R41: {
    title:
      'Abilleira, 2011 MSL Trajectory Reconstruction and Performance from Launch Through Landing (NASA NTRS)',
    url: 'https://ntrs.nasa.gov/citations/20150007334',
    primary: true,
  },
  R42: {
    title: 'JPL, NASA Mars spacecraft ready for Sept. 21 orbit insertion (MAVEN, 2014)',
    url: 'https://www.jpl.nasa.gov/news/nasa-mars-spacecraft-ready-for-sept-21-orbit-insertion/',
    primary: true,
  },
  R43: {
    title: 'NASA/JPL Solar System Dynamics, Small-Body Mission Design API (mode M)',
    url: 'https://ssd-api.jpl.nasa.gov/doc/mdesign.html',
    primary: true,
  },
  R44: {
    title: 'NASA PDS, Magellan mission catalog (MGN-V-RSS-1-BSR-V1, mission.cat)',
    url: 'https://pds-geosciences.wustl.edu/mgn/mgn-v-rss-1-bsr-v1/mg_2312/catalog/mission.cat',
    primary: true,
  },
  R45: {
    title:
      'Imbriale (ed.), Spaceborne Antennas for Planetary Exploration (JPL DESCANSO series 8, 2006), §5.1 Magellan, p. 214',
    url: 'https://descanso.jpl.nasa.gov/monograph/series8/Descanso8_05.pdf',
    primary: true,
  },
  // The Earth→Moon chart's launch sites (RFC-046 decision 2): their azimuths or inclinations.
  R46: {
    title:
      'NASA MSFC, Apollo 10 (AS-505) Saturn V Technical Information Summary (1970): "launched from Kennedy Space Center, complex 39B on a flight azimuth between 72 and 108 degrees"',
    url: 'https://ntrs.nasa.gov/citations/19700015780',
    primary: true,
  },
  R47: {
    title:
      'ILS, Proton Launch System Mission Planner\'s Guide, Rev. 7 (2009), §2: "launch inclinations of 51.5°, 64.8°, and 72.6° are standard inclinations from the Baikonur Cosmodrome"',
    url: 'https://www.ilslaunch.com/wp-content/uploads/pdf/PMPG%20Section%202.pdf',
    primary: true,
  },
  R48: {
    title:
      'ISRO, LVM3-M4 / Chandrayaan-3 mission brochure (2023): inclination 21.3°, launch azimuth 107°',
    url: 'https://new1.isro.gov.in/media_isro/pdf/Missions/LVM3/LVM3M4_Chandrayaan3_brochure.pdf',
    primary: true,
  },
  R49: {
    title:
      'JAXA, H-IIA F17 launch plan (PLANET-C, the Venus probe Akatsuki, 2010): azimuth 93°, a circular orbit "with an inclination of 30.0 degrees"; JAXA, XRISM media kit (2023, SLIM rode with it): 550 km, inclination 31°',
    url: 'https://global.jaxa.jp/countdown/f17/pdf/plan_h2af17_e.pdf',
    primary: true,
  },
  R50: {
    title:
      'RussianSpaceWeb, Luna-Glob (Luna-25) flight (2023): the initial parking orbit, 267 × 281 km at 51.73°',
    url: 'https://www.russianspaceweb.com/luna-glob-flight.html',
    primary: false,
  },
  R53: {
    title:
      'Dutta & Smith, Mission Sizing and Trade Studies for Low Ballistic Coefficient Entry Systems to Venus, IEEE Aerospace Conference 2012, Table 1 (past Venus entries, compiled from its references 1-6)',
    url: 'https://ntrs.nasa.gov/api/citations/20120006657/downloads/20120006657.pdf',
    primary: false,
  },
  R54: {
    title:
      'Dagarin, Taenaka & Stofel (Hughes, the probe builder, for NASA Ames), Galileo Probe Battery System, 1996 NASA Aerospace Battery Workshop, p.136 (NTRS 19970013722)',
    url: 'https://ntrs.nasa.gov/api/citations/19970013722/downloads/19970013722.pdf',
    primary: true,
  },
  R55: {
    title:
      'Hillje, Entry Aerodynamics at Lunar Return Conditions Obtained from the Flight of Apollo 4 (AS-501), NASA TN D-5399 (Oct 1969): reference area 129.35 ft² (p.4); flight-derived drag coefficient, Fig. 18(c) and Fig. 13',
    url: 'https://ntrs.nasa.gov/api/citations/19690029435/downloads/19690029435.pdf',
    primary: true,
  },
  R56: {
    title:
      'Way, Davis & Shidner (NASA), Assessment of the Mars Science Laboratory Entry, Descent, and Landing Simulation (2013), NTRS 20130010129',
    url: 'https://ntrs.nasa.gov/api/citations/20130010129/downloads/20130010129.pdf',
    primary: true,
  },
  R57: {
    title:
      'Striepe, Blanchard, Kirsch & Fowler (NASA), Huygens Titan Probe Trajectory Reconstruction Using Traditional Methods and the Program to Optimize Simulated Trajectories II, AAS 07-226 (2007), Table 1',
    url: 'https://ntrs.nasa.gov/api/citations/20070010747/downloads/20070010747.pdf',
    primary: true,
  },
  R58: {
    title:
      'ESA Planetary Science Archive, Cassini-Huygens HASI mission profiles (HP-SSA-HASI-2-3-4-MISSION-V1.0)',
    url: 'https://archives.esac.esa.int/psa/ftp//CASSINI-HUYGENS/HASI/HP-SSA-HASI-2-3-4-MISSION-V1.0/DATA/PROFILES/',
    primary: true,
  },
  R52: {
    title:
      "NASA SP-4029, Apollo by the Numbers (Orloff, 2000): each mission's Timeline (translunar injection, lunar orbit insertion ignition, GMT) and Lunar Orbit Phase (LOI cutoff velocity change) tables, Apollo 8-17",
    url: 'https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/SP-4029.htm',
    primary: true,
  },
  R51: {
    title:
      'Orbital Radar, Wenchang spaceport: "Inclination Range ~19°–100°+" (no launch azimuths given)',
    url: 'https://orbitalradar.com/spaceports/wenchang',
    primary: false,
  },
} as const satisfies Record<string, RefSource>;

export type RefSourceId = keyof typeof REF_SOURCES;

export interface RefValue {
  value: number;
  /** Display unit of `value` (km/s, m/s, km2/s2, deg, km, min, day, nmi, MN; 'date': days from
   *  2000-01-01). */
  unit: string;
  source: RefSourceId;
  /** The number as the source prints it, when `value` is a unit conversion of it. */
  original?: { value: number; unit: string };
  /** Computed here from the source's numbers (a difference of dates, a square), not printed. */
  computed?: boolean;
}

export interface RefCase {
  id: string;
  /** i18n key of the mission or object name. */
  labelKey: string;
  /** ISO date of the event the values describe, when there is one. */
  date?: string;
  values: Record<string, RefValue>;
}

export const FT_PER_S_TO_KM_PER_S = 0.0003048;
const FT2_PER_S2_TO_KM2_PER_S2 = 0.0003048 ** 2;
const ft = (v: number): number => v * FT_PER_S_TO_KM_PER_S;
/** The international nautical mile, exactly 1,852 m. */
const NMI_TO_KM = 1.852;

export const REFERENCE_CASES = {
  apollo11: {
    id: 'apollo11',
    labelKey: 'lab.ref.apollo11',
    date: '1969-07-16',
    values: {
      tliDv: {
        value: ft(10441),
        unit: 'km/s',
        source: 'R3',
        original: { value: 10441, unit: 'ft/s' },
      },
      loi1Dv: {
        value: ft(2918),
        unit: 'km/s',
        source: 'R3',
        original: { value: 2918, unit: 'ft/s' },
      },
      // "S-IVB 2nd burn ignition (STDV open). 002:44:16.2" to "S-IVB 2nd burn cutoff.
      // 002:50:03.03" (R5): the TLI burn
      tliBurn: {
        value: 2 * 3600 + 50 * 60 + 3.03 - (2 * 3600 + 44 * 60 + 16.2),
        unit: 's',
        source: 'R5',
        computed: true,
      },
      // S-IVB 2nd burn cutoff GET 002:50:03.03 to LOI ignition GET 075:49:50.37 (R5)
      translunarCoast: {
        value: (75 * 3600 + 49 * 60 + 50.37 - (2 * 3600 + 50 * 60 + 3.03)) / 86400,
        unit: 'day',
        source: 'R5',
        computed: true,
      },
      // the only translunar midcourse correction (MCC-2), GET 026:44:58.64, SPS (R29, PDF p.113)
      mcc2Dv: {
        value: 20.9 * 0.3048,
        unit: 'm/s',
        source: 'R29',
        original: { value: 20.9, unit: 'ft/s' },
      },
      // space-fixed speed at LOI-1 cutoff, GET 075:55:47.90: periapsis of the 169.7 × 60 n mi
      // orbit (R29, PDF p.113)
      loi1CutoffSpeed: {
        value: ft(5479.0),
        unit: 'km/s',
        source: 'R29',
        original: { value: 5479.0, unit: 'ft/s' },
      },
      // "1.7 ft/sec vertically", with 2.1 ft/s to the crew's left and negligible forward (R30,
      // "Landing Dynamics", PDF p.55)
      // Table 7-V, Lunar Orbit Maneuver Summary: "Powered descent initiation · Descent propulsion ·
      // 102:33:05 · 756.3 [s] · 6930 [ft/sec]" (R30, PDF p.119 of NASA's 50th-anniversary copy)
      // The command module's drag (same Block I/II outer mould line as Apollo 4's CM-017):
      // "reference area, 129.35 ft2" (R55, p.4), and the flight-derived hypersonic drag
      // coefficient, about 1.25 (read from R55 Fig. 18(c); 1.13-1.17 at Mach 6, Fig. 13).
      cmReferenceArea: {
        value: 129.35 * 0.3048 * 0.3048,
        unit: 'm2',
        source: 'R55',
        original: { value: 129.35, unit: 'ft2' },
      },
      cmHypersonicCd: { value: 1.25, unit: '', source: 'R55' },
      poweredDescentDv: {
        value: ft(6930),
        unit: 'km/s',
        source: 'R30',
        original: { value: 6930, unit: 'ft/s' },
      },
      // powered descent: ignition GET 102:33:05.01 (R5) to "Landing on the surface occurred at
      // 102:45:39.9" (R30, "Landing Dynamics")
      poweredDescentToLanding: {
        value: 102 * 3600 + 45 * 60 + 39.9 - (102 * 3600 + 33 * 60 + 5.01),
        unit: 's',
        source: 'R30',
        computed: true,
      },
      // "the pericynthion point would be at approximately 50 000 feet altitude": where powered
      // descent began (R30, section 5.2)
      descentOrbitPericynthion: {
        value: 50000 * 0.0003048,
        unit: 'km',
        source: 'R30',
        original: { value: 50000, unit: 'ft' },
      },
      touchdownVertical: {
        value: 1.7 * 0.3048,
        unit: 'm/s',
        source: 'R30',
        original: { value: 1.7, unit: 'ft/s' },
      },
      // LM ascent burn, lunar liftoff to orbit insertion, 434.88 s (R29, PDF p.114)
      lmAscentDv: {
        value: ft(6070.1),
        unit: 'km/s',
        source: 'R29',
        original: { value: 6070.1, unit: 'ft/s' },
      },
      teiDv: {
        value: ft(3279),
        unit: 'km/s',
        source: 'R3',
        original: { value: 3279, unit: 'ft/s' },
      },
      // "entry interface (400 000 ft) occurred at 195:03:06 g.e.t." (R3)
      entryInterfaceAlt: {
        value: 400000 * 0.0003048,
        unit: 'km',
        source: 'R3',
        original: { value: 400000, unit: 'ft' },
      },
      tliC3: {
        value: -14979133 * FT2_PER_S2_TO_KM2_PER_S2,
        unit: 'km2/s2',
        source: 'R7',
        original: { value: -14979133, unit: 'ft2/s2' },
      },
      parkingPeriod: { value: 88.18, unit: 'min', source: 'R6' },
      // Earth orbit insertion 000:11:49.33: "100.4 98.9 88.18 32.521" (apogee, perigee, period,
      // inclination in deg) (R34)
      parkingInclination: { value: 32.521, unit: 'deg', source: 'R34' },
      // the midcourse correction gave "a pericynthion altitude of 61.5 miles, as compared with the
      // desired value of 60.0"; the report's distances are nautical miles (R30, section 7.4.3)
      desiredPericynthion: {
        value: 60 * NMI_TO_KM,
        unit: 'km',
        source: 'R30',
        original: { value: 60, unit: 'nmi' },
      },
      // "100.4 by 98.9 n mi" above a spherical Earth of 3,443.934 n mi (R6)
      parkingApogee: {
        value: 100.4 * NMI_TO_KM,
        unit: 'km',
        source: 'R6',
        computed: true,
        original: { value: 100.4, unit: 'nmi' },
      },
      parkingPerigee: {
        value: 98.9 * NMI_TO_KM,
        unit: 'km',
        source: 'R6',
        computed: true,
        original: { value: 98.9, unit: 'nmi' },
      },
      entrySpeed: {
        value: ft(36194),
        unit: 'km/s',
        source: 'R3',
        original: { value: 36194, unit: 'ft/s' },
      },
      entryAngle: { value: -6.48, unit: 'deg', source: 'R3' },
      // the entry table's single "Maximum g" (R28); R3's 6.7/6.1 g are the entry monitor's trace
      maxEntryG: { value: 6.56, unit: 'g', source: 'R28' },
      landingMiss: { value: 1.69, unit: 'nmi', source: 'R3' },
      // the load the entry monitoring system sensed: two peaks (R3, re-read 2026-12-08)
      entryPeakLoadFirst: { value: 6.7, unit: 'g', source: 'R3' },
      entryPeakLoadFinal: { value: 6.1, unit: 'g', source: 'R3' },
      // entry interface to splashdown: planned 1285 n mi, steered to 1500 n mi to overfly bad
      // weather (R3, re-read 2026-12-08)
      entryRangePlanned: {
        value: 1285 * NMI_TO_KM,
        unit: 'km',
        source: 'R3',
        computed: true,
        original: { value: 1285, unit: 'nmi' },
      },
      entryRangeFlown: {
        value: 1500 * NMI_TO_KM,
        unit: 'km',
        source: 'R3',
        computed: true,
        original: { value: 1500, unit: 'nmi' },
      },
      // the command module's hypersonic L/D, fitted after the flight to the tracking and the entry
      // monitor's trace, and the relative (Earth-fixed) range from entry to the target the
      // computer steered for (R35 §4.1, §5.1.1)
      entryLiftToDrag: { value: 0.282, unit: '', source: 'R35' },
      entryRangeToTarget: {
        value: 1497 * NMI_TO_KM,
        unit: 'km',
        source: 'R35',
        computed: true,
        original: { value: 1497, unit: 'nmi' },
      },
    },
  },
  mars2020: {
    id: 'mars2020',
    labelKey: 'lab.ref.mars2020',
    date: '2020-07-30',
    values: {
      launchC3: { value: 14.49, unit: 'km2/s2', source: 'R8' },
      launchVInf: { value: Math.sqrt(14.49), unit: 'km/s', source: 'R8', computed: true },
      launchDeclination: { value: 35.32, unit: 'deg', source: 'R8' },
      rd180Thrust: { value: 3.83, unit: 'MN', source: 'R8' },
      srbThrustEach: { value: 1.55, unit: 'MN', source: 'R8' },
      // "Total mass at launch (including rocket; Mars 2020 Perseverance mission components; and
      // Ingenuity Mars Helicopter): About 1.17 million pounds (531,000 kilograms)" (R26)
      liftoffMass: { value: 531000, unit: 'kg', source: 'R26' },
      // "targeted to begin July 20 and extend to Aug. 11, 2020" (R10), as days from 2000-01-01
      launchPeriodOpen: { value: 7506, unit: 'date', source: 'R10' },
      launchPeriodClose: { value: 7528, unit: 'date', source: 'R10' },
      // launched 2020-07-30 (R8), landed 2021-02-18 (R10): 203 days
      cruiseDays: { value: 203, unit: 'day', source: 'R10', computed: true },
      launchDay: { value: 7516, unit: 'date', source: 'R8' },
      landingDay: { value: 7719, unit: 'date', source: 'R10' },
    },
  },
  artemis1: {
    id: 'artemis1',
    labelKey: 'lab.ref.artemis1',
    date: '2022-12-11',
    values: {
      entrySpeed: {
        value: ft(36062.66),
        unit: 'km/s',
        source: 'R11',
        original: { value: 36062.66, unit: 'ft/s' },
      },
      entryAngle: { value: -5.664, unit: 'deg', source: 'R11' },
      entryRange: { value: 3176.65, unit: 'nmi', source: 'R11' },
      landingMiss: { value: 2, unit: 'nmi', source: 'R11' },
    },
  },
  iss: {
    id: 'iss',
    labelKey: 'lab.ref.iss',
    values: {
      inclination: { value: 51.6397, unit: 'deg', source: 'R12' },
      period: { value: 90, unit: 'min', source: 'R17' },
      // "ISS orbits at an altitude of between 370–460 km (200–250 nmi)"
      altitudeLow: { value: 370, unit: 'km', source: 'R25' },
      altitudeHigh: { value: 460, unit: 'km', source: 'R25' },
    },
  },
  gps: {
    id: 'gps',
    labelKey: 'lab.ref.gps',
    values: {
      // "26,560 kilometers from the center of the Earth (about 20,200 kilometers above the surface)"
      altitude: { value: 20200, unit: 'km', source: 'R12' },
      period: { value: 12 * 60, unit: 'min', source: 'R12', computed: true },
    },
  },
  geostationary: {
    id: 'geostationary',
    labelKey: 'lab.ref.geostationary',
    values: {
      radius: { value: 42164, unit: 'km', source: 'R12' },
      // 23 h 56 min 4 s
      period: { value: 23 * 60 + 56 + 4 / 60, unit: 'min', source: 'R12', computed: true },
    },
  },
  voyager2Jupiter: {
    id: 'voyager2Jupiter',
    labelKey: 'lab.ref.voyager2',
    date: '1979-07-09',
    values: {
      // from Jupiter's centre at 1979-07-09T22:30Z (Horizons, one-minute step); the 570,000 km
      // "altitude" it replaced (Wikipedia) put the tick a radius too close
      closestApproachRange: { value: V2_JUPITER.closestKm, unit: 'km', source: 'R27' },
    },
  },
  // "The four probes all had 11.54-km/sec velocity at 200-km altitude" (R31)
  pioneerVenus: {
    id: 'pioneerVenus',
    labelKey: 'lab.ref.pioneer-venus',
    date: '1978-12-09',
    values: { entryInterfaceAlt: { value: 200, unit: 'km', source: 'R31' } },
  },
  // R53 Table 1, Venera 13 (1981): β 387 kg/m², γ -18 to -21 deg, 11.2 km/s, 138-167 g. The angle
  // is the range's middle and the deceleration its top (computed here, from the printed range).
  venera13: {
    id: 'venera13',
    labelKey: 'lab.ref.venera13',
    date: '1982-03-01',
    values: {
      entrySpeed: { value: 11.2, unit: 'km/s', source: 'R53' },
      entryAngle: { value: -19.5, unit: 'deg', source: 'R53', computed: true },
      ballisticCoeff: { value: 387, unit: 'kg/m2', source: 'R53' },
      peakDecel: { value: 167, unit: 'g', source: 'R53' },
    },
  },
  // "The trajectory calculation was begun at an altitude of 450 km, where the datum is the
  // altitude at which the pressure is one bar" (R32)
  galileoProbe: {
    id: 'galileoProbe',
    labelKey: 'lab.ref.galileo-probe',
    date: '1995-12-07',
    values: {
      entryInterfaceAlt: { value: 450, unit: 'km', source: 'R32' },
      // "The Probe was released on a ballistic trajectory toward its target zone on Jupiter at
      // 6.57 deg ± 0.5 deg north latitude near the night-day terminator with an entry flight path
      // angle of -8.6 deg ± 1.4 deg. We were well within the tolerance on both parameters." (R54,
      // p.136): the targeted angle and its tolerance, not a reconstruction.
      entryAngle: { value: -8.6, unit: 'deg', source: 'R54' },
    },
  },
  // MSL's entry interface, 125 km, entered at 5,845.4 m/s and -15.474°, and its parachute at about
  // 11.9 km above the landing site (R56).
  curiosity: {
    id: 'curiosity',
    labelKey: 'lab.ref.curiosity',
    date: '2012-08-06',
    values: {
      entryInterfaceAlt: { value: 125, unit: 'km', source: 'R56' },
      entrySpeed: { value: 5.8454, unit: 'km/s', source: 'R56' },
      entryAngle: { value: -15.474, unit: 'deg', source: 'R56' },
      chuteDeployAlt: { value: 11.9, unit: 'km', source: 'R56' },
    },
  },
  // Huygens: "After atmospheric interface at 1270 km" (R57); the speed and angle are computed from
  // JPL's last entry-state estimate (R57 Table 1: position -3785.053, 366.623, -568.429 km; velocity
  // 5.704492, 1.918924, 0.390306 km/s, inertial); the pilot chute fired at 157 km (R58).
  huygens: {
    id: 'huygens',
    labelKey: 'lab.ref.huygens',
    date: '2005-01-14',
    values: {
      entryInterfaceAlt: { value: 1270, unit: 'km', source: 'R57' },
      entrySpeed: {
        value: Math.hypot(5.704492, 1.918924, 0.390306),
        unit: 'km/s',
        source: 'R57',
        computed: true,
      },
      entryAngle: {
        value:
          (Math.asin(
            (-3785.053 * 5.704492 + 366.623 * 1.918924 + -568.429 * 0.390306) /
              (Math.hypot(-3785.053, 366.623, -568.429) * Math.hypot(5.704492, 1.918924, 0.390306)),
          ) *
            180) /
          Math.PI,
        unit: 'deg',
        source: 'R57',
        computed: true,
      },
      pilotChuteAlt: { value: 157, unit: 'km', source: 'R58' },
    },
  },
  // The Atlas V 541 that launched Mars 2020: its "Flight Profile" table, T+ (hr:min:sec), up to
  // the first Centaur cutoff (R8, p.2; "All Values Approximate")
  atlasV541: {
    id: 'atlasV541',
    labelKey: 'lab.ref.atlas-v-541',
    date: '2020-07-30',
    values: {
      liftoff: { value: 1.1, unit: 's', source: 'R8' },
      srbJettison: { value: 60 + 49.3, unit: 's', source: 'R8' },
      fairingJettison: { value: 3 * 60 + 27.6, unit: 's', source: 'R8' },
      beco: { value: 4 * 60 + 22.1, unit: 's', source: 'R8' },
      centaurSeparation: { value: 4 * 60 + 28.1, unit: 's', source: 'R8' },
      mes1: { value: 4 * 60 + 38.1, unit: 's', source: 'R8' },
      meco1: { value: 11 * 60 + 27.9, unit: 's', source: 'R8' },
    },
  },
  // "the Von Karman Line – is only 62 miles (100 kilometers) above sea level" (R33, read
  // 2026-12-08)
  karmanLine: {
    id: 'karmanLine',
    labelKey: 'lab.ref.karman',
    values: { altitude: { value: 100, unit: 'km', source: 'R33' } },
  },
  mareTranquillitatis: {
    id: 'mareTranquillitatis',
    labelKey: 'lab.ref.mare-tranquillitatis',
    values: {
      latitude: { value: 8.35, unit: 'deg', source: 'R14' },
      longitude: { value: 30.83, unit: 'deg', source: 'R14' },
      diameter: { value: 875.75, unit: 'km', source: 'R14' },
    },
  },
} as const satisfies Record<string, RefCase>;

export type RefCaseId = keyof typeof REFERENCE_CASES;

/**
 * Apollo 11's ascent as R4 prints it (re-read 2026-12-08): ground elapsed time, altitude (n mi)
 * and space-fixed velocity (ft/s) at eight events, liftoff to orbit insertion. Space-fixed is
 * inertial, the speed the Lab's ascent integrator reports, so the two compare directly.
 */
export const APOLLO11_ASCENT: readonly {
  labelKey: string;
  tS: number;
  altNmi: number;
  speedFtS: number;
  source: RefSourceId;
}[] = [
  { labelKey: 'lab.ev.liftoff', tS: 0.63, altNmi: 0.032, speedFtS: 1340.7, source: 'R4' },
  { labelKey: 'lab.ev.mach-1', tS: 66.3, altNmi: 4.236, speedFtS: 2023.9, source: 'R4' },
  { labelKey: 'lab.ev.max-q', tS: 83.0, altNmi: 7.326, speedFtS: 2671.9, source: 'R4' },
  { labelKey: 'lab.ev.s-ic-center', tS: 135.2, altNmi: 23.761, speedFtS: 6492.8, source: 'R4' },
  { labelKey: 'lab.ev.s-ic-cutoff', tS: 161.63, altNmi: 35.701, speedFtS: 9068.6, source: 'R4' },
  { labelKey: 'lab.ev.s-ii-cutoff', tS: 548.22, altNmi: 101.142, speedFtS: 22690.8, source: 'R4' },
  { labelKey: 'lab.ev.s-ivb-cutoff', tS: 699.33, altNmi: 103.202, speedFtS: 25561.6, source: 'R4' },
  { labelKey: 'lab.ev.insertion', tS: 709.33, altNmi: 103.176, speedFtS: 25567.9, source: 'R4' },
];

/** An APOLLO11_ASCENT row in SI: seconds, km, km/s. */
export const ascentPointSi = (
  p: (typeof APOLLO11_ASCENT)[number],
): { tS: number; altKm: number; speedKms: number } => ({
  tS: p.tS,
  altKm: p.altNmi * NMI_TO_KM,
  speedKms: ft(p.speedFtS),
});

/**
 * Equatorial radii (km) as printed in R16 (JPL SSD, Planetary Physical Parameters, which attributes
 * them to the IAU/IAG Working Group report, Archinal et al. 2018, Celest. Mech. Dyn. Astr. 130:22). A stationary
 * orbit's height is measured above the equator, so it subtracts this radius, not the mean radius
 * the body tables carry (Earth: 6,378.1366 against 6,371.0084 km; the 7 km difference is why
 * geostationary read 35,793 km instead of 35,786).
 */
export const EQUATORIAL_RADIUS_SOURCE = 'R16' satisfies RefSourceId;
// The kernel's tables (audit, 2026-12-25: this was a second copy of the same R16 numbers); Earth is
// the kernel's 6,378.1366 km, R16's own value (it was WGS-84's 6,378.137 until 0.9.16).
export const EQUATORIAL_RADIUS_KM: Readonly<Record<string, number>> = {
  ...PLANET_EQUATORIAL_RADIUS_KM,
  earth: R_EARTH_EQ_KM,
};
