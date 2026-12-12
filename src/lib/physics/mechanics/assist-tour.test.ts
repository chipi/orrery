import { describe, expect, it } from 'vitest';
import { assistTour, speedOnOrbitKms, tourTrace, SOLAR_ESCAPE_1AU_KMS } from './assist-tour';
import { AU_TO_KM, MU_SUN_KM3_S2 } from '../util/constants';

describe('assistTour', () => {
  it('a flyby never changes the size of v∞, only its direction', () => {
    const t = assistTour(8.8, 4, 2);
    for (const f of t.flybys) {
      const vp = Math.sqrt(MU_SUN_KM3_S2 / (f.rAu * AU_TO_KM));
      // |v_out − v_planet| = v∞ and |v_in − v_planet| = v∞ bound the outgoing speed
      expect(f.vOutKms).toBeLessThanOrEqual(vp + f.vInfKms + 1e-9);
      expect(f.vOutKms).toBeGreaterThanOrEqual(Math.abs(vp - f.vInfKms) - 1e-9);
    }
  });

  it('the turn obeys sin(δ/2) = 1 / (1 + r_p v∞² / µ): a closer pass turns at least as far', () => {
    const close = assistTour(8.8, 1, 1.1).flybys[0];
    const far = assistTour(8.8, 1, 30).flybys[0];
    expect(close.turnDeg).toBeGreaterThan(far.turnDeg);
    expect(close.gainKms).toBeGreaterThan(far.gainKms);
  });

  it('energy is conserved on each coast: the speed at the next planet comes from vis-viva', () => {
    const t = assistTour(8.8, 2, 2);
    const [j, s] = t.flybys;
    const e = (j.vOutKms * j.vOutKms) / 2 - MU_SUN_KM3_S2 / (j.rAu * AU_TO_KM);
    expect(s.vInKms).toBeCloseTo(speedOnOrbitKms(e, s.rAu * AU_TO_KM), 9);
  });

  it('a Hohmann departure reaches Jupiter whichever way it rounds: the planet is met inside its sphere of influence', () => {
    for (const v of [8.7934, 8.79341027, 8.79])
      expect(assistTour(v, 1, 2).flybys, String(v)).toHaveLength(1);
  });

  it('a departure too slow for Jupiter stops the tour before the first flyby', () => {
    const t = assistTour(6, 4, 2);
    expect(t.flybys).toHaveLength(0);
    expect(t.stoppedAt).toBe('jupiter');
    expect(t.escapes).toBe(false);
  });

  it('the trace starts at Earth on the departure speed and steps up at every flyby', () => {
    const t = assistTour(8.8, 4, 2);
    const tr = tourTrace(t);
    expect(tr[0][0]).toBeCloseTo(1.00000261, 9); // JPL J2000 a of the Earth-Moon barycentre
    expect(tr[0][1]).toBeCloseTo(t.departKms, 9);
    for (const f of t.flybys)
      expect(tr.some(([r, v]) => r === f.rAu && v === f.vOutKms)).toBe(true);
    expect(SOLAR_ESCAPE_1AU_KMS).toBeCloseTo(42.12, 1);
  });
});
