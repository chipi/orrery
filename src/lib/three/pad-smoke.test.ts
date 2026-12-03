import { describe, expect, it } from 'vitest';
import {
  jetStrength,
  padSmokeAt,
  plumeFootprintM,
  smokeFeedEndS,
  trenchFlame,
  trenchShare,
  type PadSmokePuff,
} from './pad-smoke';

// LC-39 under a Saturn V: the 137 m trench, the 45 ft opening, a 5 m engine cluster.
const site = { trenchHalfM: 68.5, holeHalfM: 6.86, clusterM: 5 };
// A Saturn-like climb: about 0.6 t² m off the pad.
const altM = (t: number): number => (t <= 0 ? 0 : 0.6 * t * t);
const feedEndS = smokeFeedEndS(altM);
const N = 200;
const opts = { site, altM, feedEndS, seed: 7 };

const live = (t: number): PadSmokePuff[] =>
  Array.from({ length: N }, (_, i) => padSmokeAt(i, N, t, opts)).filter(
    (p): p is PadSmokePuff => p !== null,
  );

describe('flame out of the trench mouths at liftoff (W8)', () => {
  it('blows full on the pad, fades as the stack climbs, and is gone within seconds', () => {
    expect(trenchFlame(site, 0)).toBeCloseTo(1, 6);
    let prev = Infinity;
    for (let t = 0; t <= 20; t += 0.5) {
      const k = trenchFlame(site, altM(t));
      expect(k).toBeLessThanOrEqual(prev + 1e-12);
      prev = k;
    }
    expect(trenchFlame(site, altM(10))).toBeLessThan(0.15);
  });
});

describe('pad smoke: trench, then ring (W8 shot 13)', () => {
  it('sends all the exhaust down the opening while the plume fits it', () => {
    expect(trenchShare(site, 0)).toBe(1);
    expect(trenchShare(site, 30)).toBeLessThan(0.5);
    expect(plumeFootprintM(site, 100)).toBeGreaterThan(plumeFootprintM(site, 10));
  });

  it('comes out of the two trench mouths, along the trench, before the stack climbs', () => {
    const early = live(1).filter((p) => p.phase === 'trench');
    expect(early.length).toBeGreaterThan(10);
    for (const p of early) {
      expect(Math.abs(p.z)).toBeGreaterThan(site.trenchHalfM * 0.9);
      expect(Math.abs(p.x)).toBeLessThan(Math.abs(p.z));
    }
    expect(early.some((p) => p.z > 0) && early.some((p) => p.z < 0)).toBe(true);
  });

  it("leaves a one-sided pit (Baikonur's) by its one mouth only", () => {
    const one = { ...opts, site: { ...site, oneSided: true } };
    const early = Array.from({ length: N }, (_, i) => padSmokeAt(i, N, 1, one)).filter(
      (p): p is PadSmokePuff => p?.phase === 'trench',
    );
    expect(early.length).toBeGreaterThan(10);
    for (const p of early) expect(p.z).toBeGreaterThan(site.trenchHalfM * 0.9);
  });

  it('spreads in a ring all round the pad once the plume lands on the deck', () => {
    const ring = live(18).filter((p) => p.phase === 'ring');
    expect(ring.length).toBeGreaterThan(40);
    const quadrants = new Set(ring.map((p) => `${Math.sign(p.x)}${Math.sign(p.z)}`));
    expect(quadrants.size).toBe(4);
  });

  it('grows its front as the square root of age (a radial wall jet)', () => {
    const r = (age: number): number => {
      const i = Array.from({ length: N }, (_, k) => k).find(
        (k) => padSmokeAt(k, N, 30, opts)?.phase === 'ring',
      )!;
      // find this puff's birth by stepping until it appears
      let born = -3;
      while (padSmokeAt(i, N, born, opts) === null) born += 0.01;
      const p = padSmokeAt(i, N, born + age, opts)!;
      return Math.hypot(p.x, p.z);
    };
    const r0 = r(0.01);
    const d4 = r(4) - r0;
    const d16 = r(16) - r0;
    // sqrt: four times the age, about twice the distance (not four times)
    expect(d16 / d4).toBeGreaterThan(1.7);
    expect(d16 / d4).toBeLessThan(2.4);
  });

  it('rises and swells as it slows', () => {
    const i = 0;
    const a = padSmokeAt(i, N, -2.5, opts)!;
    const b = padSmokeAt(i, N, 15, opts)!;
    expect(b.y).toBeGreaterThan(a.y);
    expect(b.size).toBeGreaterThan(a.size * 2);
  });

  it('stops feeding the cloud once the plume reaches the ground too weakly', () => {
    expect(jetStrength(0)).toBe(1);
    expect(feedEndS).toBeGreaterThan(10);
    expect(feedEndS).toBeLessThan(40);
    expect(jetStrength(altM(feedEndS))).toBeLessThan(0.16);
    // nothing new is born after the feed ends: every puff alive late is old
    const late = feedEndS + 10;
    for (let i = 0; i < N; i++) {
      const p = padSmokeAt(i, N, late, opts);
      if (p) expect(padSmokeAt(i, N, feedEndS + 0.01, opts)).not.toBeNull();
    }
  });

  it('is a pure function of the mission time', () => {
    expect(padSmokeAt(42, N, 9.5, opts)).toEqual(padSmokeAt(42, N, 9.5, opts));
  });
});
