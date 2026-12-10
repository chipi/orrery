/**
 * Build-time merge of a model's static parts: one mesh per material and pick tag, so a station
 * module costs a handful of draw calls however many parts it is built from (the station
 * level-of-detail standard, docs/research/sources/2026-11-27-station-lod-standard.md §3.4: merging is the
 * pattern for every station wherever possible).
 *
 * A mesh is left as it is when anything may move, find or treat it on its own:
 * - it, or an ancestor below `root`, carries userData other than the pick tags (`moduleId`,
 *   `animModuleId`, `stationPickable`): sun tracking, deploy anchors, docking ports and the like;
 * - it, or such an ancestor, has a name (code looks parts up with `getObjectByName`);
 * - it has children, or it is not a plain triangle mesh (lines, points, instanced or skinned meshes, a material
 *   array, morph targets) or is hidden.
 * Merged meshes take the pick tags, the shadow flags and the render order of their sources, and
 * are added to `root` with the sources' transforms baked in, each placed at its own centre.
 * Materials are bucketed by identity: give each pickable module its own materials, or the
 * selection highlight (which writes the material's emissive) lights every module sharing one.
 *
 * `intoPinned`: a pinned part is kept as it is, but its own static parts are merged into it (as
 * if it were a root of its own). For a model nothing reaches inside, such as a /fly cruise craft
 * whose solar-array groups carry a flag: the group still turns and is still found by name.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAGS = ['moduleId', 'animModuleId', 'stationPickable'] as const;

function pinned(o: THREE.Object3D): boolean {
  if (o.name) return true;
  return Object.keys(o.userData).some((k) => !(TAGS as readonly string[]).includes(k));
}

function mergeable(m: THREE.Mesh): boolean {
  const g = m.geometry as THREE.BufferGeometry;
  return (
    m.visible &&
    m.children.length === 0 &&
    !Array.isArray(m.material) &&
    !(m as THREE.InstancedMesh).isInstancedMesh &&
    !(m as THREE.SkinnedMesh).isSkinnedMesh &&
    Object.keys(g.morphAttributes).length === 0 &&
    !!g.attributes.position
  );
}

/** The geometry in `root`'s frame, indexed, with position, normal, uv and any vertex colours. */
function baked(m: THREE.Mesh, toRoot: THREE.Matrix4): THREE.BufferGeometry {
  const src = m.geometry as THREE.BufferGeometry;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.attributes.position.clone());
  if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal.clone());
  // vertex-coloured parts (the orbiter's tiles) keep their colours
  if (src.attributes.color) g.setAttribute('color', src.attributes.color.clone());
  const n = src.attributes.position.count;
  g.setAttribute(
    'uv',
    src.attributes.uv
      ? src.attributes.uv.clone()
      : new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2),
  );
  const index = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
  // A mirrored part's faces render because the mesh's own determinant flips the front face;
  // merged into an unmirrored mesh they must be wound the other way.
  if (toRoot.determinant() < 0) {
    for (let i = 0; i + 2 < index.length; i += 3)
      [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  g.setIndex(index);
  if (!src.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(toRoot);
  return g;
}

export interface MergeStats {
  before: number;
  after: number;
}

export function mergeStatic(root: THREE.Object3D, opts: { intoPinned?: boolean } = {}): MergeStats {
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const buckets = new Map<
    string,
    { mesh: THREE.Mesh; geos: THREE.BufferGeometry[]; src: THREE.Mesh[] }
  >();
  const matIds = new Map<THREE.Material, number>();
  let before = 0;
  let inner = 0;

  const walk = (o: THREE.Object3D) => {
    if (o !== root && pinned(o)) {
      if (opts.intoPinned && !(o as THREE.Mesh).isMesh) {
        const st = mergeStatic(o, opts);
        before += st.before;
        inner += st.before - st.after;
        return;
      }
      o.traverse((d) => {
        if ((d as THREE.Mesh).isMesh) before++;
      });
      return;
    }
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      before++;
      if (mergeable(m)) {
        const mat = m.material as THREE.Material;
        if (!matIds.has(mat)) matIds.set(mat, matIds.size);
        const tags = TAGS.map((k) => String(m.userData[k] ?? ''));
        const key = [matIds.get(mat), ...tags, m.castShadow, m.receiveShadow, m.renderOrder].join(
          '|',
        );
        let b = buckets.get(key);
        if (!b) {
          const mesh = new THREE.Mesh(undefined, mat);
          for (const k of TAGS) if (m.userData[k] !== undefined) mesh.userData[k] = m.userData[k];
          mesh.castShadow = m.castShadow;
          mesh.receiveShadow = m.receiveShadow;
          mesh.renderOrder = m.renderOrder;
          b = { mesh, geos: [], src: [] };
          buckets.set(key, b);
        }
        b.geos.push(baked(m, rootInv.clone().multiply(m.matrixWorld)));
        b.src.push(m);
      }
    }
    for (const c of [...o.children]) walk(c);
  };
  walk(root);

  let merged = 0;
  for (const b of buckets.values()) {
    if (b.src.length < 2) continue;
    const geo = mergeGeometries(b.geos, false);
    if (!geo) continue;
    // The merged mesh sits at its own centre: the selection pulse scales a pickable mesh about
    // its origin, and the hover label and pick hook anchor on its position.
    geo.computeBoundingBox();
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z);
    b.mesh.position.copy(c);
    b.mesh.geometry = geo;
    for (const s of b.src) s.removeFromParent();
    root.add(b.mesh);
    merged += b.src.length - 1;
  }
  return { before, after: before - merged - inner };
}
