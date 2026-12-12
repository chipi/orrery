import { describe, it, expect } from 'vitest';
import { ascentSummaryFor, integrateAscent } from './ascent-physics';
import { FALCON9_SAMPLE } from './ascent-profiles';

// Opening the launch on /fly integrated the same ascent twice in one frame, once for the play bar
// and once in LaunchScene: 70 % of a 1.35 s stop on a 4x-throttled phone profile (STS-1,
// production build, 2026-12-11). Both now share one summary per profile.
describe('ascentSummaryFor', () => {
  it('integrates a profile once and hands every caller the same summary', () => {
    const p = { ...FALCON9_SAMPLE };
    expect(ascentSummaryFor(p)).toBe(ascentSummaryFor(p));
  });

  it('is the summary integrateAscent computes', () => {
    const p = { ...FALCON9_SAMPLE };
    const own = integrateAscent(p);
    const shared = ascentSummaryFor(p);
    expect(shared.totalDurationS).toBe(own.totalDurationS);
    expect(shared.events).toEqual(own.events);
    expect(shared.states.length).toBe(own.states.length);
  });

  it('keeps a new profile object apart from an earlier one', () => {
    const a = { ...FALCON9_SAMPLE };
    const b = { ...FALCON9_SAMPLE };
    expect(ascentSummaryFor(a)).not.toBe(ascentSummaryFor(b));
  });
});
