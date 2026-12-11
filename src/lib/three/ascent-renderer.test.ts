import { describe, it, expect } from 'vitest';
import { configFor } from '$lib/quality/quality-tier';
import { actPipeline } from './ascent-renderer';

// The acts (launch, descent, coast, deploy, returns) drew at a fixed pixel ratio of 2 through film
// grain, vignette and output passes on every quality tier, while the cruise follows the tier: on a
// minimal-tier phone about 7x the cruise's pixels plus three full-screen passes. STS-1's launch
// ran at about 5 fps on a 4x-throttled phone profile against 60 for the cruises (2026-12-11).
describe('actPipeline', () => {
  it('draws at the tier pixel ratio, as the cruise does', () => {
    expect(actPipeline(configFor('minimal'), 3, false).pixelRatio).toBe(0.75);
    expect(actPipeline(configFor('medium'), 3, false).pixelRatio).toBe(1.25);
    expect(actPipeline(configFor('high'), 3, false).pixelRatio).toBe(2);
    expect(actPipeline(configFor('high'), 1, false).pixelRatio).toBe(1);
  });

  it('skips the post stack on the tiers that have none', () => {
    for (const tier of ['minimal', 'low'] as const) {
      const p = actPipeline(configFor(tier), 3, false);
      expect(p.composer).toBe(false);
      expect(p.film).toBe(false);
      expect(p.vignette).toBe(false);
    }
  });

  it('keeps grain and vignette where the tier has them', () => {
    const p = actPipeline(configFor('medium'), 3, false);
    expect(p).toMatchObject({ composer: true, film: true, vignette: true });
  });

  it('keeps a composer for a fisheye shot whatever the tier', () => {
    expect(actPipeline(configFor('minimal'), 3, true).composer).toBe(true);
  });
});
