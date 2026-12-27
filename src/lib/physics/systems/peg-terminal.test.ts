import { describe, it, expect } from 'vitest';
import { integrateAscent } from '../ascent/ascent-physics';
import { buildGenericProfile } from '../ascent/launch-profile-registry';

/**
 * PEG's end of burn (0.9.16 item 1). The integrator cuts the engine at the orbit gate (a stable
 * perigee) while PEG aims to circularise, so PEG's own time-to-go never fell below its freeze band
 * and it re-solved into the last seconds, flipping between its ±30° limits (+16°, −3°, +30°, −30°…
 * at 220 kN). The Lab's guidance card read those flips as its "deepest lofted pitch".
 */
const fly = (kN: number) => {
  const b = buildGenericProfile('peg-demo');
  return integrateAscent({
    ...b,
    loftBoost: true,
    targetOrbitAltM: 200_000,
    stages: [b.stages[0], { ...b.stages[1], thrustVacKN: kN }],
  });
};
const deg = (r: number) => (r * 180) / Math.PI;

describe('PEG near the orbit gate', () => {
  it('steers smoothly into cutoff: no jump over 10° between 1 s samples in the last 20 s, 150–320 kN', () => {
    const jumps: string[] = [];
    for (let kN = 150; kN <= 320; kN += 10) {
      const s = fly(kN);
      expect(s.reachedOrbit, `${kN} kN reaches orbit`).toBe(true);
      const seco = s.events.find((e) => e.type === 'seco')!.t;
      const tail = s.states.filter(
        (st) => st.thrustN > 0 && st.stageIndex === 1 && st.t >= seco - 20,
      );
      for (let i = 1; i < tail.length; i++) {
        const d = deg(tail[i].pitchRad) - deg(tail[i - 1].pitchRad);
        if (Math.abs(d) > 10 && tail[i].t - tail[i - 1].t <= 1.01)
          jumps.push(`${kN} kN t=${tail[i].t.toFixed(0)} ${d.toFixed(1)}°`);
      }
    }
    expect(jumps).toEqual([]);
  });
});
