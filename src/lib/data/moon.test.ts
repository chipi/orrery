import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

// The test setup registers every decade; these tests load fresh module instances, with none.
let ensureMoon: typeof import('./moon').ensureMoon;
let moonState: typeof import('$lib/physics/ephemeris/moon-horizons').moonState;
beforeEach(async () => {
  vi.resetModules();
  ({ ensureMoon } = await import('./moon'));
  ({ moonState } = await import('$lib/physics/ephemeris/moon-horizons'));
});
afterEach(() => vi.unstubAllGlobals());

function serveFromDisk() {
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const file = /ephemeris\/(moon-\d{4}\.json)$/.exec(url)?.[1];
      asked.push(file ?? url);
      if (!file) return new Response('', { status: 404 });
      return new Response(readFileSync(`static/data/ephemeris/${file}`, 'utf8'), { status: 200 });
    }),
  );
  return asked;
}

describe('ensureMoon (RFC-046)', () => {
  it('loads the decades a range needs, once each, then the Moon is there', async () => {
    const asked = serveFromDisk();
    const jd1969 = 2_440_423.5; // 1969-07-16
    expect(moonState(jd1969)).toBeNull();
    await ensureMoon(jd1969, jd1969 + 8);
    await ensureMoon(jd1969 + 1);
    expect(asked).toEqual(['moon-1960.json']);
    expect(moonState(jd1969)).not.toBeNull();
  });

  it('spans decades, and asks for nothing outside 1900–2100', async () => {
    const asked = serveFromDisk();
    // 1998-12-31 … 2010-02-15 (a segment belongs to the decade its start falls in)
    await ensureMoon(2_451_179.5, 2_455_242.5);
    expect(asked.sort()).toEqual(['moon-1990.json', 'moon-2000.json', 'moon-2010.json']);
    await ensureMoon(2_400_000.5);
    expect(asked).toHaveLength(3);
  });
});
