/**
 * The evidence behind `propellant.ts`: for each engine designation, the propellant as its source
 * states it and that source (W8, 2026-11-30). The engine registry where it covers the engine,
 * else the page cited; a few rest on a family page (the RD-0210 family, the YF-20/24 family) or a
 * launcher page that names the motor's propellant. Imported by tests only, so the /fly bundle
 * stays within its budget; `propellant.test.ts` holds the two files to the same engines.
 */
export interface EnginePropellantSource {
  propellant: string;
  /** A URL that states it, or `engine-registry.ts:<line>`. */
  source: string;
}

export const ENGINE_PROPELLANT_SOURCE: Record<string, EnginePropellantSource> = {
  Aestus: { propellant: 'N2O4 / MMH', source: 'https://en.wikipedia.org/wiki/Aestus' },
  'AJ10-118K': { propellant: 'N2O4 / Aerozine-50', source: 'https://en.wikipedia.org/wiki/AJ10' },
  'AJ10-190': { propellant: 'N2O4 / MMH', source: 'https://en.wikipedia.org/wiki/AJ10' },
  'AJ-60A': { propellant: 'HTPB composite (APCP)', source: 'https://en.wikipedia.org/wiki/AJ-60A' },
  'BE-3U': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/BE-3' },
  'BE-4': { propellant: 'LOX / CH4', source: 'https://en.wikipedia.org/wiki/BE-4' },
  'Bell 8096': {
    propellant: 'IRFNA / UDMH (Agena D stage page; no engine page opened)',
    source: 'https://en.wikipedia.org/wiki/Agena_(rocket_stage)',
  },
  'Castor 120 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Castor_(rocket_stage)',
  },
  'CE-20': { propellant: 'LOX / LH2', source: 'engine-registry.ts:489' },
  'F-1': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:77' },
  'Five-segment RSRMV': { propellant: 'PBAN APCP', source: 'https://en.wikipedia.org/wiki/Ares_I' },
  'GEM-40 (solid)': {
    propellant: 'HTPB / AP / Al',
    source: 'https://en.wikipedia.org/wiki/Graphite-Epoxy_Motor',
  },
  'H-1': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:133' },
  HM7: { propellant: 'LOX / LH2', source: 'engine-registry.ts:372' },
  HM7B: { propellant: 'LOX / LH2', source: 'engine-registry.ts:372' },
  'HPS3 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Polar_Satellite_Launch_Vehicle',
  },
  'J-2': { propellant: 'LOX / LH2', source: 'engine-registry.ts:108' },
  'L-2-5': {
    propellant: 'MMH / MON',
    source: 'https://en.wikipedia.org/wiki/Polar_Satellite_Launch_Vehicle',
  },
  'LE-5B': { propellant: 'LOX / LH2', source: 'engine-registry.ts:553' },
  'LE-5B-3': { propellant: 'LOX / LH2', source: 'engine-registry.ts:553' },
  'LE-7A': { propellant: 'LOX / LH2', source: 'engine-registry.ts:510' },
  'LE-9': { propellant: 'LOX / LH2', source: 'engine-registry.ts:532' },
  LR105: { propellant: 'LOX / RP-1', source: 'https://en.wikipedia.org/wiki/LR105' },
  'LR105-5': { propellant: 'LOX / RP-1', source: 'https://en.wikipedia.org/wiki/LR105' },
  'LR87-AJ-11 (2 chambers)': {
    propellant: 'N2O4 / Aerozine-50',
    source: 'https://en.wikipedia.org/wiki/LR87',
  },
  'LR87-AJ-5 (2 chambers)': {
    propellant: 'N2O4 / Aerozine-50',
    source: 'https://en.wikipedia.org/wiki/LR87',
  },
  'LR87-AJ-7': { propellant: 'N2O4 / Aerozine-50', source: 'engine-registry.ts:575' },
  'LR89-5': { propellant: 'LOX / RP-1', source: 'https://en.wikipedia.org/wiki/LR89' },
  'LR91-AJ-11': { propellant: 'N2O4 / Aerozine-50', source: 'https://en.wikipedia.org/wiki/LR91' },
  'LR91-AJ-5': { propellant: 'N2O4 / Aerozine-50', source: 'https://en.wikipedia.org/wiki/LR91' },
  'LR91-AJ-7': { propellant: 'N2O4 / Aerozine-50', source: 'https://en.wikipedia.org/wiki/LR91' },
  'M-14 (solid)': { propellant: 'solid (M-V stages)', source: 'https://en.wikipedia.org/wiki/M-V' },
  'M-25 (solid)': { propellant: 'solid (M-V stages)', source: 'https://en.wikipedia.org/wiki/M-V' },
  'M-34 (solid)': { propellant: 'solid (M-V stages)', source: 'https://en.wikipedia.org/wiki/M-V' },
  'MA-5 booster (2 chambers)': {
    propellant: 'LOX / RP-1 (MA-5A on Atlas II)',
    source: 'https://en.wikipedia.org/wiki/Atlas_II',
  },
  'Merlin 1D': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:230' },
  'Merlin 1D Vacuum': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:230' },
  'ODU orbital manoeuvring engine': {
    propellant: 'LOX / Syntin (17D12; Buran)',
    source: 'https://en.wikipedia.org/wiki/RD-58',
  },
  'Orbus 21D (solid)': {
    propellant: 'HTPB / AP',
    source: 'https://en.wikipedia.org/wiki/Athena_(rocket_family)',
  },
  P230: { propellant: 'AP / Al / HTPB', source: 'https://en.wikipedia.org/wiki/Ariane_5' },
  P238: { propellant: 'AP / Al / HTPB', source: 'https://en.wikipedia.org/wiki/Ariane_5' },
  'PSOM-XL (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Polar_Satellite_Launch_Vehicle',
  },
  'Raptor 2': { propellant: 'LOX / liquid methane', source: 'engine-registry.ts:256' },
  'Raptor / RVac': { propellant: 'LOX / liquid methane', source: 'engine-registry.ts:256' },
  'RD-0107': {
    propellant: 'LOX / RG-1 kerosene (0107/0109 vague in page)',
    source: 'https://en.wikipedia.org/wiki/RD-0110',
  },
  'RD-0109': {
    propellant: 'LOX / RG-1 kerosene (0107/0109 vague in page)',
    source: 'https://en.wikipedia.org/wiki/RD-0110',
  },
  'RD-0110': {
    propellant: 'LOX / RG-1 kerosene (0107/0109 vague in page)',
    source: 'https://en.wikipedia.org/wiki/RD-0110',
  },
  'RD-0120': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/RD-0120' },
  'RD-0210/0211': { propellant: 'N2O4 / UDMH', source: 'https://en.wikipedia.org/wiki/RD-0210' },
  'RD-0210 ×3 + RD-0211': {
    propellant: 'N2O4 / UDMH',
    source: 'https://en.wikipedia.org/wiki/RD-0210',
  },
  'RD-0213 + RD-0214': {
    propellant: 'N2O4 / UDMH',
    source: 'https://en.wikipedia.org/wiki/RD-0210',
  },
  'RD-0213 + RD-0214 vernier': {
    propellant: 'N2O4 / UDMH',
    source: 'https://en.wikipedia.org/wiki/RD-0210',
  },
  'RD-107': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:282' },
  'RD-107A': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:282' },
  'RD-108': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:282' },
  'RD-108A': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:282' },
  'RD-170': { propellant: 'LOX / RG-1', source: 'https://en.wikipedia.org/wiki/RD-170' },
  'RD-180': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:304' },
  'RD-253': { propellant: 'N2O4 / UDMH', source: 'engine-registry.ts:327' },
  'RD-276': {
    propellant: 'N2O4 / UDMH (RD-275M, sometimes RD-276)',
    source: 'https://en.wikipedia.org/wiki/RD-253',
  },
  'RD-58': { propellant: 'LOX / RG-1', source: 'https://en.wikipedia.org/wiki/RD-58' },
  'RL10A-3-3': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/RL10' },
  'RL10A-3-3A': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/RL10' },
  'RL10B-2': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/RL10' },
  'RL10C-1': { propellant: 'LOX / LH2', source: 'engine-registry.ts:180' },
  'P120C (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/P120C',
  },
  'P80 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/P80_(rocket_stage)',
  },
  'RD-843': {
    propellant: 'N2O4 / UDMH',
    source: 'https://en.wikipedia.org/wiki/Vega_(rocket)',
  },
  'Rocketdyne A-7': { propellant: 'LOX / ethyl alcohol', source: 'engine-registry.ts:203' },
  'RS-25': { propellant: 'LOX / LH2', source: 'engine-registry.ts:157' },
  'RS-27A': { propellant: 'LOX / RP-1', source: 'https://en.wikipedia.org/wiki/RS-27' },
  'RS-68A': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/RS-68' },
  RSRM: {
    propellant: 'PBAN APCP',
    source: 'https://en.wikipedia.org/wiki/Space_Shuttle_Solid_Rocket_Booster',
  },
  'S139 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Polar_Satellite_Launch_Vehicle',
  },
  'S1.5400': { propellant: 'LOX / kerosene T-1', source: 'https://en.wikipedia.org/wiki/S1.5400' },
  'S200 (solid)': { propellant: 'HTPB solid', source: 'https://en.wikipedia.org/wiki/LVM3' },
  'S5.92': { propellant: 'N2O4 / UDMH', source: 'https://en.wikipedia.org/wiki/Fregat' },
  'S5.98M': { propellant: 'N2O4 / UDMH', source: 'https://en.wikipedia.org/wiki/Briz-M' },
  'SRB-3': {
    propellant: 'polybutadiene solid',
    source: 'https://en.wikipedia.org/wiki/H3_(rocket)',
  },
  'SRB-A': { propellant: 'HTPB solid', source: 'https://en.wikipedia.org/wiki/H-IIA' },
  'SRMU (solid)': {
    propellant: 'AP / Al / HTPB',
    source: 'https://en.wikipedia.org/wiki/Solid_Rocket_Motor_Upgrade',
  },
  'Star 48B (solid)': {
    propellant: 'solid (composition not given)',
    source: 'https://en.wikipedia.org/wiki/Star_48',
  },
  'Star 48BV (solid)': {
    propellant: 'solid (composition not given)',
    source: 'https://en.wikipedia.org/wiki/Star_48',
  },
  'UA1205 (solid)': {
    propellant: 'solid (Titan IIIC strap-on; composition not given)',
    source: 'https://en.wikipedia.org/wiki/Titan_IIIC',
  },
  Vikas: { propellant: 'N2O4 / UDMH', source: 'engine-registry.ts:462' },
  'Viking 4': { propellant: 'N2O4 / UH25', source: 'engine-registry.ts:394' },
  'Viking 5': { propellant: 'N2O4 / UH25', source: 'engine-registry.ts:394' },
  'Vulcain 1': {
    propellant: 'LOX / LH2',
    source: 'https://en.wikipedia.org/wiki/Vulcain_(rocket_engine)',
  },
  'Vulcain 2': { propellant: 'LOX / LH2', source: 'engine-registry.ts:350' },
  'YF-100': { propellant: 'LOX / RP-1', source: 'engine-registry.ts:420' },
  'YF-20B': { propellant: 'N2O4 / UDMH', source: 'https://en.wikipedia.org/wiki/YF-20' },
  'YF-21B (4× YF-20B)': {
    propellant: 'N2O4 / UDMH',
    source: 'https://en.wikipedia.org/wiki/YF-20',
  },
  'YF-21C (4× YF-20C)': {
    propellant: 'N2O4 / UDMH',
    source: 'https://en.wikipedia.org/wiki/YF-20',
  },
  'YF-24B': {
    propellant: 'N2O4 / UDMH (fetched YF-24 resolved to YF-20 page)',
    source: 'https://en.wikipedia.org/wiki/YF-24',
  },
  'YF-24E': {
    propellant: 'N2O4 / UDMH (fetched YF-24 resolved to YF-20 page)',
    source: 'https://en.wikipedia.org/wiki/YF-24',
  },
  'YF-25': {
    propellant: 'N2O4 / UDMH (fetched YF-24 resolved to YF-20 page)',
    source: 'https://en.wikipedia.org/wiki/YF-24',
  },
  'YF-75': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/YF-75' },
  'YF-75D': { propellant: 'LOX / LH2', source: 'https://en.wikipedia.org/wiki/Long_March_5' },
  'YF-77': { propellant: 'LOX / LH2', source: 'engine-registry.ts:442' },
  'Zefiro 23 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Zefiro_(rocket_stage)',
  },
  'Zefiro 40 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Zefiro_(rocket_stage)',
  },
  'Zefiro 9 (solid)': {
    propellant: 'HTPB solid',
    source: 'https://en.wikipedia.org/wiki/Zefiro_(rocket_stage)',
  },
};
