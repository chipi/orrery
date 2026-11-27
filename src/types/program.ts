import type { ModularStationId } from './station';
// Program — editorial grouping layer over missions + fleet (PRD-029).
// Base record (static/data/programs/{id}.json) + per-locale editorial overlay
// (i18n-src/{locale}/programs/{id}.json), merged by getProgram().

export type ProgramKind =
  'crewed-campaign' | 'robotic-campaign' | 'station' | 'infrastructure' | 'funding-line';

export type ProgramStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

/** A name-only row that is an event about an existing craft or station module: it keeps its year and note and gains a link. */
export interface ProgramRosterLink {
  ref: 'fleet' | 'module';
  id: string;
  /** The station whose page opens the module (`iss` | `tiangong` | `mir`); required when `ref` is `module`. */
  station?: ModularStationId;
}

/**
 * A roster item is linked (to an existing orrery entry), context-only, or context-only with a
 * `link`. `milestone` marks a row that is an episode, phase, decision or plan inside the program,
 * not a flight: it is drawn under Milestones, never under Missions.
 */
export interface ProgramRosterItem {
  linked_id?: string;
  ref?: 'mission' | 'fleet' | 'module';
  role?: string;
  name?: string;
  year?: number;
  note?: string;
  link?: ProgramRosterLink;
  milestone?: true;
}

export interface ProgramLink {
  l: string;
  u: string;
  t: 'intro' | 'core' | 'deep';
}

export interface ProgramSeeAlso {
  label: string;
  href: string;
  kind: 'body' | 'science' | 'explore' | 'fleet' | 'gallery' | 'program';
}

export interface ProgramBase {
  id: string;
  kind: ProgramKind;
  agency: string;
  agencies?: string[];
  country: string;
  start_year?: number;
  end_year?: number | null;
  status: ProgramStatus;
  epoch: string;
  hero?: string;
  roster: ProgramRosterItem[];
  related_programs?: string[];
  badge?: string;
  see_also?: ProgramSeeAlso[];
  surface_sites?: ProgramSurfaceSite[];
  links: ProgramLink[];
}

export type ProgramSurfaceSite = {
  surface: 'moon' | 'mars' | 'earth';
  site: string;
  label: string;
};

export type ProgramProseBlock = { type: 'prose'; md: string };
export type ProgramFigureBlock = {
  type: 'figure';
  image: { reuse?: string; id?: string };
  caption: string;
  credit?: string;
  align?: 'full' | 'left' | 'right';
};
export type ProgramBlock = ProgramProseBlock | ProgramFigureBlock;

/** Editorial overlay — the spine, each section an ordered block list. */
export interface ProgramOverlay {
  name: string;
  tagline: string;
  /** Optional results-page title / description (SEO); fall back to name / tagline. */
  seo_title?: string;
  seo_description?: string;
  the_land: ProgramBlock[];
  goals: ProgramBlock[];
  outcome: ProgramBlock[];
  narrative: ProgramBlock[];
  legacy: ProgramBlock[];
  lessons: ProgramBlock[];
  /** Translated see-also and surface-site link text, keyed by the link's href
   *  (surface sites: `/<surface>?site=<site>`). */
  link_labels?: Record<string, string>;
  /** Locale text for roster rows, keyed by `rosterKey()` (`ref:linked_id`, else the English
   *  name); only the rows a locale translates. Merged into `roster` by getProgram(). */
  roster?: Record<string, { name?: string; note?: string }>;
}

export type Program = ProgramBase & Omit<ProgramOverlay, 'roster'>;

/** Lightweight index row for the /programs browse cards. */
export interface ProgramIndexEntry {
  id: string;
  name: string;
  tagline: string;
  kind: ProgramKind;
  agency: string;
  agencies?: string[];
  country: string;
  epoch: string;
  status: ProgramStatus;
  start_year?: number;
  end_year?: number | null;
  hero?: string;
}
