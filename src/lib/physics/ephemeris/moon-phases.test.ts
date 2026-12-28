import { beforeAll, describe, expect, it } from 'vitest';
import {
  hasMoonPhase,
  moonOrbitSense,
  moonOrbitalLongitude,
  moonPhasesLoaded,
  registerMoonPhases,
} from './moon-phases';
import { MOON_PHASES } from './moon-phases.generated';
import { moonState } from './moon-horizons';
import check from './moon-phases.check.json';

const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

it('places no table moon before the table is registered (the data layer loads it late)', () => {
  expect(moonPhasesLoaded()).toBe(false);
  expect(moonOrbitalLongitude('titan', 2451545)).toBeNull();
  expect(moonOrbitSense('triton')).toBe(1);
});

describe('the moons along their orbits (JPL Horizons, 1950–2100)', () => {
  beforeAll(() => registerMoonPhases(MOON_PHASES));

  it('every moon is within 2° of Horizons at times the fit did not use', () => {
    const entries = Object.entries(check as unknown as Record<string, [number, number][]>);
    expect(entries.length).toBe(16);
    for (const [id, pts] of entries) {
      expect(pts.length, id).toBeGreaterThan(50);
      for (const [jd, deg] of pts) {
        const got = (moonOrbitalLongitude(id, jd)! * 180) / Math.PI;
        expect(Math.abs(wrapDeg(got - deg)), `${id} at JD ${jd}`).toBeLessThan(2);
      }
    }
  });

  it('the Earth’s Moon is the kernel’s Horizons Moon', () => {
    const jd = 2451545;
    const s = moonState(jd)!;
    const deg = (Math.atan2(s.pos.y, s.pos.x) * 180) / Math.PI;
    expect(wrapDeg((moonOrbitalLongitude('moon', jd)! * 180) / Math.PI - deg)).toBeCloseTo(0, 9);
  });

  it('knows which way each moon goes, and nothing outside its span', () => {
    expect([moonOrbitSense('io'), moonOrbitSense('triton'), moonOrbitSense('moon')]).toEqual([
      1, -1, 1,
    ]);
    expect(moonOrbitalLongitude('io', 2400000)).toBeNull();
    expect(moonOrbitalLongitude('io', 2500000)).toBeNull();
    expect(moonOrbitalLongitude('nereid', 2451545)).toBeNull();
    expect([hasMoonPhase('moon'), hasMoonPhase('titan'), hasMoonPhase('nereid')]).toEqual([
      true,
      true,
      false,
    ]);
  });
});
