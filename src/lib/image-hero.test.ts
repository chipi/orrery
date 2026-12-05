// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));
vi.mock('$app/paths', () => ({ base: '' }));

import {
  pickHero,
  loadHeroOverrides,
  applyHeroOverride,
  heroPositionFor,
  loadHeroPositionFor,
  _resetHeroOverrideCache,
  type HeroOverrideFile,
} from './image-hero';

beforeEach(() => {
  _resetHeroOverrideCache();
  vi.restoreAllMocks();
});

describe('pickHero — default path', () => {
  it('returns the universal <surface>/<id>/01.webp path when no override loaded', () => {
    expect(pickHero('missions', 'curiosity')).toBe('/images/missions/curiosity/01.webp');
    expect(pickHero('fleet', 'falcon9-block5')).toBe(
      '/images/fleet-galleries/falcon9-block5/01.webp',
    );
    expect(pickHero('moon-sites', 'apollo11')).toBe('/images/moon-sites/apollo11/01.webp');
    expect(pickHero('mars-sites', 'jezero')).toBe('/images/mars-sites/jezero/01.webp');
    expect(pickHero('earth-objects', 'iss')).toBe('/images/earth-objects/iss/01.webp');
  });

  it('maps the fleet surface to fleet-galleries dir', () => {
    // The one path-convention divergence — fleet uses fleet-galleries/<id>/
    // not fleet/<id>/. Sanity-pin so a future rename catches the divergence.
    expect(pickHero('fleet', 'atv')).toBe('/images/fleet-galleries/atv/01.webp');
  });
});

describe('loadHeroOverrides — fetch behaviour', () => {
  it('returns null when the file is missing (404)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 404 }))) as unknown as typeof fetch,
    );
    const r = await loadHeroOverrides('missions');
    expect(r).toBeNull();
  });

  it('returns null when the fetch throws (network failure / JSON parse)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('network down'))) as unknown as typeof fetch,
    );
    const r = await loadHeroOverrides('missions');
    expect(r).toBeNull();
  });

  it('caches the result so a second call does not refetch', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            version: '1.0',
            overrides: { dawn: { slot: '02.jpg', reason: 'render' } },
          }),
          { status: 200 },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    await loadHeroOverrides('missions');
    await loadHeroOverrides('missions');
    await loadHeroOverrides('missions');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent in-flight calls to a single fetch', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ version: '1.0', overrides: {} }), { status: 200 }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    const [a, b, c] = await Promise.all([
      loadHeroOverrides('fleet'),
      loadHeroOverrides('fleet'),
      loadHeroOverrides('fleet'),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(b).toBe(c);
  });
});

describe('pickHero — override resolution', () => {
  it('returns the override-blessed slot when the override is in cache', async () => {
    const file: HeroOverrideFile = {
      version: '1.0',
      overrides: {
        perseverance: {
          slot: '04.jpg',
          reason: '01.jpg is mis-sourced — Curiosity photo. 04.jpg is real Perseverance.',
        },
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides('missions');
    expect(pickHero('missions', 'perseverance')).toBe('/images/missions/perseverance/04.webp');
  });

  it('still falls back to 01.webp for ids NOT in the override file', async () => {
    const file: HeroOverrideFile = {
      version: '1.0',
      overrides: { dawn: { slot: '03.jpg' } },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides('missions');
    expect(pickHero('missions', 'dawn')).toBe('/images/missions/dawn/03.webp');
    expect(pickHero('missions', 'curiosity')).toBe('/images/missions/curiosity/01.webp');
  });

  it('per-surface overrides do not bleed across surfaces', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('missions-hero-overrides')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ version: '1.0', overrides: { dawn: { slot: '03.jpg' } } }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    await loadHeroOverrides('missions');
    await loadHeroOverrides('fleet');
    // Mission override applied.
    expect(pickHero('missions', 'dawn')).toBe('/images/missions/dawn/03.webp');
    // Fleet has no override file → default everywhere.
    expect(pickHero('fleet', 'dawn')).toBe('/images/fleet-galleries/dawn/01.webp');
  });
});

describe('applyHeroOverride — gallery reordering', () => {
  it('moves the override-blessed slot to the front when overrides are loaded', async () => {
    const file: HeroOverrideFile = {
      version: '1.0',
      overrides: { apollo15: { slot: '04.jpg' } },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides('moon-sites');
    const gallery = [
      '/images/moon-sites/apollo15/01.webp',
      '/images/moon-sites/apollo15/02.webp',
      '/images/moon-sites/apollo15/03.webp',
      '/images/moon-sites/apollo15/04.webp',
      '/images/moon-sites/apollo15/05.webp',
    ];
    const out = applyHeroOverride('moon-sites', 'apollo15', gallery);
    expect(out[0]).toBe('/images/moon-sites/apollo15/04.webp');
    // 01..03 + 05 preserve relative order after the moved-to-front element
    expect(out.slice(1)).toEqual([
      '/images/moon-sites/apollo15/01.webp',
      '/images/moon-sites/apollo15/02.webp',
      '/images/moon-sites/apollo15/03.webp',
      '/images/moon-sites/apollo15/05.webp',
    ]);
  });

  it('returns the gallery unchanged when no override file is loaded', () => {
    const gallery = ['/images/missions/x/01.webp', '/images/missions/x/02.webp'];
    expect(applyHeroOverride('missions', 'x', gallery)).toEqual(gallery);
  });

  it('returns the gallery unchanged when the override id has no entry', async () => {
    const file: HeroOverrideFile = {
      version: '1.0',
      overrides: { 'somebody-else': { slot: '04.jpg' } },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides('missions');
    const gallery = ['/images/missions/x/01.webp', '/images/missions/x/02.webp'];
    expect(applyHeroOverride('missions', 'x', gallery)).toEqual(gallery);
  });

  it('returns the gallery unchanged when the override slot is not in the gallery', async () => {
    const file: HeroOverrideFile = {
      version: '1.0',
      overrides: { x: { slot: '99.jpg' } }, // not in any gallery
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides('missions');
    const gallery = ['/images/missions/x/01.webp', '/images/missions/x/02.webp'];
    expect(applyHeroOverride('missions', 'x', gallery)).toEqual(gallery);
  });

  it('is a no-op when the override slot is already first', async () => {
    const file: HeroOverrideFile = {
      version: '1.0',
      overrides: { x: { slot: '01.jpg' } },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides('missions');
    const gallery = ['/images/missions/x/01.webp', '/images/missions/x/02.webp'];
    expect(applyHeroOverride('missions', 'x', gallery)).toEqual(gallery);
  });

  it('handles empty galleries safely', () => {
    expect(applyHeroOverride('missions', 'x', [])).toEqual([]);
  });
});

describe('heroPositionFor — reviewed crop position', () => {
  const load = async (surface: 'fleet' | 'tiangong-modules', file: HeroOverrideFile) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(file), { status: 200 })),
      ) as unknown as typeof fetch,
    );
    await loadHeroOverrides(surface);
  };

  it('returns the position for the hero slot at any ladder rung', async () => {
    await load('fleet', {
      version: '1.0',
      overrides: { 'saturn-v': { slot: '04.jpg', position: '50% 20%' } },
    });
    expect(heroPositionFor('/images/fleet-galleries/saturn-v/04.webp')).toBe('50% 20%');
    expect(heroPositionFor('https://cdn.example/images/fleet-galleries/saturn-v/04-640.webp')).toBe(
      '50% 20%',
    );
  });

  it('is undefined for another slot, an entry without position, or an unloaded surface', async () => {
    await load('fleet', {
      version: '1.0',
      overrides: {
        'saturn-v': { slot: '04.jpg', position: '50% 20%' },
        atlas: { slot: '02.jpg' },
      },
    });
    expect(heroPositionFor('/images/fleet-galleries/saturn-v/01.webp')).toBeUndefined();
    expect(heroPositionFor('/images/fleet-galleries/atlas/02.webp')).toBeUndefined();
    expect(heroPositionFor('/images/missions/apollo11/01.webp')).toBeUndefined();
    expect(heroPositionFor(undefined)).toBeUndefined();
  });

  it('covers the surfaces added for station modules', async () => {
    await load('tiangong-modules', {
      version: '1.0',
      overrides: { tianhe: { slot: '01.jpg', position: '40% 30%' } },
    });
    expect(heroPositionFor('/images/tiangong-modules/tianhe/01-320.webp')).toBe('40% 30%');
  });
});

describe('loadHeroPositionFor — pages that show a hero without loading its surface', () => {
  it('loads the surface the URL names, then returns its crop', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            version: '1.0',
            overrides: { spherex: { slot: '01.jpg', position: '50% 95%' } },
          }),
          { status: 200 },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    expect(await loadHeroPositionFor('/images/missions/spherex/01-1280.webp')).toBe('50% 95%');
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('missions-hero-overrides');
  });

  it('is undefined for a URL outside the hero surfaces, with no fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);
    expect(await loadHeroPositionFor('/images/colophon/x/01.webp')).toBeUndefined();
    expect(await loadHeroPositionFor(undefined)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
