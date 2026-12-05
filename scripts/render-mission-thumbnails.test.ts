import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getEarthOrbitCoast } from '../src/lib/orbital/earth-orbit-registry';
import { sceneFor, suborbitalSpanRad } from './render-mission-thumbnails';

describe('suborbital thumbnail arch', () => {
  it("spans the coast's own arc when the registry gives one: Starship Flight 5 goes 165 degrees around", () => {
    const c = getEarthOrbitCoast('starship-flight-5')!;
    expect((suborbitalSpanRad(c) * 180) / Math.PI).toBeCloseTo(165, 5);
  });
  it('keeps the short drawn hop for a suborbital flight with no arc (Freedom 7)', () => {
    const c = getEarthOrbitCoast('freedom-7')!;
    expect((suborbitalSpanRad(c) * 180) / Math.PI).toBeCloseTo(93.6, 5);
  });
});

describe('Sun mission thumbnail', () => {
  it('marks no ARRIVAL where the Roadster record ends: a Sun path ends with its data, not at a body', () => {
    const m = JSON.parse(readFileSync('static/data/missions/sun/falcon-heavy-demo.json', 'utf8'));
    const labels = sceneFor(m).marks.map((k) => k.label);
    expect(labels).toContain('LAUNCH');
    expect(labels.filter((l) => /ARRIVAL/.test(l))).toEqual([]);
  });
});
