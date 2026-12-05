import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  genericPadSpec,
  VARIANT_FAMILY,
  type PadSpec,
  type PadVariant,
} from '$lib/launches/pad-family';
import { buildPad, padTowerHeightM, TRENCH_SHADE } from './launch-pads';

const VEH_LEN = 1.2;
/** A representative vehicle height (m) per variant, for the true-scale check. */
const VEH_M: Record<PadVariant, number> = {
  'apollo-lut': 363 * 0.3048,
  shuttle: 56,
  sls: 98,
  soyuz: 46,
  'soyuz-els': 46,
  proton: 58,
  energia: 58.8,
  'f9-39a': 70,
  'f9-cat': 70,
  'f9-te': 70,
  starbase: 121,
  'atlas-v': 58,
  'cape-classic': 60,
  'kourou-a5': 52,
  'kourou-a6': 63,
  'kourou-vega': 30,
  'chinese-fst': 57,
  tanegashima: 53,
  sriharikota: 44,
  generic: 33,
};
const SITE: Partial<Record<PadVariant, string>> = {
  'chinese-fst': 'wenchang-lc-101',
};
const spec = (variant: PadVariant): PadSpec => ({
  family: VARIANT_FAMILY[variant],
  variant,
  siteId: SITE[variant] ?? 'x',
});
const variants = Object.keys(VEH_M) as PadVariant[];

function towerHeightM(variant: PadVariant): number {
  const b = buildPad(spec(variant), VEH_M[variant], VEH_LEN);
  b.group.updateMatrixWorld(true);
  const tower = b.group.getObjectByName('pad-tower');
  expect(tower, `${variant} has a pad-tower`).toBeTruthy();
  const box = new THREE.Box3().setFromObject(tower as THREE.Object3D);
  b.dispose();
  return box.max.y / (VEH_LEN / VEH_M[variant]);
}

describe('pad builders (G4)', () => {
  it.each(variants)('%s: meshes present, parts few enough to draw cheaply', (v) => {
    const b = buildPad(spec(v), VEH_M[v], VEH_LEN);
    let meshes = 0;
    b.group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    expect(meshes).toBeGreaterThan(2);
    expect(meshes).toBeLessThan(60);
    b.dispose();
  });

  it.each(variants)(
    '%s: main tower height is within 10% of the table, against the vehicle',
    (v) => {
      const want = padTowerHeightM(spec(v), VEH_M[v]);
      const got = towerHeightM(v);
      expect(got / want).toBeGreaterThan(0.9);
      expect(got / want).toBeLessThan(1.1);
    },
  );

  it('the LUT is 380 ft and the Saturn V 363 ft: the tower stands 1.05 times the vehicle', () => {
    expect(towerHeightM('apollo-lut') / VEH_M['apollo-lut']).toBeGreaterThan(0.95);
    expect(towerHeightM('apollo-lut') / VEH_M['apollo-lut']).toBeLessThan(1.15);
  });

  it('a vehicle-relative tower keeps its height against the drawn vehicle, whatever the vehicle', () => {
    const a = buildPad(spec('soyuz'), 46, VEH_LEN);
    const b = buildPad(spec('soyuz'), 92, VEH_LEN);
    const ha = new THREE.Box3().setFromObject(a.group).max.y;
    const hb = new THREE.Box3().setFromObject(b.group).max.y;
    expect(Math.abs(ha - hb)).toBeLessThan(ha * 0.02); // same scene height: the scale is metres per vehicle
    a.dispose();
    b.dispose();
  });

  it('Soviet support arms hold the stack before T+0 and have fallen away after', () => {
    const b = buildPad(spec('soyuz'), 46, VEH_LEN);
    const tops = (t: number): number => {
      b.update(t);
      b.group.updateMatrixWorld(true);
      let maxY = 0;
      b.group.traverse((o) => {
        // a moving arm group carries a position at the pad's ring and a quaternion
        if (o instanceof THREE.Group && o !== b.group && o.position.y === 0 && o.children.length) {
          const bx = new THREE.Box3().setFromObject(o);
          if (o.position.length() > 0.001 && bx.max.y > 0.01) maxY = Math.max(maxY, bx.max.y);
        }
      });
      return maxY;
    };
    const before = tops(-3);
    const after = tops(6);
    expect(before).toBeGreaterThan(0.3 * VEH_LEN * 0.5);
    expect(after).toBeLessThan(before * 0.5);
    b.dispose();
  });

  it.each([30.8, 46.3])(
    'the R-7 arms close at the 19.6 m waist on a %s m vehicle (ESA, primary support arms)',
    (vehM) => {
      const b = buildPad(spec('soyuz'), vehM, VEH_LEN);
      b.update(-3);
      b.group.updateMatrixWorld(true);
      const m = vehM / VEH_LEN;
      let top = 0;
      b.group.traverse((o) => {
        if (o instanceof THREE.Group && o !== b.group && o.position.y === 0 && o.children.length) {
          const bx = new THREE.Box3().setFromObject(o);
          if (o.position.length() > 0.001 && bx.max.y * m < 40) top = Math.max(top, bx.max.y * m);
        }
      });
      expect(top).toBeGreaterThan(18.5);
      expect(top).toBeLessThan(21.5);
      b.dispose();
    },
  );

  it('Vega stands by its 32 m umbilical mast, the 50 m gantry parked 80 m off (ESA, Vega launch complex)', () => {
    const b = buildPad(spec('kourou-vega'), 30, VEH_LEN);
    b.group.updateMatrixWorld(true);
    const m = 30 / VEH_LEN;
    const all = new THREE.Box3().setFromObject(b.group);
    const mast = new THREE.Box3().setFromObject(b.group.getObjectByName('pad-tower')!);
    expect(mast.max.y * m).toBeCloseTo(32, -0.5);
    expect(mast.min.x * m).toBeLessThan(10);
    expect(all.min.x * m).toBeLessThan(-85);
    expect(all.max.y * m).toBeGreaterThan(49);
    b.dispose();
  });

  it('the Proton service tower is 60 m and stands rolled back about 340 m at liftoff (RussianSpaceWeb, Proton launch complex)', () => {
    const vehM = VEH_M.proton;
    const b = buildPad(spec('proton'), vehM, VEH_LEN);
    b.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(b.group.getObjectByName('pad-tower')!);
    const m = vehM / VEH_LEN;
    expect(box.max.y * m).toBeGreaterThan(57);
    expect(box.max.y * m).toBeLessThan(63);
    const centre = box.getCenter(new THREE.Vector3());
    expect(Math.hypot(centre.x, centre.z) * m).toBeGreaterThan(320);
    expect(Math.hypot(centre.x, centre.z) * m).toBeLessThan(360);
    b.dispose();
  });

  it('the Kourou Soyuz gantry is 52 m and parks 80 m from the table (ESA, Soyuz mobile gantry)', () => {
    const b = buildPad(spec('soyuz-els'), 46, VEH_LEN);
    b.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(b.group.getObjectByName('pad-tower')!);
    const m = 46 / VEH_LEN;
    expect(box.max.y * m).toBeGreaterThan(50);
    expect(box.max.y * m).toBeLessThan(56);
    expect(box.getCenter(new THREE.Vector3()).x * m).toBeCloseTo(-80, 0);
    // no Baikonur service cabins: with the arms fallen, nothing stands within 40 m above 20 m
    const near = new THREE.Box3();
    b.update(10);
    b.group.updateMatrixWorld(true);
    b.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const bb = new THREE.Box3().setFromObject(o);
      if (bb.max.y * m > 20 && Math.min(Math.abs(bb.min.x), Math.abs(bb.max.x)) * m < 40)
        near.union(bb);
    });
    expect(near.isEmpty()).toBe(true);
    b.dispose();
  });

  it('Site 110: the rotating tower is 145 - 60 m, its lightning towers 185 m (RussianSpaceWeb, Site 110)', () => {
    const vehM = VEH_M.energia;
    const b = buildPad(spec('energia'), vehM, VEH_LEN);
    b.group.updateMatrixWorld(true);
    const m = vehM / VEH_LEN;
    const tower = new THREE.Box3().setFromObject(b.group.getObjectByName('pad-tower')!);
    expect(tower.max.y * m).toBeGreaterThan(82);
    expect(tower.max.y * m).toBeLessThan(90);
    // turned away on its 60 m rail: clear of the stack
    expect(tower.max.x * m).toBeLessThan(-25);
    const all = new THREE.Box3().setFromObject(b.group);
    expect(all.max.y * m).toBeGreaterThan(180);
    expect(all.max.y * m).toBeLessThan(190);
    b.dispose();
  });

  it('the Falcon strongback leans 1.5 degrees before liftoff and 45 degrees after', () => {
    const b = buildPad(spec('f9-te'), 70, VEH_LEN);
    const sb = b.group.getObjectByName('pad-tower') as THREE.Object3D;
    b.update(-5);
    expect(Math.abs(sb.rotation.z) * (180 / Math.PI)).toBeCloseTo(1.5, 1);
    b.update(6);
    expect(Math.abs(sb.rotation.z) * (180 / Math.PI)).toBeCloseTo(45, 0);
    b.dispose();
  });

  it('LUT swing arms are folded at T-5 and open at T+3', () => {
    const b = buildPad(spec('apollo-lut'), VEH_M['apollo-lut'], VEH_LEN);
    const hinges: THREE.Group[] = [];
    b.group.traverse((o) => {
      if (o instanceof THREE.Group && o !== b.group && o.name === '' && o.position.y > 1)
        hinges.push(o);
    });
    expect(hinges.length).toBeGreaterThanOrEqual(8);
    b.update(-5);
    expect(hinges[0].rotation.y).toBe(0);
    b.update(3);
    expect(hinges[0].rotation.y).toBeGreaterThan(1.3);
    b.dispose();
  });
});

// W8-S10 (operator: the pad's slab "reads green"): most trenches were longer than the slab they
// are cut into (Apollo's 137 m in a 20 m slab), so the dark slot ran on over the ground photo,
// which tinted it green. A trench is cut in the hardstand: concrete under it end to end.
describe('a flame trench lies in concrete', () => {
  const isSlot = (m: THREE.Material): boolean =>
    m instanceof THREE.MeshBasicMaterial && m.color.getHex() === TRENCH_SHADE;
  const isConcrete = (m: THREE.Material): boolean =>
    m instanceof THREE.MeshStandardMaterial && m.color.getHex() === 0x9b9a93;
  it.each(variants)('%s: concrete under both ends of the slot', (v) => {
    const b = buildPad(spec(v), VEH_M[v], VEH_LEN);
    b.group.updateMatrixWorld(true);
    let hasSlot = false;
    b.group.traverse((o) => {
      if (o instanceof THREE.Mesh && isSlot(o.material as THREE.Material)) hasSlot = true;
    });
    if (hasSlot) {
      const k = VEH_LEN / VEH_M[v];
      const endM = b.smokeSite.trenchHalfM - 0.5;
      for (const z of [-endM, endM]) {
        const ray = new THREE.Raycaster(
          new THREE.Vector3(0, 1000 * k, z * k),
          new THREE.Vector3(0, -1, 0),
        );
        const hits = ray.intersectObject(b.group, true);
        expect(
          hits.some((h) => isConcrete((h.object as THREE.Mesh).material as THREE.Material)),
          `${v} at z=${z.toFixed(0)} m`,
        ).toBe(true);
      }
    }
    b.dispose();
  });
});

describe('seen from above, the pad has no slabs that are not there', () => {
  const isSlot = (m: THREE.Material): boolean =>
    m instanceof THREE.MeshBasicMaterial && m.color.getHex() === TRENCH_SHADE;
  const down = (b: ReturnType<typeof buildPad>, x: number, z: number, k: number) =>
    new THREE.Raycaster(new THREE.Vector3(x * k, 1000 * k, z * k), new THREE.Vector3(0, -1, 0))
      .intersectObject(b.group, true)
      .filter((h) => (h.object as THREE.Mesh).isMesh);
  // The rocket stands on the hardstand over a roofed trench: Baikonur's stands sit over an open
  // pit and the LC-39 launchers stand on a raised deck, so those keep the open slot.
  const covered = variants.filter(
    (v) => !['soyuz', 'soyuz-els', 'proton', 'energia', 'apollo-lut', 'sls', 'shuttle'].includes(v),
  );
  it.each(covered)('%s: the trench is roofed between the launch mount and its exits', (v) => {
    const b = buildPad(spec(v), VEH_M[v], VEH_LEN);
    b.group.updateMatrixWorld(true);
    const k = VEH_LEN / VEH_M[v];
    for (const z of [-0.5, 0.5].map((f) => f * b.smokeSite.trenchHalfM)) {
      const first = down(b, 0, z, k)[0];
      expect(
        first && isSlot((first.object as THREE.Mesh).material as THREE.Material),
        `${v} z=${z.toFixed(0)}`,
      ).toBe(false);
    }
    b.dispose();
  });
  it.each(['soyuz', 'soyuz-els', 'proton'] as const)(
    '%s: the pit opens under the rocket and out to one side only',
    (v) => {
      const b = buildPad(spec(v), VEH_M[v], VEH_LEN);
      b.group.updateMatrixWorld(true);
      const k = VEH_LEN / VEH_M[v];
      const shade = (z: number) => {
        const first = down(b, 0, z * b.smokeSite.trenchHalfM, k)[0];
        return !!first && isSlot((first.object as THREE.Mesh).material as THREE.Material);
      };
      expect(b.smokeSite.oneSided).toBe(true);
      expect(shade(0.5)).toBe(true);
      expect(shade(-0.5)).toBe(false);
      b.dispose();
    },
  );
  it('a site with no pad model stands on the generic pad, roofed trench and all', () => {
    expect(genericPadSpec(null).variant).toBe('generic');
    expect(covered).toContain('generic');
  });
  // A solid cap the tower's width read as a big red slab from above (W8 shot 13, then every
  // generic pad): rays down through the truss must mostly fall well below its top.
  // Baikonur's towers are enclosed; f9-te's tower is the strongback, whose head is the clamp hood.
  const towers = variants.filter((v) => !['soyuz', 'proton', 'f9-te'].includes(v));
  it.each(towers)('%s: the service tower is open at the top', (v) => {
    const b = buildPad(spec(v), VEH_M[v], VEH_LEN);
    b.group.updateMatrixWorld(true);
    const k = VEH_LEN / VEH_M[v];
    const box = new THREE.Box3().setFromObject(
      b.group.getObjectByName('pad-tower') as THREE.Object3D,
    );
    const c = box.getCenter(new THREE.Vector3()).divideScalar(k);
    const s = box.getSize(new THREE.Vector3()).divideScalar(k);
    const topM = box.max.y / k;
    let deep = 0;
    for (const [fx, fz] of [
      [-0.25, -0.25],
      [0.25, -0.25],
      [-0.25, 0.25],
      [0.25, 0.25],
    ]) {
      const r = Math.min(s.x, s.z, 30);
      const hit = down(b, c.x + fx * r, c.z + fz * r, k)[0];
      if (!hit || hit.point.y / k < topM - 0.15 * topM) deep++;
    }
    expect(deep, `${v}: rays stopped at the top`).toBeGreaterThanOrEqual(3);
    b.dispose();
  });
});
