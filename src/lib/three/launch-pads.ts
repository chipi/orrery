/**
 * Launch-pad models for the launch scene (G4): five families in the same low-detail style as
 * the generic lattice tower (boxes and cylinders, four materials), sized in metres against the
 * vehicle's real length, so a tower stands at its true height relative to the rocket.
 *
 *   apollo-shuttle  LC-39: the Launch Umbilical Tower (Apollo, SLS), or the Fixed and Rotating
 *                   Service Structures + water tower (Shuttle), flame trench.
 *   soviet          R-7 pad: four support arms that fall away at T+0, retracted service
 *                   cabins, lightning masts, flame pit; Proton: a fixed service tower.
 *   spacex          the transporter-erector that tilts away at liftoff; 39A / SLC-40 towers.
 *   ula             the mobile launch platform and umbilical tower (the VIF is off pad: omitted).
 *   service-tower   Cape mobile-service-tower pads, Kourou, Chinese pads, Tanegashima,
 *                   Sriharikota: a service tower with per-site proportions.
 *
 * The vehicle stands at the origin on y = 0, the main tower to +x, the flame trench along z.
 * Every moving part is a pure function of the mission time `update(t)` (T+0 = 0), so a scrubbed
 * or paused launch shows the right pose. Static geometry is merged per material (one draw call
 * per material), each moving part is its own small group.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PadSpec } from '$lib/launches/pad-family';
import type { PadSmokeSite } from './pad-smoke';

export interface PadBuild {
  /** In scene units, vehicle at the origin. */
  group: THREE.Group;
  /** Pose every moving part at mission time t (T+0 = 0). */
  update(t: number): void;
  /** Where the exhaust leaves this pad, in metres (pad-smoke.ts). */
  smokeSite: PadSmokeSite;
  /** How far the launcher's deck (the vehicle's base, y = 0) stands above the hardstand, metres:
   *  the ground, the trench and the smoke lie that far down (0: the vehicle stands on the ground). */
  deckM: number;
  /** A raised deck's half-depth along the trench, metres (0 without one). */
  deckHalfM: number;
  dispose(): void;
}

const FT = 0.3048;

/** Heights of the main tower relative to the vehicle: variants whose height is not a fixed
 *  published figure. Approximate; see the pad-model table in docs (NOT VERIFIED rows). */
const CHINESE_REL: Record<string, number> = {
  'xichang-lc-2': 1.45,
  'xichang-lc-3': 1.5,
  'wenchang-lc-101': 1.6,
  'wenchang-lc-201': 1.5,
  'taiyuan-lc-9': 1.45,
};

/** Chinese towers with a published height, metres. Jiuquan's umbilical tower is 105.52 m with
 *  its 16 m lightning rod (CMSE, 2015-09-11), so 89.5 m of tower. */
const CHINESE_FIXED_M: Record<string, number> = {
  'jiuquan-slc-43': 89.5,
};

/** Proton's service tower: 60 m, rolled back about 340 m from the rocket 5-6 hours before launch
 *  (RussianSpaceWeb, "Proton launch complex", the service tower). At liftoff the rocket stands
 *  alone; its umbilicals part at the base in the first second, so no arms are drawn. */
const PROTON_TOWER_M = 60;
// ZLV, Kourou (ESA, Vega launch complex): a fixed 32 m umbilical mast beside the launch table; the
// 50 m mobile gantry rolls back along its 80 m rails before launch.
const VEGA_MAST_M = 32;
const VEGA_GANTRY_M = 50;
const VEGA_GANTRY_PARK_M = 80;
// The R-7 hangs from four arms that close into a ring at its waist (ESA, Soyuz launch pad primary
// support arms), where the 19.6 m strap-ons end: the same height on Vostok-K as on Soyuz-2.
const R7_WAIST_M = 19.6;
const PROTON_TOWER_ROLLBACK_M = 340;
// ELS, Kourou (ESA, Soyuz mobile gantry): the 52 m gantry, to the top of its curved roof, rolls back
// 80 m from the launch table about an hour before launch. Its 22 x 26 m footprint is an ESTIMATE
// read from ESA's rollback photos. The table and its four support arms are Baikonur's.
const ELS_GANTRY_M = 52;
const ELS_GANTRY_PARK_M = 80;
// Site 110, Baikonur, as rebuilt for Energia-Buran (RussianSpaceWeb, Site 110; Wikipedia, Site
// 110): the N1's 145 m rotating service tower, cut down by 60 m, turns away from the stack on a
// circular rail 60 m across; a stationary fuelling tower and an escape tower were added beside the
// stack; the N1's lightning towers stood 185 m. Where each stands round the stack is an ESTIMATE
// from launch photos of 15 November 1988 (Buran on the stack's +z side, launcher-models.ts).
const ENERGIA_RST_M = 145 - 60;
const ENERGIA_RAIL_R_M = 30;
const ENERGIA_LIGHTNING_M = 185;

/** Main-tower height above the vehicle's base, metres, for a pad and a vehicle of vehM metres.
 *  Fixed figures: LUT 380 ft (Wikipedia, Launch Complex 39), 39A FSS + mast 350 ft, the SLS
 *  Mobile Launcher tower 108 m (NASA gives both 345 and 355 ft), SLC-40's crew tower about
 *  300 ft (FAA written re-evaluation), the Starbase tower 480 ft (FAA PEA), Tanegashima's
 *  mobile launcher 65.5 m (JAXA Tanegashima guide). */
export function padTowerHeightM(spec: PadSpec, vehM: number): number {
  switch (spec.variant) {
    case 'apollo-lut':
      return 380 * FT;
    case 'shuttle':
      return 350 * FT;
    case 'sls':
      return 108;
    case 'soyuz':
      return 1.6 * vehM;
    case 'soyuz-els':
      return ELS_GANTRY_M;
    case 'energia':
      return ENERGIA_RST_M;
    case 'proton':
      return PROTON_TOWER_M;
    case 'f9-39a':
      return 350 * FT;
    case 'f9-cat':
      return 300 * FT;
    case 'f9-te':
      return 0.9 * vehM;
    case 'starbase':
      return 146;
    case 'atlas-v':
      return 1.15 * vehM;
    case 'cape-classic':
      return 1.1 * vehM;
    case 'kourou-a5':
      return 0.95 * vehM;
    case 'kourou-a6':
      return 0.95 * vehM;
    case 'kourou-vega':
      return VEGA_MAST_M;
    case 'chinese-fst':
      return CHINESE_FIXED_M[spec.siteId] ?? (CHINESE_REL[spec.siteId] ?? 1.5) * vehM;
    case 'tanegashima':
      return 65.5;
    case 'sriharikota':
      return 0.9 * vehM;
    case 'generic':
      return 1.1 * vehM;
  }
}

interface Mats {
  steel: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  paint: THREE.MeshStandardMaterial;
  /** The Apollo umbilical tower's red-orange ("international orange": apollomaniacs.com, Mobile
   *  Launcher; the colour photos of LC-39). No NASA text states it; the hex is read from photos. */
  lut?: THREE.MeshStandardMaterial;
  /** The flame trench seen into: a deep slot is near black whatever lights the pad. */
  slot: THREE.MeshBasicMaterial;
  /** The Saturn V launcher base's painted steel: blue-grey, matte (rollout photo, NASA
   *  624109main 1969-05-20; the hex read from it). */
  mlGrey?: THREE.MeshStandardMaterial;
}

const smooth01 = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The Apollo umbilical tower's centre, metres from the rocket's axis, and its half-width. */
const LUT_X = 22;
const LUT_HALF = 6;

/** Collects boxes and cylinders (metres, local to one group) and merges them per material. */
class Acc {
  private geos = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  constructor(readonly mats: Mats) {}
  private push(g: THREE.BufferGeometry, mat: THREE.Material): void {
    const l = this.geos.get(mat) ?? [];
    l.push(g);
    this.geos.set(mat, l);
  }
  /** A box centred at (x, y, z), sizes (sx, sy, sz), rotated about z then y. */
  box(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    rz = 0,
    ry = 0,
  ): void {
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.e.set(0, ry, rz, 'YXZ');
    this.q.setFromEuler(this.e);
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(this.m);
    this.push(g, mat);
  }
  /** A square beam of side `w` from `p0` to `p1`. */
  leg(p0: THREE.Vector3, p1: THREE.Vector3, w: number, mat: THREE.Material): void {
    const d = p1.clone().sub(p0);
    const hz = Math.hypot(d.x, d.z);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    // tilt the beam's +y by its angle off the vertical (about z), then turn it to face (dx, dz)
    this.box(
      mid.x,
      mid.y,
      mid.z,
      w,
      d.length(),
      w,
      mat,
      Math.atan2(hz, d.y),
      Math.atan2(d.z, -d.x),
    );
  }
  /** An upright cylinder from y0 to y1. */
  cyl(x: number, z: number, y0: number, y1: number, r: number, mat: THREE.Material): void {
    const g = new THREE.CylinderGeometry(r, r, y1 - y0, 12);
    g.translate(x, (y0 + y1) / 2, z);
    this.push(g, mat);
  }
  /** A square-section lattice tower: four posts, rings, diagonals on the two z faces. */
  lattice(
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    mat: THREE.Material,
    y0 = 0,
  ): void {
    const t = Math.max(0.3, Math.min(1.0, Math.min(w, d) * 0.07));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        this.box(cx + (sx * w) / 2, y0 + h / 2, cz + (sz * d) / 2, t, h, t, mat);
    const bays = Math.max(4, Math.min(14, Math.round(h / (Math.max(w, d) * 1.1))));
    const bay = h / bays;
    for (let i = 0; i <= bays; i++) {
      const y = y0 + i * bay;
      this.box(cx, y, cz + d / 2, w, t * 0.8, t * 0.8, mat);
      this.box(cx, y, cz - d / 2, w, t * 0.8, t * 0.8, mat);
      this.box(cx + w / 2, y, cz, t * 0.8, t * 0.8, d, mat);
      this.box(cx - w / 2, y, cz, t * 0.8, t * 0.8, d, mat);
      if (i < bays) {
        const len = Math.hypot(w, bay);
        const ang = Math.atan2(bay, w) * (i % 2 ? 1 : -1);
        this.box(cx, y + bay / 2, cz + d / 2, len, t * 0.6, t * 0.6, mat, ang);
        this.box(cx, y + bay / 2, cz - d / 2, len, t * 0.6, t * 0.6, mat, -ang);
      }
    }
  }
  /** A tapering lattice mast: one post with a few cross bars. */
  mast(x: number, z: number, h: number, mat: THREE.Material): void {
    const t = Math.max(0.25, h * 0.006);
    this.box(x, h / 2, z, t, h, t, mat);
    for (let i = 1; i <= 3; i++) this.box(x, (h * i) / 4, z, t * 6 * (1 - i / 5), t, t, mat);
  }
  build(name?: string): THREE.Group {
    const g = new THREE.Group();
    if (name) g.name = name;
    for (const [mat, list] of this.geos) {
      const merged = mergeGeometries(list, false);
      for (const l of list) l.dispose();
      if (merged) g.add(new THREE.Mesh(merged, mat));
    }
    this.geos.clear();
    return g;
  }
}

/** The flame trench seen from above: shadowed concrete. It was near-black, a pit or a black
 *  wedge across the pad by daylight (W8-S10). */
export const TRENCH_SHADE = 0x3b3a36;

interface Kit {
  mats: Mats;
  root: THREE.Group;
  vehM: number;
  /** A ground slab thickness that clears the scene's ground overlay. */
  slab: number;
  moving: ((t: number) => void)[];
  /** Set by ground(): the trench's half-length and the deck opening's half-width (m). */
  trenchHalfM: number;
  holeHalfM: number;
  /** Set by ground(): the trench opens at +z only. */
  oneSided: boolean;
  /** PadBuild.deckM; set before ground(). */
  deckM: number;
  deckHalfM: number;
}

function addStatic(kit: Kit, fn: (a: Acc) => void, name?: string): THREE.Group {
  const a = new Acc(kit.mats);
  fn(a);
  const g = a.build(name);
  kit.root.add(g);
  return g;
}

/** Pad slab and the flame trench / pit: a flat dark slot along z on the slab's top. It was a box
 *  standing proud of the slab, lit by the sun and the plume: from above (the straight-down launch
 *  opening, W8 shot 13) it read as two solid bars across the pad. */
function ground(
  kit: Kit,
  slabW: number,
  slabD: number,
  trenchW: number,
  trenchL: number,
  trench: 'open' | 'covered' | 'pit' = 'open',
): void {
  const s = kit.slab;
  // The trench is cut in the hardstand, so the slab runs its whole length and a little either
  // side of it. Shorter, the slot ran on over the ground photo and read as a green strip (W8-S10).
  slabW = Math.max(slabW, trenchW + 8);
  slabD = Math.max(slabD, trenchL + 4);
  kit.trenchHalfM = trenchL / 2;
  // Unless a pad gives its opening, the exhaust goes down a hole as wide as the trench.
  kit.holeHalfM = trenchW / 2;
  const y0 = -kit.deckM;
  addStatic(kit, (a) => {
    a.box(0, y0 + s / 2, 0, slabW, s, slabD, kit.mats.concrete);
    if (trench === 'pit') {
      // Baikonur's stands hang over a pit that opens under the rocket and runs out to one side,
      // where the deflected exhaust leaves; drawn open both ways it read as a black strip across
      // the pad.
      kit.oneSided = true;
      const z1 = slabD / 2;
      const z0 = -0.5 * trenchW;
      a.box(0, y0 + s * 1.01, (z0 + z1) / 2, trenchW, s * 0.02, z1 - z0, kit.mats.slot);
      return;
    }
    if (trench === 'open') {
      a.box(0, y0 + s * 1.01, 0, trenchW, s * 0.02, trenchL, kit.mats.slot);
      return;
    }
    // A rocket standing on the hardstand fires down through the launch mount into a trench
    // roofed by the pad; the trench shows only where it opens at either end. Drawn open along
    // its whole length it read as a black strip four rocket widths wide across the pad.
    const top = y0 + s;
    const hole = Math.min(trenchW / 2, Math.max(1.5, 1.3 * smokeClusterM(kit.vehM)));
    const rim = 0.35 * hole;
    const rimH = Math.max(0.4, 0.6 * s);
    a.box(0, top + 0.01, 0, 2 * hole, 0.02, 2 * hole, kit.mats.slot);
    for (const sx of [-1, 1]) {
      a.box(sx * (hole + rim / 2), top + rimH / 2, 0, rim, rimH, 2 * (hole + rim), kit.mats.dark);
      a.box(0, top + rimH / 2, sx * (hole + rim / 2), 2 * hole, rimH, rim, kit.mats.dark);
    }
    // Each exit is a notch open to the hardstand's edge; short of it, it read as a black tile.
    const z0 = trenchL / 2 - Math.min(0.12 * trenchL, 8);
    const mouth = slabD / 2 - z0;
    for (const sz of [-1, 1])
      a.box(0, top + 0.01, sz * (z0 + mouth / 2), 0.7 * trenchW, 0.02, mouth, kit.mats.slot);
  });
}

/** The top of a service tower: an open truss under a small hoist and its jib. A solid cap the
 *  tower's width read from above as a big red slab on the pad (W8 shot 13 fixed it for the Apollo
 *  LUT only). */
function towerCrown(a: Acc, x: number, top: number, wide: number, mat: THREE.Material): void {
  const k = wide / 12;
  a.box(x, top + 1.2 * k, 0, 1.2 * k, 2.4 * k, 1.2 * k, mat);
  a.box(x, top + 2.6 * k, 0, 1.0 * k, 0.8 * k, 2 * wide, mat);
  a.box(x, top + 2.0 * k, -0.8 * wide, 0.6 * k, 1.2 * k, 0.6 * k, mat);
}

/** A group hinged at (x, y, z) whose pose `pose(t, group)` is driven by the mission time. */
function hinged(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  fill: (a: Acc) => void,
  pose: (t: number, g: THREE.Group) => void,
): THREE.Group {
  const a = new Acc(kit.mats);
  fill(a);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(a.build());
  kit.root.add(g);
  kit.moving.push((t) => pose(t, g));
  pose(-10, g);
  return g;
}

/** Swing arms from a tower's face toward the vehicle: each rotates away about a vertical hinge. */
function swingArms(
  kit: Kit,
  hingeX: number,
  hingeZ: number,
  heights: number[],
  len: number,
  thick: number,
  openAt = 0,
  openFor = 1.2,
  mat: THREE.MeshStandardMaterial = kit.mats.steel,
): void {
  for (const y of heights)
    hinged(
      kit,
      hingeX,
      y,
      hingeZ,
      (a) => a.box(-len / 2, 0, 0, len, thick, thick * 0.9, mat),
      (t, g) => {
        g.rotation.y = smooth01((t - openAt) / openFor) * 1.45;
      },
    );
}

function apolloLut(kit: Kit, rel: { towerM: number; masts: boolean }): void {
  const { mats } = kit;
  // The Saturn V mobile launcher stands on its pedestals, the deck 47 ft over the hardstand: "a
  // two-story steel structure 25 feet high, 160 feet long and 135 feet wide" resting "on six
  // 22-foot-tall pedestals" (KSC, Mobile Launch Platforms). Drawn as a slab on the ground, it hid
  // the fire that blows out under the deck at ignition (W8-S10). SLS's launcher keeps the slab.
  // over the hardstand's top: the slab under it, so the pedestals stand on it (one slab lower,
  // it buried their feet and the gap under the deck shrank)
  if (!rel.masts) kit.deckM = (25 + 22) * FT + kit.slab;
  // Under a raised deck the hardstand shows round it: a broad concrete apron (its 64 m width an
  // ESTIMATE, to the pad photos), not the trench's strip, which left the launcher hanging over grass.
  ground(kit, rel.masts ? 20 : 64, 20, 18, 137);
  if (rel.masts) addStatic(kit, (a) => a.box(0, 0.35, 0, 49, 0.7, 41, mats.concrete));
  else {
    // The exhaust opening: 45 ft square (NASA SP-350, ch. 6).
    const h = (45 * FT) / 2;
    kit.holeHalfM = h;
    const L = (160 * FT) / 2;
    const W = (135 * FT) / 2;
    kit.deckHalfM = W;
    const baseH = 25 * FT;
    // The deck ends flush with the tower's outer face, the opening off-centre toward the other
    // end (the rollout photo, NASA 1969-05-20): centred on the rocket, the tower hung off it.
    const x1 = LUT_X + LUT_HALF;
    const x0 = x1 - 2 * L;
    // The base round its opening, as the rollout photo shows it: blue-grey walls ribbed with
    // vertical panels every 4 m, a seam between its two decks, a dark underside.
    const ring = (a: Acc, yc: number, hh: number, inset: number, m: THREE.Material): void => {
      a.box((x0 + inset - h) / 2, yc, 0, -h - x0 - inset, hh, 2 * (W - inset), m);
      a.box((h + x1 - inset) / 2, yc, 0, x1 - inset - h, hh, 2 * (W - inset), m);
      for (const sz of [-1, 1]) a.box(0, yc, (sz * (h + W)) / 2, 2 * h, hh, W - h - inset, m);
    };
    const wall = mats.mlGrey ?? mats.steel;
    addStatic(kit, (a) => {
      ring(a, -baseH * 0.25, baseH * 0.48, 0, wall);
      ring(a, -baseH * 0.5, 0.35, 0.4, mats.dark);
      ring(a, -baseH * 0.75, baseH * 0.48, 0, wall);
      ring(a, -baseH + 0.1, 0.2, -0.1, mats.dark);
      for (let x = x0 + 2; x < x1; x += 4)
        for (const sz of [-1, 1]) a.box(x, -baseH / 2, sz * W, 0.2, baseH, 0.12, mats.dark);
      for (let z = -W + 2; z < W; z += 4)
        for (const x of [x0, x1]) a.box(x, -baseH / 2, z, 0.12, baseH, 0.2, mats.dark);
      // six pedestals clear of the trench: concrete, their place and 4 m section ESTIMATES
      for (const px of [x0 + 5, x1 - 6])
        for (const pz of [-14, 0, 14])
          a.box(px, -kit.deckM + kit.slab + (22 * FT) / 2, pz, 4, 22 * FT, 4, mats.concrete);
    });
  }
  addStatic(
    kit,
    (a) => {
      // The LUT is an open truss to the top, crowned by its hammerhead crane: a solid cap read
      // from above as a big orange slab (W8 shot 13).
      // Apollo's tower and its arms in their red-orange (W8 shot 14); SLS's mobile launcher, built
      // here too, keeps the steel grey.
      const towerMat = rel.masts ? mats.steel : (mats.lut ?? mats.steel);
      a.lattice(LUT_X, 0, 2 * LUT_HALF, 2 * LUT_HALF, rel.towerM, towerMat);
      // The tower's foot splays out onto the deck (the rollout photo): four corner legs from 18 m
      // up out to 3 m beyond its sides (ESTIMATES, read off the photo), kept on the deck.
      if (!rel.masts)
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            const top = new THREE.Vector3(LUT_X + sx * LUT_HALF, 18, sz * LUT_HALF);
            const foot = new THREE.Vector3(
              LUT_X + sx * (LUT_HALF + (sx > 0 ? 0 : 3)),
              0,
              sz * (LUT_HALF + 3),
            );
            a.leg(foot, top, 0.7, towerMat);
          }
      const top = rel.towerM;
      a.box(22, top + 1.2, 0, 1.2, 2.4, 1.2, towerMat);
      a.box(22, top + 2.6, 0, 1.0, 0.8, 24, towerMat);
      a.box(22, top + 2.0, -10, 0.6, 1.2, 0.6, towerMat);
    },
    'pad-tower',
  );
  const top = rel.towerM;
  swingArms(
    kit,
    16.5,
    -5,
    [0.1, 0.22, 0.34, 0.47, 0.6, 0.72, 0.83, 0.93].map((f) => f * top),
    11,
    2.2,
    0,
    1.2,
    rel.masts ? mats.steel : (mats.lut ?? mats.steel),
  );
  if (rel.masts) {
    addStatic(kit, (a) => {
      for (const [x, z] of [
        [-150, 60],
        [60, -150],
        [150, 100],
      ] as const)
        a.lattice(x, z, 3, 3, 183, mats.steel);
    });
  }
}

function shuttle(kit: Kit): void {
  const { mats } = kit;
  ground(kit, 30, 30, 18, 137);
  addStatic(kit, (a) => a.box(0, 3.8, 0, 49, 0.5, 41, mats.concrete)); // mobile launcher platform seen from the side
  addStatic(
    kit,
    (a) => {
      a.lattice(22, 0, 12, 12, 350 * FT - 31.4, mats.steel);
      a.cyl(22, 0, 350 * FT - 31.4, 350 * FT, 0.5, mats.steel); // lightning mast
      towerCrown(a, 22, 247 * FT, 12, mats.steel);
    },
    'pad-tower',
  );
  // the Rotating Service Structure, swung back off the stack
  addStatic(kit, (a) => {
    a.lattice(24, 22, 15, 31, 189 * FT, mats.steel);
    a.box(24, 189 * FT, 22, 17, 2, 33, mats.steel);
  });
  // the water tower, set back: 290 ft
  addStatic(kit, (a) => {
    a.lattice(-110, -70, 6, 6, 63, mats.steel);
    a.cyl(-110, -70, 63, 88, 9, mats.concrete);
  });
}

function soviet(kit: Kit, variant: 'soyuz' | 'soyuz-els' | 'proton' | 'energia'): void {
  const { mats, vehM } = kit;
  if (variant === 'energia') {
    energia(kit);
    return;
  }
  if (variant === 'soyuz' || variant === 'soyuz-els') {
    ground(kit, 70, 70, 12, 70, 'pit');
    // the four support arms hold the core at its waist, and fall outward at T+0
    const holdY = R7_WAIST_M;
    const r0 = 6;
    const rHold = 2.7;
    const L = Math.hypot(holdY, r0 - rHold);
    const lean = Math.atan2(r0 - rHold, holdY);
    for (const [dx, dz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const dir = new THREE.Vector3(dx, 0, dz).normalize();
      const axis = new THREE.Vector3(-dir.z, 0, dir.x);
      hinged(
        kit,
        dir.x * r0,
        0,
        dir.z * r0,
        (a) => {
          a.lattice(0, 0, 2.6, 2.6, L, mats.steel);
        },
        (t, g) => {
          const fall = smooth01(t / 3.2);
          g.quaternion.setFromAxisAngle(axis, lean - fall * (lean + 1.35));
        },
      );
    }
    if (variant === 'soyuz-els') {
      // drawn as an open frame, not a closed box: a liftoff camera can stand where it parks
      addStatic(
        kit,
        (a) => {
          a.lattice(-ELS_GANTRY_PARK_M, 0, 22, 26, ELS_GANTRY_M - 3, mats.steel);
          towerCrown(a, -ELS_GANTRY_PARK_M, ELS_GANTRY_M - 3, 22, mats.steel);
        },
        'pad-tower',
      );
      addStatic(kit, (a) => {
        for (const [x, z] of [
          [-52, -40],
          [52, -40],
          [-52, 40],
          [52, 40],
        ] as const)
          a.mast(x, z, 1.6 * vehM, mats.steel);
      });
      return;
    }
    // the two service cabins, rolled back
    addStatic(kit, (a) => {
      a.lattice(34, 8, 7, 7, 0.62 * vehM, mats.steel);
      a.lattice(-34, 8, 7, 7, 0.62 * vehM, mats.steel);
      a.box(34, 0.62 * vehM + 1, 8, 9, 2, 9, mats.steel);
      a.box(-34, 0.62 * vehM + 1, 8, 9, 2, 9, mats.steel);
    });
    addStatic(
      kit,
      (a) => {
        for (const [x, z] of [
          [-52, -40],
          [52, -40],
          [-52, 40],
          [52, 40],
        ] as const)
          a.mast(x, z, 1.6 * vehM, mats.steel);
      },
      'pad-tower',
    );
  } else {
    ground(kit, 60, 60, 14, 80, 'pit');
    const h = PROTON_TOWER_M - 2.5;
    const x = PROTON_TOWER_ROLLBACK_M;
    addStatic(
      kit,
      (a) => {
        a.lattice(x, 0, 14, 14, h, mats.steel);
        a.box(x, h + 1.25, 0, 16, 2.5, 16, mats.steel);
      },
      'pad-tower',
    );
    addStatic(kit, (a) => {
      a.mast(-40, 40, 1.4 * vehM, mats.steel);
      a.mast(-40, -40, 1.4 * vehM, mats.steel);
    });
  }
}

/** Energia-Buran on Site 110: the stack stands on its launch table over the N1's trench, the
 *  stationary fuelling tower and the escape tower on the orbiter's side, the cut-down rotating
 *  tower turned away on its rail, four lightning towers round the pad. */
function energia(kit: Kit): void {
  const { mats, vehM } = kit;
  ground(kit, 110, 110, 16, 120, 'open');
  addStatic(
    kit,
    (a) => {
      const x = -(ENERGIA_RAIL_R_M + 8);
      a.lattice(x, -14, 16, 16, ENERGIA_RST_M - 3, mats.steel);
      towerCrown(a, x, ENERGIA_RST_M - 3, 16, mats.steel);
    },
    'pad-tower',
  );
  // the crew-access arm from the fuelling tower to the hatch swings back off the orbiter
  swingArms(kit, 19.5, 12, [0.62 * vehM], 16, 2);
  addStatic(kit, (a) => {
    // the stationary fuelling tower beside the orbiter's wing and the escape tower behind it:
    // heights ESTIMATES against the 58.8 m stack
    a.lattice(24, 14, 9, 9, 1.1 * vehM, mats.steel);
    a.lattice(26, 30, 6, 6, 0.75 * vehM, mats.steel);
    for (const [x, z] of [
      [-80, -80],
      [80, -80],
      [-80, 80],
      [80, 80],
    ] as const)
      a.mast(x, z, ENERGIA_LIGHTNING_M, mats.steel);
  });
}

/** The strongback rests against the stack and tilts away: 1.5 degrees before liftoff, 45 at it. */
function strongback(kit: Kit, h: number, side: number): THREE.Group {
  const { mats } = kit;
  return hinged(
    kit,
    side * 4.6,
    0,
    0,
    (a) => {
      a.lattice(0, 0, 3.6, 4.6, h, mats.paint);
      a.box(0, h + 0.8, 0, 4.4, 1.6, 5.4, mats.steel);
    },
    (t, g) => {
      const ang = 0.026 + smooth01(t / 2.2) * (0.785 - 0.026);
      g.rotation.z = side > 0 ? -ang : ang;
    },
  );
}

function spacex(kit: Kit, variant: 'f9-39a' | 'f9-cat' | 'f9-te' | 'starbase'): void {
  const { mats, vehM } = kit;
  if (variant === 'starbase') {
    ground(kit, 40, 40, 16, 60, 'covered');
    addStatic(
      kit,
      (a) => {
        a.lattice(24, 0, 10, 10, 146, mats.steel);
        towerCrown(a, 24, 146, 10, mats.paint);
      },
      'pad-tower',
    );
    for (const sz of [-1, 1])
      hinged(
        kit,
        18,
        0.8 * vehM,
        sz * 3,
        (a) => a.box(-18, 0, 0, 36, 2.2, 1.6, mats.paint),
        (_t, g) => {
          g.rotation.y = -sz * 1.2;
        },
      );
    return;
  }
  ground(kit, 36, 36, 10, 60, 'covered');
  if (variant === 'f9-39a') {
    addStatic(
      kit,
      (a) => {
        a.lattice(26, 0, 12, 12, 350 * FT, mats.steel);
        towerCrown(a, 26, 350 * FT, 12, mats.paint);
      },
      'pad-tower',
    );
    addStatic(kit, (a) => {
      a.lattice(-110, -70, 6, 6, 63, mats.steel);
      a.cyl(-110, -70, 63, 88, 9, mats.concrete);
    });
    strongback(kit, 0.86 * vehM, -1);
  } else if (variant === 'f9-cat') {
    addStatic(
      kit,
      (a) => {
        a.lattice(22, 0, 9, 9, 300 * FT, mats.steel);
        towerCrown(a, 22, 300 * FT, 9, mats.paint);
      },
      'pad-tower',
    );
    strongback(kit, 0.86 * vehM, -1);
  } else {
    addStatic(kit, (a) => {
      a.mast(-38, -30, 0.9 * vehM, mats.steel);
      a.mast(38, -30, 0.9 * vehM, mats.steel);
    });
    strongback(kit, 0.9 * vehM, 1).name = 'pad-tower';
  }
}

function ula(kit: Kit): void {
  const { mats, vehM } = kit;
  ground(kit, 40, 40, 10, 50, 'covered');
  addStatic(kit, (a) => a.box(0, 0.5, 0, 18, 1, 18, mats.dark)); // the mobile launch platform
  const h = 1.15 * vehM;
  addStatic(
    kit,
    (a) => {
      a.lattice(11, 0, 6, 6, h, mats.steel);
      towerCrown(a, 11, h, 6, mats.steel);
    },
    'pad-tower',
  );
  swingArms(
    kit,
    8,
    -3,
    [0.16, 0.45, 0.78].map((f) => f * vehM),
    6,
    1.6,
  );
  addStatic(kit, (a) => {
    for (const [x, z] of [
      [-48, -48],
      [48, -48],
      [-48, 48],
      [48, 48],
    ] as const)
      a.mast(x, z, 1.5 * vehM, mats.steel);
  });
}

function serviceTower(kit: Kit, spec: PadSpec): void {
  const { mats, vehM } = kit;
  const h = padTowerHeightM(spec, vehM);
  const v = spec.variant;
  ground(kit, 44, 44, 11, 60, 'covered');
  const wide = v === 'chinese-fst' ? 10 : v === 'cape-classic' ? 8 : v === 'kourou-vega' ? 4 : 6;
  const x = v === 'chinese-fst' ? 18 : v === 'kourou-vega' ? 8 : 12;
  addStatic(
    kit,
    (a) => {
      a.lattice(x, 0, wide, wide, h, mats.steel);
      if (v === 'chinese-fst') a.cyl(x, 0, h, h + 8, 0.45, mats.steel);
      towerCrown(a, x, h, wide, mats.steel);
    },
    'pad-tower',
  );
  const arms =
    v === 'chinese-fst'
      ? [0.2, 0.4, 0.6, 0.8]
      : v === 'cape-classic'
        ? [0.25, 0.55, 0.85]
        : [0.3, 0.7];
  swingArms(
    kit,
    x - wide / 2 - 0.5,
    -wide / 3,
    arms.map((f) => f * vehM),
    Math.max(4, x - wide / 2 - 3),
    1.7,
  );
  if (v === 'kourou-a5') {
    addStatic(kit, (a) => {
      for (const [mx, mz] of [
        [-55, -55],
        [55, -55],
        [-55, 55],
        [55, 55],
      ] as const)
        a.mast(mx, mz, 1.7 * vehM, mats.steel);
    });
  } else if (v === 'kourou-a6') {
    addStatic(kit, (a) => {
      a.lattice(-170, 0, 24, 24, 1.45 * vehM, mats.steel);
      a.box(-170, 1.45 * vehM, 0, 26, 3, 26, mats.steel);
      for (const mz of [-50, 50]) a.mast(-45, mz, 1.6 * vehM, mats.steel);
    });
  } else if (v === 'kourou-vega') {
    addStatic(kit, (a) => {
      // drawn as an open frame, not a closed box: a liftoff camera can stand where it parks
      a.lattice(-VEGA_GANTRY_PARK_M, 0, 22, 26, VEGA_GANTRY_M, mats.steel);
      towerCrown(a, -VEGA_GANTRY_PARK_M, VEGA_GANTRY_M, 22, mats.steel);
    });
  } else if (v === 'tanegashima') {
    addStatic(kit, (a) => {
      a.mast(-60, -40, 74.5, mats.steel);
    });
  } else if (v === 'sriharikota') {
    addStatic(kit, (a) => {
      a.lattice(190, 0, 20, 20, 1.7 * vehM, mats.steel);
      a.box(190, 1.7 * vehM, 0, 22, 3, 22, mats.steel);
      a.mast(-50, -50, 1.6 * vehM, mats.steel);
    });
  }
}

/**
 * The Starbase launch tower and the orbital launch mount on their own, in metres (ground at y = 0,
 * the mount at the origin, the tower 24 m off along -x), for the /fly booster-catch inset
 * (0.9.11 F3). Same lattice and materials as the `starbase` pad variant; the catch arms are the
 * inset's own (they close on the booster).
 */
export function buildStarbaseTowerM(): THREE.Group {
  const mk = (color: number, rough = 0.8, metal = 0.2): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mats: Mats = {
    steel: mk(0x8a8e98),
    dark: mk(0x1d1f24, 0.9, 0.1),
    concrete: mk(0x9b9a93, 0.9, 0.05),
    paint: mk(0xc9cbce, 0.7, 0.15),
    slot: new THREE.MeshBasicMaterial({ color: TRENCH_SHADE }),
  };
  const a = new Acc(mats);
  a.lattice(-24, 0, 10, 10, 146, mats.steel);
  towerCrown(a, -24, 146, 10, mats.paint);
  // Orbital launch mount: a ring table on six legs, about 20 m tall.
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    a.box(Math.cos(ang) * 8, 9, Math.sin(ang) * 8, 2.4, 18, 2.4, mats.steel);
  }
  a.box(0, 19, 0, 20, 2.4, 20, mats.paint);
  a.box(0, 0.4, 0, 46, 0.8, 46, mats.concrete);
  return a.build('starbase-tower');
}

/** A pad with a plain white stand-in vehicle on it, for the /dev/models gallery and /colophon. */
export function buildPadShowcase(spec: PadSpec, vehM: number): THREE.Group {
  const len = 1;
  const b = buildPad(spec, vehM, len);
  const g = new THREE.Group();
  g.add(b.group);
  const r = 0.035 * len;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, len, 16),
    new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.6, metalness: 0.1 }),
  );
  body.position.y = len / 2 + 0.016 * len;
  g.add(body);
  b.update(-5);
  return g;
}

/** The engine cluster's radius at the nozzles, metres: about a twentieth of the stack's height
 *  (the Saturn V's 10 m S-IC on a 110 m stack). */
export function smokeClusterM(vehM: number): number {
  return 0.045 * vehM;
}

/** Build the pad of `spec` for a vehicle of `vehM` metres drawn `vehLen` scene units long. */
export function buildPad(spec: PadSpec, vehM: number, vehLen: number): PadBuild {
  const mk = (color: number, rough = 0.8, metal = 0.2): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mats: Mats = {
    steel: mk(0x8a8e98),
    dark: mk(0x1d1f24, 0.9, 0.1),
    concrete: mk(0x9b9a93, 0.9, 0.05),
    paint: mk(spec.family === 'spacex' ? 0xc9cbce : 0xa9532f, 0.7, 0.15),
    lut: mk(0xc8482a, 0.7, 0.15),
    slot: new THREE.MeshBasicMaterial({ color: TRENCH_SHADE }),
    mlGrey: mk(0x66717d, 0.8, 0.1),
  };
  const root = new THREE.Group();
  root.name = `pad-${spec.variant}`;
  root.scale.setScalar(vehLen / vehM);
  const kit: Kit = {
    mats,
    root,
    vehM,
    slab: 0.016 * vehM,
    moving: [],
    trenchHalfM: 0.5 * vehM,
    holeHalfM: 0.06 * vehM,
    oneSided: false,
    deckM: 0,
    deckHalfM: 0,
  };
  switch (spec.variant) {
    case 'apollo-lut':
      apolloLut(kit, { towerM: padTowerHeightM(spec, vehM), masts: false });
      break;
    case 'sls':
      apolloLut(kit, { towerM: padTowerHeightM(spec, vehM), masts: true });
      break;
    case 'shuttle':
      shuttle(kit);
      break;
    case 'soyuz':
    case 'soyuz-els':
    case 'proton':
    case 'energia':
      soviet(kit, spec.variant);
      break;
    case 'f9-39a':
    case 'f9-cat':
    case 'f9-te':
    case 'starbase':
      spacex(kit, spec.variant);
      break;
    case 'atlas-v':
      ula(kit);
      break;
    default:
      serviceTower(kit, spec);
  }
  const moving = kit.moving;
  return {
    group: root,
    update(t) {
      for (const f of moving) f(t);
    },
    smokeSite: {
      trenchHalfM: kit.trenchHalfM,
      holeHalfM: kit.holeHalfM,
      oneSided: kit.oneSided,
      clusterM: smokeClusterM(vehM),
    },
    deckM: kit.deckM,
    deckHalfM: kit.deckHalfM,
    dispose() {
      root.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
      });
      for (const m of Object.values(mats)) m?.dispose();
    },
  };
}
