import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { elevationAt, lunarSkyAt } from './lunar-sky';

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

describe('lunar sky (W8 G3)', () => {
  // The sun angles at touchdown NASA SP-4029 lists (the low sun the landings were planned for:
  // long shadows to read the ground by). The model comes within about 0.5° of them.
  it.each([
    ['apollo11', '1969-07-20T20:17:40Z', 0.674, 23.473, 10.8],
    ['apollo15', '1971-07-30T22:16:29Z', 26.132, 3.634, 12.2],
    ['apollo17', '1972-12-11T19:54:58Z', 20.191, 30.772, 13.0],
  ])('%s lands under a low sun', (_id, utc, lat, lon, expected) => {
    const sky = lunarSkyAt(new Date(utc));
    expect(Math.abs(elevationAt(sky.sun, lat, lon) - expected)).toBeLessThan(0.75);
  });

  it('puts Earth high over the near side and below the far side’s horizon', () => {
    const a11 = lunarSkyAt(new Date('1969-07-20T20:17:40Z'));
    expect(elevationAt(a11.earth, 0.674, 23.473)).toBeGreaterThan(55);
    const ce4 = lunarSkyAt(new Date('2019-01-03T02:26:00Z'));
    expect(elevationAt(ce4.earth, -45.44, 177.6)).toBeLessThan(0);
  });

  it('turns Earth consistently: its axis makes 90° − dec with the Earth→Moon line', () => {
    const sky = lunarSkyAt(new Date('2025-03-02T08:34:00Z'));
    const earthToMoon = sky.earth.map((x) => -x);
    const angle = (Math.acos(dot(sky.earthPole, earthToMoon)) * 180) / Math.PI;
    expect(angle).toBeCloseTo(90 - sky.subMoon.latDeg, 0);
    expect(sky.earthDistanceKm).toBeGreaterThan(356_000);
    expect(sky.earthDistanceKm).toBeLessThan(407_000);
  });
});

describe('touchdown times in the descent profiles (W8 G3)', () => {
  const dir = resolve(__dirname, '../../../static/data');
  const timed = readdirSync(resolve(dir, 'descent-profiles'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(dir, 'descent-profiles', f), 'utf-8')))
    .filter((p) => p.touchdownUtc);
  const arrival = (id: string): string | undefined => {
    for (const d of readdirSync(resolve(dir, 'missions'), { withFileTypes: true })) {
      const f = resolve(dir, 'missions', d.name, `${id}.json`);
      if (d.isDirectory() && existsSync(f))
        return JSON.parse(readFileSync(f, 'utf-8')).arrival_date;
    }
  };

  it('are many, valid, sourced and within days after the arrival date', () => {
    expect(timed.length).toBeGreaterThanOrEqual(20);
    for (const p of timed) {
      const t = Date.parse(p.touchdownUtc);
      expect(Number.isFinite(t), p.missionId).toBe(true);
      expect(
        p.provenance.some((s: { l: string }) => s.l.startsWith('Touchdown time:')),
        p.missionId,
      ).toBe(true);
      const arr = arrival(p.missionId);
      // arrival_date is the arrival at the body (Apollo 16's is its lunar orbit insertion).
      const days = arr ? (t - Date.parse(arr)) / 86_400_000 : 0;
      expect(days, p.missionId).toBeGreaterThan(-1);
      expect(days, p.missionId).toBeLessThan(4);
    }
  });

  // Every Moon landing in daylight but the two Soviet sample returns that, at their sourced
  // times, land in the lunar night (and are lit by earthshine in the scene).
  it('put every Moon landing in daylight but Luna 16 and 24', () => {
    const dark = timed
      .filter((p) => p.body === 'moon')
      .map((p) => {
        const sky = lunarSkyAt(new Date(p.touchdownUtc));
        return [p.missionId, elevationAt(sky.sun, p.landingSite.lat, p.landingSite.lon)] as const;
      })
      .filter(([, el]) => el < 0)
      .map(([id]) => id);
    expect(dark.sort()).toEqual(['luna16', 'luna24']);
  });
});
