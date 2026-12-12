import { describe, expect, it } from 'vitest';
import { MARIA } from './selenography.data';

describe('the selenography from the IAU / USGS gazetteer', () => {
  it("includes Mare Frigoris with the gazetteer's current outline (49-64° N, 43° W-38° E)", () => {
    const f = MARIA.find((m) => m.name === 'Mare Frigoris')!;
    const lats = f.outline.map(([, lat]) => lat);
    const lons = f.outline.map(([lon]) => lon);
    expect(Math.max(...lats)).toBeCloseTo(64.38, 1);
    expect(Math.min(...lats)).toBeGreaterThan(49);
    expect(Math.min(...lons)).toBeCloseTo(-43.14, 1);
    expect(Math.max(...lons)).toBeCloseTo(38.03, 1);
  });
});
