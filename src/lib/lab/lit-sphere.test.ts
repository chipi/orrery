import { describe, expect, it } from 'vitest';
import { MARIA, CRATERS } from './selenography.data';
import { lightFromFraction, litFraction, shadeAt, sphereView } from './lit-sphere';

describe('lit sphere', () => {
  it('seen from (0, 0): east is to the right, north is up, the centre faces us', () => {
    const v = sphereView({ latDeg: 0, lonDeg: 0 }, { latDeg: 0, lonDeg: 0 });
    const crisium = v.toScreen({ latDeg: 0, lonDeg: 90 });
    expect(crisium[0]).toBeCloseTo(1, 9);
    expect(v.toScreen({ latDeg: 90, lonDeg: 0 })[1]).toBeCloseTo(1, 9);
    expect(v.toScreen({ latDeg: 0, lonDeg: 0 })[2]).toBeCloseTo(1, 9);
  });

  it('full when the Sun is behind us, dark when it is behind the Moon, half at quarter', () => {
    const full = sphereView({ latDeg: 0, lonDeg: 0 }, { latDeg: 0, lonDeg: 0 }).light;
    expect(shadeAt(0, 0, full)).toBeCloseTo(1, 9);
    const nw = sphereView({ latDeg: 0, lonDeg: 0 }, { latDeg: 0, lonDeg: 180 }).light;
    expect(shadeAt(0, 0, nw)).toBe(0);
    const q = sphereView({ latDeg: 0, lonDeg: 0 }, { latDeg: 0, lonDeg: 90 }).light;
    expect(shadeAt(0.5, 0, q)).toBeGreaterThan(0);
    expect(shadeAt(-0.5, 0, q)).toBe(0);
    expect(shadeAt(2, 0, q)).toBeNull();
  });

  it('libration turns the face: from 5° west, the centre point slides east of centre', () => {
    const v = sphereView({ latDeg: 0, lonDeg: -5 }, { latDeg: 0, lonDeg: 0 });
    expect(v.toScreen({ latDeg: 0, lonDeg: 0 })[0]).toBeCloseTo(Math.sin((5 * Math.PI) / 180), 9);
  });

  it('k = ½(1 + cos α), and an old document lights the waxing Moon from the right', () => {
    expect(litFraction(0)).toBe(1);
    expect(litFraction(90)).toBeCloseTo(0.5, 9);
    expect(lightFromFraction(0.5, true)[0]).toBeCloseTo(1, 9);
    expect(lightFromFraction(0.5, false)[0]).toBeCloseTo(-1, 9);
  });
});

describe('selenography (IAU gazetteer)', () => {
  it('each mare outline surrounds its published centre, in east-positive longitudes', () => {
    for (const m of MARIA) {
      const lons = m.outline.map((p) => p[0]);
      const lats = m.outline.map((p) => p[1]);
      expect(Math.min(...lons), m.name).toBeLessThan(m.lonDeg);
      expect(Math.max(...lons), m.name).toBeGreaterThan(m.lonDeg);
      expect(Math.min(...lats), m.name).toBeLessThan(m.latDeg);
      expect(Math.max(...lats), m.name).toBeGreaterThan(m.latDeg);
      for (const l of lons) expect(Math.abs(l)).toBeLessThanOrEqual(180);
      expect(m.url).toMatch(/^https:\/\/planetarynames\.wr\.usgs\.gov\/Feature\/\d+$/);
    }
  });

  it('agrees with the reference table on Mare Tranquillitatis and places the craters', () => {
    const t = MARIA.find((m) => m.name === 'Mare Tranquillitatis')!;
    expect([t.latDeg, t.lonDeg, t.diameterKm]).toEqual([8.35, 30.83, 875.75]);
    const cop = CRATERS.find((c) => c.name === 'Copernicus')!;
    expect(cop.latDeg).toBeCloseTo(9.62, 2);
    expect(cop.lonDeg).toBeCloseTo(-20.08, 2);
  });
});
