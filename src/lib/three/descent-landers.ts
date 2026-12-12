import * as THREE from 'three';
import type { ShowcaseModel } from './showcase/types';
import { lunokhodOnStage, STOWED } from './lander-stacks';

/**
 * The model families the descents fly, loaded on demand: /fly's first load stays free of them,
 * and DescentScene awaits preloadDescentModels() before it builds the scene. Until they are in,
 * every lookup below answers null and the descent keeps the Tier 0 silhouette.
 */
type Family = { SHOWCASE?: Record<string, ShowcaseModel> } & Record<string, unknown>;
const FAMILIES = import.meta.glob<Family>([
  './showcase/lunar-module.ts',
  './showcase/mars-rovers.ts',
  './showcase/station-freighters.ts',
  './showcase/lunar-landers-east.ts',
  './showcase/lunar-landers-west.ts',
  './showcase/landers.ts',
  './showcase/mars-landers.ts',
  './showcase/rovers.ts',
  './showcase/capsules-classic.ts',
  './showcase/capsules-commercial.ts',
  './showcase/probes.ts',
  './showcase/starship-hls.ts',
  './showcase/blue-moon-mk2.ts',
]);
const loaded: Record<string, Family> = {};
let preloading: Promise<void> | null = null;

/** Load every family the descents fly (once; later calls share the first load). */
export function preloadDescentModels(): Promise<void> {
  preloading ??= Promise.all(
    Object.entries(FAMILIES).map(async ([path, load]) => {
      loaded[path.replace('./showcase/', '').replace(/\.ts$/, '')] = await load();
    }),
  ).then(() => undefined);
  return preloading;
}

/** A model builder that needs `family` loaded. */
interface Source {
  family: string;
  build: (m: Family) => THREE.Group;
}
const model = (family: string, id: string): Source => ({
  family,
  build: (m) => m.SHOWCASE![id].build(),
});
const builder = (family: string, name: string): Source => ({
  family,
  build: (m) => (m[name] as () => THREE.Group)(),
});
/** Build from `src` when its family is loaded, else null. */
const buildFrom = (src: Source | undefined): THREE.Group | null => {
  const m = src && loaded[src.family];
  return m ? src.build(m) : null;
};

/**
 * The central detailed models (src/lib/three/showcase/), flown in /fly's descent in place of
 * the Tier 0 surface silhouettes (operator 2026-11-23: one model per craft, used everywhere;
 * the landers "looked like two-year-old children toys"). Keyed by descent site id.
 */
const LM = builder('lunar-module', 'buildApolloLunarModule');
/** Apollo 15-17 flew the extended J-mission LM, the rover folded in its quadrant-1 bay. */
const LM_J: Source = {
  family: 'lunar-module',
  build: (m) =>
    (m.buildApolloLunarModule as (o: { extended: boolean }) => THREE.Group)({ extended: true }),
};
const J_MISSIONS = new Set(['apollo15', 'apollo16', 'apollo17']);
const LUNOKHOD: Source = { family: 'lunar-landers-east', build: lunokhodOnStage };
const DETAILED: Record<string, Source> = {
  apollo11: LM,
  apollo12: LM,
  apollo14: LM,
  apollo15: LM_J,
  apollo16: LM_J,
  artemis4: builder('starship-hls', 'buildStarshipHls'),
  artemis5: builder('blue-moon-mk2', 'buildBlueMoonMk2'),
  apollo17: LM_J,
  curiosity: builder('mars-rovers', 'buildCuriosity'),
  // Scale-out (2026-11-23): the central models of every robotic Moon and Mars landing.
  luna9: model('lunar-landers-east', 'luna-9'),
  luna16: model('lunar-landers-east', 'luna-16'),
  luna24: model('lunar-landers-east', 'luna-16'),
  luna17: LUNOKHOD,
  luna21: LUNOKHOD,
  change3: { family: 'lunar-landers-east', build: yutuOnStage },
  change4: model('lunar-landers-east', 'change-3'),
  change5: model('lunar-landers-east', 'change-5'),
  change6: model('lunar-landers-east', 'change-5'),
  chandrayaan2: model('lunar-landers-west', 'vikram-cy3'),
  chandrayaan3: model('lunar-landers-west', 'vikram-cy3'),
  slim: model('lunar-landers-west', 'slim'),
  beresheet: model('lunar-landers-west', 'beresheet'),
  'blue-moon-mk1': model('lunar-landers-west', 'blue-moon-mk1'),
  'hakuto-r-m1': model('lunar-landers-west', 'hakuto-r'),
  'ispace-m2': model('lunar-landers-west', 'hakuto-r'),
  'blue-ghost-m1': model('lunar-landers-west', 'blue-ghost'),
  'im-1': builder('landers', 'buildNovaC'),
  'im-2': builder('landers', 'buildNovaC'),
  'viking1-lander': model('mars-landers', 'viking-1'),
  mars3: model('mars-landers', 'mars-3'),
  phoenix: model('mars-landers', 'phoenix'),
  insight: model('mars-landers', 'insight'),
  schiaparelli: model('mars-landers', 'schiaparelli'),
  beagle2: model('mars-landers', 'beagle2'),
  'mars-pathfinder': builder('mars-landers', 'buildPathfinderLander'),
  spirit: { family: 'rovers', build: (r) => merOnLander(r, 'spirit') },
  opportunity: { family: 'rovers', build: (r) => merOnLander(r, 'opportunity') },
  perseverance: model('rovers', 'perseverance'),
  zhurong: { family: 'lunar-landers-east', build: zhurongOnPlatform },
};

/** Chang'e 3: the landing stage comes down with Yutu on its deck; after touchdown the ramps swing
 *  down and Yutu drives off (platformEgress), as Zhurong does on Tianwen-1. */
function yutuOnStage(east: Family): THREE.Group {
  const stage = (east.SHOWCASE!['change-3'].build as () => THREE.Group)();
  const ramps = stage.getObjectByName('ramps');
  const parent = ramps?.parent;
  ramps?.removeFromParent();
  const deckTop = new THREE.Box3().setFromObject(stage).max.y;
  if (ramps && parent) parent.add(ramps);
  const rover = east.SHOWCASE!['yutu'].build();
  rover.name = 'rover';
  rover.position.y = deckTop;
  const g = new THREE.Group();
  g.add(stage, rover);
  g.userData.engineExitY = stage.userData.engineExitY as number;
  // How Chang'e 3 stowed its ramps was not found: they are not drawn until they swing down, so no
  // folded slab stands over the lander from touchdown to the roll-off hours later.
  g.userData.groundDeploy = platformEgress(g, stage, rover, ramps, deckTop, true);
  return g;
}

/** The Tianwen-1 platform is drawn larger than the Chang'e 3 stage it borrows its legs, engine and
 *  ramps from, so Zhurong (2.6 x 3 m) fits on its deck; an estimate, no platform size was found. */
const TIANWEN_PLATFORM_SCALE = 1.7;

/** Tianwen-1: the landing platform comes down with Zhurong riding on its deck. */
function zhurongOnPlatform(east: Family): THREE.Group {
  const stage = (east.SHOWCASE!['change-3'].build as () => THREE.Group)();
  stage.scale.setScalar(TIANWEN_PLATFORM_SCALE);
  const ramps = stage.getObjectByName('ramps');
  const parent = ramps?.parent;
  ramps?.removeFromParent();
  const deckTop = new THREE.Box3().setFromObject(stage).max.y;
  if (ramps && parent) parent.add(ramps);
  const rover = loaded['rovers']!.SHOWCASE!['zhurong'].build();
  rover.name = 'rover';
  rover.position.y = deckTop;
  const g = new THREE.Group();
  g.add(stage, rover);
  g.userData.engineExitY = (stage.userData.engineExitY as number) * TIANWEN_PLATFORM_SCALE;
  g.userData.groundDeploy = platformEgress(g, stage, rover, ramps, deckTop);
  return g;
}

/**
 * The surface choreography of a rover on a ramped platform, each a pure function of its progress
 * (0 to 1): the ramps swing down about their hinge at the deck's front edge from folded upright,
 * then the rover rolls along the deck, down the ramp, and a few metres onto the ground.
 */
function platformEgress(
  g: THREE.Group,
  stage: THREE.Object3D,
  rover: THREE.Object3D,
  ramps: THREE.Object3D | undefined,
  deckTop: number,
  hideStowed = false,
): { ramps: (f: number) => void; egress: (f: number) => void } | undefined {
  if (!ramps) return undefined;
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ramps);
  const s = stage.scale.x;
  const hinge = new THREE.Vector3(0, box.max.y / s, box.min.z / s);
  const slope = Math.atan2(box.max.y - box.min.y, box.max.z - box.min.z);
  const pivot = new THREE.Group();
  pivot.position.copy(hinge);
  ramps.position.sub(hinge);
  pivot.add(ramps);
  stage.add(pivot);
  const top = new THREE.Vector2(box.min.z, box.max.y);
  const foot = new THREE.Vector2(box.max.z, box.min.y);
  // The rover rides on the platform deck, which the ramps' hinge edge marks (not the mast above).
  deckTop = box.max.y - 0.1 * s;
  const RUN_OUT_M = 3;
  const pathLen = [top.x, foot.clone().sub(top).length(), RUN_OUT_M];
  // z of the deck centre the rover starts from.
  const z0 = 0;
  const deckLen = top.x - z0;
  const total = deckLen + pathLen[1] + RUN_OUT_M;
  const u = (x: number): number => x * x * (3 - 2 * x);
  return {
    ramps: (f) => {
      if (hideStowed) pivot.visible = f > 0;
      pivot.rotation.x = -(Math.PI / 2 + slope) * (1 - u(Math.min(1, Math.max(0, f))));
    },
    egress: (f) => {
      const d = u(Math.min(1, Math.max(0, f))) * total;
      let z: number;
      let y: number;
      let pitch = 0;
      if (d <= deckLen) {
        z = z0 + d;
        y = deckTop;
      } else if (d <= deckLen + pathLen[1]) {
        const a = (d - deckLen) / pathLen[1];
        z = top.x + (foot.x - top.x) * a;
        y = top.y + (foot.y - top.y) * a;
        pitch = slope;
      } else {
        z = foot.x + (d - deckLen - pathLen[1]);
        y = foot.y;
      }
      rover.position.set(0, y, z);
      rover.rotation.x = pitch;
    },
  };
}

/** MER's base petal side, an estimate: the folded lander has to fit the 2.65 m aeroshell. */
const MER_BASE_SIDE_M = 2.4;

/**
 * A MER rover on its lander: the rover on the base petal, the three side petals hinged on the
 * base triangle's edges, closed around it in flight (the descent scene folds them; they open at
 * petals_open). No MER lander model exists yet: the side petals are Pathfinder's, stretched to
 * MER_BASE_SIDE_M (MER landing press kit, 2004: "a tetrahedron-shaped lander", the rover on the
 * base petal). The rover model is the deployed rover (its wheels and deck flew folded), so it
 * would poke through the closed petals: it is hidden inside them until they open.
 */
function merOnLander(rovers: Family, id: string): THREE.Group {
  const rover = rovers.SHOWCASE![id].build();
  const pf = loaded['mars-landers']?.buildPathfinderLander as (() => THREE.Group) | undefined;
  const petals = pf?.().getObjectByName('petals');
  if (!petals) return rover;
  rover.userData.insidePetals = true;
  const side = MER_BASE_SIDE_M;
  const rIn = side / (2 * Math.sqrt(3));
  // Pathfinder's petal is 0.93 m wide at the hinge and 1.2 m long; MER's closes into a regular
  // tetrahedron, whose faces reach the apex 3·rIn from the base edge, 109.5° up from flat.
  const sx = side / 0.93;
  const sz = (3 * rIn) / 1.2;
  const g = new THREE.Group();
  g.add(rover);
  petals.removeFromParent();
  petals.position.set(0, 0, 0);
  petals.userData.closedRad = Math.PI - Math.acos(1 / 3);
  petals.children.forEach((pt, k) => {
    const a = (k * Math.PI * 2) / 3;
    pt.position.set(Math.sin(a) * rIn, 0.01 * sx, Math.cos(a) * rIn);
    pt.scale.set(sx, sx, sz);
  });
  g.add(petals);
  // The base petal: a triangle of cells under the rover.
  const cell = (petals.children[0]?.children[0] as THREE.Mesh | undefined)?.material;
  const tri = new THREE.Shape(
    [0, 1, 2].map((k) => {
      const a = ((k + 0.5) * Math.PI * 2) / 3;
      // Lying flat (rotation.x = −π/2 sends shape +y to −z): between the hinges at a = k·120°.
      return new THREE.Vector2(Math.sin(a) * rIn * 2, -Math.cos(a) * rIn * 2);
    }),
  );
  const base = new THREE.Mesh(new THREE.ShapeGeometry(tri), cell);
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.005;
  base.name = 'basePetal';
  g.add(base);
  return g;
}

const FLAG_SITES = new Set([
  'apollo11',
  'apollo12',
  'apollo14',
  'apollo15',
  'apollo16',
  'apollo17',
]);

/** The LM's contact probes: a 67 in (1.7 m) rod hanging under three of the four footpads (not the
 *  ladder leg, +z). Their touch lights the contact light, the cue to stop the engine. The length
 *  is an estimate (not in the record files); contact_light's altM is the same 1.7 m. In metres
 *  at `k` scene units per metre, `padR` from the centre. */
export const LM_PROBE_LENGTH_M = 1.7;
function contactProbes(k: number, padR: number): THREE.Group {
  const g = new THREE.Group();
  const rod = new THREE.MeshStandardMaterial({ color: 0xc8c9cc, metalness: 0.7, roughness: 0.4 });
  for (const a of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, LM_PROBE_LENGTH_M, 6), rod);
    p.position.set(Math.sin(a) * padR, -LM_PROBE_LENGTH_M / 2, Math.cos(a) * padR);
    g.add(p);
  }
  g.scale.setScalar(k);
  g.userData.flightOnly = true;
  return g;
}

/** The flag the crew planted, in metres at `k` scene units per metre: a 2.4 m pole with the
 *  1.5 × 0.9 m flag on its horizontal rod, a few metres ahead and left of the ladder. */
function plantedFlag(k: number): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.MeshStandardMaterial({ color: 0xd9dadc, metalness: 0.7, roughness: 0.35 });
  const cloth = new THREE.MeshStandardMaterial({
    color: 0xe8e6e0,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 8), pole);
  p.position.y = 1.2;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.55, 6), pole);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0.77, 2.35, 0);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9, 6, 3), cloth);
  sheet.position.set(0.77, 1.9, 0);
  // Stripes and the canton: red bands and a blue field.
  const red = new THREE.MeshStandardMaterial({
    color: 0xb22234,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const blue = new THREE.MeshStandardMaterial({
    color: 0x3c3b6e,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 7; i++) {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9 / 13), red);
    band.position.set(0.77, 1.9 + 0.45 - (0.9 / 13) * (2 * i + 0.5), 0.002);
    g.add(band);
  }
  const canton = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9 * (7 / 13)), blue);
  canton.position.set(0.32, 1.9 + 0.45 - (0.9 * 7) / 26, 0.004);
  g.add(p, rod, sheet, canton);
  g.position.set(-3.2, 0, 6.5);
  g.rotation.y = -0.5;
  const holder = new THREE.Group();
  holder.add(g);
  holder.scale.setScalar(k);
  // Planted on the moonwalk hours after landing (Apollo 11: about 110:09 GET, some 7 h after
  // touchdown), so only the surface still, a photo from that later time, shows it; at touchdown
  // it stood over the landed hold.
  holder.userData.surfaceOnly = true;
  holder.userData.stillOnly = true;
  holder.userData.flag = true;
  return holder;
}

/** The rover parked where the crew left it (W8 shot 15, AS15-88-11866): to the right of the LM
 *  seen from the front, the flag on the left; about 8 m out and nearer the photographer, broadside, an estimate from the photo. In metres at
 *  `k` scene units per metre. Null before the rovers family is loaded. */
function parkedRover(k: number): THREE.Group | null {
  const lrv = loaded['rovers']?.SHOWCASE?.['lrv-apollo']?.build();
  if (!lrv) return null;
  lrv.name = 'lrv-parked';
  lrv.position.set(6.5, 0, 5);
  lrv.rotation.y = 1.25;
  const holder = new THREE.Group();
  holder.add(lrv);
  holder.scale.setScalar(k);
  holder.userData.surfaceOnly = true;
  return holder;
}

/** Loose rock round a rover on Mars (W8-S23f): the ground is a texture, and Curiosity's MAHLI
 *  selfies show rocks and sand at its wheels (PIA19142, PIA22207). Scattered 2 to 9 m out, clear of
 *  the wheels; sizes 3 to 25 cm, an estimate from those frames. One draw. Metres at `k` scene units
 *  per metre, shown only on the surface. */
function roverRocks(k: number): THREE.Group {
  const N = 160;
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a5d43, roughness: 0.95 });
  const rocks = new THREE.InstancedMesh(geo, mat, N);
  const h = (i: number, j: number) => {
    const v = Math.sin(i * 91.7 + j * 47.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const a = h(i, 1) * Math.PI * 2;
    const r = 2 + 7 * h(i, 2) ** 1.4;
    const size = 0.03 + 0.22 * h(i, 3) ** 3;
    e.set(h(i, 4) * 3, h(i, 5) * 3, h(i, 6) * 3);
    q.setFromEuler(e);
    // half sunk, as rocks sit in the sand
    m.compose(
      new THREE.Vector3(Math.cos(a) * r, size * 0.25, Math.sin(a) * r),
      q,
      new THREE.Vector3(size, size * (0.5 + 0.4 * h(i, 7)), size * (0.7 + 0.5 * h(i, 8))),
    );
    rocks.setMatrixAt(i, m);
  }
  const holder = new THREE.Group();
  holder.add(rocks);
  holder.scale.setScalar(k);
  holder.userData.surfaceOnly = true;
  return holder;
}

/** Site ids that fly a detailed model. */
export const DETAILED_DESCENT_LANDER_IDS = Object.keys(DETAILED);

const onSurfaceOnly = (o: THREE.Object3D): boolean => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.surfaceOnly) return true;
  return false;
};

/** Bounds of what flies: the parts that appear only after touchdown are left out. */
function flyingBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || onSurfaceOnly(mesh)) return;
    mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
  });
  return box;
}

/**
 * The detailed model for `siteId`, fitted to `tier0`'s footprint and base so the descent stack
 * around it keeps its layout; an Apollo LM gets its flag, planted at touchdown. The holder's userData gives
 * `metresToScene` and, where the model has them, `engineExitY` and `dockY` in scene units.
 * Null when the site has no detailed model, or before preloadDescentModels() has loaded it.
 */
export function detailedDescentLander(siteId: string, tier0: THREE.Group): THREE.Group | null {
  const craft = buildFrom(DETAILED[siteId]);
  if (!craft) return null;
  // Curiosity's mast rode stowed through entry: raised only on the surface; likewise every
  // site's STOWED parts.
  const rsm = craft.getObjectByName('rsm');
  if (rsm) rsm.userData.surfaceOnly = true;
  for (const name of STOWED[siteId] ?? []) {
    craft.traverse((o) => {
      if (o.name === name) o.userData.surfaceOnly = true;
    });
  }
  const ref = flyingBox(tier0);
  const own = flyingBox(craft);
  const span = (b: THREE.Box3) => Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  const k = span(ref) / span(own);
  craft.scale.setScalar(k);
  craft.position.y = ref.min.y - own.min.y * k;
  const holder = new THREE.Group();
  holder.add(craft);
  if (FLAG_SITES.has(siteId)) {
    holder.add(plantedFlag(k));
    const probes = contactProbes(k, (own.max.x - own.min.x) / 2 - 0.47);
    probes.position.y = craft.position.y;
    holder.add(probes);
  }
  if (J_MISSIONS.has(siteId)) {
    // The rover rides folded in its bay down to the surface and stays there: the crew unloaded it
    // hours later. Parked beside the LM only in the surface still, a photo from days later
    // (AS15-88-11866); swapped at touchdown it jumped out of the bay in the landed orbit (W8-S23e).
    const folded = craft.getObjectByName('lrv-folded');
    if (folded) folded.userData.stillHidden = true;
    const parked = parkedRover(k);
    if (parked) {
      parked.userData.stillOnly = true;
      holder.add(parked);
    }
  }
  if (siteId === 'curiosity') holder.add(roverRocks(k));
  holder.userData.metresToScene = k;
  const thrusters = craft.userData.thrusterSites as THREE.Vector3[] | undefined;
  if (thrusters) {
    holder.userData.plumeSites = thrusters.map((t) =>
      t
        .clone()
        .multiplyScalar(k)
        .add(new THREE.Vector3(0, craft.position.y, 0)),
    );
  }
  const rcs = craft.userData.rcsSites as { at: THREE.Vector3; dir: THREE.Vector3 }[] | undefined;
  if (rcs)
    holder.userData.rcsSites = rcs.map(({ at, dir }) => ({
      at: at
        .clone()
        .multiplyScalar(k)
        .add(new THREE.Vector3(0, craft.position.y, 0)),
      dir: dir.clone(),
    }));
  for (const key of ['engineExitY', 'dockY'] as const) {
    const y = craft.userData[key] as number | undefined;
    if (y != null) holder.userData[key] = craft.position.y + y * k;
  }
  return holder;
}

/** The detailed Apollo CSM (Block II), docked nose-down on the LM at `dockY`, at `k` scene units
 *  per metre. Null until its family is loaded. */
export function dockedApolloCsm(dockY: number, k: number): THREE.Group | null {
  const csm = buildFrom(model('station-freighters', 'apollo-csm-block-ii'));
  if (!csm) return null;
  const top = new THREE.Box3().setFromObject(csm).max.y;
  const g = new THREE.Group();
  csm.rotation.x = Math.PI; // CM apex (the probe) down, onto the LM's drogue
  csm.position.y = top;
  g.add(csm);
  g.scale.setScalar(k);
  g.position.y = dockY;
  return g;
}

/** Earth-return capsule families (earth-orbit-registry `capsuleId`) → the central model whose
 *  'descent-module' is the part that comes home. */
const CAPSULE_MODEL: Record<string, Source> = {
  vostok: model('capsules-classic', 'vostok'),
  voskhod: model('capsules-classic', 'voskhod'),
  mercury: model('capsules-classic', 'mercury-capsule'),
  gemini: model('capsules-classic', 'gemini'),
  soyuz: model('capsules-classic', 'soyuz-7k-ok'),
  'apollo-cm': model('station-freighters', 'apollo-csm-block-ii'),
  shenzhou: model('station-freighters', 'shenzhou'),
  dragon: model('capsules-commercial', 'crew-dragon'),
  orion: model('capsules-commercial', 'orion'),
};

/**
 * The central model's descent module for an Earth-return capsule family, fitted to `old` (the
 * capsule the re-entry stack was laid out around): same height, same base. Null when the family
 * has no central model yet.
 */
export function detailedReturnCapsule(capsuleId: string, old: THREE.Group): THREE.Group | null {
  const whole = buildFrom(CAPSULE_MODEL[capsuleId]);
  if (!whole) return null;
  whole.updateMatrixWorld(true);
  const dm = whole.getObjectByName('descent-module');
  if (!dm) return null;
  const craft = new THREE.Group();
  craft.add(dm.clone());
  craft.children[0].applyMatrix4(dm.parent!.matrixWorld);
  const ref = new THREE.Box3().setFromObject(old);
  // Vostok's ejection seat and its personal chute stand outside the sphere's size: not fitted.
  const seat = craft.getObjectByName('cosmonaut-seat');
  const seatParent = seat?.parent;
  seat?.removeFromParent();
  const own = new THREE.Box3().setFromObject(craft);
  if (seat && seatParent) seatParent.add(seat);
  const k = (ref.max.y - ref.min.y) / (own.max.y - own.min.y);
  // Mercury's retropack (three rockets strapped over the shield) is a sibling of the descent
  // module; added after the fit so it does not skew the size, and dropped by the scene.
  const rp = whole.getObjectByName('retropack');
  if (rp) {
    const pack = rp.clone();
    pack.applyMatrix4(rp.parent!.matrixWorld);
    craft.add(pack);
  }
  craft.scale.setScalar(k);
  craft.position.y = ref.min.y - own.min.y * k;
  const holder = new THREE.Group();
  holder.add(craft);
  holder.userData = { ...old.userData, metresToScene: k };
  return holder;
}

/** Capsule families that come home in a central model. */
export const DETAILED_CAPSULE_IDS = Object.keys(CAPSULE_MODEL);

/** Descents flown by a probe or a sample-return craft: by body, or by site for the asteroids. */
const PROBE_BY_BODY: Record<string, Source> = {
  venus: builder('probes', 'buildVeneraLander'),
  titan: builder('probes', 'buildHuygensProbe'),
  jupiter: builder('probes', 'buildGalileoProbe'),
  comet_67p: builder('probes', 'buildPhilae'),
};
const PROBE_BY_SITE: Record<string, Source> = {
  hayabusa1: model('probes', 'hayabusa'),
  hayabusa2: model('probes', 'hayabusa-2'),
  'osiris-rex': model('probes', 'osiris-rex'),
};

/**
 * The central model for a probe descent (Venera, Huygens, the Galileo probe, Philae, the asteroid
 * samplers), fitted to `old` — the model the descent stack was laid out around: the same
 * largest dimension, the same base. Null when there is none.
 */
export function detailedProbe(body: string, siteId: string, old: THREE.Group): THREE.Group | null {
  const craft = buildFrom(PROBE_BY_SITE[siteId] ?? PROBE_BY_BODY[body]);
  if (!craft) return null;
  const size = (b: THREE.Box3) => {
    const v = b.getSize(new THREE.Vector3());
    return Math.max(v.x, v.y, v.z) || 1;
  };
  const ref = new THREE.Box3().setFromObject(old);
  const own = new THREE.Box3().setFromObject(craft);
  const k = size(ref) / size(own);
  craft.scale.setScalar(k);
  craft.position.y = ref.min.y - own.min.y * k;
  const holder = new THREE.Group();
  holder.add(craft);
  holder.userData = { ...old.userData, metresToScene: k }; // the models are in metres
  return holder;
}
