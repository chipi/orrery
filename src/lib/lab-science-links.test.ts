import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { REGISTRY } from '$lib/physics/registry';
import { GOALS } from '$lib/physics/registry/goals';
import {
  LAB_LINKS_PATH,
  LAB_TITLE_LOCALES,
  buildLabTitles,
  labTitlesPath,
  buildLabLinks,
  serializeLabLinks,
  type LabLinks,
} from '../../scripts/build-lab-science-links';

// Science <-> Lab links: FormulaDef.citationKey / alsoScience is the source of truth, and
// static/data/science/_lab-links.json (read by /science/[tab]/[section]) is generated from it.
const onDisk = JSON.parse(readFileSync(LAB_LINKS_PATH, 'utf8')) as LabLinks;

const keysOf = (def: { citationKey?: string; alsoScience?: string[] }) => [
  ...(def.citationKey ? [def.citationKey] : []),
  ...(def.alsoScience ?? []),
];

describe('lab-links.json', () => {
  it('equals a fresh regeneration (run: npm run build-lab-science-links)', () => {
    expect(readFileSync(LAB_LINKS_PATH, 'utf8')).toBe(serializeLabLinks(buildLabLinks()));
  });

  it('lists every citationKey / alsoScience pair under its section', () => {
    for (const def of REGISTRY.values()) {
      for (const key of keysOf(def)) {
        expect(
          onDisk[key]?.cards.some((c) => c.id === def.id),
          `${def.id} -> ${key}`,
        ).toBe(true);
      }
    }
  });

  it('gives every listed card its forward link, with its own title key', () => {
    for (const [key, entry] of Object.entries(onDisk)) {
      for (const card of entry.cards) {
        const def = REGISTRY.get(card.id);
        expect(def, `${key}: unknown card ${card.id}`).toBeDefined();
        expect(keysOf(def!), `${card.id} does not point at ${key}`).toContain(key);
        expect(card.titleKey).toBe(def!.titleKey);
      }
    }
  });

  it('only targets sections that exist', () => {
    for (const key of Object.keys(onDisk)) {
      expect(existsSync(`static/data/science/${key}.json`), key).toBe(true);
    }
  });

  it("lists every goal's own alsoScience under its section, at a section that exists", () => {
    for (const goal of GOALS.values())
      for (const key of goal.alsoScience ?? []) {
        expect(existsSync(`static/data/science/${key}.json`), key).toBe(true);
        expect(onDisk[key]?.goals.map((g) => g.id) ?? [], `${goal.id} → ${key}`).toContain(goal.id);
      }
  });

  it('keeps alsoScience free of duplicates and of the card citationKey', () => {
    for (const def of REGISTRY.values()) {
      const keys = keysOf(def);
      expect(new Set(keys).size, `${def.id} repeats a section`).toBe(keys.length);
    }
  });

  it('derives goals from the cards they contain', () => {
    for (const [key, entry] of Object.entries(onDisk)) {
      const cardIds = new Set(entry.cards.map((c) => c.id));
      const expected = [...GOALS.values()]
        .filter(
          (g) =>
            g.path.some((s) => cardIds.has(s.formulaId)) || (g.alsoScience ?? []).includes(key),
        )
        .map((g) => g.id);
      expect(
        entry.goals.map((g) => g.id),
        key,
      ).toEqual(expected);
      for (const g of entry.goals) expect(g.titleKey).toBe(GOALS.get(g.id)!.titleKey);
    }
  });
});

describe('_lab-titles.<locale>.json', () => {
  it('equals a fresh regeneration in every locale, and names every linked card and goal', () => {
    const links = buildLabLinks();
    for (const locale of LAB_TITLE_LOCALES) {
      const onDiskTitles = JSON.parse(readFileSync(labTitlesPath(locale), 'utf8')) as Record<
        string,
        string
      >;
      expect(onDiskTitles, locale).toEqual(buildLabTitles(links, locale));
      for (const entry of Object.values(links))
        for (const ref of [...entry.cards, ...entry.goals])
          expect(onDiskTitles[ref.titleKey], `${locale} ${ref.titleKey}`).not.toBe(ref.titleKey);
    }
  });
});
