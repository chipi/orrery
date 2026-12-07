import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LY_PER_PC } from '$lib/universe/scale-readout';
import { CTX_ORDER } from './scale-shell-controller';
import {
  SCHEMATIC_EXTENT,
  SCHEMATIC_LEVEL_IDS,
  fmtExtent,
  NEIGHBORHOOD_CREDIT,
  isSchematicLevel,
  type ParsecUnit,
} from './scale-extent';

const PC: Record<ParsecUnit, number> = { kpc: 1e3, Mpc: 1e6, Gpc: 1e9 };
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const dataSources: {
  entries: {
    id: string;
    name: string;
    source_url: string;
    license_short: string;
    references?: { l: string; u: string }[];
  }[];
} = read('static/data/data-sources.json');

describe('SCHEMATIC_EXTENT', () => {
  it('covers exactly the six levels from the Milky Way outward, in ladder order', () => {
    const outer = CTX_ORDER.filter((id) => id !== 'solar-system' && id !== 'neighborhood');
    expect(SCHEMATIC_LEVEL_IDS).toEqual(outer);
    expect(isSchematicLevel('virgo')).toBe(true);
    expect(isSchematicLevel('neighborhood')).toBe(false);
    expect(isSchematicLevel('body-scene')).toBe(false);
  });

  it('grows with the level, and the two units of a size name the same distance to within 10%', () => {
    let last = 0;
    for (const id of SCHEMATIC_LEVEL_IDS) {
      const e = SCHEMATIC_EXTENT[id];
      expect(e.ly, id).toBeGreaterThan(last);
      last = e.ly;
      const ly = e.across.value * PC[e.across.unit] * LY_PER_PC;
      expect(
        Math.abs(ly / e.ly - 1),
        `${id}: ${e.across.value} ${e.across.unit} vs ${e.ly} ly`,
      ).toBeLessThan(0.1);
    }
  });

  it('credits every level with an entry the data-sources manifest documents, papers and links included', () => {
    const byId = new Map(dataSources.entries.map((d) => [d.id, d]));
    for (const id of SCHEMATIC_LEVEL_IDS) {
      const c = SCHEMATIC_EXTENT[id].credit;
      expect(c, id).toBeDefined();
      const entry = byId.get(c!.id);
      expect(entry, `${id}: ${c!.id}`).toBeDefined();
      expect(entry!.source_url, c!.id).toMatch(/^https:\/\//);
      expect(entry!.license_short, c!.id).toBeTruthy();
    }
    expect(byId.has(NEIGHBORHOOD_CREDIT.id)).toBe(true);
  });

  it('names the paper each level credits in the entry it points to', () => {
    const byId = new Map(dataSources.entries.map((d) => [d.id, d]));
    const text = (id: string) =>
      [byId.get(id)!.name, ...(byId.get(id)!.references ?? []).map((r) => r.l)].join(' | ');
    const surname = (n: string) => n.split(/\s|,/)[0];
    for (const id of SCHEMATIC_LEVEL_IDS) {
      const c = SCHEMATIC_EXTENT[id].credit!;
      expect(text(c.id), `${id}: ${c.name}`).toContain(surname(c.name));
    }
  });

  it('keeps each size to the source its comment cites: the Local Group is 2 x the 1.06 Mpc zero-velocity radius, Virgo is the 100 Mly of NASA and of Klypin (20 h^-1 Mpc at h = 0.7), Laniakea 160 Mpc = 522 Mly, the Cosmic Web 2 x 300 Mpc', () => {
    const lg = SCHEMATIC_EXTENT['local-group'];
    expect(lg.across).toEqual({ value: 2.1, unit: 'Mpc' });
    expect(Math.abs(lg.ly / (2 * 1.06e6 * LY_PER_PC) - 1)).toBeLessThan(0.02);
    const virgo = SCHEMATIC_EXTENT.virgo;
    expect(virgo.across).toEqual({ value: 30, unit: 'Mpc' });
    expect(virgo.ly).toBe(100_000_000);
    expect(Math.abs(virgo.ly / ((20 / 0.7) * 1e6 * LY_PER_PC) - 1)).toBeLessThan(0.1);
    const lan = SCHEMATIC_EXTENT.laniakea;
    expect(lan.across).toEqual({ value: 160, unit: 'Mpc' });
    expect(Math.abs(lan.ly / (160e6 * LY_PER_PC) - 1)).toBeLessThan(0.01);
    const web = SCHEMATIC_EXTENT['cosmic-web'];
    expect(web.across).toEqual({ value: 600, unit: 'Mpc' });
    expect(Math.abs(web.ly / (600e6 * LY_PER_PC) - 1)).toBeLessThan(0.01);
  });
});

describe('fmtExtent', () => {
  it('groups digits below a million and goes compact from there', () => {
    expect(fmtExtent(100_000, 'en-US')).toBe('100,000');
    expect(fmtExtent(10_000_000, 'en-US')).toBe('10M');
    expect(fmtExtent(1_960_000_000, 'en-US')).toBe('1.96B');
    expect(fmtExtent(160, 'en-US')).toBe('160');
  });

  it('uses the locale: myriad digits for ja, a space-grouped number for fr', () => {
    expect(fmtExtent(10_000_000, 'ja')).toBe('1000万');
    expect(fmtExtent(100_000, 'fr').replace(/\s/g, ' ')).toBe('100 000');
  });
});
