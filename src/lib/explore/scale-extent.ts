// The six schematic /explore levels (Milky Way … Cosmic Web) have no live zoom readout: their
// positions are hand-drawn, so a distance read off the camera would lie. The scale panel
// (ScaleStrip) shows the level's REAL size across instead, one fixed figure per level, plus where
// its data comes from and the article that explains it. One table, so the panel, its test and the
// e2e spec read the same numbers. Pure and framework-free.
import type { ExploreContextId } from '$lib/three/explore-scene-host';

export type SchematicLevelId = Exclude<
  ExploreContextId,
  'solar-system' | 'neighborhood' | 'body-scene'
>;

export type ParsecUnit = 'kpc' | 'Mpc' | 'Gpc';

/** The data origin shown in the panel; `name` is a proper name and stays untranslated. */
export interface SchematicCredit {
  /** `id` of the entry in static/data/data-sources.json (what /credits lists). */
  id: string;
  name: string;
}

export interface SchematicExtent {
  /** Size across, in light-years: the figure the repo's own texts already state for the level. */
  ly: number;
  /** The same size in the astronomer's multiple of a parsec, as those texts state it. */
  across: { value: number; unit: ParsecUnit };
  /** Origin of the level's catalogue data (a `static/data/data-sources.json` entry); absent where
   *  the level draws no catalogue. */
  credit?: SchematicCredit;
}

// Size across, per level (checked 2026-12-07; "across" is the structure's diameter, and each
// structure has a soft edge, so these are the commonly quoted round figures):
//  - Milky Way: about 100,000 ly = 30 kpc across, NASA Imagine the Universe
//    (imagine.gsfc.nasa.gov/features/cosmic/milkyway_info.html); the disc radius in
//    milky-way-schematic.json is 16 kpc, i.e. 32 kpc across.
//  - Local Group: the zero-velocity surface, where the Local Group's own gravity stops the Hubble
//    expansion, has a radius R_LG = 1060 +/- 70 kpc (McConnachie 2012, AJ 144, 4, section 3.3, the
//    mean distance of the six outermost members; arXiv:1204.1562), so 2 x 1.06 = 2.1 Mpc = 6.9 Mly
//    across. NASA's "nearly 10 million light years" (local_group_info.html) is a looser, larger
//    outline and is not used. Other definitions: radius 1.18 +/- 0.15 Mpc (van den Bergh 1999,
//    A&A Review, astro-ph/9908050); McCall 2014 gives 3.75 Mpc for the Council of Giants' radius.
//  - Local Sheet: 10.4 Mpc extent (33.9 Mly), McCall 2014, MNRAS 440, 405, table of the Local Sheet
//    (arXiv:1403.3667); Tully et al. 2008 (ApJ 676, 184) find the velocity break at ~7 Mpc.
//  - Virgo Supercluster: about 30 Mpc = 100 Mly. NASA gives "roughly 100 million light years"
//    (local_supercluster_info.html); Klypin et al. 2003 (ApJ 596, 19, arXiv:astro-ph/0107104) call
//    the main body of the Local Supercluster a "~20 h^-1 Mpc filament centered on the Virgo
//    cluster", 29 Mpc at their h = 0.7. The earlier 33 Mpc / 110 Mly had no primary source and is
//    dropped. The definition moves the size: the same paper has the region at ~30 h^-1 Mpc around
//    Virgo and the filament extending over ~40 h^-1 Mpc (about 43 and 57 Mpc).
//  - Laniakea: "a diameter 12,000 km/s or 160 Mpc", Tully et al. 2014, Nature 513, 71
//    (arXiv:1409.0880). 160 Mpc x 3.2616 = 522 Mly, shown as 520M, as the story texts say
//    too (they said the press rounding, 500M, until 2026-12-07).
//  - Cosmic Web: no published size: the level is a hand-drawn diagram. Its structures lie out to
//    300 Mpc from Laniakea (the Sloan Great Wall, 300 Mpc; cosmic-web.json extent_mpc 320), so the
//    diagram spans about 600 Mpc = 1.96 Gly across (its _note now says the same).
// Credits: the one source that the level's own data rests on, a data-sources.json entry that lists
// every paper (static/data/data-sources.json, /credits "Data & catalogues"):
//  - Milky Way: the ten globular clusters (distances: Baumgardt & Vasiliev 2021) are the only
//    catalogue positions in the scene; the Sun-centre distance (GRAVITY 2019), the Sgr A* mass
//    (GRAVITY 2022), the Magellanic Clouds (Pietrzynski 2019, Graczyk 2020) and the bar (Wegg et
//    al. 2015, Lucey et al. 2023) have their own entries. The spiral arms are a procedural model, not a measured map.
//  - Local Sheet / Virgo: the groups' distances come from many single papers, listed together; the
//    credit names the first author of the paper that carries the most (Karachentsev, Local Sheet)
//    or the structure's own cluster (Mei et al. 2007, the Virgo Cluster).
//  - Cosmic Web: the principal survey paper of its structures, the Sloan Great Wall (Gott et al.
//    2005); the Shapley, Horologium-Reticulum and Bootes papers are listed with it.
export const SCHEMATIC_EXTENT: Record<SchematicLevelId, SchematicExtent> = {
  'milky-way': {
    ly: 100_000,
    across: { value: 30, unit: 'kpc' },
    credit: { id: 'globular-cluster-catalogues', name: 'Baumgardt & Vasiliev 2021' },
  },
  'local-group': {
    ly: 6_900_000,
    across: { value: 2.1, unit: 'Mpc' },
    credit: { id: 'mcconnachie-2012', name: 'McConnachie 2012' },
  },
  'local-sheet': {
    ly: 33_000_000,
    across: { value: 10, unit: 'Mpc' },
    credit: { id: 'local-volume-distance-papers', name: 'Karachentsev et al.' },
  },
  virgo: {
    ly: 100_000_000,
    across: { value: 30, unit: 'Mpc' },
    credit: { id: 'local-volume-distance-papers', name: 'Mei et al. 2007' },
  },
  laniakea: {
    ly: 520_000_000,
    across: { value: 160, unit: 'Mpc' },
    credit: { id: 'laniakea-tully-2014', name: 'Tully et al. 2014' },
  },
  'cosmic-web': {
    ly: 1_960_000_000,
    across: { value: 600, unit: 'Mpc' },
    credit: { id: 'cosmic-web-structure-papers', name: 'Gott et al. 2005' },
  },
};

/** The Stellar Neighborhood is to scale: its star field is the HYG catalogue (data-sources.json). */
export const NEIGHBORHOOD_CREDIT: SchematicCredit = { id: 'hyg-v41', name: 'HYG Database' };

export const SCHEMATIC_LEVEL_IDS = Object.keys(SCHEMATIC_EXTENT) as SchematicLevelId[];

export const isSchematicLevel = (id: string): id is SchematicLevelId => id in SCHEMATIC_EXTENT;

/** A size for the panel: grouped digits below a million, the locale's own short form (10M, 1000万,
 *  3.26 млрд) from there, so the figure stays one short row in a 190 px box. */
export function fmtExtent(value: number, locale: string): string {
  const opts: Intl.NumberFormatOptions =
    value >= 1_000_000
      ? { notation: 'compact', maximumSignificantDigits: 3 }
      : { maximumSignificantDigits: 3 };
  return new Intl.NumberFormat(locale, opts).format(value);
}
