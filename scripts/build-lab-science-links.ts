// Build-time generator for the Science -> Lab reverse index.
//
// The Lab's cards point at /science through `FormulaDef.citationKey` and `alsoScience`
// (src/lib/physics/registry/*.ts). That is the one source of truth. This script reads it and
// writes static/data/science/_lab-links.json: for every `<tab>/<section>`, the cards that name
// it and the goals that contain one of those cards, plus a goal's own `alsoScience` (articles
// about the goal as a whole that no card cites).
//
// The /science/[tab]/[section] page loads this small file, so the page bundle never imports the
// physics registry (and with it the kernel). validate-data fails when the file is stale.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { REGISTRY } from '../src/lib/physics/registry/index';
import { GOALS } from '../src/lib/physics/registry/goals';

export const LAB_LINKS_PATH = 'static/data/science/_lab-links.json';

export type LabLinkRef = { id: string; titleKey: string };
export type LabLinkEntry = { cards: LabLinkRef[]; goals: LabLinkRef[] };
export type LabLinks = Record<string, LabLinkEntry>;

/** Registry order for cards and goals, sections sorted, so the file diffs cleanly. */
export function buildLabLinks(): LabLinks {
  const out: LabLinks = {};
  const entry = (key: string): LabLinkEntry => (out[key] ??= { cards: [], goals: [] });
  const sectionsOf = new Map<string, string[]>();
  for (const def of REGISTRY.values()) {
    const keys = [...new Set([def.citationKey, ...(def.alsoScience ?? [])])].filter(
      (k): k is string => !!k,
    );
    sectionsOf.set(def.id, keys);
    for (const key of keys) entry(key).cards.push({ id: def.id, titleKey: def.titleKey });
  }
  for (const goal of GOALS.values()) {
    const keys = new Set([
      ...goal.path.flatMap((step) => sectionsOf.get(step.formulaId) ?? []),
      ...(goal.alsoScience ?? []),
    ]);
    for (const key of keys) entry(key).goals.push({ id: goal.id, titleKey: goal.titleKey });
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

export function serializeLabLinks(links: LabLinks): string {
  return JSON.stringify(links, null, 2) + '\n';
}

// The titles of the linked cards and goals in each locale, one small file per locale, so the
// section page names them without loading the Lab's whole message table (about 50 KB a locale).
export const labTitlesPath = (locale: string): string =>
  `static/data/science/_lab-titles.${locale}.json`;

export const LAB_TITLE_LOCALES: string[] = readdirSync('messages')
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace(/\.json$/, ''))
  .sort();

/** titleKey → title in `locale` (en-US where the locale lacks it), for every key the links use. */
export function buildLabTitles(links: LabLinks, locale: string): Record<string, string> {
  const read = (l: string): Record<string, string> =>
    JSON.parse(readFileSync(`messages/${l}.json`, 'utf8'));
  const own = read(locale);
  const en = locale === 'en-US' ? own : read('en-US');
  const keys = new Set(
    Object.values(links).flatMap((e) => [...e.cards, ...e.goals].map((r) => r.titleKey)),
  );
  const out: Record<string, string> = {};
  for (const key of [...keys].sort()) {
    const id = key.replace(/[.-]/g, '_');
    out[key] = own[id] ?? en[id] ?? key;
  }
  return out;
}

function main(): void {
  const links = buildLabLinks();
  mkdirSync(dirname(LAB_LINKS_PATH), { recursive: true });
  writeFileSync(LAB_LINKS_PATH, serializeLabLinks(links), 'utf8');
  for (const locale of LAB_TITLE_LOCALES)
    writeFileSync(
      labTitlesPath(locale),
      JSON.stringify(buildLabTitles(links, locale), null, 2) + '\n',
      'utf8',
    );
  console.log(
    `✓ ${Object.keys(links).length} science sections linked to the Lab → ${LAB_LINKS_PATH}` +
      ` (+ titles in ${LAB_TITLE_LOCALES.length} locales)`,
  );
}

if (process.argv[1]?.endsWith('build-lab-science-links.ts')) main();
