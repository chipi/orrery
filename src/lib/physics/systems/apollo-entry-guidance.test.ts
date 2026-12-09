import { describe, it, expect } from 'vitest';
import {
  CMC_ENTRY,
  FINAL_REFERENCE,
  cmcD0Fps2,
  cmcKaFps2,
  createApolloEntryComputer,
  type CmcSense,
} from './apollo-entry-guidance';

const G = 32.2;
const sense = (o: Partial<CmcSense>): CmcSense => ({
  vFps: 36000,
  rdotFps: -2000,
  dFps2: 0,
  rangeToGoNmi: 1200,
  latAngRad: 0,
  ...o,
});

describe('the flown constants reproduce Apollo 10', () => {
  // Apollo 10 entry postflight (MSC-00126 Supp. 10, §3.1.1): "The values of KA and DO, based on
  // the TM tape inertial velocity at 0.05g, were 1.468g's and 4.0272g's". The report gives no speed
  // at 0.05 g, so the test takes the one that reproduces D0 and checks KA against it.
  it('D0 and KA at the 0.05 g speed', () => {
    const v = CMC_ENTRY.vsatFps * Math.sqrt(1 + (4.0272 * G - CMC_ENTRY.ka4Fps2) / CMC_ENTRY.ka3);
    expect(v).toBeGreaterThan(36314); // the entry-interface speed, before gravity adds to it
    expect(v).toBeLessThan(36500);
    expect(cmcD0Fps2(v) / G).toBeCloseTo(4.0272, 3);
    expect(Math.abs(cmcKaFps2(v) / G / 1.468 - 1)).toBeLessThan(0.015);
  });

  it('the final-phase reference decodes to the listing and R-532 values', () => {
    expect(FINAL_REFERENCE).toHaveLength(13);
    expect(FINAL_REFERENCE[12].vFps).toBeCloseTo(35000, -1); // "HIGHVELOCITY FOR SAFETY"
    expect(FINAL_REFERENCE[0].rdotRefFps).toBeCloseTo(-690.5, 0); // R-532: -693
    expect(FINAL_REFERENCE[0].dRefFps2).toBeCloseTo(41.1, 1); // R-532: 42.6
    expect(FINAL_REFERENCE[0].dRdRdot).toBeCloseTo(0.0025, 4); // R-532: .002591
    expect(FINAL_REFERENCE[11].rtogoNmi).toBeCloseTo(643, 0); // R-532: 643.0
    for (let i = 1; i < 13; i += 1)
      expect(FINAL_REFERENCE[i].vFps).toBeGreaterThan(FINAL_REFERENCE[i - 1].vFps);
  });
});

describe('the programs, cycle by cycle', () => {
  it('holds lift up below 0.05 g and through the initial roll, then flies constant drag', () => {
    const cmc = createApolloEntryComputer(0.3);
    // A steep lunar return (γ ≈ 6°) starts lift up; a shallow one would start lift down.
    const steep = { rdotFps: -3800 };
    expect(cmc.step(sense({ ...steep, dFps2: 0.5 }))).toMatchObject({ program: 63, rollDeg: 0 });
    expect(cmc.step(sense({ ...steep, dFps2: 2 }))).toMatchObject({
      phase: 'initial-roll',
      rollDeg: 0,
    });
    // Past KA, sinking fast: the constant-drag law still wants full lift up (drag below D0 is
    // outweighed by the sink-rate term).
    const c = cmc.step(sense({ dFps2: 60, rdotFps: -1500 }));
    expect(c.phase).toBe('constant-drag');
    expect(Math.abs(c.rollDeg)).toBeLessThan(1);
  });

  it('caps the roll at 90° above 5.44 g (no lift down)', () => {
    const cmc = createApolloEntryComputer(0.3);
    cmc.step(sense({ dFps2: 2, rdotFps: -3800 }));
    // Climbing out of the first pulse still above 6 g with the target far: HUNTEST predicts an
    // overshoot and flies constant drag, which wants lift down; the cap holds 90°.
    const c = cmc.step(sense({ dFps2: 6 * G, rdotFps: 300, vFps: 31000, rangeToGoNmi: 900 }));
    expect(c.huntest).toBe(true);
    expect(c.phase).toBe('constant-drag');
    expect(Math.abs(c.rollDeg)).toBeCloseTo(90, 0);
  });

  it('hands over to HUNTEST when the sink rate rises above −700 ft/s', () => {
    const cmc = createApolloEntryComputer(0.3);
    cmc.step(sense({ dFps2: 2, rdotFps: -3800 }));
    expect(cmc.step(sense({ dFps2: 4 * G, rdotFps: -900, vFps: 33000 })).huntest).toBe(false);
    const c = cmc.step(sense({ dFps2: 4 * G, rdotFps: -600, vFps: 32000 }));
    expect(c.huntest).toBe(true);
  });

  it('an orbital-speed entry goes straight to KEPLER, then the final phase at 6.5 ft/s²', () => {
    const cmc = createApolloEntryComputer(0.3);
    expect(cmc.step(sense({ vFps: 25800, dFps2: 2, rdotFps: -300 })).program).toBe(66);
    expect(
      cmc.step(sense({ vFps: 25700, dFps2: 7, rdotFps: -300, rangeToGoNmi: 600 })).program,
    ).toBe(67);
  });

  it('the g-limiter calls full lift up in the final phase when the sink rate would pass GMAX', () => {
    const cmc = createApolloEntryComputer(0.3);
    cmc.step(sense({ vFps: 20000, dFps2: 2, rdotFps: -300 }));
    // Overshooting the target badly would command lift down; at 7 g and sinking at 2,000 ft/s the
    // limiter overrides it.
    const c = cmc.step(sense({ vFps: 20000, dFps2: 7 * G, rdotFps: -2000, rangeToGoNmi: 10 }));
    expect(c.phase).toBe('final');
    expect(c.rollDeg).toBeCloseTo(0, 0);
  });

  it('reverses the roll when the crossrange leaves the deadband', () => {
    const cmc = createApolloEntryComputer(0.3);
    cmc.step(sense({ vFps: 20000, dFps2: 2, rdotFps: -300 }));
    const a = cmc.step(sense({ vFps: 20000, dFps2: 60, rdotFps: -300, rangeToGoNmi: 400 }));
    // Deadband at this speed: KLAT·VSQ = (0.3/24)·0.6 ≈ 0.0075 rad. Put the target well past it on
    // the side the roll is lifting away from (LATANG is positive to the left, roll to the right).
    const away = Math.sign(a.rollDeg) * 0.02;
    const b = cmc.step(
      sense({ vFps: 19990, dFps2: 60, rdotFps: -300, rangeToGoNmi: 398, latAngRad: away }),
    );
    expect(b.reversed).toBe(true);
    expect(Math.sign(b.rollDeg)).toBe(-Math.sign(a.rollDeg));
  });
});
