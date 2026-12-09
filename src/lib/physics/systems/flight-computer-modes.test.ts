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

  it("Apollo 11's return at 11 km/s: lift held up through the first pulse, then range control", () => {
    const s = descent('apollo11-splashdown');
    const seq = sequence(s.states.map((x) => x.guidanceMode).filter(Boolean));
    // The hold is not latched: a second pulse within 10 % of the peak (6.03 g at 335 s against
    // 6.64 g at 80 s) holds lift up again for 16 s. Measured, as the kernel flies it today; whether
    // the hold should latch off after the first pulse is an open physics question.
    expect(seq).toEqual(['lift-up', 'range', 'lift-up', 'range']);
    const handover = s.states.find((x) => x.guidanceMode === 'range')!;
    expect(handover.t).toBeGreaterThan(s.peakDecel.t);
  });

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
