// @vitest-environment jsdom
import * as THREE from 'three';
import { beforeAll, describe, it, expect } from 'vitest';
import { buildDescentModel, flyingBounds, KNOWN_DESCENT_STACK_IDS } from './descent-models';
import {
  DETAILED_CAPSULE_IDS,
  DETAILED_DESCENT_LANDER_IDS,
  preloadDescentModels,
} from './descent-landers';
import { buildCapsuleById } from './capsule-models';

// The craft models load on demand (/fly awaits this before it builds a descent).
beforeAll(() => preloadDescentModels());

describe('buildDescentModel', () => {
  it('skycrane stack (Curiosity) has rigging, descent stage, chute + a lander', () => {
    const m = buildDescentModel('curiosity', 'mars', 1);
    expect(m.skycraneRigging.children.length).toBeGreaterThan(0);
    expect(m.descentStage.children.length).toBeGreaterThan(0);
    expect(m.parachute.children.length).toBeGreaterThan(0);
    expect(m.lander.children.length).toBeGreaterThan(0);
    expect(m.root.children).toContain(m.lander);
  });

  it('Mars 3 draws no nozzle under the capsule (W8-S9: the braking rocket rode the lines)', () => {
    const m = buildDescentModel('mars3', 'mars', 1);
    expect(m.retro.children.length).toBe(0);
  });

  it('lunar stack (Apollo 11) has a retro + lander but no parachute', () => {
    const m = buildDescentModel('apollo11', 'moon', 1);
    expect(m.lander.children.length).toBeGreaterThan(0);
    // The detailed LM brings its own descent engine: the plume starts at its bell's exit, below
    // the descent stage and above the footpads.
    expect(m.lander.userData.engineExitY).toBeGreaterThan(0);
    expect(m.retroPlumeAnchor.position.y).toBe(m.lander.userData.engineExitY);
    expect(m.parachute.children.length).toBe(0); // vacuum — no chute
  });

  it('Apollo flies the central models: the detailed LM, and the detailed CSM docked on it', () => {
    const m = buildDescentModel('apollo11', 'moon', 1);
    let meshes = 0;
    m.lander.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes++));
    expect(meshes).toBeGreaterThan(150); // the Tier 0 silhouette had about 20
    const lm = new THREE.Box3().setFromObject(m.lander.children[0]); // the LM, not its flag
    const csm = new THREE.Box3().setFromObject(m.orbiter);
    expect(csm.min.y).toBeCloseTo(m.lander.userData.dockY, 2); // probe on the drogue
    // Real ratio: the CSM (11 m) is about 1.6 times the LM's height (7.04 m).
    expect((csm.max.y - csm.min.y) / (lm.max.y - lm.min.y)).toBeCloseTo(11 / 7.04, 1);
  });

  it('every robotic Moon and Mars landing flies its central model, deployables stowed', () => {
    const profiles = import.meta.glob<{ siteId: string; body: string }>(
      '../../../static/data/descent-profiles/*.json',
      { eager: true, import: 'default' },
    );
    const body = new Map(Object.values(profiles).map((p) => [p.siteId, p.body]));
    for (const id of DETAILED_DESCENT_LANDER_IDS) {
      const b = body.get(id);
      expect(b, `${id} has a descent profile`).toBeDefined();
      const m = buildDescentModel(id, b as 'moon' | 'mars', 1);
      let meshes = 0;
      let stowed = 0;
      m.lander.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes++;
        if (o.userData.surfaceOnly) stowed++;
      });
      expect(meshes, id).toBeGreaterThan(40); // the Tier 0 silhouettes had about 20
      if (
        ![
          'luna16',
          'luna24',
          'change5',
          'change6',
          'slim',
          'beresheet',
          'blue-moon-mk1',
          'hakuto-r-m1',
          'ispace-m2',
          'blue-ghost-m1',
          'im-1',
          'im-2',
          'viking1-lander',
          'schiaparelli',
          'beagle2', // its panels fold in the stack and open at petals_open; the arm never deployed
          'apollo11',
          'apollo12',
          'apollo14',
          'apollo15',
          'apollo16',
          'apollo17',
          'artemis4', // a rigid tank: nothing folds
          'artemis5', // a rigid lander: nothing folds
        ].includes(id)
      )
        expect(stowed, `${id}: its deployables are stowed in flight`).toBeGreaterThan(0);
    }
  });

  it('parachutes are drawn at their sourced size, and two-stage chutes swap at jettison', () => {
    const stageWidth = (m: ReturnType<typeof buildDescentModel>, stage: number): number => {
      m.root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      m.parachute.traverse((o) => {
        if (o.userData.chuteStage !== stage) return;
        o.traverse((x) => void ((x as THREE.Mesh).isMesh && box.expandByObject(x)));
      });
      return box.isEmpty() ? 0 : box.getSize(new THREE.Vector3()).x;
    };
    const size = (o: THREE.Object3D) =>
      new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    // Soyuz: one ~1,000 m² main (35.7 m) over the 2.24 m tall descent module.
    const soyuz = buildDescentModel('soyuz-11', 'earth', 1);
    expect(stageWidth(soyuz, 2) / size(soyuz.lander).y).toBeCloseTo(35.7 / 2.24, 0);
    expect(stageWidth(soyuz, 1)).toBeGreaterThan(0); // the drogues come first
    // Shenzhou: one 1,200 m² main (39.1 m) over a 2.52 m wide re-entry module.
    const sz = buildDescentModel('shenzhou-5', 'earth', 1);
    const szW = Math.max(size(sz.lander).x, size(sz.lander).z);
    expect(stageWidth(sz, 2) / szW).toBeCloseTo(39.1 / 2.52, 0);
    // Huygens: the 8.30 m main, then the 3.03 m stabiliser.
    const hu = buildDescentModel('huygens', 'titan', 1);
    expect(stageWidth(hu, 1) / stageWidth(hu, 2)).toBeCloseTo(8.3 / 3.03, 1);
    // Venera: one chute, cut at parachute_jettison, nothing after it.
    const ve = buildDescentModel('venera-13', 'venus', 1);
    expect(stageWidth(ve, 1)).toBeGreaterThan(0);
    expect(stageWidth(ve, 2)).toBe(0);
  });

  it('crewed returns come home in the central capsule models, at the old capsule size', () => {
    for (const [mission, family] of [
      ['friendship-7', 'mercury'],
      ['gemini4', 'gemini'],
      ['vostok-1', 'vostok'],
      ['voskhod-1', 'voskhod'],
      ['soyuz-11', 'soyuz'],
      ['apollo7', 'apollo-cm'],
      ['shenzhou-1', 'shenzhou'],
      ['inspiration4', 'dragon'],
    ] as const) {
      expect(DETAILED_CAPSULE_IDS, family).toContain(family);
      const old = buildCapsuleById(family);
      const m = buildDescentModel(mission, 'earth', 1);
      // The central model's descent module, not the old capsule.
      expect(m.lander.getObjectByName('descent-module'), mission).toBeDefined();
      expect(old.getObjectByName('descent-module'), mission).toBeUndefined();
      const h = (o: THREE.Object3D) =>
        new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y;
      // Mercury's retropack hangs below the shield and is dropped early: not part of the size.
      m.lander.getObjectByName('retropack')?.removeFromParent();
      expect(h(m.lander) / h(old), mission).toBeCloseTo(1, 2);
    }
  });

  it('Curiosity rides the central rover, its mast stowed until touchdown', () => {
    const m = buildDescentModel('curiosity', 'mars', 1);
    const rsm = m.lander.getObjectByName('rsm');
    expect(rsm?.userData.surfaceOnly).toBe(true);
  });

  it('airbag stack (Pathfinder) carries a hidden airbag cluster', () => {
    const m = buildDescentModel('mars-pathfinder', 'mars', 1);
    expect(m.airbags.children.length).toBeGreaterThan(0);
    expect(m.airbags.visible).toBe(false); // inflated by the scene at deploy
  });

  it('Venus stack builds an aeroshell heat-shield + reuses the Venera lander', () => {
    const m = buildDescentModel('venera-13', 'venus', 1);
    expect(m.heatshield.geometry).toBeTruthy();
    expect(m.lander.children.length).toBeGreaterThan(0);
  });

  it('Apollo 8 re-enters in the Apollo CM, not the Mercury fallback', () => {
    const m = buildDescentModel('apollo8', 'earth', 1);
    expect(m.lander.userData.capsuleId).toBe('apollo-cm');
  });

  it('Zhurong lands as the Tianwen-1 lander, not the generic Mars lander', () => {
    const own = buildDescentModel('zhurong', 'mars', 1).lander;
    const generic = buildDescentModel('no-such-site', 'mars', 1).lander;
    const n = (o: THREE.Object3D) => {
      let c = 0;
      o.traverse(() => c++);
      return c;
    };
    expect(n(own)).not.toBe(n(generic));
  });

  it('small-body touchdowns fly the mission craft, sized like the generic sampler', () => {
    const size = (o: THREE.Object3D) => {
      const v = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
      return Math.max(v.x, v.y, v.z);
    };
    const generic = buildDescentModel('no-such-site', 'bennu', 1).lander;
    for (const [id, body] of [
      ['osiris-rex', 'bennu'],
      ['hayabusa1', 'itokawa'],
      ['hayabusa2', 'ryugu'],
      ['near-shoemaker', 'eros'],
    ] as const) {
      const own = buildDescentModel(id, body, 1).lander;
      expect(own.children[0]?.children.length ?? 0, id).toBeGreaterThan(0);
      expect(Math.abs(size(own) - size(generic)) / size(generic), id).toBeLessThan(0.02);
    }
  });

  it('exposes the dedicated stack ids', () => {
    expect(KNOWN_DESCENT_STACK_IDS).toContain('curiosity');
    expect(KNOWN_DESCENT_STACK_IDS).toContain('viking1-lander');
  });
});

describe('the airbag stack (Pathfinder, Spirit, Opportunity)', () => {
  for (const id of ['mars-pathfinder', 'spirit', 'opportunity']) {
    it(`${id}: ball, bridle and chute to the 2.65 m aeroshell's scale`, () => {
      const m = buildDescentModel(id, 'mars', 1);
      const b = m.airbagBall!;
      expect(b).toBeDefined();
      // The aeroshell is drawn 0.84 vehicle lengths across, for its real 2.65 m.
      expect(b.k).toBeCloseTo(0.84 / 2.65, 6);
      expect(b.radius / b.k).toBeCloseTo(2.6, 6); // the 5.2 m ball
      expect(b.bridleLength / b.k).toBeCloseTo(20, 6); // the 20 m bridle
      expect(b.radPlumes).toHaveLength(3);
      // The lander rides in the ball, which holds the bags.
      expect(b.pivot.children).toContain(m.lander);
      expect(b.pivot.children).toContain(m.airbags);
      // Built with the side petals folded closed (the scene opens them at petals_open).
      expect(b.petals).toHaveLength(3);
      for (const pt of b.petals) expect(pt.rotation.x).toBeCloseTo(-b.petalClosedRad, 6);
      // Folded, the lander fits inside the aeroshell.
      b.pivot.removeFromParent(); // measured in the pivot's own frame, unrotated
      const lb = flyingBounds(m.lander);
      expect(Math.max(lb.max.x - lb.min.x, lb.max.z - lb.min.z) / b.k).toBeLessThan(2.65);
    });
  }

  it('MER folds into a regular tetrahedron, Pathfinder against its body', () => {
    const mer = buildDescentModel('spirit', 'mars', 1).airbagBall!;
    const pf = buildDescentModel('mars-pathfinder', 'mars', 1).airbagBall!;
    expect(mer.petalClosedRad).toBeCloseTo(Math.PI - Math.acos(1 / 3), 6);
    expect(pf.petalClosedRad).toBeCloseTo(Math.PI - Math.atan2(0.62, 0.17), 6);
  });

  it('Beagle 2: the 0.93 m aeroshell, a 10 m main on the lander, three bags; panel 4 sticks', () => {
    const m = buildDescentModel('beagle2', 'mars', 1);
    const b = m.airbagBall!;
    expect(b.k).toBeCloseTo(0.84 / 0.93, 6);
    expect(b.bridleLength).toBe(0);
    expect(m.airbags.children).toHaveLength(3);
    const w = new THREE.Box3().setFromObject(m.mainChute!.group).getSize(new THREE.Vector3());
    expect(w.x / b.k).toBeGreaterThan(9);
    expect(w.x / b.k).toBeLessThan(11);
    b.unfold!(1);
    const panels = b.pivot.getObjectByName('petals')!.children.filter((o) => o.userData.solarArray);
    const reach = panels.map((p) => Math.hypot(p.position.x, p.position.z));
    expect(panels).toHaveLength(4);
    expect(reach.slice(0, 3).every((r) => r > 0.5)).toBe(true);
    expect(reach[3]).toBeLessThan(0.3);
    expect(b.radius / b.k).toBeGreaterThan(1); // the bags' reach: about the 1 m the lander dropped
  });

  it('legged landers: three engine exits, legs fold up until deployed, arrays closed', () => {
    for (const id of ['viking1-lander', 'phoenix', 'insight']) {
      const m = buildDescentModel(id, 'mars', 1);
      expect(m.plumeSites, id).toHaveLength(3);
      const legs = m.lander.getObjectByName('legs')!;
      m.deploy!.legs!(0);
      const folded = legs.scale.y;
      m.deploy!.legs!(1);
      expect(legs.scale.y, id).toBeGreaterThan(folded);
      expect(legs.scale.y).toBe(1);
      m.deploy!.arrays!(0);
      const arrays = m.lander.getObjectByName('solar-arrays');
      if (arrays) expect(arrays.visible, id).toBe(false);
    }
  });

  it('no other stack has an airbag ball', () => {
    expect(buildDescentModel('curiosity', 'mars', 1).airbagBall).toBeUndefined();
    expect(buildDescentModel('apollo11', 'moon', 1).airbagBall).toBeUndefined();
  });
});

describe("every powered landing burns from its craft's own engines", () => {
  const profiles = import.meta.glob<{ siteId: string; body: string }>(
    '../../../static/data/descent-profiles/*.json',
    { eager: true, import: 'default' },
  );
  const body = new Map(Object.values(profiles).map((p) => [p.siteId, p.body]));
  // A number: one plume per drawn main engine (plumeSites). 'bell': the one main bell's exit.
  // Absent on purpose: mars3, whose capsule draws no engine (its retro rocket rode the parachute
  // container, which is not modelled); it draws no nozzle at all (W8-S9).
  const expected: Record<string, number | 'bell'> = {
    beresheet: 'bell',
    'blue-moon-mk1': 'bell',
    chandrayaan2: 4, // shared model: the real CY-2 had a fifth, central engine, not drawn
    chandrayaan3: 4,
    change3: 'bell',
    change4: 'bell',
    change5: 'bell',
    change6: 'bell',
    slim: 'bell',
    luna16: 'bell',
    luna17: 'bell',
    luna21: 'bell',
    luna24: 'bell',
    schiaparelli: 9, // three clusters of three
    zhurong: 'bell', // the Chang'e 3 stage's bell
  };

  it.each(Object.entries(expected))('%s', (id, want) => {
    const b = body.get(id);
    expect(b, `${id} has a descent profile`).toBeDefined();
    const m = buildDescentModel(id, b as 'moon' | 'mars', 1);
    if (want === 'bell') {
      expect(m.plumeSites, id).toBeUndefined();
      expect(typeof m.lander.userData.engineExitY, id).toBe('number');
    } else {
      expect(m.plumeSites, id).toHaveLength(want);
    }
  });
});
