import { bodyGravityMs2 } from '$lib/physics/mechanics/bodies';
import { describe, it, expect } from 'vitest';
import {
  arrowFraction,
  arrowTip,
  dragToInput,
  forceLayout,
  massScale,
  motionStrip,
  netDirection,
  niceScale,
  nudgeInput,
  sig3,
  type DragSpec,
  type ForceDiagram,
} from './force-scene';
import { fs, sceneDpr, FONT_FLOOR, sceneFont } from './hero-canvas';
import { fmtNumber, fmtQuantity } from './figure-format';
import { newtonSecondLaw, twrFormula, weight } from '$lib/physics/registry/mechanics';

const base = {
  provenance: { fidelity: 'computed' as const, module: 't' },
  assumptions: [],
  kind: 'force-diagram' as const,
  bodyLabelKey: 'lab.body.payload',
};
const fma = (forceN: number): ForceDiagram => ({
  ...base,
  vectors: [{ labelKey: 'lab.vec.applied-force', dir: { x: 1, y: 0 }, magN: forceN }],
  massKg: 100,
  accelMs2: forceN / 100,
});
const twr: ForceDiagram = {
  ...base,
  bodyLabelKey: 'lab.body.rocket',
  vectors: [
    { labelKey: 'lab.vec.thrust', dir: { x: 0, y: 1 }, magN: 2e7 },
    { labelKey: 'lab.vec.weight', dir: { x: 0, y: -1 }, magN: 1e7 },
  ],
  massKg: 1e6,
  accelMs2: 10,
};

describe('niceScale', () => {
  it('rounds up to 1-2-5 x 10^n', () => {
    expect(niceScale(100)).toBe(100);
    expect(niceScale(101)).toBe(200);
    expect(niceScale(201)).toBe(500);
    expect(niceScale(501)).toBe(1000);
    expect(niceScale(0.03)).toBeCloseTo(0.05);
  });
  it('is 1 for nothing to scale', () => {
    expect(niceScale(0)).toBe(1);
    expect(niceScale(NaN)).toBe(1);
  });
});

describe('forceLayout: arrows are on a stated scale, not normalised', () => {
  it('doubling F doubles the arrow within a scale step', () => {
    const a = forceLayout(fma(60), 320, 240);
    const b = forceLayout(fma(120), 320, 240);
    expect(a.scaleN).toBe(100);
    expect(b.scaleN).toBe(200);
    expect(arrowFraction(60, a.scaleN)).toBeCloseTo(0.6);
    // the same scale for both: the longer force is visibly longer
    const fixed = forceLayout(fma(120), 320, 240, 200);
    expect(arrowFraction(120, fixed.scaleN)).toBeGreaterThan(arrowFraction(60, fixed.scaleN));
  });

  it('scales the acceleration arrow as F/m, so it moves with the force', () => {
    for (const f of [30, 60, 100]) {
      const l = forceLayout(fma(f), 320, 240, 100);
      expect(arrowFraction(l.accel!.value, l.accel!.scale)).toBeCloseTo(
        arrowFraction(f, l.scaleN),
        6,
      );
    }
  });

  it('keeps every arrow tip and origin inside the canvas', () => {
    for (const fig of [fma(100), twr]) {
      for (const [w, h] of [
        [307, 230],
        [546, 410],
        [307, 307],
      ]) {
        const l = forceLayout(fig, w, h);
        for (const v of l.vectors) {
          const tip = arrowTip(v, 1);
          for (const p of [tip, { x: v.ox, y: v.oy }]) {
            expect(p.x).toBeGreaterThanOrEqual(0);
            expect(p.x).toBeLessThanOrEqual(w);
            expect(p.y).toBeGreaterThanOrEqual(0);
            expect(p.y).toBeLessThanOrEqual(h);
          }
        }
        if (l.accel) {
          const tip = arrowTip(l.accel, 1);
          expect(tip.x).toBeGreaterThanOrEqual(0);
          expect(tip.x).toBeLessThanOrEqual(w);
          expect(tip.y).toBeGreaterThanOrEqual(0);
          expect(tip.y).toBeLessThanOrEqual(h);
        }
      }
    }
  });

  it('is a ground scene for horizontal forces and a vertical one for thrust/weight', () => {
    expect(forceLayout(fma(100), 320, 240).kind).toBe('ground');
    expect(forceLayout(twr, 320, 320).kind).toBe('vertical');
  });

  it('draws no acceleration arrow when the forces balance or the spec omits it', () => {
    expect(forceLayout({ ...fma(100), accelMs2: 0 }, 320, 240).accel).toBeNull();
    const { accelMs2: _a, ...noAccel } = fma(100);
    expect(forceLayout(noAccel as ForceDiagram, 320, 240).accel).toBeNull();
  });

  it('fans two same-direction forces apart', () => {
    const fig: ForceDiagram = {
      ...base,
      vectors: [
        { labelKey: 'a', dir: { x: 0, y: 1 }, magN: 5 },
        { labelKey: 'b', dir: { x: 0, y: 1 }, magN: 5 },
      ],
    };
    const l = forceLayout(fig, 320, 320);
    expect(Math.abs(l.vectors[0].ox - l.vectors[1].ox)).toBeGreaterThan(10);
  });
});

describe('netDirection + massScale', () => {
  it('points along the net force in canvas space (y down)', () => {
    expect(netDirection(fma(10))).toEqual({ x: 1, y: 0 });
    const n = netDirection(twr);
    expect(n.x).toBeCloseTo(0);
    expect(n.y).toBeLessThan(0); // net force is up on the screen
  });
  it('grows the body with mass, capped', () => {
    expect(massScale(1000)).toBeGreaterThan(massScale(10));
    expect(massScale(1e30)).toBe(1.3);
    expect(massScale(undefined)).toBe(1);
  });
});

describe('drag handle maths', () => {
  const drag: DragSpec = { vectorIndex: 0, inputKey: 'forceN', perUnit: 1, min: 0, max: 1e9 };

  it('maps a pointer along the arrow to a 3-significant-digit input on the frozen scale', () => {
    const l = forceLayout(fma(100), 320, 240);
    const v = l.vectors[0];
    const half = { x: v.ox + v.dx * v.maxLen * 0.5, y: v.oy };
    expect(dragToInput(v, half, 100, drag)).toBe(50);
    const odd = { x: v.ox + v.maxLen * 0.3333333, y: v.oy };
    expect(String(dragToInput(v, odd, 100, drag)).replace('.', '').length).toBeLessThanOrEqual(3);
  });

  it('clamps at zero and at the end of the scale', () => {
    const v = forceLayout(fma(100), 320, 240).vectors[0];
    expect(dragToInput(v, { x: v.ox - 50, y: v.oy }, 100, drag)).toBe(0);
    expect(dragToInput(v, { x: v.ox + 1e4, y: v.oy }, 100, drag)).toBe(100);
  });

  it('respects an input minimum and the per-unit conversion (weight arrow sets the mass)', () => {
    const v = forceLayout(fma(100), 320, 240).vectors[0];
    const massDrag: DragSpec = { vectorIndex: 0, inputKey: 'massKg', perUnit: 9.81, min: 0.001 };
    expect(dragToInput(v, { x: v.ox, y: v.oy }, 1000, massDrag)).toBe(0.001);
    const full = dragToInput(v, { x: v.ox + v.maxLen, y: v.oy }, 981, massDrag);
    expect(full).toBeCloseTo(100, 6);
  });

  it('nudges by keyboard and ignores other keys', () => {
    expect(nudgeInput('ArrowRight', false, 100, 200, drag)).toBe(110);
    expect(nudgeInput('ArrowLeft', true, 100, 200, drag)).toBe(50);
    expect(nudgeInput('ArrowDown', false, 3, 200, drag)).toBe(0);
    expect(nudgeInput('Home', false, 50, 200, drag)).toBe(0);
    expect(nudgeInput('End', false, 50, 200, drag)).toBe(200);
    expect(nudgeInput('a', false, 50, 200, drag)).toBeNull();
  });
});

describe('the kernel feeds the figure (spec contract, additive fields)', () => {
  it('F=ma carries mass, acceleration and a force drag on forceN', () => {
    const r = newtonSecondLaw.compute({ forceN: 100, massKg: 50 });
    const f = r.figure as ForceDiagram;
    expect(f.massKg).toBe(50);
    expect(f.accelMs2).toBe(2);
    expect(f.drag).toMatchObject({ inputKey: 'forceN', perUnit: 1 });
  });
  it('weight is a free fall (a = g) and its arrow drags the mass', () => {
    const r = weight.compute({ massKg: 10, body: 'moon' });
    const f = r.figure as ForceDiagram;
    expect(f.accelMs2).toBeCloseTo(1.62, 1);
    expect(f.drag?.inputKey).toBe('massKg');
    expect(f.drag!.perUnit).toBeCloseTo(f.accelMs2!, 6);
  });
  it('TWR < 1 keeps the figure with zero acceleration (the pad pushes back)', () => {
    const r = twrFormula.compute({ thrustN: 5e6, massKg: 1e6, body: 'earth' });
    const f = r.figure as ForceDiagram;
    expect(f.accelMs2).toBe(0);
    const up = twrFormula.compute({ thrustN: 2e7, massKg: 1e6, body: 'earth' })
      .figure as ForceDiagram;
    expect(up.accelMs2).toBeCloseTo(2e7 / 1e6 - bodyGravityMs2('earth'), 6);
  });
});

describe('type floor + formatting helpers', () => {
  it('never returns a font under the 11 px floor', () => {
    expect(fs(6.5)).toBe(FONT_FLOOR);
    expect(fs(14)).toBe(14);
    expect(sceneFont(7)).toContain(`${FONT_FLOOR}px`);
  });
  it('caps DPR at 2 and floors it at 1', () => {
    expect(sceneDpr(3)).toBe(2);
    expect(sceneDpr(0)).toBe(1);
    expect(sceneDpr(1.5)).toBe(1.5);
  });
  it('formats numbers per locale and SI-prefixes force units only on request', () => {
    expect(fmtNumber(1234.5, 'en-US')).toBe('1,235');
    expect(fmtNumber(1.5, 'de')).toBe('1,5');
    expect(fmtQuantity(12_000_000, 'N', 'en-US', { prefix: true })).toBe('12 MN');
    expect(fmtQuantity(9.81, 'm/s2', 'en-US')).toBe('9.81 m/s²');
    expect(fmtQuantity(1_000_000, 'kg', 'en-US')).toBe('1,000,000 kg');
    expect(sig3(123.4567)).toBe(123);
  });
});

describe('motionStrip', () => {
  it('places ghosts at ½ a t² and reports distance and speed after 10 s', () => {
    const m = motionStrip(5);
    expect(m.ghosts.map((g) => g.t)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(m.ghosts[1].d).toBeCloseTo(10, 12); // ½ · 5 · 2²
    expect(m.distanceM).toBeCloseTo(250, 12);
    expect(m.speedMs).toBeCloseTo(50, 12);
  });

  it('a balanced body stays at the start', () => {
    const m = motionStrip(0);
    expect(m.ghosts.every((g) => g.d === 0)).toBe(true);
    expect(m.speedMs).toBe(0);
  });
});
