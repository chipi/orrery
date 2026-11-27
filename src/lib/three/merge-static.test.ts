import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeStatic } from './merge-static';

const tris = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    const g = (o as THREE.Mesh).isMesh
      ? ((o as THREE.Mesh).geometry as THREE.BufferGeometry)
      : null;
    if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return n;
};
const meshes = (root: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh));
  return out;
};
const box = (root: THREE.Object3D) => new THREE.Box3().setFromObject(root);

function model() {
  const root = new THREE.Group();
  const white = new THREE.MeshStandardMaterial();
  const gold = new THREE.MeshStandardMaterial();
  const mod = new THREE.Group();
  mod.position.set(5, 0, 0);
  root.add(mod);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), white);
    m.position.set(i * 2, 0, 0);
    m.userData.moduleId = 'tianhe';
    m.userData.stationPickable = true;
    mod.add(m);
  }
  const mirrored = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2, 12), gold);
  mirrored.scale.set(-1, 1, 1);
  mirrored.position.set(0, 3, 0);
  mod.add(mirrored);
  const plain = new THREE.Mesh(new THREE.SphereGeometry(0.4), gold);
  plain.position.set(0, -3, 0);
  mod.add(plain);
  const wing = new THREE.Group();
  wing.userData.tracksSun = true;
  wing.add(
    new THREE.Mesh(new THREE.PlaneGeometry(4, 1), gold),
    new THREE.Mesh(new THREE.PlaneGeometry(4, 1), gold),
  );
  root.add(wing);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1), white);
  bell.name = 'engine_bell';
  root.add(bell);
  const other = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), white);
  other.userData.moduleId = 'wentian';
  other.position.set(0, 0, 5);
  root.add(other);
  const other2 = other.clone();
  other2.position.z = 7;
  root.add(other2);
  return { root, wing, bell, white };
}

describe('mergeStatic', () => {
  it('merges per material and pick tag, keeping the triangles and the bounds', () => {
    const { root } = model();
    const t0 = tris(root);
    const b0 = box(root);
    const stats = mergeStatic(root);
    expect(stats.before).toBe(11);
    // 4 tianhe boxes -> 1, the two gold parts -> 1, the two wentian boxes -> 1; wing (2) and bell kept
    expect(stats.after).toBe(6);
    expect(meshes(root)).toHaveLength(6);
    expect(tris(root)).toBe(t0);
    const b1 = box(root);
    expect(b1.min.distanceTo(b0.min)).toBeLessThan(1e-6);
    expect(b1.max.distanceTo(b0.max)).toBeLessThan(1e-6);
  });

  it('keeps the pick tags on the merged meshes', () => {
    const { root } = model();
    mergeStatic(root);
    const ids = meshes(root).map((m) => m.userData.moduleId ?? null);
    expect(ids.filter((x) => x === 'tianhe')).toHaveLength(1);
    expect(ids.filter((x) => x === 'wentian')).toHaveLength(1);
    expect(
      meshes(root).find((m) => m.userData.moduleId === 'tianhe')!.userData.stationPickable,
    ).toBe(true);
  });

  it('leaves named parts and moving subtrees alone', () => {
    const { root, wing, bell } = model();
    mergeStatic(root);
    expect(root.getObjectByName('engine_bell')).toBe(bell);
    expect(wing.parent).toBe(root);
    expect(wing.children).toHaveLength(2);
  });

  it('with intoPinned, merges inside a moving subtree and keeps the subtree', () => {
    const { root, wing, bell } = model();
    const t0 = tris(root);
    const stats = mergeStatic(root, { intoPinned: true });
    expect(stats.before).toBe(11);
    // as before, and the wing's two panels -> 1 inside the wing
    expect(stats.after).toBe(5);
    expect(meshes(root)).toHaveLength(5);
    expect(tris(root)).toBe(t0);
    expect(wing.parent).toBe(root);
    expect(wing.userData.tracksSun).toBe(true);
    expect(wing.children).toHaveLength(1);
    expect(root.getObjectByName('engine_bell')).toBe(bell);
  });

  it('keeps vertex colours (the orbiter tiles)', () => {
    const root = new THREE.Group();
    const vc = new THREE.MeshStandardMaterial({ vertexColors: true });
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BoxGeometry(1, 1, 1);
      const n = g.attributes.position.count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(0.6), 3));
      const m = new THREE.Mesh(g, vc);
      m.position.x = i * 2;
      root.add(m);
    }
    mergeStatic(root);
    expect(meshes(root)).toHaveLength(1);
    const col = meshes(root)[0].geometry.attributes.color;
    expect(col).toBeDefined();
    expect(col.getX(0)).toBeCloseTo(0.6, 5);
  });

  it('rewinds a mirrored part so its faces still point outward', () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    a.scale.x = -1;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    b.position.x = 3;
    root.add(a, b);
    mergeStatic(root);
    const merged = meshes(root)[0];
    const g = merged.geometry as THREE.BufferGeometry;
    // the mirrored box's centre (root origin) in the merged geometry's frame
    const o = merged.position.clone().negate();
    const p = g.attributes.position;
    const idx = g.index!;
    const v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, idx.getX(i));
    // every face of the mirrored box (first 12 triangles) has its geometric normal pointing away
    // from the box's centre
    for (let f = 0; f < 12; f++) {
      const [p0, p1, p2] = [v(f * 3), v(f * 3 + 1), v(f * 3 + 2)];
      const n = p1.clone().sub(p0).cross(p2.clone().sub(p0));
      const c = p0.clone().add(p1).add(p2).divideScalar(3);
      expect(n.dot(c.sub(o))).toBeGreaterThan(0);
    }
  });
});

describe('mergeStatic placement', () => {
  it('puts each merged mesh at the centre of its parts', () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial();
    for (const x of [10, 14]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
      m.position.set(x, 2, 0);
      root.add(m);
    }
    mergeStatic(root);
    const m = meshes(root)[0];
    expect(m.position.toArray()).toEqual([12, 2, 0]);
    m.geometry.computeBoundingBox();
    expect(m.geometry.boundingBox!.getCenter(new THREE.Vector3()).length()).toBeLessThan(1e-9);
  });
});
