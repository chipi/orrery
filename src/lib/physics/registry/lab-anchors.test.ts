import { describe, expect, it } from 'vitest';
import { poweredDescent } from './descent';
import { gravityAssist } from './escape';

describe('flown anchors beside the Lab figures', () => {
  it("the landing figure on the Moon carries Apollo 11's descent (R30, R5); elsewhere none", () => {
    const moon = poweredDescent.compute({ body: 'moon', startSpeedMs: 100, maxBrakeG: 0.5 });
    const ref = (moon.figure as { reference?: Record<string, number> }).reference!;
    // PDI ignition 102:33:05.01 to landing 102:45:39.9
    expect(ref.durationS).toBeCloseTo(754.89, 2);
    // "approximately 50 000 feet"
    expect(ref.startAltKm).toBeCloseTo(15.24, 2);
    // "1.7 ft/sec vertically"
    expect(ref.touchdownMs).toBeCloseTo(0.518, 3);
    const mars = poweredDescent.compute({ body: 'mars', startSpeedMs: 100, maxBrakeG: 0.5 });
    expect((mars.figure as { reference?: unknown }).reference).toBeUndefined();
  });

  it("the Jupiter flyby carries Voyager 2's v∞, the same in and out as a flyby keeps it", () => {
    const r = gravityAssist.compute({ vInfKms: 6, periapsisRadii: 2 });
    const v2 = (r.figure as { voyager2?: { vInfInKms: number; vInfOutKms: number } }).voyager2!;
    expect(v2.vInfInKms).toBeCloseTo(7.67, 2);
    expect(Math.abs(v2.vInfInKms - v2.vInfOutKms)).toBeLessThan(0.15);
  });
});
