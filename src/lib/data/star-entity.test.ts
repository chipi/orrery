import { existsSync, readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';

// The real static/data files and i18n-src overlays, without the bundle/fetch machinery of ./core.
vi.mock('./core', () => ({
  get: vi.fn(async (path: string) => {
    const file = path.startsWith('i18n/') ? `i18n-src/${path.slice(5)}` : `static/data/${path}`;
    if (!existsSync(file)) throw new Error(`404 ${path}`);
    return JSON.parse(readFileSync(file, 'utf8'));
  }),
}));

import { getStarEntity } from './star-entity';

describe('getStarEntity', () => {
  it('merges a named star’s catalogue record with its overlay text', async () => {
    const sirius = await getStarEntity('sirius', 'en-US');
    expect(sirius).toMatchObject({
      id: 'sirius',
      name: 'Sirius',
      named: true,
      hip: 32349,
      con: 'CMa',
      mag: -1.44,
      planets: [],
    });
    // The IN THE SKY finder direction (plan D1): the star's HYG position; host-only stars have none.
    expect(sirius?.skyXyz).toHaveLength(3);
    expect(Math.hypot(...sirius!.skyXyz!)).toBeGreaterThan(0);
    expect(sirius?.fact).toContain('brightest star');
    expect(sirius?.bio).toBeTruthy();
    expect(sirius?.cultural).toBeTruthy();
    expect(sirius?.links.length).toBeGreaterThan(0);
  });

  it('takes the locale overlay (its localized name too) and falls back to en-US when a locale has none', async () => {
    const ru = await getStarEntity('sirius', 'ru');
    const en = await getStarEntity('sirius', 'en-US');
    expect(ru?.fact).toBeTruthy();
    expect(ru?.fact).not.toBe(en?.fact);
    const xx = await getStarEntity('sirius', 'xx');
    expect(xx?.fact).toBe(en?.fact);
    expect(xx?.name).toBe('Sirius');
  });

  it('adds the exoplanet system of a named host, each planet with its overlay text', async () => {
    const prox = await getStarEntity('proxima-centauri', 'en-US');
    expect(prox?.named).toBe(true);
    expect(prox?.planets.map((p) => p.id).sort()).toEqual(['proxima-cen-b', 'proxima-cen-d']);
    for (const p of prox?.planets ?? []) {
      expect(p.fact).toBeTruthy();
      expect(p.period_days).toBeGreaterThan(0);
    }
    expect(prox?.fact).toBeTruthy();
  });

  it('builds a host-only star from the system record: no magnitudes, not a named star', async () => {
    const t1 = await getStarEntity('trappist-1', 'en-US');
    expect(t1).toMatchObject({ name: 'TRAPPIST-1', named: false, spect: 'M8.0 V', con: null });
    expect(t1?.mag).toBeUndefined();
    expect(t1?.skyXyz).toBeNull();
    expect(t1?.fact).toBeUndefined();
    expect(t1?.planets).toHaveLength(7);
    expect(t1?.planets.every((p) => p.fact && p.bio)).toBe(true);
  });

  it('still returns kepler-16, whose one planet has no overlay, with the planet’s culture door', async () => {
    const k = await getStarEntity('kepler-16', 'en-US');
    expect(k?.planets).toHaveLength(1);
    expect(k?.planets[0]).toMatchObject({ id: 'kepler-16-b', fact: undefined, bio: undefined });
    expect(k?.planets[0].cultureDoors.map((d) => d.work)).toEqual(['Tatooine (Star Wars)']);
    expect(k?.planets[0].cultureDoors[0].blurb).toBeTruthy();
  });

  it('carries the culture doors attached to the star', async () => {
    const vega = await getStarEntity('vega', 'en-US');
    expect(vega?.cultureDoors.map((d) => d.id).sort()).toEqual(['vega-contact', 'vega-oumuamua']);
  });

  it('sources a named star’s values to HYG and its SIMBAD page', async () => {
    const sirius = await getStarEntity('sirius', 'en-US');
    expect(Object.keys(sirius!.catalogue).sort()).toEqual(['absmag', 'bv', 'dist_pc', 'mag']);
    expect(sirius!.catalogue.dist_pc).toMatchObject({
      value: 2.637,
      source: expect.stringContaining('HYG Database v4.1'),
      record_url: 'https://simbad.cds.unistra.fr/simbad/sim-id?Ident=HIP%2032349',
    });
    expect(sirius!.records.simbad).toBe(sirius!.catalogue.mag!.record_url);
    expect(sirius!.records.exoplanet_archive).toBeUndefined();
  });

  it('sources a host star to the Exoplanet Archive and gives each planet its Archive page', async () => {
    const t1 = await getStarEntity('trappist-1', 'en-US');
    expect(t1!.catalogue.dist_pc).toMatchObject({
      source: 'NASA Exoplanet Archive',
      record_url: 'https://exoplanetarchive.ipac.caltech.edu/overview/TRAPPIST-1',
    });
    expect(t1!.records.exoplanet_archive).toBe('https://exoplanetarchive.ipac.caltech.edu/overview/TRAPPIST-1');
    expect(t1!.planets.every((p) => p.record_url?.startsWith('https://exoplanetarchive.ipac.caltech.edu/overview/'))).toBe(true);
    const prox = await getStarEntity('proxima-centauri', 'en-US');
    expect(prox!.records.simbad).toContain('HIP%2070890');
    expect(prox!.records.exoplanet_archive).toContain('Proxima%20Cen');
  });

  it('gives a named star its panel photo as the page hero, with the panel’s reviewed crop, alt and credit', async () => {
    const sirius = await getStarEntity('sirius', 'en-US');
    expect(sirius?.hero).toMatchObject({
      src: '/images/stars/sirius/01.webp',
      full: '/images/stars/sirius/01.webp',
      position: '50% 35%',
      // The author line Commons gives (rights pass P2, 2026-12-26).
      credit:
        'NASA, H.E. Bond and E. Nelan (Space Telescope Science Institute, Baltimore, Md.); M. Barstow and M. Burleigh (University of Leicester, U.K.); and J.B. Holberg (University of Arizona)',
    });
    expect(sirius?.hero?.alt).toBeTruthy();
    expect(sirius?.hero?.fullWidth).toBeUndefined();
    const rigel = await getStarEntity('rigel', 'en-US');
    expect(rigel?.hero).toMatchObject({ src: '/images/stars/rigel/01.webp', credit: 'Haktarfone' });
    expect(rigel?.hero?.position).toBeUndefined();
  });

  it('gives the seven approved stars a hero and Vega, Altair and Barnard’s Star none', async () => {
    for (const id of [
      'sirius',
      'rigil-kentaurus',
      'rigel',
      'betelgeuse',
      'antares',
      'fomalhaut',
      'proxima-centauri',
    ])
      expect((await getStarEntity(id, 'en-US'))?.hero?.src, id).toBe(`/images/stars/${id}/01.webp`);
    for (const id of ['vega', 'altair', 'barnards-star'])
      expect((await getStarEntity(id, 'en-US'))?.hero, id).toBeNull();
    expect((await getStarEntity('trappist-1', 'en-US'))?.hero).toBeNull();
  });

  it('is keyed by star id only: a planet, moon, black hole or unknown id is null', async () => {
    for (const id of ['mars', 'europa', 'gargantua', 'proxima-cen-b', 'nope'])
      expect(await getStarEntity(id, 'en-US')).toBeNull();
  });
});
