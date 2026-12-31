import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { integrateAscent, sampleAscentAt, type LaunchProfile } from '../ascent/ascent-physics';
import { integrateDescent, sampleDescentAt } from '../descent/descent-physics';
import { expandDescentProfile, type RawDescentProfile } from '../descent/descent-profile-registry';
import { GUIDANCE } from './ascent-guidance';

const launch = (id: string): LaunchProfile =>
  JSON.parse(readFileSync(`static/data/launch-profiles/${id}.json`, 'utf8')) as LaunchProfile;
const descent = (id: string) =>
  integrateDescent(
    expandDescentProfile(
      JSON.parse(
        readFileSync(`static/data/descent-profiles/${id}.json`, 'utf8'),
      ) as RawDescentProfile,
    ),
  );
/** The modes in the order they first fly. */
const sequence = (modes: (string | undefined)[]): (string | undefined)[] =>
  modes.filter((m, i) => i === 0 || m !== modes[i - 1]);

describe('each trajectory sample says which flight computer flew it', () => {
  it('Saturn V: the pitch table, then the closed-loop law above the handover', () => {
    const s = integrateAscent(launch('saturn-v'));
    const seq = sequence(s.states.map((x) => x.guidanceMode));
    expect(seq[0]).toBe('table');
    expect(seq).toContain('closed-loop');
    const first = s.states.find((x) => x.guidanceMode === 'closed-loop')!;
    expect(first.altKm * 1000).toBeGreaterThan(GUIDANCE.handoverAltM);
  });

  it('Atlas V: its weak Centaur latches onto PEG', () => {
    const s = integrateAscent(launch('atlas-v'));
    expect(s.states.some((x) => x.guidanceMode === 'peg')).toBe(true);
  });

  it('with guidance switched off, every sample is the table', () => {
    const s = integrateAscent(launch('atlas-v'), { openLoop: true });
    expect(new Set(s.states.map((x) => x.guidanceMode))).toEqual(new Set(['table']));
  });

  it("Apollo 11's return at 11 km/s: the CMC's programs in their flown order", () => {
    const s = descent('apollo11-splashdown');
    const seq = sequence(s.states.map((x) => x.guidanceMode).filter(Boolean));
    // P64's initial roll (lift up), constant drag once the drag passes KA, P65 UPCONTROL for the
    // skip Apollo 11 flew, then P67 to the target (ADR-104). Each program runs once: no going back.
    expect(seq).toEqual(['lift-up', 'constant-drag', 'upcontrol', 'final']);
    const cd = s.states.find((x) => x.guidanceMode === 'constant-drag')!;
    expect(cd.t).toBeLessThan(s.peakDecel.t);
  });

  // Every Apollo CM flew the CMC's entry program, Earth-orbit entries too (0.9.17): below VFINAL1
  // (27,000 ft/s) HUNTEST hands to KEP2, which idles until Q7F's drag, then the final phase.
  it('Apollo 7 at orbital speed: the CMC closed loop, initial roll then the final phase', () => {
    const s = descent('apollo7');
    expect(s.states.some((x) => x.guidanceMode === 'final')).toBe(true);
    expect(s.states.some((x) => x.guidanceMode === 'upcontrol')).toBe(false);
    expect(s.states.some((x) => x.guidanceMode === 'range')).toBe(false);
  });

  it('Soyuz at orbital speed: the fixed-bank range control, not the CMC closed loop', () => {
    const s = descent('soyuz-tm-31');
    expect(s.states.some((x) => x.guidanceMode === 'range')).toBe(true);
    expect(s.states.some((x) => x.guidanceMode === 'final')).toBe(false);
    // The range solve flies about ten full Soyuz descents: 2.0 s with coverage locally; CI ran this
    // file 7.9 s and timed this case out at 5 s in three of four runs (PR 686, 0.9.17).
  }, 15_000);

  it("Apollo 11's landing: the throttle flies the powered descent", () => {
    const s = descent('apollo11');
    expect(s.states.some((x) => x.guidanceMode === 'throttle')).toBe(true);
    expect(s.states.some((x) => x.guidanceMode === 'lift-up' || x.guidanceMode === 'range')).toBe(
      false,
    );
  });
});

describe('the HUD reads the mode between samples too', () => {
  it('sampleAscentAt and sampleDescentAt carry guidanceMode', () => {
    const a = integrateAscent(launch('saturn-v'));
    expect(sampleAscentAt(a.states, 10.3).guidanceMode).toBe('table');
    const d = descent('apollo11-splashdown');
    expect(sampleDescentAt(d.states, 40.25).guidanceMode).toBe('lift-up');
  });
});
