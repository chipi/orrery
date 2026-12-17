import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '$lib/physics/transfer/lambert-grid.constants';
import type { DestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import {
  destinationExtentAu,
  easeScale2d,
  fitScale2d,
  FLY_2D_FIT_FRACTION,
  pointsExtentAu,
  project2d,
  radial2d,
  wallExtentAu,
  radialPx,
  referenceRings2d,
  ringLabelAngle,
  ringLabelBox,
} from './fly-2d-scale';

const SIZES: [number, number][] = [
  [1440, 900],
  [390, 844],
  [844, 390],
];
const IDS = Object.keys(DESTINATIONS) as DestinationId[];

describe('fitScale2d (G-11a)', () => {
  it('has destinations to check', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(21);
  });

  it.each(SIZES)('every destination orbit fits the shorter half-extent at %ix%i', (w, h) => {
    for (const id of IDS) {
      const ext = destinationExtentAu(id);
      const px = ext * fitScale2d(ext, w, h);
      expect(px, id).toBeLessThanOrEqual(FLY_2D_FIT_FRACTION * (Math.min(w, h) / 2) + 1e-6);
    }
  });

  it('floors the extent at 1.5 AU: Venus gets the Mars-sized fit, not a closer zoom', () => {
    expect(fitScale2d(destinationExtentAu('venus'), 1440, 900)).toBe(fitScale2d(1.5, 1440, 900));
  });

  it('Jupiter and Pluto land inside the canvas where the old fixed scale left them off it', () => {
    const old = Math.min(1440, 900) / 4;
    expect(destinationExtentAu('jupiter') * old).toBeGreaterThan(450);
    expect(
      destinationExtentAu('jupiter') * fitScale2d(destinationExtentAu('jupiter'), 1440, 900),
    ).toBeLessThan(450);
    expect(
      destinationExtentAu('pluto') * fitScale2d(destinationExtentAu('pluto'), 1440, 900),
    ).toBeLessThan(450);
  });

  it('a trajectory that runs past the destination widens the fit', () => {
    const ext = pointsExtentAu([{ x: 1, z: 0 }], [{ x: 0, z: -7 }]);
    expect(ext).toBe(7);
  });
});

describe('easeScale2d', () => {
  it('snaps on the first value', () => {
    expect(easeScale2d(0, 120, 0.016)).toBe(120);
  });

  it('settles at least 95 % of a change in 0.8 s of frames', () => {
    let s = 250;
    for (let i = 0; i < 50; i++) s = easeScale2d(s, 10, 0.016);
    expect((250 - s) / (250 - 10)).toBeGreaterThan(0.94);
    expect(s).toBeGreaterThan(10);
  });
});

describe('radial2d / project2d (compressed scale, plan 4.2)', () => {
  it('is true scale up to 6 AU and matches fitScale2d there', () => {
    for (const ext of [1.5, 1.66, 5.5, 6]) {
      const r = radial2d(ext, 1440, 900);
      expect(r.exponent).toBe(1);
      expect(project2d(1, 0, r).x).toBeCloseTo(fitScale2d(ext, 1440, 900), 9);
      expect(referenceRings2d(r)).toEqual([]);
    }
  });

  it('compresses beyond 6 AU, the fit extent still at 85 % of the half-extent', () => {
    const r = radial2d(95.8, 1440, 900);
    expect(r.exponent).toBe(0.5);
    expect(radialPx(95.8, r)).toBeCloseTo(0.85 * 450, 9);
  });

  it("Voyager 2: Earth, Jupiter, Saturn, Uranus, Neptune stay apart (B1's crowding)", () => {
    const r = radial2d(95.8, 1440, 900);
    const px = [1, 5.2, 9.5, 19.2, 30.1].map((au) => radialPx(au, r));
    for (let i = 1; i < px.length; i++) expect(px[i] - px[i - 1]).toBeGreaterThan(24);
    expect(px[0]).toBeGreaterThan(30); // Earth clear of the Sun's 30 px glow
  });

  it('keeps the direction and is monotonic in distance', () => {
    const r = radial2d(40, 390, 844);
    const a = project2d(3, 4, r);
    expect(Math.atan2(a.y, a.x)).toBeCloseTo(Math.atan2(4, 3), 12);
    expect(project2d(0, 0, r)).toEqual({ x: 0, y: 0 });
    let last = 0;
    for (let au = 0.1; au < 40; au *= 1.3) {
      const px = radialPx(au, r);
      expect(px).toBeGreaterThan(last);
      last = px;
    }
  });

  it('labels the reference rings inside the fit', () => {
    expect(referenceRings2d(radial2d(95.8, 1440, 900))).toEqual([1, 3, 10, 30]);
    expect(referenceRings2d(radial2d(10, 1440, 900))).toEqual([1, 3, 10]);
  });
});

describe('ringLabelAngle', () => {
  const TOP = -Math.PI / 2;
  const at = (a: number, r = 100, w = 40, h = 14) => ringLabelBox(r, a, w, h);

  it('sits at the top when nothing is there', () => {
    expect(ringLabelAngle(100, 40, 14, [], null)).toBeCloseTo(TOP, 12);
  });

  it('moves off a body label at the top, to the next clear angle', () => {
    expect(ringLabelAngle(100, 40, 14, [at(TOP)], null)).toBeCloseTo(TOP + Math.PI / 6, 12);
  });

  it('keeps its angle while that stays clear, and leaves it when something arrives', () => {
    expect(ringLabelAngle(100, 40, 14, [at(TOP)], 0)).toBe(0);
    expect(ringLabelAngle(100, 40, 14, [at(0)], 0)).toBeCloseTo(TOP, 12);
  });

  it('a wide label next to a narrow gap moves on (the phone case)', () => {
    // a 120 px wide body label just right of the top position still overlaps a 60 px ring label
    const body = { x: 10, y: -107, w: 120, h: 14 };
    const a = ringLabelAngle(100, 60, 14, [body], null);
    expect(a).not.toBeCloseTo(TOP, 6);
  });

  it('with no clear angle, takes the least-covered one', () => {
    const everywhere = Array.from({ length: 12 }, (_, k) => at(TOP + (k * Math.PI) / 6));
    const lessAtRight = everywhere.filter((_, k) => k !== 3).concat([at(0, 100, 10, 14)]);
    expect(ringLabelAngle(100, 40, 14, lessAtRight, null)).toBeCloseTo(0, 12);
  });
});

describe('the CAPCOM wall map: framed to the flight, rings inside the canvas', () => {
  it('keeps room for an anchor ring at the fit radius (Voyager 1: ARRIVAL cut by the top edge)', () => {
    const r = radial2d(160, 264, 150, 14);
    expect(r.fitPx).toBeLessThanOrEqual(150 / 2 - 14);
    expect(radial2d(160, 264, 150).fitPx).toBeCloseTo(75 * FLY_2D_FIT_FRACTION);
  });

  it("leaves out a destination orbit far beyond the flight (Giotto's path ~0.9 AU, Halley's 35 AU)", () => {
    expect(wallExtentAu(0.9, [], 35)).toBe(0.9);
  });

  it("keeps the destination's orbit within twice the path (Mars beyond an orbiter's arrival)", () => {
    expect(wallExtentAu(1.45, [], 1.67)).toBe(1.67);
    expect(wallExtentAu(5.3, [0.72], 5.7)).toBe(5.7);
  });

  it('keeps a flyby body near the flight, not a comet flown past (Vega: Venus, then Halley)', () => {
    expect(wallExtentAu(0.9, [1.2], 35)).toBe(1.2);
    expect(wallExtentAu(0.9, [35], 0.73)).toBe(0.9);
  });

  it('with no path yet, fits every orbit', () => {
    expect(wallExtentAu(0, [1.2], 35)).toBe(35);
  });
});
