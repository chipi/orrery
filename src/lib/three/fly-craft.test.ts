// @vitest-environment jsdom
// the station kit paints its array cells on a canvas (Salyut 7 at launch)
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CRUISE_LM,
  FLY_CRAFT_MISSIONS,
  fitCraft,
  flyCraft,
  flyCruiseCraft,
  flyCraftInOrbit,
  flyCraftSource,
  lmFliesHome,
  preloadFlyCraft,
} from './fly-craft';
import { buildPayload } from './ascent-scene';

describe('fly-craft', () => {
  it('loads the showcase CSM for Apollo 9 and the ascent rides it at the rocket width', async () => {
    expect(flyCraft('apollo9')).toBeNull();
    expect(await preloadFlyCraft('apollo9')).toBe(true);
    const csm = flyCraft('apollo9');
    expect(csm?.userData.bodyDiameterM).toBeCloseTo(3.9, 0);
    const payload = buildPayload('apollo9', 100, 2);
    expect(payload.userData.isCapsule).toBe(true);
    const w = new THREE.Box3().setFromObject(payload).getSize(new THREE.Vector3());
    // Taller than wide (the full CSM, not the bare CM), body width ≈ 0.92 × the stage.
    expect(w.y).toBeGreaterThan(2 * 2 * 0.92);
  });

  it('fits every showcase cruise craft in at most 120 meshes (merged by material)', async () => {
    const over: string[] = [];
    for (const id of FLY_CRAFT_MISSIONS) {
      await preloadFlyCraft(id);
      const g = flyCraft(id);
      if (!g) continue;
      const fitted = fitCraft(g, 2);
      let n = 0;
      fitted.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.visible) n++;
      });
      if (n > 120) over.push(`${id} ${n}`);
    }
    expect(over).toEqual([]);
  }, 60_000);

  it('missions without a showcase craft resolve false', async () => {
    expect(await preloadFlyCraft('starship-demo')).toBe(false);
    expect(flyCraft('starship-demo')).toBeNull();
  });
});

describe('fly-craft: IM-1, MRO and Mariner 2 fly their own models', () => {
  it('maps each to its dedicated builder and loads a craft of the published size', async () => {
    expect(flyCraftSource('im-1')).toEqual(['landers', 'buildNovaC']);
    expect(flyCraftSource('mro')).toEqual(['mars-orbiters', 'mro']);
    expect(flyCraftSource('mariner2')).toEqual(['mars-orbiters', 'mariner-2']);
    for (const id of ['im-1', 'mro', 'mariner2']) expect(await preloadFlyCraft(id), id).toBe(true);
    const h = (id: string) =>
      new THREE.Box3().setFromObject(flyCraft(id)!).getSize(new THREE.Vector3());
    expect(h('im-1').y).toBeCloseTo(4.3, 0);
    expect(h('mariner2').y).toBeCloseTo(3.66, 0);
    expect(h('mro').x).toBeGreaterThan(10);
  });
});

describe('fly-craft map', () => {
  it('every mapped mission resolves to a built craft', async () => {
    for (const id of FLY_CRAFT_MISSIONS) {
      expect(await preloadFlyCraft(id), id).toBe(true);
      const g = flyCraft(id);
      const size = new THREE.Box3().setFromObject(g!).getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.y, size.z), id).toBeGreaterThan(0.3);
    }
    // Builds every mapped craft at full detail: ~1 s alone, past the 5 s default under coverage
    // with the whole suite running.
  }, 30_000);
});

describe('fly-craft: a mission flies its own craft wherever one exists', () => {
  it('only a mission with no 3D craft anywhere falls back to the generic glyph', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { SUPPORTED_MISSION_IDS } = await import('./interplanetary-spacecraft-models');
    const { CRUISE_MISSION_IDS } = await import('./lander-cruise-models');
    const families = import.meta.glob<{ SHOWCASE?: Record<string, unknown> }>([
      './showcase/*.ts',
      '!./showcase/*.test.ts',
    ]);
    const showcase = new Set<string>();
    for (const load of Object.values(families))
      for (const k of Object.keys((await load()).SHOWCASE ?? {})) showcase.add(k);
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) =>
          e.isDirectory()
            ? walk(path.join(d, e.name))
            : e.name.endsWith('.json') && e.name !== 'index.json'
              ? [path.join(d, e.name)]
              : [],
        );
    const generic: string[] = [];
    const missed: string[] = [];
    for (const f of walk('static/data/missions')) {
      const m = JSON.parse(fs.readFileSync(f, 'utf8')) as {
        id?: string;
        fleet_refs?: { id: string; role?: string }[];
      };
      if (!m.id) continue;
      const own =
        flyCraftSource(m.id) ||
        SUPPORTED_MISSION_IDS.includes(m.id) ||
        CRUISE_MISSION_IDS.includes(m.id);
      if (own) continue;
      generic.push(m.id);
      const model = (m.fleet_refs ?? []).find((r) => r.role !== 'launcher' && showcase.has(r.id));
      if (model) missed.push(`${m.id} -> ${model.id}`);
    }
    // A fleet craft with a showcase model must be mapped (fly-craft.ts FLY_CRAFT).
    expect(missed).toEqual([]);
    // No 3D craft exists for these (Starship Flight 5 is drawn by the launch scenes, and
    // Spectrum flights 1 and 2 have no flight block).
    expect(generic.sort()).toEqual(['spectrum-flight-1', 'spectrum-flight-2', 'starship-flight-5']);
  }, 60_000);
});

describe('fly-craft: the W5 cruise craft', () => {
  it('flies Apollo 11 to the Moon as the CSM docked nose-down on the LM', async () => {
    expect(await preloadFlyCraft('apollo11')).toBe(true);
    const stack = flyCruiseCraft('apollo11')!;
    expect(stack.children).toHaveLength(2);
    const [lm, csm] = stack.children;
    const lmBox = new THREE.Box3().setFromObject(lm);
    const csmBox = new THREE.Box3().setFromObject(csm);
    expect(csmBox.min.y).toBeGreaterThanOrEqual(lmBox.max.y - 1e-6);
    expect(csm.rotation.x).toBeCloseTo(Math.PI, 6);
    // the launch and the parking orbit fly the CSM alone
    expect(flyCraft('apollo11')!.children.length).toBeGreaterThan(0);
    expect(new THREE.Box3().setFromObject(flyCraft('apollo11')!).max.y).toBeLessThan(
      new THREE.Box3().setFromObject(stack).max.y,
    );
  });

  it('names the LM in the stack so the way home drops it, except Apollo 13 (Aquarius)', async () => {
    expect(await preloadFlyCraft('apollo11')).toBe(true);
    const stack = fitCraft(flyCruiseCraft('apollo11')!, 2);
    expect(stack.getObjectByName(CRUISE_LM)).toBeDefined();
    expect(lmFliesHome('apollo11')).toBe(false);
    expect(lmFliesHome('apollo17')).toBe(false);
    expect(lmFliesHome('apollo13')).toBe(true);
  });

  it('flies Lunokhod on its landing stage, ramps and lid stowed', async () => {
    expect(await preloadFlyCraft('luna17')).toBe(true);
    const g = flyCraft('luna17')!;
    expect(g.getObjectByName('rover')).toBeDefined();
    for (const name of ['ramps', 'lid']) {
      const parts: THREE.Object3D[] = [];
      g.traverse((o) => void (o.name === name && parts.push(o)));
      expect(parts.length, name).toBeGreaterThan(0);
      for (const p of parts) expect(p.visible, name).toBe(false);
    }
  });

  it('flies Chang’e 4 with its ramps stowed and Artemis on Orion', async () => {
    expect(await preloadFlyCraft('change4')).toBe(true);
    expect(flyCraft('change4')!.getObjectByName('ramps')!.visible).toBe(false);
    expect(flyCraftSource('artemis2')).toEqual(['capsules-commercial', 'orion']);
  });
});

describe('fly-craft: the W5 group C cruise stacks (docs/research/sources/2026-11-27-w5-cruise-sourced.md)', () => {
  const size = (id: string) =>
    new THREE.Box3().setFromObject(flyCraft(id)!).getSize(new THREE.Vector3());

  it('draws each stack at its published size', async () => {
    for (const id of ['curiosity', 'spirit', 'phoenix', 'insight', 'luna9'])
      expect(await preloadFlyCraft(id), id).toBe(true);
    // MSL press kit: 4.5 m aeroshell, 3.0 m stack.
    expect(size('curiosity').x).toBeCloseTo(4.5, 1);
    expect(size('curiosity').y).toBeCloseTo(3.0, 1);
    // MER press kit: 2.65 m by 1.6 m.
    expect(size('spirit').x).toBeCloseTo(2.65, 1);
    expect(size('spirit').y).toBeCloseTo(1.6, 1);
    // Phoenix press kit: 1.74 m tall, arrays spanning 3.6 m; InSight's span 3.4 m.
    expect(size('phoenix').y).toBeCloseTo(1.74, 1);
    expect(size('phoenix').x).toBeCloseTo(3.6, 1);
    expect(size('insight').x).toBeCloseTo(3.4, 1);
    // Luna 9: 2.7 m long.
    expect(size('luna9').y).toBeCloseTo(2.7, 1);
  });

  it('flies Schiaparelli on top of the TGO and Vikram on its propulsion module', async () => {
    expect(await preloadFlyCraft('schiaparelli')).toBe(true);
    expect(await preloadFlyCraft('chandrayaan3')).toBe(true);
    // TGO 3.2 m + the 1.8 m EDM above it.
    expect(size('schiaparelli').y).toBeGreaterThan(4.8);
    expect(size('chandrayaan3').y).toBeGreaterThan(2.5);
  });
});

describe('Apollo–Soyuz in orbit (W9)', () => {
  it('flies the docking scene’s pair: the CSM and its Docking Module on Soyuz 19, APAS faces met', async () => {
    expect(await preloadFlyCraft('apollo-soyuz')).toBe(true);
    const stack = flyCraftInOrbit('apollo-soyuz')!;
    stack.updateMatrixWorld(true);
    const ports: THREE.Vector3[] = [];
    stack.traverse((o) => {
      if (o.name === 'docking-port') ports.push(o.getWorldPosition(new THREE.Vector3()));
    });
    // Soyuz 19's and the Docking Module's APAS-75 faces, at one point
    expect(ports).toHaveLength(2);
    expect(ports[0].distanceTo(ports[1])).toBeLessThan(1e-6);
    expect(stack.getObjectByName('docking-module')).toBeTruthy();
    // the CSM nose down above Soyuz
    expect(
      stack.getObjectByName('probe-tip')!.getWorldPosition(new THREE.Vector3()).y,
    ).toBeGreaterThan(ports[0].y);
  });
});
