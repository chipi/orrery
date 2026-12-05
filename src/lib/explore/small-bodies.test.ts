import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { eclipticToScene } from '$lib/scale';
import { SMALL_BODIES, sampleOrbitPoints, smallBodyById, smallBodyPosition } from './small-bodies';

const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const scene = (v: [number, number, number]) => {
  const [x, y, z] = eclipticToScene({ x: v[0], y: v[1], z: v[2] });
  return { x, y, z };
};
const angleDeg = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  (Math.acos(
    Math.min(
      1,
      (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z)),
    ),
  ) *
    180) /
  Math.PI;

const TODAY = Date.UTC(2026, 11, 4);
const shown = SMALL_BODIES.filter((b) => b.id !== 'pluto');
const closed = shown.filter((b) => b.type !== 'interstellar');
const interstellar = shown.filter((b) => b.type === 'interstellar');

describe('small bodies', () => {
  it('loads the catalogue and indexes it by id', () => {
    expect(closed.length).toBeGreaterThan(0);
    expect(interstellar.length).toBeGreaterThan(0);
    for (const b of SMALL_BODIES) expect(smallBodyById.get(b.id)).toBe(b);
  });

  it('Pluto, in the catalogue but drawn as a planet, is where the planet model puts it', () => {
    const p = smallBodyPosition(smallBodyById.get('pluto')!, TODAY);
    // Horizons, Pluto (999), 2026-12-04: (20.135, -29.302, -2.688) AU.
    expect(angleDeg(p, scene([20.135, -29.302, -2.688]))).toBeLessThan(0.05);
  });

  it('every body shown has a Horizons orbit', () => {
    for (const b of shown) expect(() => smallBodyPosition(b, TODAY)).not.toThrow();
  });

  it('a closed orbit samples to a ring that closes on itself; an interstellar one stays open', () => {
    for (const b of closed) {
      const pts = sampleOrbitPoints(b, 360, TODAY);
      expect(pts).toHaveLength(361);
      expect(dist(pts[0]!, pts[360]!)).toBeLessThan(1e-6);
    }
    for (const b of interstellar) {
      const pts = sampleOrbitPoints(b, 200, TODAY);
      expect(dist(pts[0]!, pts[200]!)).toBeGreaterThan(100);
    }
  });

  it('a body sits on the ring drawn for the same date', () => {
    for (const b of shown) {
      for (const t of [TODAY, Date.UTC(2015, 0, 1), Date.UTC(1986, 2, 9)]) {
        // A hyperbola runs out to 150 AU: sample it finer so the spacing is under the tolerance.
        const ring = sampleOrbitPoints(b, b.type === 'interstellar' ? 40000 : 4000, t);
        const p = smallBodyPosition(b, t);
        if (b.type === 'interstellar' && Math.hypot(p.x, p.y, p.z) > 500) continue;
        expect(Math.min(...ring.map((r) => dist(r, p))), `${b.id}`).toBeLessThan(1);
      }
    }
  });
});

// JPL Horizons, heliocentric ecliptic J2000 (AU), 2026-12-04 00:00 TDB; raw replies in
// docs/wip/2026-12-04-explore-paths/horizons/small-bodies/<id>-today.txt.
const HORIZONS_TODAY: Record<string, [number, number, number]> = {
  ceres: [-0.3932, 2.5926, 0.1545],
  '67p': [0.2972, -4.223, -0.2419],
  halley: [-19.3205, 27.4757, -9.8454],
  oumuamua: [50.71, 8.0532, 21.4824],
  arrokoth: [19.1045, -38.5534, 1.2483],
  eris: [85.0515, 39.7512, -17.1835],
  bennu: [0.1244, -1.3051, -0.1383],
  eurybates: [-4.3596, -3.5102, 0.0651],
};

describe('small bodies stand where Horizons puts them', () => {
  for (const [id, v] of Object.entries(HORIZONS_TODAY)) {
    it(`${id} today`, () => {
      const p = smallBodyPosition(smallBodyById.get(id)!, TODAY);
      expect(angleDeg(p, scene(v))).toBeLessThan(0.1);
      const h = scene(v);
      expect(Math.abs(Math.hypot(p.x, p.y, p.z) - Math.hypot(h.x, h.y, h.z))).toBeLessThan(0.5);
    });
  }

  it('ʻOumuamua moves on: near the Sun at its 2017 perihelion, about 56 AU out today', () => {
    const b = smallBodyById.get('oumuamua')!;
    const peri = smallBodyPosition(b, Date.UTC(2017, 8, 9));
    expect(Math.hypot(peri.x, peri.y, peri.z)).toBeLessThan(scene([0.26, 0, 0]).x + 2);
    const now = smallBodyPosition(b, TODAY);
    expect(Math.hypot(now.x, now.y, now.z)).toBeGreaterThan(scene([50, 0, 0]).x);
  });

  // The mission paths meet their small bodies: each labelled visit lands on the body that date.
  const VISITS: Array<[string, RegExp, string]> = [
    ['dawn', /vesta/i, 'vesta'],
    ['dawn', /ceres/i, 'ceres'],
    ['rosetta', /67P/, '67p'],
    ['hayabusa2', /ryugu/i, 'ryugu'],
    ['new-horizons', /arrokoth/i, 'arrokoth'],
    ['giotto', /halley/i, 'halley'],
    ['vega-1', /halley/i, 'halley'],
    ['vega-2', /halley/i, 'halley'],
  ];
  for (const [path, label, body] of VISITS) {
    it(`${path}: the ${body} visit is on ${body}`, () => {
      const data = JSON.parse(readFileSync(`static/data/trajectories/${path}.json`, 'utf8'));
      const visits = data.waypoints.filter(
        (w: { label?: string }) => w.label && label.test(w.label),
      );
      expect(visits.length).toBeGreaterThan(0);
      for (const w of visits) {
        const p = smallBodyPosition(smallBodyById.get(body)!, Date.parse(w.date));
        expect(dist(p, scene([w.x, w.y, w.z])), `${w.label} ${w.date}`).toBeLessThan(3);
      }
    });
  }
});
