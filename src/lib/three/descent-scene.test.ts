// @vitest-environment jsdom
import * as THREE from 'three';
import { beforeAll, describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createDescentScene, sunShadowFrame, type DescentScene } from './descent-scene';
import { preloadDescentModels } from './descent-landers';
import { JET_RAMP } from './rocket-flame';
import {
  LANDER_PROPELLANT_CLASS,
  landerPropellantClassOf,
} from '$lib/physics/propulsion/lander-propellant';
import { LEG_FISHEYE_DEG } from '$lib/orbital/descent-director';
import { LANDER_PROPELLANT_SOURCE } from '$lib/physics/propulsion/lander-propellant-sources';
import {
  expandDescentProfile,
  type RawDescentProfile,
} from '$lib/physics/descent/descent-profile-registry';
import {
  integrateDescent,
  sampleDescentAt,
  type DescentSummary,
} from '$lib/physics/descent/descent-physics';

/** Apollo 17's descent in the scene: the contact beats read at the craft's own scale. */

// The lander's own frame: the vehicle group (the plume's topmost ancestor below the scene). The
// craft leans by the kernel's thrust tilt (DescentState.thrustTiltRad, nearly flat at ignition
// from orbital speed), so "below the bell" and "down" are measured in the craft's axes, not the
// world's (operator 2026-12-25, audit C4).
function craftOf(o: THREE.Object3D): THREE.Object3D {
  let c = o;
  while (c.parent && c.parent.type !== 'Scene') c = c.parent;
  return c;
}
/** The meshes under `root` (matching `keep`), boxed in `frame`'s local axes. */
function boxIn(
  frame: THREE.Object3D,
  root: THREE.Object3D,
  keep: (m: THREE.Mesh) => boolean = () => true,
): THREE.Box3 {
  const inv = frame.matrixWorld.clone().invert();
  const b = new THREE.Box3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !keep(m)) return;
    m.geometry.computeBoundingBox();
    b.union(m.geometry.boundingBox!.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)));
  });
  return b;
}

describe('a powered lunar landing with a contact beat', () => {
  let sum: DescentSummary;
  let scene: DescentScene;
  let probes: THREE.Object3D;
  let vehicle: THREE.Object3D;
  let plume: THREE.Object3D;
  const t = (type: string): number => sum.events.find((e) => e.type === type)!.t;
  const at = (s: number) => sampleDescentAt(sum.states, s);

  beforeAll(async () => {
    await preloadDescentModels();
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/apollo17.json', 'utf-8'),
    ) as RawDescentProfile;
    sum = integrateDescent(expandDescentProfile(raw));
    scene = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: 'apollo17',
      durationS: sum.totalDurationS,
      events: sum.events,
    });
    scene.scene.traverse((o) => {
      if (o.userData.flightOnly) probes = o;
      if (o.name === 'retro-plume') plume = o;
    });
    vehicle = probes;
    while (vehicle.parent && vehicle.parent !== scene.scene) vehicle = vehicle.parent;
  });

  it('the probes fly until touchdown, then are gone', () => {
    scene.setState(at(t('contact_light')));
    expect(probes.visible).toBe(true);
    scene.setState(at(t('touchdown') + 1));
    expect(probes.visible).toBe(false);
  });

  it('the flag is not up at touchdown: Apollo 11 planted it about 7 hours later', () => {
    let flag!: THREE.Object3D;
    scene.scene.traverse((o) => {
      if (o.userData.flag) flag = o;
    });
    scene.setState(at(t('engine_cutoff')));
    expect(flag.visible).toBe(false);
    scene.setState(at(t('touchdown') + 1));
    expect(flag.visible).toBe(false);
    expect(flag.userData.stillOnly).toBe(true);
  });

  it('the rover stays folded on the LM after touchdown: it parks beside it only in the still (W8-S23e)', () => {
    let parked!: THREE.Object3D;
    let folded!: THREE.Object3D;
    scene.scene.traverse((o) => {
      if (o.userData.stillOnly) parked = o;
      if (o.userData.stillHidden) folded = o;
    });
    scene.setState(at(t('touchdown') + 5));
    // Apollo 17 has no surface still: the crew unloaded the rover hours after the landing
    expect(parked.visible).toBe(false);
    expect(folded.visible).toBe(true);
  });

  it('the engine burns until the cutoff, not after it', () => {
    scene.setState(at(t('engine_cutoff') - 0.5));
    expect(plume.visible).toBe(true);
    scene.setState(at(t('engine_cutoff') + 0.2));
    expect(plume.visible).toBe(false);
  });

  it('the last metres are drawn at the craft scale, rising continuously above them', () => {
    const k = probes.scale.x;
    const s = at(t('contact_light'));
    scene.setState(s);
    expect(vehicle.position.y).toBeCloseTo(s.altM * k, 6);
    const above = sum.states.filter((x) => x.altM > 55 && x.altM < 65);
    const ys = above.map((x) => (scene.setState(x), vehicle.position.y));
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeLessThan(ys[i - 1]);
    expect(Math.abs(ys[0] - ys[ys.length - 1])).toBeLessThan(15 * k);
  });
});

/** Apollo 15's splashdown: one of the three mains deflated to a fifth of its diameter at 6,000 ft. */
describe('Apollo 15 lands on two mains', () => {
  const run = (id: string) => {
    const raw = JSON.parse(
      readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
    ) as RawDescentProfile;
    const sum = integrateDescent(expandDescentProfile(raw));
    const scene = createDescentScene({
      aspect: 1.6,
      body: 'earth',
      siteId: id,
      durationS: sum.totalDurationS,
      events: sum.events,
    });
    let pivot: THREE.Object3D | undefined;
    scene.scene.traverse((o) => {
      if (o.userData.deflatingMain) pivot = o.userData.deflatingMain as THREE.Object3D;
    });
    const scaleAt = (altM: number): number => {
      const s = sum.states.find((x, i) => i > 0 && x.altM <= altM && x.t > 300)!;
      scene.setState(s);
      return pivot!.scale.x;
    };
    return { pivot: () => pivot, scaleAt };
  };
  beforeAll(async () => {
    await preloadDescentModels();
  });
  it('shrinks one canopy to about a fifth of its width by the ground; the other two are untouched', () => {
    const a15 = run('apollo15-splashdown');
    expect(a15.pivot()).toBeDefined();
    expect(a15.scaleAt(2500)).toBe(1);
    expect(a15.scaleAt(1000)).toBeCloseTo(0.2, 2);
    const mid = a15.scaleAt(1700);
    expect(mid).toBeLessThan(1);
    expect(mid).toBeGreaterThan(0.2);
  });
  it('leaves the other Apollo splashdowns on three full mains', () => {
    const a16 = run('apollo16-splashdown');
    expect(a16.scaleAt(1000)).toBe(1);
  });
});

describe('Gemini on its two-point bridle', () => {
  it('hangs with its centre under the riser, not swung out to one side', async () => {
    const { Box3, Vector3 } = await import('three');
    await preloadDescentModels();
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/gemini4.json', 'utf-8'),
    ) as RawDescentProfile;
    const sum = integrateDescent(expandDescentProfile(raw));
    const scene = createDescentScene({
      aspect: 1.6,
      body: 'earth',
      siteId: 'gemini4',
      durationS: sum.totalDurationS,
      events: sum.events,
    });
    let capsule!: THREE.Object3D;
    scene.scene.traverse((o) => {
      if (o.userData.hangPivotY != null) capsule = o;
    });
    const touchdown = sum.events.find((e) => e.type === 'touchdown')!.t;
    scene.setState(sampleDescentAt(sum.states, touchdown - 6));
    scene.scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(capsule);
    const c = capsule.parent!.worldToLocal(box.getCenter(new Vector3()));
    const len = box.getSize(new Vector3()).length();
    expect(Math.hypot(c.x, c.z) / len).toBeLessThan(0.05);
  });
});

/**
 * Operator 2026-11-25: on desktop the landers were cut at the bottom and sides (a phone's narrow
 * frame backs every shot off and hid it). Across a set of landings of every kind, sampled through
 * the descent at desktop and phone size, the craft is never out of frame and is cut at an edge at
 * most 5% of the time. Cut means under three quarters inside: the bounds are an axis-aligned box
 * round a tilted craft and its plumes, larger than what is drawn (Apollo 14's LM measured 84%
 * inside while wholly in frame).
 */
describe('the craft stays in frame on desktop and phone', () => {
  const IDS = [
    'curiosity',
    'perseverance',
    'insight',
    'change5',
    'chandrayaan3',
    'luna24',
    'slim',
    'apollo14',
    'beresheet',
    'gemini4',
    'gemini12',
    'apollo11-splashdown',
    'galileo',
  ];
  it.each(IDS)(
    '%s',
    async (id) => {
      const { Box3, Vector3 } = await import('three');
      await preloadDescentModels();
      const raw = JSON.parse(
        readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
      ) as RawDescentProfile & { body: string };
      const sum = integrateDescent(expandDescentProfile(raw));
      const scene = createDescentScene({
        aspect: 1.6,
        body: raw.body as never,
        siteId: id,
        durationS: sum.totalDurationS,
        events: sum.events,
      });
      const shown = (o: THREE.Object3D) => {
        for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
        return true;
      };
      for (const aspect of [1280 / 800, 390 / 844]) {
        scene.setAspect(aspect);
        let n = 0;
        let cut = 0;
        const out: number[] = [];
        const dur = sum.totalDurationS;
        for (let t = 0; t <= dur; t += dur / 120) {
          scene.setState(sampleDescentAt(sum.states, t), sampleDescentAt(sum.states, t - 2));
          scene.scene.updateMatrixWorld(true);
          const box = new Box3();
          scene.scene.traverse((o) => {
            if (!o.userData.frameSubject || !shown(o)) return;
            o.traverse((c) => {
              const m = c as THREE.Mesh;
              if (!m.isMesh || !shown(m)) return;
              m.geometry.computeBoundingBox();
              box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld));
            });
          });
          if (box.isEmpty()) continue;
          n++;
          const cam = scene.camera;
          const ndc: THREE.Vector3[] = [];
          for (const x of [box.min.x, box.max.x])
            for (const y of [box.min.y, box.max.y])
              for (const z of [box.min.z, box.max.z]) ndc.push(new Vector3(x, y, z).project(cam));
          const x0 = Math.min(...ndc.map((p) => p.x));
          const x1 = Math.max(...ndc.map((p) => p.x));
          const y0 = Math.min(...ndc.map((p) => p.y));
          const y1 = Math.max(...ndc.map((p) => p.y));
          const ix = Math.max(0, Math.min(x1, 1) - Math.max(x0, -1));
          const iy = Math.max(0, Math.min(y1, 0.9) - Math.max(y0, -0.78));
          const inside = (ix * iy) / ((x1 - x0) * (y1 - y0));
          if (inside < 0.5) out.push(Math.round(t));
          else if (inside < 0.75) cut++;
        }
        expect(out, `${id} at aspect ${aspect.toFixed(2)}: out of frame at t`).toEqual([]);
        expect(cut / n, `${id} at aspect ${aspect.toFixed(2)}: share of samples cut`).toBeLessThan(
          0.05,
        );
      }
      scene.dispose();
      // CI ran this file 56 s (gemini4 5.0 s against the 5 s default, 2026-11-26); locally a case is
      // ~0.4 s, most of it the one integration of its profile (0.26 s for gemini4), which is the input.
    },
    15_000,
  );
});

/**
 * F7: on a phone the airbag landers were cut at the sides in their last seconds (Pathfinder,
 * Spirit and Opportunity's opened petals; Luna 9's bag halves falling away). The frame fitted a
 * guessed sphere and opened span, not what is drawn. From the bounce to the end, the ball (bags,
 * lander, opened petals) is wholly inside the frame above the play bar.
 */
describe('an airbag lander stays whole in a phone frame to the end', () => {
  it.each(['mars-pathfinder', 'spirit', 'opportunity', 'luna9'])(
    '%s',
    async (id) => {
      await preloadDescentModels();
      const raw = JSON.parse(
        readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
      ) as RawDescentProfile & { body: string };
      const sum = integrateDescent(expandDescentProfile(raw));
      const scene = createDescentScene({
        aspect: 390 / 844,
        body: raw.body as never,
        siteId: id,
        durationS: sum.totalDurationS,
        events: sum.events,
      });
      const shown = (o: THREE.Object3D) => {
        for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
        return true;
      };
      const pivot = scene.scene.getObjectByName('airbagBall')!;
      const cutAt: string[] = [];
      const dur = sum.totalDurationS;
      for (let t = dur * 0.6; t <= dur; t += dur / 80) {
        scene.setState(sampleDescentAt(sum.states, t), sampleDescentAt(sum.states, t - 2));
        scene.scene.updateMatrixWorld(true);
        const box = new THREE.Box3();
        pivot.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !shown(m)) return;
          m.geometry.computeBoundingBox();
          box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld));
        });
        if (box.isEmpty()) continue;
        for (const x of [box.min.x, box.max.x])
          for (const y of [box.min.y, box.max.y])
            for (const z of [box.min.z, box.max.z]) {
              const p = new THREE.Vector3(x, y, z).project(scene.camera);
              if (Math.abs(p.x) > 1 || p.y > 0.9 || p.y < -0.78)
                cutAt.push(`t ${t.toFixed(0)}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
            }
      }
      expect([...new Set(cutAt.map((c) => c.split(':')[0]))]).toEqual([]);
      scene.dispose();
    },
    15_000,
  );
});

describe('Vostok after the ejection keeps the cosmonaut in frame', () => {
  it.each([
    ['vostok-1', 1.6],
    ['vostok-1', 390 / 844],
    ['vostok-3', 1.6],
    ['vostok-6', 390 / 844],
  ])(
    '%s at aspect %f',
    async (id, aspect) => {
      await preloadDescentModels();
      const raw = JSON.parse(
        readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
      ) as RawDescentProfile & { body: string };
      const sum = integrateDescent(expandDescentProfile(raw));
      const scene = createDescentScene({
        aspect,
        body: raw.body as never,
        siteId: id,
        durationS: sum.totalDurationS,
        events: sum.events,
      });
      const shown = (o: THREE.Object3D) => {
        for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
        return true;
      };
      const seat = scene.scene.getObjectByName('cosmonaut-seat')!;
      const ej = sum.events.find((e) => e.type === 'eject')!.t;
      const step = (sum.totalDurationS - ej) / 60;
      let samples = 0;
      const out: string[] = [];
      for (let t = ej + step; t <= sum.totalDurationS; t += step) {
        scene.setState(sampleDescentAt(sum.states, t), sampleDescentAt(sum.states, t - 2));
        scene.scene.updateMatrixWorld(true);
        const box = new THREE.Box3();
        seat.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !shown(m)) return;
          m.geometry.computeBoundingBox();
          box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld));
        });
        samples++;
        const c = box.getCenter(new THREE.Vector3()).project(scene.camera);
        if (c.z > 1 || Math.abs(c.x) > 1 || Math.abs(c.y) > 1) out.push(`t ${(t - ej).toFixed(0)}`);
      }
      // Before the fix the shot stayed on the capsule: out in about 85% of the samples.
      expect(samples).toBeGreaterThan(50);
      expect(out).toEqual([]);
      scene.dispose();
    },
    20_000,
  );
});

/** B1 (a): five Apollo command modules turned over apex-down in the water and were righted. */
describe('Apollo stable II after splashdown', () => {
  it('Apollo 12 turns apex-down, then the bags right it', async () => {
    const { Quaternion, Vector3 } = await import('three');
    await preloadDescentModels();
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/apollo12-splashdown.json', 'utf-8'),
    ) as RawDescentProfile;
    const sum = integrateDescent(expandDescentProfile(raw));
    const scene = createDescentScene({
      aspect: 1.6,
      body: 'earth',
      siteId: 'apollo12-splashdown',
      durationS: sum.totalDurationS,
      events: sum.events,
    });
    let capsule!: THREE.Object3D;
    scene.scene.traverse((o) => {
      if (o.userData.frameSubject) capsule = o;
    });
    const t = (type: string) => sum.events.find((e) => e.type === type)!.t;
    const up = (s: number) => {
      scene.setState(sampleDescentAt(sum.states, s));
      scene.scene.updateMatrixWorld(true);
      return new Vector3(0, 1, 0).applyQuaternion(capsule.getWorldQuaternion(new Quaternion())).y;
    };
    expect(up(t('touchdown') - 1)).toBeGreaterThan(0.9);
    expect(up(t('capsule_inverted') + 4)).toBeLessThan(-0.9);
    expect(up(t('capsule_upright') + 7)).toBeGreaterThan(0.9);
    expect(
      sum.events.find((e) => e.type === 'capsule_upright')!.realT! - t('touchdown'),
    ).toBeCloseTo(266, 6);
  });
});

/** B1 (b): Apollo 15's main deflating is on screen, not only the capsule under it. */
describe('Apollo 15 main collapse on camera', () => {
  it('frames the deflating canopy at 1,700 m, on desktop and phone', async () => {
    const { Box3, Vector3 } = await import('three');
    await preloadDescentModels();
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/apollo15-splashdown.json', 'utf-8'),
    ) as RawDescentProfile;
    const sum = integrateDescent(expandDescentProfile(raw));
    const scene = createDescentScene({
      aspect: 1.6,
      body: 'earth',
      siteId: 'apollo15-splashdown',
      durationS: sum.totalDurationS,
      events: sum.events,
    });
    let pivot!: THREE.Object3D;
    scene.scene.traverse((o) => {
      if (o.userData.deflatingMain) pivot = o.userData.deflatingMain as THREE.Object3D;
    });
    const s = sum.states.find((x, i) => i > 0 && x.t > 300 && x.altM <= 1700)!;
    for (const aspect of [1.6, 390 / 844]) {
      scene.setAspect(aspect);
      scene.setState(s);
      scene.scene.updateMatrixWorld(true);
      const c = new Box3().setFromObject(pivot).getCenter(new Vector3()).project(scene.camera);
      expect(Math.abs(c.x), `aspect ${aspect}`).toBeLessThan(1);
      expect(Math.abs(c.y), `aspect ${aspect}`).toBeLessThan(1);
    }
  });
});

describe('sunShadowFrame (W8 G2)', () => {
  const sun = { x: 0.6, y: 0.6, z: 0.52915 };
  it('aims at the ground under the craft once it has landed', () => {
    const f = sunShadowFrame({ x: 0, y: 0, z: 0 }, sun, 1);
    expect(f.target).toEqual([0, 0, 0]);
    expect(f.light[1]).toBeCloseTo(sun.y * 2);
  });

  it('follows the shadow down-sun of a craft in the air, with the craft inside its depth', () => {
    const f = sunShadowFrame({ x: 0, y: 3, z: 0 }, sun, 1);
    expect(f.target[0]).toBeCloseTo(-3);
    expect(f.target[1]).toBe(0);
    // The light sits on the sun's ray through the craft, beyond it.
    const toCraft = Math.hypot(0 - f.light[0], 3 - f.light[1], 0 - f.light[2]);
    const toGround = Math.hypot(f.target[0] - f.light[0], -f.light[1], f.target[2] - f.light[2]);
    expect(toCraft).toBeLessThan(toGround);
    expect(f.far).toBeGreaterThan(toGround);
  });

  it('keeps a grazing sun bounded', () => {
    const f = sunShadowFrame({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 1);
    expect(Number.isFinite(f.far)).toBe(true);
  });
});

describe('the real lunar sky (W8 G3)', () => {
  const build = (id: string) => {
    const raw = JSON.parse(
      readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
    ) as RawDescentProfile & { touchdownUtc: string };
    const sum = integrateDescent(expandDescentProfile(raw));
    const scene = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: id,
      landingSite: raw.landingSite,
      durationS: sum.totalDurationS,
      events: sum.events,
      touchdownUtc: raw.touchdownUtc,
      earthTextureUrl: 'earth.jpg',
    });
    let sun: THREE.DirectionalLight | undefined;
    let earth: THREE.Mesh | undefined;
    scene.scene.traverse((o) => {
      if ((o as THREE.DirectionalLight).isDirectionalLight) sun = o as THREE.DirectionalLight;
      const mat = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (mat?.uniforms?.map && mat.uniforms.sunDir) earth = o as THREE.Mesh;
    });
    const el = (v: THREE.Vector3) => (Math.asin(v.y / v.length()) * 180) / Math.PI;
    return { sun: sun!, earth, el };
  };

  beforeAll(async () => {
    await preloadDescentModels();
  });

  // Computed, not published: Blue Ghost landed near local sunrise (2.3 days after new Moon).
  it('lights Blue Ghost M1 with its low dawn sun and puts Earth in its sky', () => {
    const { sun, earth, el } = build('blue-ghost-m1');
    expect(el(sun.position.clone().sub(sun.target.position))).toBeCloseTo(3.7, 0);
    expect(earth).toBeDefined();
    expect(el(earth!.position)).toBeCloseTo(26, 0);
    // True angular size: Earth is about 1.9° across from the Moon.
    const r = (earth!.geometry as THREE.SphereGeometry).parameters.radius;
    const deg = (2 * Math.atan(r / earth!.position.length()) * 180) / Math.PI;
    expect(deg).toBeGreaterThan(1.7);
    expect(deg).toBeLessThan(2.1);
  });

  it('has no Earth over the far side (Chang’e 4) and earthshine at night (Luna 16)', () => {
    expect(build('change4').earth).toBeUndefined();
    const luna16 = build('luna16');
    expect(luna16.sun.color.getHex()).toBe(0x9fb4d8);
    expect(luna16.earth).toBeDefined();
  });
});

describe('sunShadowFrame under a grazing sun (W8 shot 4)', () => {
  it('reaches the far end of a long shadow', () => {
    const el = (3.7 * Math.PI) / 180;
    const sun = { x: Math.cos(el), y: Math.sin(el), z: 0 };
    const f = sunShadowFrame({ x: 0, y: 0, z: 0 }, sun, 1);
    // The tip of a shadow cast by the craft's top (height ~ its extent): 1/tan(3.7°) ≈ 15.5 out.
    const tip = [-1 / Math.tan(el), 0, 0];
    const depth =
      (f.light[0] - tip[0]) * sun.x + (f.light[1] - tip[1]) * sun.y + (f.light[2] - tip[2]) * sun.z;
    expect(f.far).toBeGreaterThan(depth);
  });
});

describe('Blue Ghost M1’s shadow shot (W8 shot 4)', () => {
  beforeAll(async () => {
    await preloadDescentModels();
  });

  it('looks down-sun along the shadow and ends with Earth in frame', () => {
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/blue-ghost-m1.json', 'utf-8'),
    ) as RawDescentProfile & { touchdownUtc: string };
    const sum = integrateDescent(expandDescentProfile(raw));
    const last = sum.states[sum.states.length - 1];
    const sc = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: 'blue-ghost-m1',
      landingSite: raw.landingSite,
      durationS: last.t,
      events: sum.events,
      touchdownUtc: raw.touchdownUtc,
      earthTextureUrl: 'earth.jpg',
      shadowMapSize: 2048,
      signature: 'shadow',
    });
    let earth: THREE.Object3D | undefined;
    let sun: THREE.DirectionalLight | undefined;
    sc.scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (mat?.uniforms?.sunDir) earth = o;
      if ((o as THREE.DirectionalLight).isDirectionalLight) sun = o as THREE.DirectionalLight;
    });
    const touchdown = sum.events.find((e) => e.type === 'touchdown')!.t;
    sc.setState({ ...last, t: touchdown + 7.8 }, sampleDescentAt(sum.states, last.t - 2));
    sc.camera.updateMatrixWorld();
    const p = earth!.position.clone().project(sc.camera);
    expect(Math.abs(p.x)).toBeLessThan(0.9);
    expect(Math.abs(p.y)).toBeLessThan(0.9);
    // Facing away from the sun: the shadow runs ahead of the camera.
    const look = sc.camera.getWorldDirection(earth!.position.clone());
    const toSun = sun!.position.clone().sub(sun!.target.position);
    expect(look.x * toSun.x + look.z * toSun.z).toBeLessThan(0);
  });
});

describe('Blue Ghost M1’s last 100 s on its thrusters', () => {
  beforeAll(async () => {
    await preloadDescentModels();
  });

  // Firefly: the main engine shut off under two minutes before touchdown and the RCS thrusters
  // brought the lander down (descent profile provenance); its eight Spectre thrusters burn then,
  // not the Luna stage's verniers.
  it('burns its eight corner thrusters, outward and down, from main cutoff to touchdown', () => {
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/blue-ghost-m1.json', 'utf-8'),
    ) as RawDescentProfile & { touchdownUtc: string };
    const sum = integrateDescent(expandDescentProfile(raw));
    const last = sum.states[sum.states.length - 1];
    const sc = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: 'blue-ghost-m1',
      landingSite: raw.landingSite,
      durationS: last.t,
      events: sum.events,
      touchdownUtc: raw.touchdownUtc,
    });
    const cut = sum.events.find((e) => e.type === 'main_cutoff')!.t;
    const touchdown = sum.events.find((e) => e.type === 'touchdown')!.t;
    const lit = (t: number, name: string) => {
      sc.setState(sampleDescentAt(sum.states, t), sampleDescentAt(sum.states, t - 0.5));
      sc.scene.updateMatrixWorld(true);
      const on: THREE.Object3D[] = [];
      sc.scene.traverse((o) => {
        if (o.name !== name) return;
        for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return;
        on.push(o);
      });
      return on;
    };
    const mid = (cut + touchdown) / 2;
    const rcs = lit(mid, 'rcs-plume');
    expect(rcs).toHaveLength(8);
    expect(lit(mid, 'vernier-plume')).toHaveLength(0);
    for (const p of rcs) {
      // in the craft's axes (the lander leans by its thrust tilt)
      const craftQ = craftOf(p).getWorldQuaternion(new THREE.Quaternion()).invert();
      const dir = new THREE.Vector3(0, -1, 0).applyQuaternion(
        craftQ.multiply(p.getWorldQuaternion(new THREE.Quaternion())),
      );
      expect(dir.y).toBeLessThan(-0.3);
      expect(Math.hypot(dir.x, dir.z)).toBeGreaterThan(0.3);
    }
    expect(lit(cut - 5, 'rcs-plume')).toHaveLength(0);
    expect(lit(touchdown + 1, 'rcs-plume')).toHaveLength(0);
  });
});

describe('a single-engine lander’s flame starts at its bell and burns down', () => {
  beforeAll(async () => {
    await preloadDescentModels();
  });

  // Drawn centred on the exit, half of each flame sat inside the hull and Blue Moon's
  // short plume hid entirely behind its legs (W8).
  it.each(['apollo11', 'blue-moon-mk1', 'change3', 'change5', 'luna16', 'im-1'])(
    '%s: every lit retro flame lies below the engine exit',
    (id) => {
      const raw = JSON.parse(
        readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
      ) as RawDescentProfile;
      const sum = integrateDescent(expandDescentProfile(raw));
      const last = sum.states[sum.states.length - 1];
      const sc = createDescentScene({
        aspect: 1.6,
        body: 'moon',
        siteId: (raw as RawDescentProfile & { siteId: string }).siteId,
        landingSite: raw.landingSite,
        durationS: last.t,
        events: sum.events,
      });
      const ign = sum.events.find((e) => e.type === 'retro_ignition')?.t ?? 0;
      const t = ign + 2;
      sc.setState(sampleDescentAt(sum.states, t), sampleDescentAt(sum.states, t - 0.5));
      sc.scene.updateMatrixWorld(true);
      const plume = sc.scene.getObjectByName('retro-plume')!;
      expect(plume.visible).toBe(true);
      // in the craft's axes: the engine exit, and the jet's meshes (its glow sprite is light at the
      // nozzle plane, wider than the bell)
      const craft = craftOf(plume);
      const exitY = craft.worldToLocal(plume.parent!.getWorldPosition(new THREE.Vector3())).y;
      const b = boxIn(craft, plume);
      const tol = (b.max.y - b.min.y) * 0.02;
      expect(b.max.y).toBeLessThanOrEqual(exitY + tol);
      expect(b.min.y).toBeLessThan(exitY);
    },
  );
});

// W8-S6 (operator 2026-12-01, "as recommended"): a hypergolic or hydrazine landing jet is a faint
// glow at the bell, as in the footage, where a flame the length of the descent stage stood before.
describe('a hypergolic or hydrazine landing jet is a glow at the bell', () => {
  type Jet = { visible: boolean; length: number; gain: number };
  let lm: Jet;
  let insight: Jet;
  let blueMoon: Jet;
  // The three scenes are built once: in one test they ran ~5.4 s on CI (the file 6.7x slower
  // than locally) against the 5 s default.
  beforeAll(async () => {
    await preloadDescentModels();
    lm = jetAt('apollo11', 'moon');
    insight = jetAt('insight', 'mars');
    blueMoon = jetAt('blue-moon-mk1', 'moon');
  });

  const jetAt = (id: string, body: 'moon' | 'mars') => {
    const raw = JSON.parse(
      readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
    ) as RawDescentProfile;
    const sum = integrateDescent(expandDescentProfile(raw));
    const sc = createDescentScene({
      aspect: 1.6,
      body,
      siteId: (raw as RawDescentProfile & { siteId: string }).siteId,
      landingSite: raw.landingSite,
      durationS: sum.states[sum.states.length - 1].t,
      events: sum.events,
    });
    const ign = sum.events.find((e) => e.type === 'retro_ignition')?.t ?? 0;
    sc.setState(sampleDescentAt(sum.states, ign + 2), sampleDescentAt(sum.states, ign + 1.5));
    sc.scene.updateMatrixWorld(true);
    const plume = sc.scene.getObjectByName('retro-plume')!;
    let gain = 0;
    plume.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material instanceof THREE.ShaderMaterial)
        gain = Math.max(gain, m.material.uniforms.uGain.value as number);
    });
    // lengths in the craft's axes (the lander leans by its thrust tilt)
    const frame = craftOf(plume);
    const jet = boxIn(frame, plume, (m) => m.material instanceof THREE.ShaderMaterial);
    const craft = boxIn(frame, plume.parent!.parent!);
    const r = {
      visible: plume.visible,
      length: (jet.max.y - jet.min.y) / (craft.max.y - craft.min.y),
      gain,
    };
    sc.dispose();
    return r;
  };

  it('Apollo 11 and InSight burn a short dim jet', () => {
    // InSight burns from its pods' clones of this jet, which share its materials
    expect(lm.visible).toBe(true);
    for (const faint of [lm, insight]) expect(faint.gain).toBeLessThan(0.35);
  });

  it('Blue Moon burns its full flame, well longer than the LM’s', () => {
    expect(blueMoon.gain).toBeGreaterThan(1);
    expect(lm.length).toBeLessThan(blueMoon.length * 0.6);
  });
});

// Operator 2026-11-30 ("cover 2 things not covered"): every landing burns as its engine does
// (lander-propellant.ts), not one orange flame for the LM, the Mars sky cranes and Blue Moon alike.
describe('a landing flame burns as its propellant does', () => {
  const outerOf = (siteId: string, body: 'moon' | 'mars'): number[] => {
    const sc = createDescentScene({ aspect: 1.6, body, siteId, durationS: 600, events: [] });
    // the sky cranes burn from their eight engines' jets, the others from the retro plume's
    let jet: THREE.Mesh | undefined;
    const root =
      sc.scene.getObjectByName('mlePlume')?.parent ?? sc.scene.getObjectByName('retro-plume')!;
    root.traverse((o) => {
      if (
        !jet &&
        (o as THREE.Mesh).isMesh &&
        (o as THREE.Mesh).material instanceof THREE.ShaderMaterial
      )
        jet = o as THREE.Mesh;
    });
    const mid = (
      (jet!.material as THREE.ShaderMaterial).uniforms.uMid.value as THREE.Vector3
    ).toArray();
    sc.dispose();
    return mid;
  };
  beforeAll(async () => {
    await preloadDescentModels();
  });

  it.each([
    ['apollo11', 'moon', 'hypergolic'],
    ['blue-moon-mk1', 'moon', 'hydrolox'],
    ['im-1', 'moon', 'methalox'],
    ['luna16', 'moon', 'hypergolic'],
    ['curiosity', 'mars', 'hydrazine'],
    ['viking1-lander', 'mars', 'hydrazine'],
    ['zhurong', 'mars', 'hypergolic'],
  ] as const)('%s burns %s', (siteId, body, cls) => {
    expect(outerOf(siteId, body)).toEqual(JET_RAMP[cls].mid);
  });

  it('a lander no source names the propellant of keeps the default flame', () => {
    expect(landerPropellantClassOf('mars3')).toBeNull();
    expect(outerOf('mars3', 'mars')).toEqual(JET_RAMP.kerosene.mid);
  });

  it("Chang'e burns hypergolic and Voskhod's soft-landing motors solid (W8-S13)", () => {
    expect(landerPropellantClassOf('change3')).toBe('hypergolic');
    expect(landerPropellantClassOf('voskhod-1')).toBe('solid');
    expect(outerOf('change3', 'moon')).not.toEqual(JET_RAMP.kerosene.mid);
  });

  it('every sourced lander has its evidence, and only those', () => {
    expect(Object.keys(LANDER_PROPELLANT_SOURCE).sort()).toEqual(
      Object.keys(LANDER_PROPELLANT_CLASS).sort(),
    );
    for (const [id, s] of Object.entries(LANDER_PROPELLANT_SOURCE)) {
      expect(s.source, id).not.toBe('');
      expect(s.quote, id).not.toBe('');
    }
  });
});

describe('IM-1 down its leg (W8 shot 5)', () => {
  beforeAll(async () => {
    await preloadDescentModels();
  });

  it('mounts the camera on the craft over the marked leg, the footpad and ground in frame', () => {
    const raw = JSON.parse(
      readFileSync('static/data/descent-profiles/im-1.json', 'utf-8'),
    ) as RawDescentProfile & { siteId: string };
    const sum = integrateDescent(expandDescentProfile(raw));
    const last = sum.states[sum.states.length - 1];
    const sc = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: raw.siteId,
      landingSite: raw.landingSite,
      durationS: last.t,
      events: sum.events,
      signature: 'leg_cam',
    });
    const td = sum.events.find((e) => e.type === 'touchdown')!.t;
    sc.setState(sampleDescentAt(sum.states, td - 3), sampleDescentAt(sum.states, td - 3.5));
    sc.scene.updateMatrixWorld(true);
    sc.camera.updateMatrixWorld();
    // the marked leg the camera rides: the one whose hip it is nearest
    const marks = (scene: THREE.Scene, name: string) => {
      const out: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (o.name === name) out.push(o);
      });
      return out;
    };
    const hips = marks(sc.scene, 'legCamHip');
    expect(hips.length).toBeGreaterThan(1);
    const near = (cam: THREE.Vector3, list: THREE.Object3D[]) =>
      Math.min(...list.map((h) => cam.distanceTo(h.getWorldPosition(new THREE.Vector3()))));
    const hipObj = hips.reduce((a, b) =>
      sc.camera.position.distanceTo(a.getWorldPosition(new THREE.Vector3())) <=
      sc.camera.position.distanceTo(b.getWorldPosition(new THREE.Vector3()))
        ? a
        : b,
    );
    const hip = hipObj.getWorldPosition(new THREE.Vector3());
    const foot = marks(sc.scene, 'legCamFoot')
      .find((o) => o.userData.leg === hipObj.userData.leg)!
      .getWorldPosition(new THREE.Vector3());
    const legLen = hip.distanceTo(foot);
    expect(sc.camera.position.distanceTo(hip)).toBeLessThan(legLen * 0.85);
    const p = foot.clone().project(sc.camera);
    expect(Math.abs(p.x)).toBeLessThan(0.9);
    expect(p.y).toBeLessThan(0);
    expect(p.y).toBeGreaterThan(-0.95);
    // filmed through the fisheye, and only in the leg shot
    expect(sc.fisheyeDeg?.()).toBe(LEG_FISHEYE_DEG);
    sc.setState(sampleDescentAt(sum.states, td - 60), sampleDescentAt(sum.states, td - 60.5));
    expect(sc.fisheyeDeg?.()).toBeNull();
    // without the signature the camera stays off the craft
    const plain = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: raw.siteId,
      landingSite: raw.landingSite,
      durationS: last.t,
      events: sum.events,
    });
    plain.setState(sampleDescentAt(sum.states, td - 3), sampleDescentAt(sum.states, td - 3.5));
    plain.scene.updateMatrixWorld(true);
    expect(near(plain.camera.position, marks(plain.scene, 'legCamHip'))).toBeGreaterThan(legLen);
    expect(plain.fisheyeDeg?.()).toBeNull();
    sc.dispose();
    plain.dispose();
  });
});

describe('the Apollo 15 surface still (W8 shot 15)', () => {
  beforeAll(async () => {
    await preloadDescentModels();
  });

  const sceneFor = (id: string, signature?: 'rover_still') => {
    const raw = JSON.parse(
      readFileSync(`static/data/descent-profiles/${id}.json`, 'utf-8'),
    ) as RawDescentProfile & { siteId: string };
    const sum = integrateDescent(expandDescentProfile(raw));
    const last = sum.states[sum.states.length - 1];
    const sc = createDescentScene({
      aspect: 1.6,
      body: 'moon',
      siteId: raw.siteId,
      landingSite: raw.landingSite,
      durationS: last.t + 60,
      events: sum.events,
      ...(signature ? { signature } : {}),
    });
    const td = sum.events.find((e) => e.type === 'touchdown')!.t;
    return { sc, sum, last, td };
  };

  it('flies the rover folded in its bay and parks it beside the LM on the surface', () => {
    const { sc, sum, last, td } = sceneFor('apollo15', 'rover_still');
    const shown = (name: string) => {
      const o = sc.scene.getObjectByName(name)!;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    sc.setState(sampleDescentAt(sum.states, td - 30), sampleDescentAt(sum.states, td - 30.5));
    expect(shown('lrv-folded')).toBe(true);
    expect(shown('lrv-parked')).toBe(false);
    sc.setState({ ...last, t: td + 5 }, sampleDescentAt(sum.states, last.t - 1));
    expect(shown('lrv-folded')).toBe(false);
    expect(shown('lrv-parked')).toBe(true);
    sc.dispose();
  });

  it('frames the LM and the rover from chest height after touchdown', () => {
    const { sc, sum, last, td } = sceneFor('apollo15', 'rover_still');
    // the landed hold opens on the still: find a moment inside it
    let inStill = -1;
    for (let t = td; t < td + 40 && inStill < 0; t += 0.5) {
      sc.setState({ ...last, t }, sampleDescentAt(sum.states, last.t - 1));
      sc.camera.updateMatrixWorld();
      if (sc.camera.fov >= 49 && sc.camera.position.y < 0.5) inStill = t;
    }
    expect(inStill).toBeGreaterThan(0);
    sc.scene.updateMatrixWorld(true);
    const k = sc.scene.getObjectByName('lrv-parked')!.parent!.scale.x;
    expect(sc.camera.position.y).toBeCloseTo(1.4 * k, 1);
    for (const name of ['lrv-parked']) {
      const p = sc.scene
        .getObjectByName(name)!
        .getWorldPosition(new THREE.Vector3())
        .project(sc.camera);
      expect(Math.abs(p.x)).toBeLessThan(0.95);
      expect(Math.abs(p.y)).toBeLessThan(0.95);
    }
    sc.dispose();
  });

  it('parks no rover at an H-mission site', () => {
    const { sc } = sceneFor('apollo11');
    expect(sc.scene.getObjectByName('lrv-parked')).toBeUndefined();
    sc.dispose();
  });
});
