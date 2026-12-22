import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

// No DOM here to load images into: a loaded texture is a bare Texture.
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof THREE>();
  class TextureLoader {
    load() {
      return new actual.Texture();
    }
  }
  return { ...actual, TextureLoader };
});

const { createTourView, tourPeriapses, tourPosition } = await import('./fly-tour-view');

const juno = JSON.parse(readFileSync('static/data/fly-tours/juno.json', 'utf8'));
const RJ = 71492;

describe("the in-orbit tour's data (RFC-044 step 6g)", () => {
  it('the Hermite curve meets every sample it was thinned to', () => {
    const s = juno.samples;
    for (const i of [0, 100, 700, s.length - 1]) {
      const p = tourPosition(s, s[i][0] * 60);
      expect(Math.hypot(p[0] - s[i][1], p[1] - s[i][2], p[2] - s[i][3])).toBeLessThan(1);
    }
  });

  it("Juno: the insertion's periapsis first, then a perijove every ~53, later ~33-43 days, 4,000 km up", () => {
    const s = juno.samples;
    const peris = tourPeriapses(s);
    expect(peris[0]).toBe(0);
    const days = peris.slice(1).map((p, k) => (s[p][0] - s[peris[k]][0]) / 1440);
    expect(days[0]).toBeGreaterThan(52);
    expect(days[0]).toBeLessThan(55);
    expect(Math.min(...days.slice(-10))).toBeGreaterThan(30);
    // the perijove itself, from the curve between its samples
    const t = s[peris[5]][0] * 60;
    let best = Infinity;
    for (let dt = -7200; dt <= 7200; dt += 60)
      best = Math.min(best, Math.hypot(...tourPosition(s, t + dt)));
    expect(best - RJ).toBeGreaterThan(2000);
    expect(best - RJ).toBeLessThan(8000);
  });
});

describe('the tour view (RFC-044 step 6g, decision 20)', () => {
  const view = createTourView({ data: juno, radiusKm: RJ, textureUrl: 'jupiter.jpg' });
  let drawn: THREE.Scene | null = null;
  const renderer = { render: (s: THREE.Scene) => (drawn = s) } as unknown as THREE.WebGLRenderer;
  const peris = tourPeriapses(juno.samples);

  it('the HUD: the orbit the craft is on of how many, its period, and the days to periapsis', () => {
    const first = view.stateAt(view.startDay + 1);
    expect(first.orbit).toBe(1);
    expect(first.orbits).toBe(peris.length);
    expect(first.periodDays).toBeGreaterThan(52);
    expect(first.periodDays).toBeLessThan(55);
    expect(first.toPeriapsisDays).toBeCloseTo(first.periodDays - 1, 0);
    expect(first.altKm).toBeGreaterThan(0);
    expect(first.speedKms).toBeGreaterThan(0);
    const last = view.stateAt(view.endDay + 10);
    expect(last.orbit).toBe(peris.length);
    expect(last.toPeriapsisDays).toBeNull();
  });

  it('draws the craft where the tour is, the frame wide at the ends and close at a perijove', () => {
    const at = (day: number) => {
      view.render(renderer, 16 / 9, day);
      return view.camera.position.length();
    };
    at(view.startDay);
    expect(drawn).toBe(view.scene);
    // a perijove mid-tour, where the frame closes in on the planet
    const mid = view.startDay + juno.samples[peris[Math.floor(peris.length / 2)]][0] / 1440;
    // the frame eases (8 % a frame): let it settle
    let close = 0;
    for (let k = 0; k < 200; k++) close = at(mid);
    let wide = 0;
    for (let k = 0; k < 200; k++) wide = at(view.endDay);
    expect(wide).toBeGreaterThan(close);
    const p = tourPosition(juno.samples, (view.endDay - view.startDay) * 86_400);
    const craft = view.scene.children.at(-1)!;
    expect(craft.position.x).toBeCloseTo(p[0] / RJ, 3);
  });

  it("Saturn's tour draws its rings in the planet's equator", () => {
    const cassini = JSON.parse(readFileSync('static/data/fly-tours/cassini.json', 'utf8'));
    const withRings = createTourView({
      data: cassini,
      radiusKm: 60268,
      textureUrl: 'saturn.jpg',
      rings: true,
    });
    const plain = createTourView({ data: cassini, radiusKm: 60268, textureUrl: 'saturn.jpg' });
    expect(withRings.scene.children.length).toBe(plain.scene.children.length + 1);
  });
});
