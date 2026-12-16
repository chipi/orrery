import { describe, expect, it } from 'vitest';
import { FILMSTRIP_ICON_KINDS, filmstripIconSvg } from './filmstrip-icons';
import { FLIGHT_MAPS } from './flight-maps';

describe('filmstrip silhouettes', () => {
  it('draws every kind a flight map uses', () => {
    const used = new Set(Object.values(FLIGHT_MAPS).flatMap((f) => f.film.map((c) => c.icon)));
    expect([...used].filter((k) => !FILMSTRIP_ICON_KINDS.includes(k))).toEqual([]);
  });

  it.each(FILMSTRIP_ICON_KINDS)('%s: a standalone SVG whose gradients are all defined', (kind) => {
    const svg = filmstripIconSvg(kind);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    const defined = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    const used = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((id) => !defined.has(id))).toEqual([]);
    expect(svg).not.toMatch(/NaN|undefined/);
  });
});
