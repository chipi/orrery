import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { integrateDescent } from './descent-physics';
import { expandDescentProfile, type RawDescentProfile } from './descent-profile-registry';
import { EARTH_SIDEREAL_DAY_S } from '../util/constants';
import { R_BODY_M } from './descent-physics-constants';

// Earth's rotation in the entry integrator (0.9.16): drag on the air-relative speed, the Coriolis
// term 2ω·cos i, an inertial entry state converted at the interface.
const raw = JSON.parse(
  readFileSync('static/data/descent-profiles/soyuz-11.json', 'utf8'),
) as RawDescentProfile;
// one bank, no range solve, so the cases differ only by the rotation
const fly = (over: Partial<RawDescentProfile>) =>
  integrateDescent(
    expandDescentProfile({
      ...raw,
      targetDownrangeKm: undefined,
      entryInclinationDeg: undefined,
      entrySpeedFrame: undefined,
      ...over,
    }),
    {
      entryBankCos: 0.5,
    },
  );
const OMEGA = (2 * Math.PI) / EARTH_SIDEREAL_DAY_S;
const R = R_BODY_M.earth;

describe("Earth's rotation in the entry", () => {
  it('without an inclination the flight is unchanged (no rotation)', () => {
    const a = fly({});
    const b = fly({ entrySpeedFrame: 'relative' });
    expect(b.peakDecel.g).toBe(a.peakDecel.g);
    expect(b.landingDownrangeKm).toBe(a.landingDownrangeKm);
  });

  it('an inertial entry speed becomes air-relative at the interface: less ω·r·cos i along track', () => {
    const v = raw.entryState.velocityMs;
    const gam = (raw.entryState.flightPathAngleDeg * Math.PI) / 180;
    const air = OMEGA * (R + raw.entryState.altitudeM) * Math.cos((51.6 * Math.PI) / 180);
    const want = Math.hypot(v * Math.cos(gam) - air, v * Math.sin(gam));
    const s = fly({ entryInclinationDeg: 51.6 });
    expect(s.states[0].velocityMs).toBeCloseTo(want, 6);
    expect(v - s.states[0].velocityMs).toBeGreaterThan(280);
  });

  it('a relative entry speed is flown as given', () => {
    const s = fly({ entryInclinationDeg: 51.6, entrySpeedFrame: 'relative' });
    expect(s.states[0].velocityMs).toBe(raw.entryState.velocityMs);
  });

  it('a prograde entry meets less air speed and a gentler peak than a retrograde one', () => {
    const none = fly({}).peakDecel.g;
    const pro = fly({ entryInclinationDeg: 28.5 }).peakDecel.g;
    const retro = fly({ entryInclinationDeg: 140 }).peakDecel.g;
    expect(pro).toBeLessThan(none);
    expect(pro).toBeLessThan(retro);
  });

  it('a polar entry (cos i = 0) differs from none only by the small centrifugal term', () => {
    const a = fly({}).peakDecel.g;
    const b = fly({ entryInclinationDeg: 90 }).peakDecel.g;
    expect(Math.abs(b - a) / a).toBeLessThan(0.01);
    expect(b).not.toBe(a);
  });
});
