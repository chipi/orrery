import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { eclipticToScene, planetSceneOrbit, planetScenePosition } from './explore-scene';

const PLANET_LABEL = /\b(Mercury|Venus|Earth|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)\b/;

// The /explore planets stand where JPL's elements put them on the sim date, on the mission paths'
// projection: every planet flyby point of a Horizons-built path lands on its planet.
describe('/explore planets from JPL elements', () => {
  it('Earth at the 2020 March equinox is at ecliptic longitude 180° (scene -x)', () => {
    const [x, y, z] = planetScenePosition('earth', Date.UTC(2020, 2, 20, 3, 50));
    expect(Math.atan2(z, x) * (180 / Math.PI)).toBeCloseTo(180, 0);
    expect(Math.abs(y)).toBeLessThan(0.01);
  });

  it('Pluto (Horizons elements) is where Horizons put it at the New Horizons flyby', () => {
    // Horizons, Pluto (999), 2015-07-14 00:00 TDB: (8.001, -31.902, 1.098) AU.
    const [x, , z] = planetScenePosition('pluto', Date.UTC(2015, 6, 14));
    const lon = Math.atan2(z, x) * (180 / Math.PI);
    expect(lon).toBeCloseTo(Math.atan2(-31.902, 8.001) * (180 / Math.PI), 0);
  });

  it('a body without elements is an error, not a silent circle', () => {
    expect(() => planetScenePosition('ceres', Date.now())).toThrow();
  });

  it('the planet lies on its own orbit ring', () => {
    const t = Date.UTC(2026, 11, 4);
    const p = planetScenePosition('mars', t);
    const ring = planetSceneOrbit('mars', t, 2048);
    const nearest = Math.min(...ring.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])));
    expect(nearest).toBeLessThan(0.5);
  });

  const files = readdirSync('static/data/trajectories').filter((f) => !f.endsWith('-tour.json'));
  for (const f of files) {
    const data = JSON.parse(readFileSync(`static/data/trajectories/${f}`, 'utf8'));
    if (!data.positions_source?.includes('Horizons')) continue;
    const flybys = data.waypoints.filter(
      (w: { label?: string }) =>
        w.label &&
        PLANET_LABEL.test(w.label) &&
        !/orbit|launch|arrival|finale|insertion/i.test(w.label),
    );
    if (!flybys.length) continue;
    it(`${f}: each planet flyby point is on its planet`, () => {
      for (const w of flybys) {
        const id = w.label.match(PLANET_LABEL)![1].toLowerCase();
        const planet = planetScenePosition(id, Date.parse(w.date));
        const point = eclipticToScene(w);
        const gap = Math.hypot(point[0] - planet[0], point[1] - planet[1], point[2] - planet[2]);
        expect(gap, `${w.label} ${w.date}`).toBeLessThan(3);
      }
    });
  }
});
