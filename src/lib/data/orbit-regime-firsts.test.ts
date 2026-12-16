import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

// The real files: base data from static/data, the locale overlays from i18n-src (the served
// bundles are built from it).
vi.mock('./core', () => ({
  get: vi.fn(async (path: string) => {
    const file = path.startsWith('i18n/') ? `i18n-src/${path.slice(5)}` : `static/data/${path}`;
    return JSON.parse(readFileSync(file, 'utf8'));
  }),
}));

import {
  getOrbitRegimes,
  getOrbitRegimesExplore,
  getOrbitRegimesMars,
  getOrbitRegimesMoon,
} from './bodies';

// The rows the ruler lists on each route (moved from orbit-ruler.spec.ts, plan C4).
const ROUTES = [
  [getOrbitRegimes, ['LEO', 'MEO', 'GEO', 'HEO', 'MOON', 'L2']],
  [getOrbitRegimesMoon, ['LLO', 'HLO', 'NRHO', 'L2']],
  [getOrbitRegimesMars, ['LMO', 'HMO', 'DMO']],
  [
    getOrbitRegimesExplore,
    ['SUN', 'TERRESTRIAL', 'BELT', 'GIANTS', 'KUIPER', 'SCATTERED', 'HELIOPAUSE', 'OORT'],
  ],
] as const;

const COUNTRY_TAIL = /USA|USSR|UdSSR|США|СССР|China|Китай|Netherlands|Niederlande|Нидерланды|ESA/;

describe('the regime panels’ founding missions', () => {
  for (const locale of ['en-US', 'de', 'ru']) {
    it(`${locale}: none ends in a country tag; 23 of 38 are mission links`, async () => {
      let links = 0;
      let rows = 0;
      const tails: string[] = [];
      for (const [load, ids] of ROUTES) {
        const regimes = await load(locale);
        for (const id of ids) {
          const r = regimes.find((x) => x.id === id);
          expect(r, `${locale} ${id}`).toBeDefined();
          for (const f of r!.firsts ?? []) {
            rows++;
            if (f.mission_id) links++;
            const m = f.label.match(/[(（]([^()（）]*)[)）]\s*$/);
            if (m && COUNTRY_TAIL.test(m[1])) tails.push(`${id}: ${f.label}`);
          }
        }
      }
      expect(tails).toEqual([]);
      expect(rows).toBe(38);
      expect(links).toBe(23);
    });
  }
});
