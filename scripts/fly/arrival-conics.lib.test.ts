import { describe, expect, it } from 'vitest';
import { fitArrivalConics, hyperbolaAfter, type ElementsRow } from './arrival-conics.lib';

const MU_MARS = 42_828.3736207;
/** A capture's rows, an hour apart: a hyperbola (v∞ 2.5 km/s, rp 3,800 km) until the burn at hour
 *  48, then a 35 h orbit with the same periapsis; true anomaly advancing roughly. */
function rows(): ElementsRow[] {
  const out: ElementsRow[] = [];
  const rp = 3800;
  const aH = -MU_MARS / 2.5 ** 2;
  const periodS = 35 * 3600;
  const aO = Math.cbrt(MU_MARS * (periodS / (2 * Math.PI)) ** 2);
  const eO = 1 - rp / aO;
  for (let h = 0; h <= 120; h++) {
    const jd = 2457000 + h / 24;
    if (h < 48) {
      const eH = 1 - rp / aH;
      const ta = -170 + (h / 48) * 170;
      out.push({ jd, ec: eH, qr: rp, inc: 75, a: aH, ad: Infinity, pr: Infinity, ta });
    } else {
      const ta = ((((h - 48) * 3600) / periodS) * 360) % 360;
      out.push({ jd, ec: eO, qr: rp, inc: 75, a: aO, ad: aO * (1 + eO), pr: periodS, ta });
    }
  }
  return out;
}

describe('fitArrivalConics (RFC-044 step 6e, decision 13)', () => {
  it('reads v∞ from the hyperbola and the first orbit half a period on, at most a day', () => {
    const c = fitArrivalConics(rows(), MU_MARS, 577_000);
    expect(c.hyperbola.vInfKms).toBeCloseTo(2.5, 6);
    expect(c.orbit.periodS).toBeCloseTo(35 * 3600, 3);
    expect(c.orbit.rpKm).toBeCloseTo(3800, 3);
    expect((c.orbit.jd - c.periapsisJd) * 24).toBeGreaterThanOrEqual(17.5);
  });

  it('the insertion is the periapsis where the orbit closes, not a later, lower pass', () => {
    const r = rows();
    // the orbit's third periapsis (hour 118) reads lower than the insertion's
    r[118] = { ...r[118], ta: 0, qr: 3000, a: r[118].a * 0.8 };
    const c = fitArrivalConics(r, MU_MARS, 577_000);
    expect((c.periapsisJd - 2457000) * 24).toBeLessThan(60);
  });

  it('a 12 h first orbit: the insertion, not the next periapsis half a day on (MESSENGER)', () => {
    const r = rows();
    // a closer pass 12 h after the burn
    r[60] = { ...r[60], ta: 0, a: r[60].a * 0.95 };
    const c = fitArrivalConics(r, MU_MARS, 577_000);
    expect((c.periapsisJd - 2457000) * 24).toBeLessThan(52);
  });

  it("a burn that ends hours after periapsis: the periapsis, not the burn's end (Galileo)", () => {
    const r = rows();
    // the orbit closes only 3 h after periapsis (hour 48): rows 48-50 stay hyperbolic
    for (let h = 48; h <= 50; h++) r[h] = { ...r[h - 1], jd: r[h].jd, ta: (h - 48) * 2 };
    r[48] = { ...r[48], ta: 0 };
    const c = fitArrivalConics(r, MU_MARS, 577_000);
    expect(Math.round((c.periapsisJd - 2457000) * 24)).toBe(48);
  });

  it('refuses a window without the capture', () => {
    expect(() => fitArrivalConics(rows().slice(60), MU_MARS, 577_000)).toThrow(/capture/);
  });
});

describe('hyperbolaAfter (a moon pass before the burn: Galileo at Io)', () => {
  it('reads the reshaped hyperbola an hour after the pass, before periapsis', () => {
    const r = rows();
    for (let h = 30; h < 48; h++) r[h] = { ...r[h], a: -MU_MARS / 2 ** 2 };
    const h = hyperbolaAfter(r, MU_MARS, 2457000 + 29 / 24, 2457000 + 48 / 24);
    expect(h.vInfKms).toBeCloseTo(2, 6);
  });
});
