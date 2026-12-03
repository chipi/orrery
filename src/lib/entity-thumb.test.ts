import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  THUMB_NEUTRAL_RING,
  beltMemberThumb,
  isTealOrCyan,
  resolveSiteThumb,
  resolveThumb,
  ringColor,
  solarRowThumb,
  thumbOfSite,
  thumbOf,
  thumbOfRef,
  type EntityThumbManifest,
} from './entity-thumb';

const rj = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T;
const manifest = rj<EntityThumbManifest>('static/data/entity-thumbs.json');

const fake: EntityThumbManifest = {
  surfaces: {
    fleet: { dir: 'fleet-galleries', slots: { lro: '03', dawn: '01' }, none: ['nope'] },
    sun: { dir: 'sun', flat: true, slots: { sun: '01' }, none: [] },
    planets: { dir: 'planets', slots: { mars: '05' }, none: [] },
    satellites: { dir: 'satellites', slots: { io: '01' }, none: [] },
    'small-bodies': { dir: 'small-bodies', slots: { ceres: '01', halley: '02' }, none: [] },
    belts: { dir: 'belts', slots: { asteroid: '01' }, none: [] },
  },
  sites: {
    moon: { slots: { apollo15: 'missions/apollo15/02' }, none: ['luna9'] },
  },
};

describe('resolveSiteThumb', () => {
  it('builds the path of the folder the site panel resolves to, not of the site id', () => {
    expect(resolveSiteThumb(fake, 'moon', 'apollo15')).toBe(
      '/credit-thumbs/images/missions/apollo15/02.1x1.webp',
    );
  });

  it('is null for a site in none, an unknown id and an unknown body', () => {
    expect(resolveSiteThumb(fake, 'moon', 'luna9')).toBeNull();
    expect(resolveSiteThumb(fake, 'moon', 'zzz')).toBeNull();
    expect(resolveSiteThumb(fake, 'mars', 'apollo15')).toBeNull();
  });
});

describe('solarRowThumb', () => {
  it('picks the surface by row kind: sun, planet, moon, belt, small bodies', () => {
    expect(solarRowThumb({ id: 'sun', kind: 'sun' }, fake)).toBe(
      '/credit-thumbs/images/sun/01.1x1.webp',
    );
    expect(solarRowThumb({ id: 'mars', kind: 'planet' }, fake)).toContain('/planets/mars/05.');
    expect(solarRowThumb({ id: 'io', kind: 'moon' }, fake)).toContain('/satellites/io/01.');
    expect(solarRowThumb({ id: 'asteroid', kind: 'belt' }, fake)).toContain('/belts/asteroid/01.');
    for (const kind of ['dwarf', 'asteroid', 'comet', 'kbo', 'interstellar'])
      expect(solarRowThumb({ id: 'ceres', kind }, fake)).toContain('/small-bodies/ceres/01.');
  });

  it('is null for a body with no thumb, an unknown id and an unknown kind', () => {
    expect(solarRowThumb({ id: 'psyche', kind: 'asteroid' }, fake)).toBeNull();
    expect(solarRowThumb({ id: 'mars', kind: 'moon' }, fake)).toBeNull();
    expect(solarRowThumb({ id: 'mars', kind: 'star' }, fake)).toBeNull();
  });
});

describe('resolveThumb', () => {
  it('builds the 192 px WebP path of the blessed slot', () => {
    expect(resolveThumb(fake, 'fleet', 'lro')).toBe(
      '/credit-thumbs/images/fleet-galleries/lro/03.1x1.webp',
    );
    expect(resolveThumb(fake, 'fleet', 'dawn')).toBe(
      '/credit-thumbs/images/fleet-galleries/dawn/01.1x1.webp',
    );
  });

  it('has no id folder for a flat surface (the Sun)', () => {
    expect(resolveThumb(fake, 'sun', 'sun')).toBe('/credit-thumbs/images/sun/01.1x1.webp');
  });

  it('is null for an entity without a thumb, an unknown id and an unknown surface', () => {
    expect(resolveThumb(fake, 'fleet', 'nope')).toBeNull();
    expect(resolveThumb(fake, 'fleet', 'unknown')).toBeNull();
    expect(resolveThumb(fake, 'missions', 'lro')).toBeNull();
  });
});

describe('thumbOf / thumbOfRef on the real manifest', () => {
  it('honours the hero override: LRO, Hope and Earth are not on slot 01', () => {
    expect(thumbOf('fleet', 'lro')).toBe('/credit-thumbs/images/fleet-galleries/lro/03.1x1.webp');
    expect(thumbOf('fleet', 'hope')).toContain('/hope/03.');
    expect(thumbOf('planets', 'earth')).toContain('/earth/04.');
  });

  it('a moon whose blessed slot had no 1x1 has a thumb now', () => {
    expect(thumbOf('satellites', 'io')).toBe('/credit-thumbs/images/satellites/io/01.1x1.webp');
  });

  it('thumbOfRef reads a <surface>/<id> reference and tolerates junk', () => {
    expect(thumbOfRef('fleet/lro')).toBe(thumbOf('fleet', 'lro'));
    expect(thumbOfRef('sun/sun')).toBe('/credit-thumbs/images/sun/01.1x1.webp');
    expect(thumbOfRef(undefined)).toBeNull();
    expect(thumbOfRef('')).toBeNull();
    expect(thumbOfRef('lro')).toBeNull();
    expect(thumbOfRef('fleet/not-an-entity')).toBeNull();
  });

  it('every thumb is on disk and is the slot of the hero override, else 01', () => {
    for (const [key, s] of Object.entries(manifest.surfaces)) {
      const file = `static/data/${key}-hero-overrides.json`;
      const overrides = existsSync(file)
        ? rj<{ overrides: Record<string, { slot: string }> }>(file)
        : null;
      for (const [id, slot] of Object.entries(s.slots)) {
        const path = resolveThumb(manifest, key, id) as string;
        expect(existsSync(join('static', path)), `${key}/${id}: ${path}`).toBe(true);
        expect(slot, `${key}/${id}`).toBe(overrides?.overrides[id]?.slot.slice(0, 2) ?? '01');
      }
    }
  });

  it('every gallery entity has a thumb: nothing is listed as without one', () => {
    for (const [key, s] of Object.entries(manifest.surfaces)) expect(s.none, key).toEqual([]);
  });
});

describe('the solar-system INDEX rows on the real manifest (T2)', () => {
  const planets = rj<{ planets: { name: string }[] }>('static/data/planets.json').planets;
  const small = rj<{ bodies: { id: string; type: string }[] }>(
    'static/data/small-bodies.json',
  ).bodies;
  const sats = rj<{ satellites: { id: string }[] }>('static/data/satellites.json').satellites;
  const belts = rj<{ belts: { id: string }[] }>('static/data/belts.json').belts;
  const NO_IMAGE = [
    'psyche',
    'arrokoth',
    'didymos',
    'dimorphos',
    'donaldjohanson',
    'eurybates',
    'polymele',
    'leucus',
    'orus',
    'patroclus',
    'menoetius',
  ];

  it('the Sun, every planet, every moon and both belts have a thumb', () => {
    expect(solarRowThumb({ id: 'sun', kind: 'sun' })).toBe('/credit-thumbs/images/sun/01.1x1.webp');
    for (const p of planets)
      expect(solarRowThumb({ id: p.name.toLowerCase(), kind: 'planet' }), p.name).not.toBeNull();
    for (const s of sats) expect(solarRowThumb({ id: s.id, kind: 'moon' }), s.id).not.toBeNull();
    for (const b of belts) expect(solarRowThumb({ id: b.id, kind: 'belt' }), b.id).not.toBeNull();
  });

  it('a small body has a thumb unless it has no image at all (the 11 that keep the dot)', () => {
    const planetIds = new Set(planets.map((p) => p.name.toLowerCase()));
    for (const b of small.filter((x) => !planetIds.has(x.id)))
      expect(solarRowThumb({ id: b.id, kind: b.type }) === null, b.id).toBe(
        NO_IMAGE.includes(b.id),
      );
  });

  it('a moon thumb is on its blessed slot (Io: 01; the crop was generated in T1)', () => {
    expect(solarRowThumb({ id: 'io', kind: 'moon' })).toBe(
      '/credit-thumbs/images/satellites/io/01.1x1.webp',
    );
  });
});

describe('the Worlds INDEX sites on the real manifest (T2)', () => {
  const ids = (file: string): string[] =>
    rj<{ id: string }[]>(`static/data/${file}`).map((s) => s.id);

  it('every moon, mars and venus site and every earth object has a thumb on disk', () => {
    const cases: [string, string[]][] = [
      ['moon', ids('moon-sites.json')],
      ['mars', ids('mars-sites.json')],
      ['venus', ids('venus-sites.json')],
      ['earth-objects', ids('earth-objects.json')],
    ];
    for (const [body, list] of cases)
      for (const id of list) {
        const path = thumbOfSite(body, id);
        expect(path, `${body}/${id}`).not.toBeNull();
        expect(existsSync(join('static', path as string)), `${body}/${id}: ${path}`).toBe(true);
      }
  });

  it('a site whose panel shows its mission shows the mission photo, on the mission blessed slot', () => {
    // Apollo 16 is blessed on slot 06 in missions-hero-overrides.json
    expect(thumbOfSite('moon', 'apollo16')).toContain('missions/apollo16/06.1x1.webp');
  });

  it('every launch pad is a fleet launch-site entry with a thumb', () => {
    const dir = 'static/data/fleet/launch-site';
    const pads = readdirSync(dir).map((f) => f.replace(/\.json$/, ''));
    expect(pads.length).toBe(44);
    for (const id of pads) expect(thumbOf('fleet', id), id).not.toBeNull();
  });
});

describe('the station, belt, fleet, program and museum lists on the real manifest (T3a, T4)', () => {
  const ids = (f: string) => rj<{ id: string }[]>(`static/data/${f}`).map((x) => x.id);

  it('every ISS and Tiangong module and visitor has a thumb on disk except Poisk (no image)', () => {
    const cases: [string, string[]][] = [
      ['iss-modules', [...ids('iss-modules.json'), ...ids('iss-visitors.json')]],
      ['tiangong-modules', [...ids('tiangong-modules.json'), ...ids('tiangong-visitors.json')]],
    ];
    let without: string[] = [];
    for (const [surface, list] of cases)
      for (const id of list) {
        const path = thumbOf(surface, id);
        if (!path) without = [...without, id];
        else expect(existsSync(join('static', path)), `${surface}/${id}`).toBe(true);
      }
    expect(without).toEqual(['poisk']);
  });

  it('a belt member row takes the thumb of its first word: Ceres, Vesta and Pluto yes; Pallas, Hygiea, Quaoar no', () => {
    expect(beltMemberThumb('Ceres — dwarf planet, ≈ 940 km diameter')).toContain('/ceres/');
    expect(beltMemberThumb('Vesta — second-most massive')).toContain('/vesta/');
    expect(beltMemberThumb('Pluto — dwarf planet')).toContain('/small-bodies/pluto/');
    for (const w of ['Pallas — ≈ 510 km', 'Hygiea — ≈ 430 km', 'Quaoar — 1,100 km'])
      expect(beltMemberThumb(w), w).toBeNull();
    expect(beltMemberThumb('')).toBeNull();
  });

  it('belt members: 6 of the 9 the belts list have a thumb', () => {
    const belts = rj<{ belts: { largest_members: string[] }[] }>('static/data/belts.json').belts;
    const all = belts.flatMap((b) => b.largest_members);
    expect(all.length).toBe(9);
    expect(all.filter((mem) => beltMemberThumb(mem)).length).toBe(6);
  });

  it('every mission a fleet entry links has a thumb on disk (the fleet panel MISSIONS tab and /fleet/<id>)', () => {
    const dir = 'static/data/fleet';
    let rows = 0;
    for (const cat of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()))
      for (const f of readdirSync(join(dir, cat.name))) {
        const e = rj<{ id: string; linked_missions?: string[] }>(join(dir, cat.name, f));
        for (const mid of e.linked_missions ?? []) {
          rows++;
          const path = thumbOf('missions', mid);
          expect(path, `${e.id} -> ${mid}`).not.toBeNull();
          expect(existsSync(join('static', path as string)), `${e.id} -> ${mid}`).toBe(true);
        }
      }
    expect(rows).toBe(465); // +5: the five ESA payload fleet entries link their own mission (lisa-pathfinder, ixv, aeolus, sentinel-1c, biomass; 2026-12-03); +3: spectrum links spectrum-flight-2, andoya links spectrum-flight-1 and spectrum-flight-2 (2026-12-03); +11: vega links lisa-pathfinder, ixv and aeolus, vega-c sentinel-1c and biomass, spectrum spectrum-flight-1, kourou-zlv all five Vega payloads (2026-12-03); +3: proton-k, salyut-7 and baikonur-200 link salyut-7, +4: soyuz-t, soyuz-u, baikonur-1-5 and salyut-7 link soyuz-t-13 (2026-12-01); +2: energia and buran link buran-1k1, +1: baikonur-110 links it (2026-11-29); +3: saturn-v, skylab and lc-39a link skylab-1 (2026-12-01); +3: soyuz-u, soyuz-7k-ok and baikonur-1-5 link soyuz-19 (2026-12-01)
  });

  it('every fleet entry has a thumb (hardware lists link only fleet ids)', () => {
    for (const id of ids('fleet/index.json')) expect(thumbOf('fleet', id), id).not.toBeNull();
  });

  it('86 of the 88 museum holdings are fleet entries with a thumb; the 2 science pages keep the dot', () => {
    const holds = rj<{ holds: { ref: string }[] }[]>('static/data/museums.json').flatMap(
      (mu) => mu.holds,
    );
    expect(holds.length).toBe(88);
    const pages = holds.filter((h) => h.ref.startsWith('/'));
    expect(pages.length).toBe(2);
    for (const h of holds.filter((x) => !x.ref.startsWith('/')))
      expect(thumbOf('fleet', h.ref), h.ref).not.toBeNull();
  });
});

describe('ringColor', () => {
  it('keeps an identity colour', () => {
    for (const c of ['#3b82f6', '#ef4444', '#1d4ed8', '#00732F', '#f97316', '#889fe7']) {
      expect(ringColor(c), c).toBe(c);
    }
  });

  it('is the neutral when the row has no identity colour', () => {
    expect(ringColor(null)).toBe(THUMB_NEUTRAL_RING);
    expect(ringColor(undefined)).toBe(THUMB_NEUTRAL_RING);
    expect(ringColor('')).toBe(THUMB_NEUTRAL_RING);
  });

  it('is the neutral for a teal or cyan identity colour (UXD-001)', () => {
    // #4ecdc4 the old accent and Voyager 2's path, #7de8e8 Uranus, #00A6A6 New Zealand
    for (const c of ['#4ecdc4', '#7de8e8', '#00A6A6', '#0ff', '#4ECDC4']) {
      expect(ringColor(c), c).toBe(THUMB_NEUTRAL_RING);
    }
  });

  it('does not take a non-hex colour for teal', () => {
    expect(isTealOrCyan('rgba(255,255,255,0.5)')).toBe(false);
    expect(isTealOrCyan('#888')).toBe(false);
    expect(isTealOrCyan('#ffffff')).toBe(false);
    expect(isTealOrCyan('#ff0000')).toBe(false);
  });
});
