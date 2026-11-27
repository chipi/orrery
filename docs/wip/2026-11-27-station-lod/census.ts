// Static cost of the station models and the reference craft, built headless: meshes (each a draw
// call before merging), triangles, distinct materials and geometries. W3/W11 level-of-detail
// assessment, 2026-11-27. Run: npx tsx docs/wip/2026-11-27-station-lod/census.ts
import * as THREE from 'three';
import { mergeStatic } from '../../../src/lib/three/merge-static';
import { buildIssProxyStation } from '../../../src/lib/iss-proxy-model';
import { buildTiangong, buildTiangongPage } from '../../../src/lib/three/tiangong-station';
import { buildMir, buildMirPage } from '../../../src/lib/three/mir-station';
import { SHOWCASE as COMMERCIAL } from '../../../src/lib/three/showcase/capsules-commercial';
import { SHOWCASE as CLASSIC } from '../../../src/lib/three/showcase/capsules-classic';
import { SHOWCASE as FREIGHTERS } from '../../../src/lib/three/showcase/station-freighters';
import { SHOWCASE as LM } from '../../../src/lib/three/showcase/lunar-module';
import { SHOWCASE as EARLY } from '../../../src/lib/three/showcase/early-stations';
import { buildFalcon9Booster } from '../../../src/lib/three/showcase/falcon9-booster';
import { buildNewGlennBooster } from '../../../src/lib/three/showcase/new-glenn-booster';


// Canvas textures are painted at build time; a no-op 2D context is enough to count geometry.
const ctx2d: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : ctx2d),
  apply: () => undefined,
  set: () => true,
});
(globalThis as Record<string, unknown>).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }),
};

function census(name: string, g: THREE.Object3D) {
  let meshes = 0, tris = 0, instanced = 0;
  const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh && !(o as THREE.Line).isLine && !(o as THREE.Points).isPoints) return;
    meshes++;
    const geo = m.geometry as THREE.BufferGeometry;
    geos.add(geo);
    for (const mt of [m.material].flat()) mats.add(mt as THREE.Material);
    const n = geo.index ? geo.index.count : (geo.attributes.position?.count ?? 0);
    const k = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
    if (k > 1) instanced++;
    if (m.isMesh) tris += (n / 3) * k;
  });
  const merged = mergeStatic(g).after;
  const box = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
  console.log(
    [name, meshes, merged, Math.round(tris), mats.size, geos.size, instanced, `${box.x.toFixed(1)}x${box.y.toFixed(1)}x${box.z.toFixed(1)}`].join('\t'),
  );
}

console.log('model\tmeshes\tmerged\ttriangles\tmaterials\tgeometries\tinstanced\tsize (model units)');
census('ISS proxy (/iss)', buildIssProxyStation());
census('Tiangong 2021-06-17 (new, docking)', buildTiangong({ date: '2021-06-17' }));
census('Tiangong page (new, with visitors)', buildTiangongPage());
census('Mir 1986-03-15 (new)', buildMir({ date: '1986-03-15' }));
census('Mir 1995-06-29 (new, STS-71)', buildMir({ date: '1995-06-29' }));
census('Mir page (new, with visitors)', buildMirPage());
census('Skylab (showcase)', EARLY.skylab.build());
census('Crew Dragon', COMMERCIAL['crew-dragon'].build());
census('Apollo CSM Block II', FREIGHTERS['apollo-csm-block-ii'].build());
census('Apollo LM', LM['apollo-lm'].build());
census('Shenzhou', FREIGHTERS.shenzhou.build());
census('Tianzhou', FREIGHTERS.tianzhou.build());
census('Gemini', CLASSIC.gemini.build());
census('Falcon 9 booster', buildFalcon9Booster());
census('New Glenn booster', buildNewGlennBooster());
