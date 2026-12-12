import { describe, expect, it } from 'vitest';
import { REGISTRY } from './index';
import { EPOCH_JD, moonEclipticXYKm, R_LEO } from '../transfer/lambert-geocentric-grid.constants';
import { MU_EARTH_KM3_S2, MU_MOON_KM3_S2 } from '../util/constants';

describe('the cislunar coast meets the Moon', () => {
  const fig = REGISTRY.get('cislunar-transfer')!.compute({}).figure as unknown as {
    moonDistanceKm: number;
    tofDays: number;
    moonSoiKm: number;
  };

  it('the Moon is at the apogee distance on arrival', () => {
    const [x, y] = moonEclipticXYKm(EPOCH_JD + fig.tofDays);
    expect(Math.abs(Math.hypot(x, y) - fig.moonDistanceKm)).toBeLessThan(0.5);
  });

  it("the Moon's sphere of influence is a·(µ_Moon/µ_Earth)^(2/5), about 66,000 km", () => {
    expect(fig.moonSoiKm).toBeCloseTo(
      fig.moonDistanceKm * (MU_MOON_KM3_S2 / MU_EARTH_KM3_S2) ** 0.4,
      6,
    );
    expect(fig.moonSoiKm).toBeGreaterThan(60000);
    expect(fig.moonSoiKm).toBeLessThan(70000);
  });

  it('the coast time is the half-period of the ellipse drawn to that apogee (no few-km miss)', () => {
    const a = (R_LEO + fig.moonDistanceKm) / 2;
    const halfPeriodDays = (Math.PI * Math.sqrt(a ** 3 / MU_EARTH_KM3_S2)) / 86400;
    // 1e-6 d is 0.09 s; at ~0.2 km/s near apogee that is well under 0.1 km
    expect(Math.abs(halfPeriodDays - fig.tofDays)).toBeLessThan(1e-6);
  });
});
