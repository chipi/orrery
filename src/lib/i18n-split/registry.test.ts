import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouteMapGoneError, _loadRouteMapForTests as loadRouteMap } from './registry';

afterEach(() => vi.unstubAllGlobals());

describe('the i18n route map fetch', () => {
  // ORRERY-PROD-97 / 9U: the old build's map is gone after a deploy.
  it('a 404 is the build being gone, not a load failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 404 })),
    );
    await expect(loadRouteMap('fr')).rejects.toBeInstanceOf(RouteMapGoneError);
  });

  it('another status keeps its code in the message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 403 })),
    );
    await expect(loadRouteMap('de')).rejects.toThrow('i18n route map: HTTP 403');
  });

  // ORRERY-PROD-KV: a fetch the browser gave up on names the route map, so it groups as one issue.
  it('a network failure says it was the route map', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    await expect(loadRouteMap('ja')).rejects.toThrow('i18n route map: Failed to fetch');
  });

  it('a failed map is fetched again next time', async () => {
    const f = vi.fn(async () => new Response('', { status: 403 }));
    vi.stubGlobal('fetch', f);
    await expect(loadRouteMap('ko')).rejects.toThrow();
    await expect(loadRouteMap('ko')).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(2);
  });
});
