import { beforeAll, describe, expect, it } from 'vitest';
import { overwriteGetLocale } from '$lib/paraglide/runtime';
import { getFlightMap, renderFlightMap, type ShownFlightMap } from './flight-maps';
import { loadLabMessages, t } from './t';

/** A map as an English reader sees it. */
const shown = (goal: string): ShownFlightMap => renderFlightMap(getFlightMap(goal)!, t, 'en-US');
const met = (goal: string, name: string): string =>
  shown(goal).events.find((e) => e.name === name)!.met;

beforeAll(async () => {
  overwriteGetLocale(() => 'en-US');
  await loadLabMessages('en-US');
});

describe('flight-map times carry their source', () => {
  it("reach-orbit: Apollo 11's ascent (NASA SP-4029)", () => {
    expect(met('reach-orbit', 'MAX-Q')).toBe('T+01:23');
    expect(met('reach-orbit', 'Stage separation')).toBe('T+02:42');
    expect(met('reach-orbit', 'Second-stage cutoff')).toBe('T+09:08');
    expect(met('reach-orbit', 'Orbit insertion')).toBe('T+11:49');
  });

  it('apollo-round-trip: powered descent at GET 102:33, not DOI at 101:36 (70-FM-20)', () => {
    expect(met('apollo-round-trip', 'Powered descent')).toBe('T+102:33');
    expect(met('apollo-round-trip', 'Midcourse correction')).toBe('T+26:45');
  });

  it("leave-the-solar-system: Voyager 2's years from NASA's dates", () => {
    expect(met('leave-the-solar-system', 'Uranus flyby')).toBe('L+8.4 yr');
    expect(met('leave-the-solar-system', 'Interstellar')).toBe('L+41.2 yr');
  });

  it("the grand tour's flyby speeds are Voyager 2's from JPL Horizons; Neptune slowed it", () => {
    const phys = (name: string): string =>
      shown('leave-the-solar-system').events.find((e) => e.name === name)!.physics;
    expect(phys('Jupiter flyby')).toMatch(/^10\.4 → 19\.4 km\/s/);
    expect(phys('Neptune flyby')).toMatch(/^18\.9 → 16\.7 km\/s · slowed$/);
  });

  it('the plan-a-mission verdict states the Sun-frame margin, not the old Δv sum', () => {
    const verdict = shown('plan-a-mission').events.at(-1)!;
    expect(verdict.physics).toContain('√(2µ/r)');
  });

  it('every map names where its times come from, or has none', () => {
    for (const g of [
      'apollo-round-trip',
      'reach-orbit',
      'reach-the-moon',
      'leave-the-solar-system',
    ]) {
      expect(shown(g).honesty).toMatch(/Apollo 11|Voyager 2/);
    }
  });
});

describe('the reach-the-moon map', () => {
  it("states Apollo 11's flown lunar orbit (SP-4029: 66.1 × 54.5 n mi), not a rounded circle", () => {
    const m = shown('reach-the-moon');
    const orbit = m.events.find((e) => e.name === 'Lunar orbit')!;
    expect(orbit.physics).toBe(
      `orbit ${Math.round(54.5 * 1.852)} × ${Math.round(66.1 * 1.852)} km altitude`,
    );
    expect(m.honesty).toContain('SP-4029');
  });
});

describe("the maps in the reader's language", () => {
  it('every text resolves to a message (no raw key left on any map)', () => {
    for (const g of [
      'apollo-round-trip',
      'get-to-mars',
      'leave-the-solar-system',
      'plan-a-mission',
      'reach-orbit',
      'reach-the-moon',
    ]) {
      const m = shown(g);
      const texts = [
        m.title,
        m.subtitle,
        m.honesty,
        ...m.bodies.map((b) => b.label),
        ...(m.orbits ?? []).flatMap((o) => (o.label ? [o.label] : [])),
        ...(m.limb ? [m.limb.label] : []),
        ...m.events.flatMap((e) => [e.name, e.met, e.physics]),
        ...m.film.map((c) => c.caption),
      ];
      for (const x of texts) expect(x, g).not.toMatch(/^lab\.|\{\w+\}/);
    }
  });

  it("kernel numbers take the locale's decimal mark", async () => {
    overwriteGetLocale(() => 'de');
    await loadLabMessages('de');
    const de = renderFlightMap(getFlightMap('leave-the-solar-system')!, t, 'de');
    expect(de.events.find((e) => e.n === 2)!.physics).toMatch(/^10,4 → 19,4 km\/s/);
    overwriteGetLocale(() => 'en-US');
  });
});
