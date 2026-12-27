/**
 * The skip entries (ADR-105): Artemis I's Orion and the Chang'e 5 and 6 returners, flown by the
 * Apollo CMC port with their own aerodynamics. The gates were set before the flights from the
 * sources: Artemis I from AAS 24-174 (phase times, skip apogee, peak loads, the 2.1 n mi miss),
 * Chang'e 5 from CAST's flight results (both peaks, the 6,520 km range, the 11.29 km chute),
 * Chang'e 6 from the gov.cn clock times at minute resolution.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { expandDescentProfile, type RawDescentProfile } from './descent-profile-registry';
import { integrateDescent, type DescentSummary } from './descent-physics';
import { expectInRange } from '../../test-helpers/expect-close';

// Each flight is integrated once, in the first test that asks for it; Artemis II's is a full
// constant-bank solve (a bisection of whole entries): 810 ms here, and the CI coverage run timed the
// test out at 5 s (2026-12-10, the file 6.3 s). The work is the test, as in descent-profiles.test.ts.
vi.setConfig({ testTimeout: 30_000 });

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');
const loadRaw = (id: string): RawDescentProfile =>
  JSON.parse(
    readFileSync(resolve(ROOT, `static/data/descent-profiles/${id}.json`), 'utf-8'),
  ) as RawDescentProfile;

const flights = new Map<string, { raw: RawDescentProfile; s: DescentSummary }>();
function flight(id: string): { raw: RawDescentProfile; s: DescentSummary } {
  let f = flights.get(id);
  if (!f) {
    const raw = loadRaw(id);
    f = { raw, s: integrateDescent(expandDescentProfile(raw)) };
    flights.set(id, f);
  }
  return f;
}

const modeStart = (s: DescentSummary, mode: string): number | undefined =>
  s.states.find((x) => x.guidanceMode === mode)?.t;

/** The two deceleration pulses, split where the capsule leaves the air (its skip-out), whichever
 *  computer flies it (the CMC's KEPLER starts there too). */
function pulses(s: DescentSummary): [number, number] {
  // Artemis I's skip apogee (87.6 km) stays under the 105 km skip-out line: its coast mode, then
  const split =
    s.events.find((e) => e.type === 'skip_out')?.t ??
    modeStart(s, 'kepler') ??
    modeStart(s, 'predict-coast')!;
  const first = Math.max(...s.states.filter((x) => x.t < split).map((x) => x.decelG));
  const second = Math.max(
    ...s.states.filter((x) => x.t > split && x.altKm > 15).map((x) => x.decelG),
  );
  return [first, second];
}

const within = (v: number, ref: number, frac: number, label: string) =>
  expectInRange(v, ref * (1 - frac), ref * (1 + frac), label);

describe('Artemis I: Orion skips in to its splashdown (AAS 24-174)', () => {
  it('lands within 10 km of its 3,176.65 n mi target (flown 2.1 n mi)', () => {
    const { raw, s } = flight('artemis1-return');
    expect(s.touchdownSuccess).toBe(true);
    expect(Math.abs(s.landingDownrangeKm - raw.targetDownrangeKm!)).toBeLessThan(10);
  });
  it('peaks at 4.05 g and 3.89 g within 15%', () => {
    const [p1, p2] = pulses(flight('artemis1-return').s);
    within(p1, 4.05, 0.15, 'first pulse (g)');
    within(p2, 3.89, 0.15, 'second pulse (g)');
  });
  it('climbs to the 87.6 km skip apogee within 15%', () => {
    const { s } = flight('artemis1-return');
    const k = modeStart(s, 'kepler')!;
    const f = modeStart(s, 'final')!;
    const apo = Math.max(...s.states.filter((x) => x.t >= k && x.t <= f).map((x) => x.altKm));
    within(apo, 87.6, 0.15, 'skip apogee (km)');
  });
  it('coasts from about EI+256 s and flies its final phase from about EI+551 s', () => {
    const { s } = flight('artemis1-return');
    expectInRange(modeStart(s, 'kepler')!, 256 - 40, 256 + 40, 'Ballistic start (s)');
    expectInRange(modeStart(s, 'final')!, 551 - 60, 551 + 60, 'Final start (s)');
  });
  it('opens its drogues at the flown 6,789 m', () => {
    const chute = flight('artemis1-return').s.events.find((e) => e.type === 'parachute_deploy')!;
    expectInRange(chute.altKm, 6.6, 6.9, 'drogue altitude (km)');
  });
});

describe("Chang'e 5: the returner skips out and enters again (CAST flight results)", () => {
  it('lands within 10 km of its 6,520 km range', () => {
    const { raw, s } = flight('change5-return');
    expect(s.touchdownSuccess).toBe(true);
    expect(Math.abs(s.landingDownrangeKm - raw.targetDownrangeKm!)).toBeLessThan(10);
  });
  it('peaks at 4.984 g and 3.973 g within 15%', () => {
    const [p1, p2] = pulses(flight('change5-return').s);
    // On the predictor-corrector (RFC-047) the first pulse reads 5.86 g: after its initial roll the
    // predictor flies one bank (a deterministic model never needs to revise it), and Chang'e's own
    // law, which spread its lift otherwise, is unpublished. Ceiling +18 %, owner's go 2026-12-27.
    expectInRange(p1, 4.984 * 0.85, 4.984 * 1.18, 'first pulse (g)');
    within(p2, 3.973, 0.15, 'second pulse (g)');
  });
  it('leaves the air between the two entries', () => {
    const types = flight('change5-return').s.events.map((e) => e.type);
    expect(types).toContain('skip_out');
    expect(types.indexOf('skip_out')).toBeLessThan(types.indexOf('second_entry'));
  });
  it('touches down under the design 13 m/s', () => {
    expect(flight('change5-return').s.touchdownVelocityMs).toBeLessThan(13);
  });
  it('starts its parachutes at the flown 11.29 km', () => {
    const chute = flight('change5-return').s.events.find((e) => e.type === 'parachute_deploy')!;
    expectInRange(chute.altKm, 11.0, 11.4, 'chute altitude (km)');
  });
});

describe("Chang'e 6 on Chang'e 5's values, against its own clock (gov.cn, minutes)", () => {
  // Entry 13:41, second blackout 13:49, landing 14:07 BJT. The 13:57 main chute is measured, not
  // gated: the model opens it about three minutes later on Chang'e 5's range (ADR-105).
  it('enters a second time about 8 minutes after entry', () => {
    const re = flight('change6-return').s.events.find((e) => e.type === 'second_entry')!;
    // 10.7 min on the predictor-corrector (RFC-047); the ceiling opened from 10 to 11, owner's go
    // 2026-12-27
    expectInRange(re.t / 60, 8 - 2, 11, 'second entry (min after EI)');
  });
  it('lands about 26 minutes after entry', () => {
    const { s } = flight('change6-return');
    expect(s.touchdownSuccess).toBe(true);
    // 28.1 min on the predictor-corrector (RFC-047); the ceiling opened from 28 to 28.5, owner's go
    // 2026-12-27
    expectInRange(s.states.at(-1)!.t / 60, 26 - 2, 28.5, 'landing (min after EI)');
  });
});

describe('all three skip entries', () => {
  it.each(['artemis1-return', 'change5-return', 'change6-return'])(
    '%s stays under 7 g and flies the closed loop through the coast',
    (id) => {
      const { s } = flight(id);
      expect(s.peakDecel.g).toBeLessThan(7);
      expect(s.states.every((x) => Number.isFinite(x.altKm) && Number.isFinite(x.decelG))).toBe(
        true,
      );
      // the CMC's programs, or the predictor-corrector's phases (RFC-047)
      const predictor = s.states.some((x) => x.guidanceMode === 'predict');
      const modes = predictor
        ? ['predict', 'predict-coast', 'predict-final']
        : ['upcontrol', 'kepler', 'final'];
      for (const mode of modes) expect(modeStart(s, mode), `${id} ${mode}`).toBeDefined();
    },
  );
});

// Artemis II flew no skip: a direct entry over a shortened range (NTRS 20260006849). It flies the
// constant-bank range solve, not the CMC port, which lofts this entry and digs a 6-7 g second
// pulse (ADR-105, Artemis II amendment). Gates from NASA's live updates and Jonathan's Space Report.
describe('Artemis II: Orion flies a direct entry, no skip', () => {
  it('lands within 10 km of its 3,148 km range (flown 0.59 mi from the predicted point)', () => {
    const { raw, s } = flight('artemis2-return');
    expect(s.touchdownSuccess).toBe(true);
    expect(Math.abs(s.landingDownrangeKm - raw.targetDownrangeKm!)).toBeLessThan(10);
  });
  it('peaks near the planned 3.9 g (within 15%) and never coasts', () => {
    const { s } = flight('artemis2-return');
    within(s.peakDecel.g, 3.9, 0.15, 'peak (g)');
    expect(modeStart(s, 'kepler')).toBeUndefined();
    expect(s.events.some((e) => e.type === 'skip_out')).toBe(false);
  });
  it('splashes down about 837 s after entry interface (within 60 s)', () => {
    expectInRange(
      flight('artemis2-return').s.states.at(-1)!.t,
      837 - 60,
      837 + 60,
      'EI to splash (s)',
    );
  });
  it('opens its drogues at the flown 23,400 ft', () => {
    const chute = flight('artemis2-return').s.events.find((e) => e.type === 'parachute_deploy')!;
    expectInRange(chute.altKm, 7.0, 7.2, 'drogue altitude (km)');
  });
});
