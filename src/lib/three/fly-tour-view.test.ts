import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { tourPeriapses, tourPosition } from './fly-tour-view';

const juno = JSON.parse(readFileSync('static/data/fly-tours/juno.json', 'utf8'));
const RJ = 71492;

describe("the in-orbit tour's data (RFC-044 step 6g)", () => {
  it('the Hermite curve meets every sample it was thinned to', () => {
    const s = juno.samples;
    for (const i of [0, 100, 700, s.length - 1]) {
      const p = tourPosition(s, s[i][0] * 60);
      expect(Math.hypot(p[0] - s[i][1], p[1] - s[i][2], p[2] - s[i][3])).toBeLessThan(1);
    }
  });

  it("Juno: the insertion's periapsis first, then a perijove every ~53, later ~33-43 days, 4,000 km up", () => {
    const s = juno.samples;
    const peris = tourPeriapses(s);
    expect(peris[0]).toBe(0);
    const days = peris.slice(1).map((p, k) => (s[p][0] - s[peris[k]][0]) / 1440);
    expect(days[0]).toBeGreaterThan(52);
    expect(days[0]).toBeLessThan(55);
    expect(Math.min(...days.slice(-10))).toBeGreaterThan(30);
    // the perijove itself, from the curve between its samples
    const t = s[peris[5]][0] * 60;
    let best = Infinity;
    for (let dt = -7200; dt <= 7200; dt += 60)
      best = Math.min(best, Math.hypot(...tourPosition(s, t + dt)));
    expect(best - RJ).toBeGreaterThan(2000);
    expect(best - RJ).toBeLessThan(8000);
  });
});
