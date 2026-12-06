/**
 * The evidence behind `lander-propellant.ts`: per landing, the engine, the propellant as the source
 * states it, the source and the phrase that states it (W8, 2026-11-30). Imported by tests only, so
 * the /fly bundle carries just the class. Weaker rows, as found: InSight, SLIM and Luna 16-24 rest
 * on a search summary of the page cited; Chandrayaan-2 on ISRO's Chandrayaan-3 page (the same
 * Vikram design); IM-2 on the Nova-C page; the Soyuz soft-landing engines on the Soyuz page.
 */
export interface LanderPropellantSource {
  engine: string;
  propellant: string;
  source: string;
  quote: string;
}

export const LANDER_PROPELLANT_SOURCE: Record<string, LanderPropellantSource> = {
  apollo11: {
    engine: 'Lunar Module Descent Engine (LMDE)',
    propellant: 'Aerozine 50 / N2O4',
    source: 'https://en.wikipedia.org/wiki/Lunar_Module_Descent_Engine',
    quote: 'used Aerozine 50 fuel and dinitrogen tetroxide (N₂O₄) oxidizer',
  },
  apollo12: {
    engine: 'Lunar Module Descent Engine (LMDE)',
    propellant: 'Aerozine 50 / N2O4',
    source: 'https://en.wikipedia.org/wiki/Lunar_Module_Descent_Engine',
    quote: 'used Aerozine 50 fuel and dinitrogen tetroxide (N₂O₄) oxidizer',
  },
  apollo14: {
    engine: 'Lunar Module Descent Engine (LMDE)',
    propellant: 'Aerozine 50 / N2O4',
    source: 'https://en.wikipedia.org/wiki/Lunar_Module_Descent_Engine',
    quote: 'used Aerozine 50 fuel and dinitrogen tetroxide (N₂O₄) oxidizer',
  },
  apollo15: {
    engine: 'Lunar Module Descent Engine (LMDE)',
    propellant: 'Aerozine 50 / N2O4',
    source: 'https://en.wikipedia.org/wiki/Lunar_Module_Descent_Engine',
    quote: 'used Aerozine 50 fuel and dinitrogen tetroxide (N₂O₄) oxidizer',
  },
  apollo16: {
    engine: 'Lunar Module Descent Engine (LMDE)',
    propellant: 'Aerozine 50 / N2O4',
    source: 'https://en.wikipedia.org/wiki/Lunar_Module_Descent_Engine',
    quote: 'used Aerozine 50 fuel and dinitrogen tetroxide (N₂O₄) oxidizer',
  },
  apollo17: {
    engine: 'Lunar Module Descent Engine (LMDE)',
    propellant: 'Aerozine 50 / N2O4',
    source: 'https://en.wikipedia.org/wiki/Lunar_Module_Descent_Engine',
    quote: 'used Aerozine 50 fuel and dinitrogen tetroxide (N₂O₄) oxidizer',
  },
  artemis4: {
    engine: 'Raptor (Starship HLS)',
    propellant: 'liquid methane / LOX',
    source: 'https://en.wikipedia.org/wiki/Raptor_(rocket_engine_family)',
    quote:
      'The engine burns cryogenic liquid methane and liquid oxygen, a combination known as methalox.',
  },
  'starship-demo': {
    engine: 'Raptor',
    propellant: 'liquid methane / LOX',
    source: 'https://en.wikipedia.org/wiki/Raptor_(rocket_engine_family)',
    quote:
      'The engine burns cryogenic liquid methane and liquid oxygen, a combination known as methalox.',
  },
  'starship-flight-5': {
    engine: 'Raptor (Super Heavy catch)',
    propellant: 'liquid methane / LOX',
    source: 'https://en.wikipedia.org/wiki/Raptor_(rocket_engine_family)',
    quote:
      'The engine burns cryogenic liquid methane and liquid oxygen, a combination known as methalox.',
  },
  'starship-mars-crew': {
    engine: 'Raptor',
    propellant: 'liquid methane / LOX',
    source: 'https://en.wikipedia.org/wiki/Raptor_(rocket_engine_family)',
    quote:
      'The engine burns cryogenic liquid methane and liquid oxygen, a combination known as methalox.',
  },
  artemis5: {
    engine: 'BE-7 x3 (Blue Moon Mark 2)',
    propellant: 'liquid hydrogen / LOX',
    source: 'https://en.wikipedia.org/wiki/Blue_Moon_(spacecraft)',
    quote:
      'Both Mark 2 and the Cislunar Transporter are to be powered by three BE-7 engines burning liquid hydrogen fuel and liquid oxygen oxidizer.',
  },
  'blue-moon-mk1': {
    engine: 'BE-7 (single)',
    propellant: 'liquid hydrogen / LOX',
    source: 'https://en.wikipedia.org/wiki/Blue_Moon_(spacecraft)',
    quote:
      'Mark 1 is to use a single engine ... BE-7 burning liquid hydrogen fuel and liquid oxygen oxidizer',
  },
  beresheet: {
    engine: 'LEROS 2b',
    propellant: 'MMH / MON',
    source: 'https://en.wikipedia.org/wiki/Beresheet',
    quote: 'monomethylhydrazine (MMH) fuel and mixed oxides of nitrogen (MON) oxidizer',
  },
  'blue-ghost-m1': {
    engine: 'Nammo LEROS 4-ET main engine (+8 Spectre biprop thrusters)',
    propellant: 'MMH / MON-3',
    source: 'static/data/descent-profiles/blue-ghost-m1.json:51',
    quote:
      'one central engine of more than 1,000 N and eight Spectre thrusters of 1,600 N in total; MMH and MON-3',
  },
  chandrayaan3: {
    engine: '4 x 800 N throttleable engines + 8 x 58 N',
    propellant: 'MMH / MON-3',
    source: 'https://www.isro.gov.in/Chandrayaan3_Details.html',
    quote:
      'Bi-Propellant Propulsion System (MMH + MON3), 4 nos. of 800 N Throttleable engines & 8 nos. of 58 N',
  },
  chandrayaan2: {
    engine: '5 x 800 N throttleable engines (Vikram)',
    propellant: 'MMH / MON-3 (CY-3 page; CY-2 not separately sourced)',
    source: 'https://www.isro.gov.in/Chandrayaan3_Details.html',
    quote:
      'Bi-Propellant Propulsion System (MMH + MON3), 4 nos. of 800 N Throttleable engines & 8 nos. of 58 N',
  },
  curiosity: {
    engine: '8 x Mars Lander Engines (MLE), sky crane',
    propellant: 'hydrazine (monopropellant)',
    source: 'https://en.wikipedia.org/wiki/Mars_Science_Laboratory',
    quote:
      'The descent stage is a platform above the rover with eight variable thrust monopropellant hydrazine rocket thrusters on arms extending around this platform',
  },
  perseverance: {
    engine: '8 x Mars Lander Engines (MLE), sky crane',
    propellant: 'hydrazine (monopropellant)',
    source:
      'https://www.nasa.gov/technology/tech-transfer-spinoffs/controlled-propulsion-for-gentle-landings',
    quote: 'a new one-time-use pyrovalve to sit between the hydrazine fuel tank and engines',
  },
  'im-1': {
    engine: 'VR900',
    propellant: 'liquid methane / LOX',
    source: 'https://en.wikipedia.org/wiki/Intuitive_Machines_Nova-C',
    quote: 'Its gimbaled VR900 main engine uses methane and oxygen as liquid propellants.',
  },
  'im-2': {
    engine: 'VR900 (Nova-C class)',
    propellant: 'liquid methane / LOX',
    source: 'https://en.wikipedia.org/wiki/Intuitive_Machines_Nova-C',
    quote: 'Its gimbaled VR900 main engine uses methane and oxygen as liquid propellants.',
  },
  insight: {
    engine: '12 x Aerojet MR-107N descent engines',
    propellant: 'hydrazine (monopropellant)',
    source:
      'https://www.marsdaily.com/reports/Aerojet_Rocketdyne_Propulsion_Delivers_Mars_InSight_to_Planets_Surface_999.html',
    quote:
      "The MR-107N engines used for InSight's descent used this same hydrazine monopropellant technology",
  },
  phoenix: {
    engine: '12 x Aerojet 302 N descent thrusters',
    propellant: 'hydrazine (monopropellant)',
    source: 'https://en.wikipedia.org/wiki/Phoenix_(spacecraft)',
    quote: 'twelve 302 N (68.0 lbf) Aerojet monopropellant hydrazine thrusters to land the Phoenix',
  },
  schiaparelli: {
    engine: '3 clusters of 3 x 400 N pulse engines',
    propellant: 'hydrazine',
    source: 'https://en.wikipedia.org/wiki/Schiaparelli_EDM',
    quote: '3 clusters of 3 hydrazine pulse engines, 400 N (90 lbf) each',
  },
  viking1: {
    engine: 'Viking terminal descent engines (18 nozzles x3 engines)',
    propellant: 'hydrazine (monopropellant)',
    source: 'https://ntrs.nasa.gov/citations/19770036025',
    quote: 'monopropellant hydrazine terminal descent engines on the Viking Mars lander spacecraft',
  },
  'viking1-lander': {
    engine: 'Viking terminal descent engines (18 nozzles x3 engines)',
    propellant: 'hydrazine (monopropellant)',
    source: 'https://ntrs.nasa.gov/citations/19770036025',
    quote: 'monopropellant hydrazine terminal descent engines on the Viking Mars lander spacecraft',
  },
  luna9: {
    engine: 'KTDU-5A (S5.5A) retro engine',
    propellant: 'nitric acid / amine',
    source: 'https://www.fplib.org/partners/mwade/engines/ktdu5a.htm',
    quote: 'Propellants: Nitric acid/Amine',
  },
  luna16: {
    engine: 'KTDU-417 (high-thrust main engine + KTDU-417-B low-thrust)',
    propellant: 'AK-27I (nitric acid + N2O4) / UDMH for the main engine; N2O4 / UDMH for -B',
    source: 'https://www.fplib.org/partners/mwade/engines/ktdu417b.htm',
    quote: 'Propellants: N2O4/UDMH',
  },
  luna17: {
    engine: 'KTDU-417 (high-thrust main engine + KTDU-417-B low-thrust)',
    propellant: 'AK-27I (nitric acid + N2O4) / UDMH for the main engine; N2O4 / UDMH for -B',
    source: 'https://www.fplib.org/partners/mwade/engines/ktdu417b.htm',
    quote: 'Propellants: N2O4/UDMH',
  },
  luna21: {
    engine: 'KTDU-417 (high-thrust main engine + KTDU-417-B low-thrust)',
    propellant: 'AK-27I (nitric acid + N2O4) / UDMH for the main engine; N2O4 / UDMH for -B',
    source: 'https://www.fplib.org/partners/mwade/engines/ktdu417b.htm',
    quote: 'Propellants: N2O4/UDMH',
  },
  luna24: {
    engine: 'KTDU-417 (high-thrust main engine + KTDU-417-B low-thrust)',
    propellant: 'AK-27I (nitric acid + N2O4) / UDMH for the main engine; N2O4 / UDMH for -B',
    source: 'https://www.fplib.org/partners/mwade/engines/ktdu417b.htm',
    quote: 'Propellants: N2O4/UDMH',
  },
  'mars-pathfinder': {
    engine: '3 solid rocket motors (RAD) in the backshell',
    propellant: 'solid propellant',
    source:
      'https://www.jpl.nasa.gov/news/mars-pathfinder-passes-major-set-of-engineering-milestones/',
    quote:
      'three 3/4-ton-thrust solid rocket motors placed inside the top half of the entry vehicle above the lander will be fired',
  },
  spirit: {
    engine: '3 RAD solid rocket motors + 3 TIRS',
    propellant: 'solid propellant',
    source: 'https://en.wikipedia.org/wiki/Mars_Exploration_Rover',
    quote:
      'Three large solid rocket motors called RAD rockets (Rocket Assisted Descent), each providing about a ton of force (10 kilonewtons) for nearly 4 seconds',
  },
  opportunity: {
    engine: '3 RAD solid rocket motors + 3 TIRS',
    propellant: 'solid propellant',
    source: 'https://en.wikipedia.org/wiki/Mars_Exploration_Rover',
    quote:
      'Three large solid rocket motors called RAD rockets (Rocket Assisted Descent), each providing about a ton of force (10 kilonewtons) for nearly 4 seconds',
  },
  tianwen1: {
    engine: '7500 N variable-thrust engine (Tianwen-1 lander, carried Zhurong)',
    propellant: 'green N2O4 / MMH (monomethylhydrazine)',
    source:
      'https://www.sciengine.com/doi/pdf/DEC3ABD5057348C3A07F99BE865EE13C (Sci. China Technol. Sci. 2022, 52(2):237-244, Tianwen-1 special issue)',
    quote: '推进系统, 推进剂为绿色四氧化二氮和甲基肼',
  },
  zhurong: {
    engine: 'same Tianwen-1 lander platform',
    propellant: 'green N2O4 / MMH',
    source: 'https://www.sciengine.com/doi/pdf/DEC3ABD5057348C3A07F99BE865EE13C',
    quote: '推进剂为绿色四氧化二氮和甲基肼',
  },
  slim: {
    engine: '2 x 500 N main engines (ceramic chamber) + 12 x 22 N',
    propellant: 'hydrazine (N2H4) / NTO (MON-3) bipropellant',
    source: 'https://global.jaxa.jp/countdown/slim/SLIM-mediakit-EN_2310.pdf',
    quote:
      'All engines and thrusters use hydrazine (N2H4)/nitrogen tetroxide (NTO - MON-3) bipropellant',
  },
  'soyuz-11': {
    engine: 'Soyuz soft-landing engines (solid-fuel, fired ~1 m above ground)',
    propellant: 'solid-fuel',
    source: 'https://en.wikipedia.org/wiki/Soyuz_(spacecraft)',
    quote:
      'At one meter above the ground, solid-fuel braking engines mounted behind the heat shield are fired to give a soft landing.',
  },
  'soyuz-19': {
    engine: 'Soyuz soft-landing engines (solid-fuel, fired ~1 m above ground)',
    propellant: 'solid-fuel',
    source: 'https://en.wikipedia.org/wiki/Soyuz_(spacecraft)',
    quote:
      'At one meter above the ground, solid-fuel braking engines mounted behind the heat shield are fired to give a soft landing.',
  },
  'soyuz-t-15': {
    engine: 'Soyuz soft-landing engines (solid-fuel, fired ~1 m above ground)',
    propellant: 'solid-fuel',
    source: 'https://en.wikipedia.org/wiki/Soyuz_(spacecraft)',
    quote:
      'At one meter above the ground, solid-fuel braking engines mounted behind the heat shield are fired to give a soft landing.',
  },
  'soyuz-tm-31': {
    engine: 'Soyuz soft-landing engines (solid-fuel, fired ~1 m above ground)',
    propellant: 'solid-fuel',
    source: 'https://en.wikipedia.org/wiki/Soyuz_(spacecraft)',
    quote:
      'At one meter above the ground, solid-fuel braking engines mounted behind the heat shield are fired to give a soft landing.',
  },
  // W8-S13 (2026-12-01): the pair is not named for Chang'e or ispace; the class follows the
  // "bipropellant" wording and is the operator's call, not a sourced composition.
  ...Object.fromEntries(
    ['change3', 'change4', 'change5', 'change6'].map((id) => [
      id,
      {
        engine: '7500 N variable-thrust main engine (1500-7500 N)',
        propellant: 'bipropellant, N2O4 with a hydrazine fuel (pair not confirmed)',
        source: 'https://www.sciengine.com/doi/pdf/c38afcd031a3454a89628f4456c48602',
        quote: 'search summary only: N2O4 / MMH for the Chang’e bipropellant system',
      },
    ]),
  ),
  ...Object.fromEntries(
    ['hakuto-r-m1', 'ispace-m2'].map((id) => [
      id,
      {
        engine: 'ArianeGroup main engine and bipropellant thrusters',
        propellant: 'bipropellant (pair not named)',
        source:
          'https://www.ispace-inc.com/2020/07/30/commercial-lunar-exploration-program-hakuto-r-reveals-final-design-and-plan-for-mission-1-lunar-lander/',
        quote:
          'the main propulsion system (equipped with an apogee engine and bi-propellant thrusters)',
      },
    ]),
  ),
  ...Object.fromEntries(
    ['voskhod-1', 'voskhod-2'].map((id) => [
      id,
      {
        engine: 'soft-landing solid rockets on the parachute strings',
        propellant: 'solid',
        source: 'https://russianspaceweb.com/voskhod-design.html',
        quote:
          'a small cluster of solid rockets was attached to parachute strings. They would fire a moment before the touchdown',
      },
    ]),
  ),
  ...Object.fromEntries(
    ['shenzhou-1', 'shenzhou-12'].map((id) => [
      id,
      {
        engine: 'six soft-landing solid motors, fired ~1 m above ground',
        propellant: 'solid',
        source: 'https://spaceflight101.com/spacecraft/?p=2354',
        quote: 'search summary only: Six solid rocket engines ignite 1 meter above the ground',
      },
    ]),
  ),
};
