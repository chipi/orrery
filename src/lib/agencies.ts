/**
 * Unified agency registry. Single source of truth for:
 *   - agency lookup (used by /fleet, /missions, /missions/launches,
 *     ISS/Tiangong module + visitor lists)
 *   - canonical short-name display (chip labels, trigger pills)
 *   - full-name tooltips
 *
 * Each AgencyInfo entry carries every alias under which that agency
 * appears in source data — short slugs ("nasa"), display names
 * ("Northrop Grumman"), full LL2 names ("national aeronautics and
 * space administration"), and any historical variants. Add a new
 * agency by appending one entry here and the lookup is picked up by
 * every consumer automatically.
 *
 * Compound agencies (e.g. "NASA / ESA" on Hubble) are resolved by
 * resolveAgencyCompound() which splits on " / ", " + ", " & " and
 * strips a "Multi (...)" wrapper if present.
 */

export interface AgencyInfo {
  /** Canonical short name shown in chips / pills. */
  short: string;
  /** Spelled-out full name shown in tooltips / accessibility labels. */
  full: string;
  /**
   * The agency's data colour: the mission-card accent and badge, the agency filter dot. The 17
   * agencies that fly on /missions carry the one palette of UXD-048 (4.5:1 on the page and the
   * card, told apart under colour-blind simulation, no cyan or teal); the rest keep their brand
   * colour. null when no colour applies (e.g. defunct concepts, brand-agnostic shorthands).
   */
  color: string | null;
  /**
   * Every lowercased input string that should resolve to this agency.
   * Include: the slug ("nasa"), the display short name ("NASA" lowercased),
   * spelled-out variants, LL2 full names, and any historical aliases.
   */
  aliases: string[];
}

export const AGENCIES: AgencyInfo[] = [
  // ─── Government / inter-government space agencies ──────────────────
  {
    short: 'NASA',
    full: 'NASA',
    color: '#2e72fa', // UXD-048 palette
    aliases: ['nasa', 'national aeronautics and space administration'],
  },
  {
    short: 'ESA',
    full: 'European Space Agency',
    color: '#e444c9', // UXD-048 palette
    aliases: ['esa', 'european space agency'],
  },
  {
    short: 'JAXA',
    full: 'Japan Aerospace Exploration Agency',
    color: '#eb7085', // UXD-048 palette
    aliases: ['jaxa', 'japan aerospace exploration agency'],
  },
  {
    short: 'ISRO',
    full: 'Indian Space Research Organisation',
    color: '#fa942e', // UXD-048 palette
    aliases: ['isro', 'indian space research organisation', 'indian space research organization'],
  },
  {
    short: 'CNSA',
    full: 'China National Space Administration',
    color: '#fa2e2e', // UXD-048 palette
    aliases: ['cnsa', 'china national space administration'],
  },
  {
    // China Manned Space Agency — runs China's crewed programme (Shenzhou,
    // Tiangong, Tianzhou), separate from CNSA, so CNSA's insignia is not its
    // mark. No free emblem exists (Commons has only a text wordmark, unreadable
    // at badge size): the badge shows the name alone.
    short: 'CMSA',
    full: 'China Manned Space Agency',
    color: '#fc92b5', // UXD-048 palette
    aliases: ['cmsa', 'china manned space agency'],
  },
  {
    // CASC builds most Chinese launchers under contract to CNSA. The
    // launches feed surfaces it as the operating agency for many missions.
    short: 'CASC',
    full: 'China Aerospace Science and Technology Corporation',
    color: '#DE2910',
    aliases: ['casc', 'china aerospace science and technology corporation'],
  },
  {
    short: 'Roscosmos',
    full: 'Roscosmos',
    color: '#f1ab9d', // UXD-048 palette
    aliases: [
      'roscosmos',
      'russian federal space agency',
      'russian federal space agency (roscosmos)',
      'russian space agency',
    ],
  },
  {
    short: 'CSA',
    full: 'Canadian Space Agency',
    color: '#D52B1E',
    aliases: ['csa', 'canadian space agency'],
  },
  {
    short: 'UAESA',
    full: 'MBRSC / UAE Space Agency',
    color: '#60fb7a', // UXD-048 palette
    aliases: ['uaesa', 'mbrsc', 'mohammed bin rashid space centre', 'uae space agency'],
  },
  {
    short: 'USSF',
    full: 'United States Space Force',
    color: '#ab9df1', // UXD-048 palette
    aliases: ['ussf', 'united states space force', 'us space force'],
  },
  {
    // The Russian Aerospace Forces' space arm (Plesetsk military launches); the launch feed's
    // "Russian Space Forces" truncated in a badge without a short form.
    short: 'VKS',
    full: 'Russian Space Forces',
    color: '#ab9df1', // UXD-048 palette, the military slot USSF uses
    aliases: ['vks', 'russian space forces', 'russian aerospace forces'],
  },
  {
    short: 'NOAA',
    full: 'National Oceanic and Atmospheric Administration',
    color: '#003087',
    aliases: ['noaa', 'national oceanic and atmospheric administration'],
  },
  {
    short: 'USGS',
    full: 'United States Geological Survey',
    color: '#00833F',
    aliases: ['usgs', 'united states geological survey'],
  },
  {
    short: 'ASI',
    full: 'Agenzia Spaziale Italiana',
    color: '#9df1b9', // UXD-048 palette
    aliases: ['asi', 'agenzia spaziale italiana', 'italian space agency'],
  },

  // ─── Launch providers + spacecraft manufacturers ───────────────────
  {
    short: 'SpaceX',
    full: 'SpaceX',
    color: '#d5d9e2', // UXD-048 palette
    aliases: ['spacex'],
  },
  {
    short: 'Boeing',
    full: 'Boeing',
    color: '#1D4E89',
    aliases: ['boeing', 'boeing defense, space & security'],
  },
  {
    short: 'Northrop Grumman',
    full: 'Northrop Grumman',
    color: '#005EB8',
    aliases: [
      'northrop grumman',
      'northrop-grumman',
      'northropgrumman',
      'northrop grumman space systems',
    ],
  },
  {
    short: 'ULA',
    full: 'United Launch Alliance',
    // No PD/CC-BY SVG of the ULA corporate mark on Wikimedia Commons
    // (only rocket-specific Vulcan/Delta marks). Falls back to text-only.
    color: '#1A3668',
    aliases: ['ula', 'united launch alliance'],
  },
  {
    short: 'Blue Origin',
    full: 'Blue Origin',
    color: '#2e94fa', // UXD-048 palette
    aliases: ['blue origin', 'blue-origin'],
  },
  {
    short: 'Arianespace',
    full: 'Arianespace',
    color: '#0033A0',
    aliases: ['arianespace'],
  },

  // ─── New-space crew + lunar / lander companies ─────────────────────
  {
    short: 'Axiom Space',
    full: 'Axiom Space',
    color: '#1F3A93',
    aliases: ['axiom space', 'axiom-space'],
  },
  {
    short: 'Intuitive Machines',
    full: 'Intuitive Machines',
    color: '#e44494', // UXD-048 palette
    aliases: ['intuitive machines', 'intuitive-machines'],
  },
  {
    short: 'ispace',
    full: 'ispace',
    color: '#61d168', // UXD-048 palette
    aliases: ['ispace'],
  },
  {
    short: 'SpaceIL',
    full: 'SpaceIL',
    // No SpaceIL SVG on Wikimedia Commons. Falls back to text-only.
    color: '#92c7fc', // UXD-048 palette
    aliases: ['spaceil'],
  },

  // ─── Commercial constellation operators ────────────────────────────
  {
    short: 'Amazon',
    full: 'Amazon',
    color: '#FF9900',
    aliases: ['amazon'],
  },
  {
    short: 'SES',
    full: 'SES',
    color: '#003C71',
    aliases: ['ses'],
  },
  {
    short: 'Sirius XM',
    full: 'Sirius XM',
    color: '#0067B1',
    aliases: ['sirius xm', 'sirius-xm', 'siriusxm'],
  },
  {
    short: 'Viasat',
    full: 'Viasat',
    color: '#005CAB',
    aliases: ['viasat', 'viasat (formerly inmarsat plc)'],
  },
  {
    short: 'Eutelsat OneWeb',
    full: 'Eutelsat OneWeb',
    color: '#003DA5',
    aliases: ['eutelsat oneweb', 'eutelsat-oneweb', 'oneweb'],
  },
  {
    short: 'Iridium',
    full: 'Iridium Communications',
    color: '#00477F',
    aliases: ['iridium', 'iridium communications'],
  },
  {
    short: 'Planet Labs',
    full: 'Planet Labs PBC',
    color: '#1B9E77', // a3-keep: agency identity colour, confirmed by the operator 2026-11-13
    aliases: ['planet labs', 'planet-labs', 'planet labs pbc'],
  },

  // ─── Newspace launch operators surfaced via LL2 ──
  {
    short: 'Rocket Lab',
    full: 'Rocket Lab',
    color: '#000000',
    aliases: ['rocket lab', 'rocket lab usa'],
  },
  {
    short: 'Avio',
    full: 'Avio S.p.A',
    color: '#003c71',
    aliases: ['avio', 'avio s.p.a', 'avio spa'],
  },
  {
    short: 'Firefly',
    full: 'Firefly Aerospace',
    color: '#ffff33', // UXD-048 palette
    aliases: ['firefly', 'firefly aerospace'],
  },
  {
    short: 'Astrobotic',
    full: 'Astrobotic Technology',
    color: '#cb86bd', // UXD-048 palette
    aliases: ['astrobotic', 'astrobotic technology'],
  },
  {
    short: 'Relativity',
    full: 'Relativity Space',
    color: '#5d2a86',
    aliases: ['relativity', 'relativity space'],
  },
  {
    short: 'MHI',
    full: 'Mitsubishi Heavy Industries',
    color: '#cc0000',
    aliases: ['mitsubishi heavy industries', 'mhi'],
  },
  {
    short: 'Astra',
    full: 'Astra Space',
    color: '#000000',
    aliases: ['astra', 'astra space'],
  },

  // ─── Named in the mission and fleet data, no colour sourced: the chip gets the name
  //     and the tooltip the full name, with no dot rather than a guessed brand colour ─────
  { short: 'AEB', full: 'Brazilian Space Agency (AEB)', color: null, aliases: ['aeb'] },
  {
    short: 'BMDO',
    full: 'Ballistic Missile Defense Organization (US DoD)',
    color: null,
    aliases: ['bmdo', 'bmdo (dod)'],
  },
  {
    short: 'CNES',
    full: 'CNES, the French space agency',
    color: null,
    aliases: ['cnes'],
  },
  {
    short: 'CSNO',
    full: 'China Satellite Navigation Office',
    color: null,
    aliases: ['csno', 'china satellite navigation office'],
  },
  {
    short: 'DLR',
    full: 'German Aerospace Center (DLR)',
    color: null,
    aliases: ['dlr'],
  },
  {
    short: 'EUSPA',
    full: 'EU Agency for the Space Programme',
    color: null,
    aliases: ['euspa', 'eu agency for the space programme (euspa)'],
  },
  {
    short: 'European Commission',
    full: 'European Commission',
    color: null,
    aliases: ['european commission'],
  },
  {
    short: 'HyImpulse',
    full: 'HyImpulse Technologies',
    color: null,
    aliases: ['hyimpulse', 'hyimpulse technologies'],
  },
  { short: 'IAF', full: 'Israeli Air Force', color: null, aliases: ['iaf'] },
  { short: 'ICEYE', full: 'ICEYE', color: null, aliases: ['iceye'] },
  { short: 'ISA', full: 'Iranian Space Agency', color: null, aliases: ['isa'] },
  {
    short: 'Andøya Space',
    full: 'Andøya Space',
    color: null,
    aliases: ['andøya space', 'andoya space'],
  },
  {
    short: 'Isar Aerospace',
    full: 'Isar Aerospace',
    color: '#119955', // searched against the UXD-048 checks (2026-12-03): no published brand colour fits them
    aliases: ['isar aerospace', 'isar'],
  },
  { short: 'JPL', full: 'Jet Propulsion Laboratory', color: null, aliases: ['jpl'] },
  {
    short: 'Johns Hopkins APL',
    full: 'Johns Hopkins University Applied Physics Laboratory',
    color: null,
    aliases: ['johns hopkins apl', 'jhuapl'],
  },
  {
    short: 'KARI',
    full: 'Korea Aerospace Research Institute',
    color: null,
    aliases: ['kari'],
  },
  { short: 'Latitude', full: 'Latitude', color: null, aliases: ['latitude'] },
  { short: 'MaiaSpace', full: 'MaiaSpace', color: null, aliases: ['maiaspace'] },
  {
    short: 'NADA',
    full: 'National Aerospace Development Administration (North Korea)',
    color: null,
    aliases: ['nada'],
  },
  { short: 'Orbital ATK', full: 'Orbital ATK', color: null, aliases: ['orbital atk'] },
  { short: 'PLD Space', full: 'PLD Space', color: null, aliases: ['pld space'] },
  {
    short: 'RFA',
    full: 'Rocket Factory Augsburg',
    color: null,
    aliases: ['rfa', 'rocket factory augsburg'],
  },
  {
    short: 'IKI',
    full: 'Space Research Institute (IKI)',
    color: null,
    aliases: ['iki', 'soviet iki'],
  },
  {
    short: 'UC Berkeley SSL',
    full: 'Space Sciences Laboratory, University of California, Berkeley',
    color: null,
    aliases: ['uc berkeley ssl'],
  },
  { short: 'UKSA', full: 'UK Space Agency', color: null, aliases: ['uksa'] },
  { short: 'USAF', full: 'United States Air Force', color: null, aliases: ['usaf'] },
  {
    short: 'Virginia Space',
    full: 'Virginia Commercial Space Flight Authority',
    color: null,
    aliases: ['virginia space'],
  },
  {
    short: 'WRE',
    full: 'Weapons Research Establishment (Australia)',
    color: null,
    aliases: ['wre'],
  },
];

// Reverse-lookup map built once at module load.
const BY_ALIAS = new Map<string, AgencyInfo>();
for (const a of AGENCIES) {
  for (const alias of a.aliases) {
    BY_ALIAS.set(alias.trim().toLowerCase(), a);
  }
}

/**
 * Resolve a single agency string to its registry entry. Trims +
 * lowercases the input before lookup. Returns null if no agency
 * matches.
 */
export function resolveAgency(input: string | null | undefined): AgencyInfo | null {
  if (!input) return null;
  return BY_ALIAS.get(input.trim().toLowerCase()) ?? null;
}

/**
 * Split a possibly-compound agency string into its component agency
 * strings (raw, not registry-resolved). Strips a "Multi (...)" wrapper
 * if present, then splits on " / ", " + ", " & ". Whitespace-trimmed,
 * empties dropped.
 *
 * Use this for chip-building + filter-equality checks where the chip
 * label needs to be the raw agency name as it appears in data. Use
 * resolveAgencyCompound() when you need the registry entries instead.
 */
export function splitAgencies(input: string | null | undefined): string[] {
  if (!input) return [];
  const inner = input.replace(/^\s*Multi\s*\((.*)\)\s*$/i, '$1');
  return inner
    .split(/\s*[/+&]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Resolve a possibly-compound agency string (e.g. "NASA / ESA",
 * "Multi (NASA / ESA / ASI)", "Northrop Grumman + Lockheed Martin")
 * to all matching registry entries, preserving order, de-duplicated.
 * Components that don't resolve are silently dropped.
 */
export function resolveAgencyCompound(input: string | null | undefined): AgencyInfo[] {
  const out: AgencyInfo[] = [];
  for (const part of splitAgencies(input)) {
    const a = resolveAgency(part);
    if (a && !out.includes(a)) out.push(a);
  }
  return out;
}

/**
 * Canonical short name (e.g. "NASA", "Roscosmos"). Falls back to the
 * input string if the agency isn't in the registry.
 */
export function agencyShortName(input: string | null | undefined): string {
  return resolveAgency(input)?.short ?? input ?? '';
}

/**
 * Spelled-out full name (e.g. "National Aeronautics and Space
 * Administration"). Falls back to the input string if not registered.
 */
export function agencyFullName(input: string | null | undefined): string {
  return resolveAgency(input)?.full ?? input ?? '';
}

/**
 * Canonical brand color for the (possibly-compound) agency string, or
 * null when no color is registered. For compound agencies the FIRST
 * resolved component's color wins — matches the convention that a
 * mission card takes its accent from the primary partner.
 */
export function agencyColor(input: string | null | undefined): string | null {
  const compound = resolveAgencyCompound(input);
  return compound[0]?.color ?? null;
}

/**
 * The colour to draw an agency as a DATA mark (a dot, a bar) on the dark page: its registry colour,
 * lifted toward white until it clears 4.5:1 on the page and the card for the agencies that still
 * carry a dark brand colour (the 17 agencies of /missions already do, so they are returned as
 * they are). null when the agency has no colour.
 */
export function agencyDataColor(input: string | null | undefined): string | null {
  const c = agencyColor(input);
  if (!c || !/^#[0-9a-f]{6}$/i.test(c)) return c;
  const lum = (hex: string) => {
    const lin = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (hex: string) => (lum(hex) + 0.05) / (lum('#0a0a16') + 0.05);
  let out = c;
  for (let t = 0.1; ratio(out) < 4.5 && t <= 1; t += 0.1) {
    const mix = [1, 3, 5].map((i) => {
      const v = parseInt(c.slice(i, i + 2), 16);
      return Math.round(v + (255 - v) * t)
        .toString(16)
        .padStart(2, '0');
    });
    out = '#' + mix.join('');
  }
  return out;
}
