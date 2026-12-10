import * as THREE from 'three';
import { buildMslDescentStage } from './showcase/msl-edl';
import type { DescentBody } from '$lib/physics/descent/descent-physics';
import { buildMoonLanderModel } from '../moon-lander-models';
import { buildMarsLanderModel } from '../mars-lander-models';
import { buildCapsuleById } from './capsule-models';
import { buildStarshipShip } from './starship-ship';
import { getEarthOrbitCoast } from '../orbital/earth-orbit-registry';
import { buildLanderCruiseCraft } from './lander-cruise-models';
import { buildInterplanetarySpacecraft } from './interplanetary-spacecraft-models';
import {
  detailedDescentLander,
  detailedProbe,
  detailedReturnCapsule,
  dockedApolloCsm,
} from './descent-landers';

/**
 * Per-mission procedural EDL-stack models for /fly's descent act (RFC-034 §9) —
 * the inverse of launcher-models.ts. Each builder composes Three.js primitives
 * into the recognisable descent hardware (heat-shield aeroshell, parachute,
 * skycrane / retro stage / airbags) wrapped around the mission's real landed
 * lander, so the descent shows the actual EDL choreography instead of a generic
 * body.
 *
 * Every builder returns the SAME part structure (`DescentModel`) so the scene's
 * separation choreography (heat-shield jettison, chute deploy + cut, backshell
 * sep, skycrane lower, airbag bounce, retro plume) drives any vehicle uniformly.
 * The terminal `lander` part is the existing landed model (buildMoon/MarsLander
 * / Venera), so a descent and its /moon /mars surface view show the same craft.
 * All geometry is authored around a unit stack and scaled to `vehLen`.
 */

export interface DescentModel {
  /** Whole stack, added to the scene's vehicle group. */
  root: THREE.Group;
  /** Forward sphere-cone heat-shield — jettisoned after peak heating. */
  heatshield: THREE.Mesh;
  /** Aft backshell (+ parachute mortar) — jettisoned at the terminal handoff. */
  backshell: THREE.Group;
  /** Parachute canopy + risers — deployed then cut. */
  parachute: THREE.Group;
  /** Retro / skycrane / airbag descent apparatus. */
  descentStage: THREE.Group;
  /** Retro-rocket nozzles; the plume anchors here while braking. */
  retro: THREE.Group;
  /** Skycrane tether lines (empty group for non-skycrane vehicles). */
  skycraneRigging: THREE.Group;
  /** Airbag envelope (empty group for non-airbag vehicles). */
  airbags: THREE.Group;
  /** The terminal landed craft (reused surface model). */
  lander: THREE.Group;
  /** Orbiting mothership that UNDOCKS before the descent (Apollo CSM). Empty
   *  group for missions with no separate orbiter. */
  orbiter: THREE.Group;
  /** The object the retro plume attaches to while braking. */
  retroPlumeAnchor: THREE.Object3D;
  /** Base Y positions (scene units) before the scene applies sep offsets. */
  heatshieldBaseY: number;
  backshellBaseY: number;
  parachuteBaseY: number;
  landerMountY: number;
  /** Airbag landers (Pathfinder, MER): the ball the scene lowers on the bridle, inflates,
   *  bounces and rolls. Absent for every other stack. */
  airbagBall?: AirbagBall;
  /** A main chute that stays on the lander when the backshell and the pilot chute leave
   *  (Beagle 2): hung from `baseY` (scene units, above the lander), opened at parachute_jettison
   *  and released at first contact. The scene lifts it with the ball as the bags inflate. */
  mainChute?: { group: THREE.Group; baseY: number };
  /** Legged landers: the legs fold up until leg_deploy and the arrays stay closed until
   *  arrays_open; each takes the progress, 0 closed to 1 out. */
  deploy?: { legs?: (f: number) => void; arrays?: (f: number) => void };
  /** The terminal engines' exits (root frame): the scene burns a plume at each, and cuts them at
   *  contact. Absent: one plume at `retroPlumeAnchor`. */
  plumeSites?: THREE.Vector3[];
  /** Thrusters that land the craft after its main engine cuts (Blue Ghost's eight), root frame:
   *  each exit and the way it fires. The scene burns them from main_cutoff to contact. */
  rcsSites?: { at: THREE.Vector3; dir: THREE.Vector3 }[];
  /** Where the camera frames the landed craft (root frame), legs and arrays out. */
  landedFrame?: { cy: number; r: number };
}

export interface AirbagBall {
  /** Holds the lander and the bags; rotates about the ball's centre as it rolls. */
  pivot: THREE.Group;
  /** The pivot's height with the bags stowed (the lander's centre, scene units). */
  restY: number;
  /** The inflated ball's radius (scene units). */
  radius: number;
  /** Scene units per metre. */
  k: number;
  /** The bridle's length (scene units). */
  bridleLength: number;
  /** The bridle line, from the lander's top up to the backshell; the scene stretches it. */
  bridle: THREE.Object3D;
  /** The RAD rockets' plumes on the backshell. */
  radPlumes: THREE.Object3D[];
  /** The side petals, built folded closed (rotation.x = −petalClosedRad, order YXZ). */
  petals: THREE.Object3D[];
  petalClosedRad: number;
  /** Parts hidden inside the closed petals until they open (a MER rover). */
  inside: THREE.Object3D[];
  /** A lander that opens by its own motion (Beagle 2's lid and panels) instead of folding
   *  `petals`: the scene calls it with the opening progress, 0 closed to 1 open. */
  unfold?: (open: number) => void;
  /** The opened lander's span (scene units): the camera frames it once the lander opens. */
  openSpan?: number;
}

interface Palette {
  shield: THREE.MeshStandardMaterial;
  shell: THREE.MeshStandardMaterial;
  chute: THREE.MeshStandardMaterial;
  chuteBand: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  eng: THREE.MeshStandardMaterial;
  bag: THREE.MeshStandardMaterial;
}

function palette(): Palette {
  return {
    // Ablator — charred bronze/umber.
    shield: new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.85, metalness: 0.1 }),
    shell: new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.6, metalness: 0.15 }),
    chute: new THREE.MeshStandardMaterial({
      color: 0xf3f0ea,
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
    chuteBand: new THREE.MeshStandardMaterial({
      color: 0xd94a3d,
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb9bfc7, roughness: 0.45, metalness: 0.6 }),
    eng: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.75 }),
    bag: new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: 0.7, metalness: 0.05 }),
  };
}

/**
 * A 70° sphere-cone heat-shield (the real Mars/entry aeroshell forebody): a
 * SHALLOW blunt cone with a spherically-rounded nose, not a steep point. Built
 * nose-up (rim at y=0, tip at +y) so the scene's rotation.x=π puts the blunt
 * nose forward. Concentric ablator tile rings + a bright structural rim give it
 * real surface detail instead of reading as a smooth balloon.
 */
function sphereConeHeatshield(
  radius: number,
  mat: THREE.Material,
  rimMat: THREE.Material,
): THREE.Mesh {
  const depth = radius * 0.4; // shallow — 70° sphere-cone, not a tall cone
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(radius, 0), // rim (max diameter, the joint)
    new THREE.Vector2(radius * 0.9, depth * 0.28),
    new THREE.Vector2(radius * 0.7, depth * 0.54),
    new THREE.Vector2(radius * 0.44, depth * 0.78),
    new THREE.Vector2(radius * 0.2, depth * 0.94),
    new THREE.Vector2(0, depth), // rounded nose
  ];
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 44), mat);
  // Concentric ablator tile grooves.
  const groove = new THREE.MeshStandardMaterial({
    color: 0x3a2817,
    roughness: 0.9,
    metalness: 0.08,
  });
  for (const f of [0.32, 0.56, 0.78]) {
    const yr = depth * (1 - f) * 0.72;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * f, radius * 0.01, 6, 44), groove);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = yr;
    m.add(ring);
  }
  // Bright structural rim at the max-diameter joint.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.03, 8, 48), rimMat);
  rim.rotation.x = Math.PI / 2;
  m.add(rim);
  return m;
}

/** A striped canopy dome (no lines) — a shallow, wider-than-tall spherical cap,
 *  like a real ringsail/ribbon canopy at full inflation, not a balloon. */
function canopyDome(radius: number, p: Palette): THREE.Group {
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    p.chute,
  );
  g.add(canopy);
  // Two contrasting bands so the canopy reads as a striped recovery chute.
  for (const [t0, t1] of [
    [0.5, 0.62],
    [0.76, 0.88],
  ] as const) {
    const band = new THREE.Mesh(
      new THREE.SphereGeometry(
        radius * 1.004,
        32,
        8,
        0,
        Math.PI * 2,
        (Math.PI / 2) * t0,
        (Math.PI / 2) * (t1 - t0),
      ),
      p.chuteBand,
    );
    g.add(band);
  }
  g.scale.y = 0.62; // flatten the hemisphere into a shallow dome
  return g;
}

/** Thin suspension lines fanning from a canopy rim (centred on `apex`, rim
 *  radius `rimR`) down to a shared confluence knot. Long + fine, like the real
 *  thing — never a fat short cone. */
function suspensionLines(
  rimR: number,
  apex: THREE.Vector3,
  confluence: THREE.Vector3,
  count = 22,
): THREE.LineSegments {
  const mat = new THREE.LineBasicMaterial({ color: 0xd9dde2, transparent: true, opacity: 0.5 });
  const pts: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push(
      apex.x + Math.cos(a) * rimR,
      apex.y,
      apex.z + Math.sin(a) * rimR,
      confluence.x,
      confluence.y,
      confluence.z,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(geo, mat);
}

/** A single centred parachute (canopy + fine lines to a knot at `mountY`) —
 *  used by the planetary aeroshell stacks (Mars / Venus / Titan / Jupiter). */
/**
 * A disk-gap-band parachute at its real size against the aeroshell (operator 2026-11-23: the
 * chute was "too tiny, too close"). Origin at the riser attachment on the backshell; the disk,
 * the open gap and the band rise above it on `lines` suspension lines. Sizes in metres, drawn
 * at `k` scene units per metre. Gores alternate white and orange in fours, as on the MSL test
 * canopies (NASA PIA11993).
 */
function dgbParachute(
  k: number,
  o: { diameterM: number; totalM: number; lines: number },
): THREE.Group {
  const g = new THREE.Group();
  const R = o.diameterM / 2;
  const bandH = o.diameterM * 0.121; // DGB band ≈ 12 % of the nominal diameter
  const gapH = o.diameterM * 0.042;
  const capRs = R * 1.12; // the inflated disk: a spherical cap
  const capTheta = Math.asin(R / capRs);
  const diskH = capRs * (1 - Math.cos(capTheta));
  const bandBot = o.totalM - diskH - gapH - bandH;
  const white = new THREE.Color(0xf2efe8);
  const orange = new THREE.Color(0xd2642a);
  const goreColour = (x: number, z: number): THREE.Color => {
    const a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const gore = Math.floor((a / (Math.PI * 2)) * o.lines);
    return Math.floor(gore / 4) % 2 === 0 ? white : orange;
  };
  const paint = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
    const flat = geo.toNonIndexed();
    const p = flat.attributes.position;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const col = goreColour(x, z);
      for (let j = 0; j < 3; j++) col.toArray(c, (i + j) * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(c, 3));
    flat.computeVertexNormals();
    return flat;
  };
  const cloth = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const disk = new THREE.Mesh(
    paint(new THREE.SphereGeometry(capRs, o.lines, 10, 0, Math.PI * 2, 0, capTheta)),
    cloth,
  );
  disk.position.y = o.totalM - capRs;
  g.add(disk);
  const band = new THREE.Mesh(
    paint(new THREE.CylinderGeometry(R * 0.97, R * 0.9, bandH, o.lines, 2, true)),
    cloth,
  );
  band.position.y = bandBot + bandH / 2;
  g.add(band);
  // Suspension lines from the band's skirt to the riser, then the riser to the backshell.
  const riserTop = new THREE.Vector3(0, o.totalM * 0.06, 0);
  g.add(suspensionLines(R * 0.9, new THREE.Vector3(0, bandBot, 0), riserTop, o.lines));
  const riser = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), riserTop]);
  g.add(new THREE.Line(riser, new THREE.LineBasicMaterial({ color: 0xd9dde2 })));
  g.scale.setScalar(k);
  const out = new THREE.Group();
  out.add(g);
  return out;
}

/** Marks a chute as the first (released at parachute_jettison) or second (opened then) stage. */
function chuteStage(g: THREE.Group, stage: 1 | 2): THREE.Group {
  g.userData.chuteStage = stage;
  return g;
}

/** The top of the craft in its own frame: where a chute's riser attaches. */
function craftTop(lander: THREE.Group): number {
  return new THREE.Box3().setFromObject(lander).max.y;
}

function parachuteCanopy(radius: number, p: Palette, mountY: number): THREE.Group {
  const g = new THREE.Group();
  g.add(canopyDome(radius, p));
  g.add(
    suspensionLines(radius * 0.9, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, mountY, 0), 18),
  );
  return g;
}

/** A ring of `n` downward-firing retro nozzles at radius `r`. */
function retroNozzles(n: number, r: number, len: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(len * 0.5, len, 12, 1, true);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(a) * r, -len * 0.5, Math.sin(a) * r);
    m.rotation.x = Math.PI;
    g.add(m);
  }
  return g;
}

/**
 * The Venera/Vega descent lander — the spherical titanium descent module that
 * actually reaches the Venus surface (a distinctive ball on a toroidal landing
 * ring with the ring-shaped aerobrake on top). NOT the solar-panelled cruise
 * bus (that stayed in orbit) — a descent shows only what descends.
 */
/**
 * Hayabusa / OSIRIS-REx asteroid-sampler bus — flat rectangular bus with two
 * thin solar-panel wings, a downward sample horn, and a small high-gain dish.
 * Airless touch-and-go; no aeroshell, no legs.
 */
function buildAsteroidSamplerBus(): THREE.Group {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.5, metalness: 0.65 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x2a3655, roughness: 0.6, metalness: 0.3 });
  const metal = new THREE.MeshStandardMaterial({
    color: 0xb9bfc7,
    roughness: 0.45,
    metalness: 0.6,
  });
  // Main bus body.
  const bus = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.3), foil);
  g.add(bus);
  // Solar wings extending +/-X.
  for (const sign of [-1, 1] as const) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.28), panel);
    wing.position.set(sign * 0.45, 0, 0);
    g.add(wing);
  }
  // Sample horn pointing -Y.
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.25, 12), metal);
  horn.position.set(0, -0.195, 0);
  g.add(horn);
  // High-gain dish on top.
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    metal,
  );
  dish.rotation.x = Math.PI;
  dish.position.set(0, 0.09, 0);
  g.add(dish);
  return g;
}

/**
 * Galileo probe descent module — a squat instrument pressure vessel with a
 * small ring vent band. Probe-only; never touches a surface.
 */
function buildJupiterDescentModule(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bfc7, roughness: 0.3, metalness: 0.7 });
  const vent = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.5, metalness: 0.55 });
  // Instrument pressure can.
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 24), metal);
  g.add(can);
  // Ring vent band.
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 8, 24), vent);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.04;
  g.add(band);
  return g;
}

/**
 * Huygens probe — a shallow lens/disk probe (Titan atmosphere; no landing).
 * Gold-foil finish; no legs.
 */
function buildHuygensProbe(): THREE.Group {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ color: 0xd4a84b, roughness: 0.5, metalness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bfc7, roughness: 0.4, metalness: 0.6 });
  // Disk body — flattened sphere.
  const disk = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 14), foil);
  disk.scale.y = 0.36; // flatten to ~0.1 h
  g.add(disk);
  // Small instrument ring on top.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 20), metal);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  g.add(ring);
  return g;
}

/**
 * Philae lander on comet 67P — boxy body, hex solar-panel lid, three splayed
 * legs, and a downward harpoon anchor stub.
 */
function buildPhilaeLander(): THREE.Group {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({
    color: 0xc9a45a,
    roughness: 0.55,
    metalness: 0.55,
  });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.5, metalness: 0.45 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x2a3655, roughness: 0.6, metalness: 0.3 });
  // Main box body.
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), foil);
  g.add(body);
  // Hex solar panel lid on top (approximated as a thin cylinder).
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 6), panel);
  lid.position.y = 0.11;
  g.add(lid);
  // Three splayed landing legs.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), grey);
    leg.position.set(Math.cos(a) * 0.14, -0.16, Math.sin(a) * 0.14);
    leg.rotation.z = (Math.PI / 2) * 0.5 * Math.sign(Math.cos(a) || 1);
    leg.rotation.x = (Math.PI / 2) * 0.5 * Math.sign(Math.sin(a) || 1);
    g.add(leg);
  }
  // Harpoon/anchor stub pointing -Y.
  const harpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.14, 8), grey);
  harpoon.position.y = -0.17;
  g.add(harpoon);
  return g;
}

function buildVenusDescentLander(): THREE.Group {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.5, metalness: 0.6 });
  const ring = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.5, metalness: 0.55 });
  // Pressure sphere — the dominant feature.
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), foil);
  sphere.position.y = 0.14;
  g.add(sphere);
  // Toroidal landing ring (crush-ring) at the base.
  const landRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 10, 24), ring);
  landRing.rotation.x = Math.PI / 2;
  landRing.position.y = -0.08;
  g.add(landRing);
  // Ring-shaped aerobrake disk on top (the terminal Venera drag brake).
  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24), ring);
  brake.position.y = 0.4;
  g.add(brake);
  return g;
}

/** Starship flights whose lander is the Ship itself (belly-flop, flip, Raptor landing burn). */
const STARSHIP_SHIP_SITES = new Set(['starship-demo', 'starship-mars-crew']);

// Earth re-entries with no LEO coast entry (lunar returns) name their capsule here.
const LUNAR_RETURN_CAPSULE: Record<string, string> = {
  apollo8: 'apollo-cm',
  apollo10: 'apollo-cm',
  apollo13: 'apollo-cm',
  'apollo11-splashdown': 'apollo-cm', // Apollo 11's Earth return (its lunar landing is siteId apollo11)
  'apollo12-splashdown': 'apollo-cm',
  'apollo14-splashdown': 'apollo-cm',
  'apollo15-splashdown': 'apollo-cm',
  'apollo16-splashdown': 'apollo-cm',
  'apollo17-splashdown': 'apollo-cm',
};
/** The uncrewed sample returns' capsules, by their -return profile's siteId. */
const SAMPLE_RETURN_CAPSULE: Record<string, string> = {
  'osiris-rex-return': 'sample-cone-60',
  'hayabusa1-return': 'sample-cone-45',
  'hayabusa2-return': 'sample-cone-45',
  'luna16-return': 'luna-sphere',
  'luna24-return': 'luna-sphere',
  'artemis1-return': 'orion',
  'artemis2-return': 'orion',
  'change5-return': 'change-returner',
  'change6-return': 'change-returner',
};

/** Resolve the terminal landed craft for a mission (the reused surface model). */
function resolveLander(siteId: string, body: DescentBody): THREE.Group {
  if (STARSHIP_SHIP_SITES.has(siteId)) return buildStarshipShip();
  if (body === 'moon') {
    const tier0 = buildMoonLanderModel(siteId, 'lander', '#c9ccd2');
    return detailedDescentLander(siteId, tier0) ?? tier0;
  }
  const probe = (old: THREE.Group): THREE.Group => detailedProbe(body, siteId, old) ?? old;
  if (body === 'venus') return probe(buildVenusDescentLander());
  if (body === 'itokawa' || body === 'ryugu' || body === 'bennu' || body === 'eros') {
    // The mission's own craft (Hayabusa, Hayabusa2, NEAR, OSIRIS-REx), at the generic sampler's size.
    const generic = buildAsteroidSamplerBus();
    const own = buildLanderCruiseCraft(siteId) ?? buildInterplanetarySpacecraft(siteId);
    if (!own) return generic;
    const size = (o: THREE.Object3D): number => {
      const v = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
      return Math.max(v.x, v.y, v.z) || 1;
    };
    const box = new THREE.Box3().setFromObject(own);
    const k = size(generic) / size(own);
    own.scale.setScalar(k);
    own.position.y = -box.min.y * k; // base on the surface, like the sampler bus
    const holder = new THREE.Group();
    holder.add(own);
    return probe(holder);
  }
  if (body === 'jupiter') return probe(buildJupiterDescentModule());
  if (body === 'titan') return probe(buildHuygensProbe());
  if (body === 'comet_67p') return probe(buildPhilaeLander());
  // Tier-1: the earth descent profile's siteId is the mission id — look up its
  // capsule family from the coast registry (falls back to Mercury).
  if (body === 'earth') {
    const capsuleId =
      getEarthOrbitCoast(siteId)?.capsuleId ??
      LUNAR_RETURN_CAPSULE[siteId] ??
      SAMPLE_RETURN_CAPSULE[siteId] ??
      'mercury';
    const cap = buildCapsuleById(capsuleId);
    cap.userData.capsuleId = capsuleId; // read by buildEarthCapsuleStack for chute count
    return detailedReturnCapsule(capsuleId, cap) ?? cap;
  }
  const tier0 = buildMarsLanderModel(siteId, 'lander', undefined, '#d0a884');
  return detailedDescentLander(siteId, tier0) ?? tier0;
}

/** Common empty-parts scaffold so every builder returns a full DescentModel. */
function scaffold(lander: THREE.Group): DescentModel {
  const root = new THREE.Group();
  const heatshield = new THREE.Mesh();
  const backshell = new THREE.Group();
  const parachute = new THREE.Group();
  const descentStage = new THREE.Group();
  const retro = new THREE.Group();
  const skycraneRigging = new THREE.Group();
  const airbags = new THREE.Group();
  const orbiter = new THREE.Group();
  const retroPlumeAnchor = new THREE.Object3D();
  return {
    root,
    heatshield,
    backshell,
    parachute,
    descentStage,
    retro,
    skycraneRigging,
    airbags,
    lander,
    orbiter,
    retroPlumeAnchor,
    heatshieldBaseY: 0,
    backshellBaseY: 0,
    parachuteBaseY: 0,
    landerMountY: 0,
  };
}

// ─── Archetype stack builders ───────────────────────────────────────

/** Lunar / vacuum powered descent — no aeroshell or chute, just the lander on
 *  its descent-stage bell with the retro plume beneath (Apollo LM, Chang'e…). */
function buildLunarStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  m.landerMountY = 0;
  lander.position.y = 0;
  m.root.add(lander);

  // A downward retro bell + plume anchor beneath the descent stage — or, for a detailed lander
  // with its own engine bell, the plume from that bell's exit.
  const exitY = lander.userData.engineExitY as number | undefined;
  const thrusters = lander.userData.plumeSites as THREE.Vector3[] | undefined;
  if (thrusters) {
    // Starship HLS: the descent burn comes from its high landing thrusters, not the Raptors.
    m.retro = new THREE.Group();
    m.plumeSites = thrusters;
  } else if (exitY != null) {
    m.retro = new THREE.Group();
    m.retro.position.y = exitY;
  } else {
    m.retro = retroNozzles(1, 0, vehLen * 0.14, p.eng);
    m.retro.position.y = -vehLen * 0.04;
  }
  m.root.add(m.retro);
  m.rcsSites = lander.userData.rcsSites as DescentModel['rcsSites'];
  m.retroPlumeAnchor.position.y = exitY ?? -vehLen * 0.14;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

/** The Apollo CSM (Command + Service Module) — a compact orbiter that stays in
 *  lunar orbit: a conical command module, a cylindrical service module with the
 *  SPS bell, and the docking probe that mates to the LM. */
function buildApolloCSM(vehLen: number): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({
    color: 0xd7dbe0,
    roughness: 0.42,
    metalness: 0.55,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.6 });
  const r = vehLen * 0.16;
  // Service module (cylinder) + SPS engine bell at the aft.
  const sm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, vehLen * 0.34, 24), white);
  sm.position.y = vehLen * 0.17;
  const sps = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.34, r * 0.16, vehLen * 0.12, 16, 1, true),
    dark,
  );
  sps.position.y = -vehLen * 0.02;
  // Command module (blunt cone) on top.
  const cm = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.4, r, vehLen * 0.16, 24), white);
  cm.position.y = vehLen * 0.42;
  // Docking probe on the CM apex (points DOWN toward the LM when docked).
  const probe = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.06, r * 0.06, vehLen * 0.06, 8),
    dark,
  );
  probe.position.y = -vehLen * 0.03;
  g.add(sm, sps, cm, probe);
  return g;
}

/** Apollo lunar stack — the LM descent, plus the CSM docked above it that UNDOCKS
 *  at the start of the descent (the scene animates it pulling away). */
function buildApolloLunarStack(lander: THREE.Group, vehLen: number): DescentModel {
  const m = buildLunarStack(lander, vehLen);
  const dockY = lander.userData.dockY as number | undefined;
  const k = lander.userData.metresToScene as number | undefined;
  const docked = dockY != null && k != null ? dockedApolloCsm(dockY, k) : null;
  if (docked) {
    // The detailed CSM, at the LM's own scale, docked on its tunnel.
    m.orbiter.add(docked);
    m.root.add(m.orbiter);
    return m;
  }
  const csm = buildApolloCSM(vehLen);
  // Docked above the LM ascent stage via a short docking tunnel (a clear gap so
  // the CSM reads as a separate craft, not part of the LM).
  csm.position.y = vehLen * 0.62;
  const tunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(vehLen * 0.06, vehLen * 0.06, vehLen * 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0xc4c9cf, roughness: 0.5, metalness: 0.5 }),
  );
  tunnel.position.y = vehLen * 0.5;
  m.orbiter.add(csm, tunnel);
  m.root.add(m.orbiter);
  return m;
}

/** Build the aeroshell (heat-shield + backshell) enclosing a lander, shared by
 *  all atmospheric-entry archetypes. */
function addAeroshell(m: DescentModel, p: Palette, vehLen: number): void {
  const r = vehLen * 0.42;
  const joint = vehLen * 0.04; // max-diameter joint where the two halves meet
  // Heat-shield (front, 70° sphere-cone) — its wide rim sits AT the joint (nose
  // down after rotation.x=π), closing the capsule around the stowed lander.
  m.heatshield = sphereConeHeatshield(r, p.shield, p.metal);
  m.heatshieldBaseY = joint;
  m.heatshield.position.y = m.heatshieldBaseY;
  m.heatshield.rotation.x = Math.PI; // blunt nose forward (down)
  m.root.add(m.heatshield);

  // Backshell (aft) — a truncated cone tapering to the parachute-cover cone, with
  // longeron panel lines. Not a smooth hemisphere balloon.
  m.backshell = new THREE.Group();
  const frustumH = vehLen * 0.34;
  const topR = r * 0.42;
  const frustum = new THREE.Mesh(
    new THREE.CylinderGeometry(topR, r, frustumH, 32, 1, true),
    p.shell,
  );
  frustum.position.y = joint + frustumH / 2;
  m.backshell.add(frustum);
  // Parachute-cover cone cap on top.
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(topR * 0.4, topR, vehLen * 0.08, 32),
    p.shell,
  );
  cap.position.y = joint + frustumH + vehLen * 0.03;
  m.backshell.add(cap);
  // Structural seam rings around the backshell (lie flat on the cone).
  const line = new THREE.MeshStandardMaterial({ color: 0x9a958a, roughness: 0.7, metalness: 0.25 });
  for (const f of [0.28, 0.62]) {
    const ry = joint + frustumH * f;
    const rr = r + (topR - r) * f; // cone radius at this height
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.005, r * 0.012, 6, 40), line);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    m.backshell.add(ring);
  }
  m.backshellBaseY = 0;
  m.root.add(m.backshell);
}

/** Mars parachute + retro (Viking / Phoenix / InSight / Mars-3). */
function buildMarsRetroStack(lander: THREE.Group, vehLen: number, legs = 3): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);

  m.parachuteBaseY = vehLen * 0.9;
  m.parachute = parachuteCanopy(vehLen * 0.6, p, -vehLen * 0.86);
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  lander.position.y = -vehLen * 0.02;
  m.root.add(lander);
  // A detailed lander burns from its own engines (nine nozzles, or one bell); only a bare one
  // gets the generic ring.
  const exitY = lander.userData.engineExitY as number | undefined;
  const own = lander.userData.plumeSites as THREE.Vector3[] | undefined;
  if (own) {
    m.retro = new THREE.Group();
    m.plumeSites = own.map((s) => s.clone().setY(s.y + lander.position.y));
  } else if (exitY != null) {
    m.retro = new THREE.Group();
    m.retro.position.y = lander.position.y + exitY;
  } else if (legs === 0) {
    m.retro = new THREE.Group();
  } else {
    m.retro = retroNozzles(legs, vehLen * 0.12, vehLen * 0.1, p.eng);
    m.retro.position.y = -vehLen * 0.08;
  }
  m.root.add(m.retro);
  m.retroPlumeAnchor.position.y = exitY != null ? lander.position.y + exitY : -vehLen * 0.16;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

/** Pathfinder's and MER's aeroshell: 2.65 m across (Braun et al., AIAA 97-3663; MER press kit). */
const AIRBAG_AEROSHELL_M = 2.65;
/** Pathfinder's airbags: four bags inflating to a 5.2 m ball (NSSDC Mars entry page, the
 *  pre-landing plan), six lobes each (JPL); MER's ball is drawn the same. */
const AIRBAG_BALL_M = 5.2;
/** The bridle the lander slid down below the backshell: 20 m (MER press kit, 2004; Pathfinder's
 *  braided Kevlar tether the same, NSSDC). */
const AIRBAG_BRIDLE_M = 20;
/** Pathfinder's disk-gap-band: 12.5 m (NSSDC, pre-landing plan). MER's size was not found and is
 *  drawn the same. The line length is an estimate in MSL's proportion (50 m for a 21.35 m DGB). */
const AIRBAG_CHUTE_M = 12.5;

/** A bag: six lobes in a ring around `normal`, its centre `dist` from the ball's centre. */
function airbagCluster(
  normal: THREE.Vector3,
  dist: number,
  lobeR: number,
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(lobeR, 18, 12);
  const pos = geo.attributes.position;
  // A little slack in the fabric: the lobes are not perfect spheres.
  for (let i = 0; i < pos.count; i++) {
    const n =
      1 + 0.025 * Math.sin(pos.getX(i) * 31 + pos.getY(i) * 17) * Math.cos(pos.getZ(i) * 23);
    pos.setXYZ(i, pos.getX(i) * n, pos.getY(i) * n, pos.getZ(i) * n);
  }
  geo.computeVertexNormals();
  const ring = lobeR * 0.82;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lobe = new THREE.Mesh(geo, mat);
    lobe.position.set(Math.cos(a) * ring, 0, Math.sin(a) * ring);
    g.add(lobe);
  }
  g.position.copy(normal).multiplyScalar(dist);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  return g;
}

/**
 * Mars airbag landing (Pathfinder, Spirit, Opportunity). The tetrahedral lander rides in the
 * aeroshell; after the heat shield goes it slides 20 m down a bridle below the backshell, four
 * lobed bags inflate around it into a 5.2 m ball, three RAD rockets on the backshell fire, the
 * bridle is cut and the ball falls, bounces and rolls. Drawn to the aeroshell's real 2.65 m.
 */
function buildAirbagStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);
  const k = (vehLen * 0.84) / AIRBAG_AEROSHELL_M; // the aeroshell is drawn 0.84 vehLen across

  m.parachuteBaseY = vehLen * 0.47;
  m.parachute = dgbParachute(k, { diameterM: AIRBAG_CHUTE_M, totalM: 29, lines: 28 });
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  // The lander at the real metre scale, centred in the aeroshell, its side petals folded closed
  // (the scene opens them at petals_open). Each hinges on its edge of the base: yaw first, then the
  // fold about the hinge. Pathfinder's lie against its body's sloping faces, 105° up from flat
  // (the body is 0.62 m tall, its faces lean in by 0.17 m); MER's set their own angle.
  const own = (lander.userData.metresToScene as number | undefined) ?? k;
  lander.scale.multiplyScalar(k / own);
  lander.userData.metresToScene = k;
  const petals: THREE.Object3D[] = [];
  const inside: THREE.Object3D[] = [];
  let petalClosedRad = Math.PI - Math.atan2(0.62, 0.17);
  lander.traverse((o) => {
    if (o.userData.insidePetals) inside.push(o);
    if (o.name !== 'petals' || o.userData.surfaceOnly) return;
    petalClosedRad = (o.userData.closedRad as number | undefined) ?? petalClosedRad;
    petals.push(...o.children);
  });
  for (const pt of petals) {
    pt.rotation.order = 'YXZ';
    pt.rotation.x = -petalClosedRad;
  }
  const lb = flyingBounds(lander);
  const restY = (lb.max.y - lb.min.y) / 2;
  const pivot = new THREE.Group();
  pivot.name = 'airbagBall';
  pivot.position.y = restY;
  lander.position.y = -restY - lb.min.y;
  pivot.add(lander);

  // Four bags on the faces of a tetrahedron (one under the lander, three around it).
  const radius = (AIRBAG_BALL_M / 2) * k;
  const lobeR = radius * 0.34;
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xeee6d2, roughness: 0.82, metalness: 0 });
  const normals = [new THREE.Vector3(0, -1, 0)];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    normals.push(new THREE.Vector3(Math.sin(a) * 0.943, 0.333, Math.cos(a) * 0.943));
  }
  for (const n of normals) m.airbags.add(airbagCluster(n, radius - lobeR, lobeR, bagMat));
  m.airbags.visible = false;
  pivot.add(m.airbags);
  m.root.add(pivot);

  // The bridle: a line from the lander's top to the backshell, stretched by the scene.
  const bridleGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
  ]);
  const bridle = new THREE.Line(bridleGeo, new THREE.LineBasicMaterial({ color: 0xd9d4c4 }));
  bridle.visible = false;
  m.root.add(bridle);

  // Three RAD solid rockets on the backshell, canted outward so the exhaust clears the ball
  // (sizes drawn, not sourced).
  const radPlumes: THREE.Object3D[] = [];
  const motorGeo = new THREE.CylinderGeometry(0.11 * k, 0.13 * k, 0.75 * k, 14);
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xffc070,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plumeGeo = new THREE.ConeGeometry(0.35 * k, 3.2 * k, 16, 1, true);
  plumeGeo.translate(0, -1.6 * k, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const mount = new THREE.Group();
    const r = vehLen * 0.3;
    mount.position.set(Math.sin(a) * r, vehLen * 0.2, Math.cos(a) * r);
    mount.rotation.set(0, a, 0);
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.5; // the nozzle points down and out (+z is outward here)
    mount.add(tilt);
    tilt.add(new THREE.Mesh(motorGeo, p.eng));
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.y = -0.38 * k;
    plume.visible = false;
    tilt.add(plume);
    radPlumes.push(plume);
    m.backshell.add(mount);
  }

  m.airbagBall = {
    pivot,
    restY,
    radius,
    k,
    bridleLength: AIRBAG_BRIDLE_M * k,
    bridle,
    radPlumes,
    petals,
    petalClosedRad,
    inside,
  };
  return m;
}

/** Luna 9's capsule: ejected at contact inside two inflated bags, it bounces, the bags are shed
 *  and the petals open (lunar record). Reuses the airbag ball; no bridle, shell or rockets. The
 *  ball's 2 m diameter is an estimate. */
const LUNA9_BALL_M = 2;
function buildLunaCapsuleStack(lander: THREE.Group, vehLen: number): DescentModel {
  const m = buildLunarStack(lander, vehLen);
  const k = (lander.userData.metresToScene as number | undefined) ?? vehLen * 0.1;
  const lb = flyingBounds(lander);
  const restY = (lb.max.y - lb.min.y) / 2;
  const pivot = new THREE.Group();
  pivot.name = 'airbagBall';
  pivot.position.y = restY;
  lander.position.y = -restY - lb.min.y;
  pivot.add(lander);
  const radius = (LUNA9_BALL_M / 2) * k;
  const lobeR = radius * 0.5;
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xeee6d2, roughness: 0.82, metalness: 0 });
  const halves = [-1, 1].map((sx) => {
    const half = airbagCluster(new THREE.Vector3(sx, 0, 0), radius - lobeR, lobeR, bagMat);
    half.userData.side = sx;
    m.airbags.add(half);
    return half;
  });
  // The two bag halves split and fall away after the bounces (the scene reads this).
  m.airbags.userData.halves = halves;
  m.airbags.visible = false;
  pivot.add(m.airbags);
  m.root.add(pivot);
  const bridle = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
  bridle.visible = false;
  m.root.add(bridle);
  m.airbagBall = {
    pivot,
    restY,
    radius,
    k,
    bridleLength: 0,
    bridle,
    radPlumes: [],
    petals: [],
    petalClosedRad: 0,
    inside: [],
  };
  return m;
}

/** Beagle 2's figures (the pass-2 record, docs/research/sources/2026-11-23-mars-landings-record.md): a 0.93 m
 *  aeroshell; a 1.9 m pilot chute, then a 10 m main; three gas bags, each segment 1.93 × 0.965 m. */
const BEAGLE_AEROSHELL_M = 0.93;
const BEAGLE_PILOT_M = 1.9;
const BEAGLE_MAIN_M = 10;
const BEAGLE_BAG_LEN_M = 1.93;
const BEAGLE_BAG_DIA_M = 0.965;
/** HiRISE (2015) shows three panels deployed, possibly four; the fourth is drawn stuck. */
const BEAGLE_PANELS_OPEN = 3;

/**
 * Beagle 2: a pilot chute on the back cover, a 10 m main on the lander (no bridle), three bags
 * that inflate around it, bounces and a roll, the lander dropping about 1 m when the bags let go,
 * then the lid opening and the panels deploying, the last one stuck. Drawn at the aeroshell's real
 * 0.93 m. The bags' layout (three capsules crossing round the lander, one per axis), the line
 * lengths (2.3 × the diameter, as MSL's) and the closed stack of the lid and panels are estimates;
 * the sizes are the record's.
 */
function buildBeagleStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);
  const k = (vehLen * 0.84) / BEAGLE_AEROSHELL_M;

  m.parachuteBaseY = vehLen * 0.47;
  m.parachute = new THREE.Group();
  m.parachute.add(
    chuteStage(dgbParachute(k, { diameterM: BEAGLE_PILOT_M, totalM: 4.4, lines: 16 }), 1),
  );
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  const own = (lander.userData.metresToScene as number | undefined) ?? k;
  lander.scale.multiplyScalar(k / own);
  lander.userData.metresToScene = k;

  // The opened lander's parts, closed: the base under a stack of panels, the lid flipped over
  // them. The arm never deployed (the lander was found with its panels not open), so it is left out.
  const part = (n: string): THREE.Object3D | undefined => lander.getObjectByName(n);
  const lid = part('lid');
  const base = part('base');
  const panels = (part('petals')?.children ?? []).filter((o) => o.userData.solarArray);
  // Each panel's hinge strut (the model lists them after the panels) travels with its panel.
  const struts = (part('petals')?.children ?? []).filter((o) => !o.userData.solarArray);
  struts.forEach((s, i) => panels[i]?.attach(s));
  part('arm')?.removeFromParent();
  const open = panels.map((o) => o.position.clone());
  const baseOpen = base?.position.clone();
  const ss = (a: number, b: number, x: number): number => {
    const c = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return c * c * (3 - 2 * c);
  };
  const unfold = (t: number): void => {
    // Panels slide out first, then the lid drops open and the base slides back; panel 4 sticks.
    panels.forEach((o, i) => {
      const stuck = i >= BEAGLE_PANELS_OPEN;
      const e = (stuck ? 0.3 : 1) * ss(0.05 + 0.08 * i, 0.55 + 0.08 * i, t);
      o.position.set(
        open[i].x * e,
        0.1 + 0.025 * i + (open[i].y - 0.1 - 0.025 * i) * e,
        open[i].z * e,
      );
      o.rotation.set(stuck ? -0.45 * ss(0.1, 0.6, t) : 0, 0, stuck ? 0.45 * ss(0.1, 0.6, t) : 0);
    });
    if (lid) {
      const e = ss(0.45, 0.9, t);
      lid.rotation.x = Math.PI * (1 - e);
      lid.position.y = 0.27 * (1 - e);
    }
    if (base && baseOpen) base.position.set(baseOpen.x, baseOpen.y, baseOpen.z * ss(0.5, 1, t));
  };
  unfold(0);
  const lb = flyingBounds(lander);
  const restY = (lb.max.y - lb.min.y) / 2;
  const pivot = new THREE.Group();
  pivot.name = 'airbagBall';
  pivot.position.y = restY;
  lander.position.y = -restY - lb.min.y;
  pivot.add(lander);

  // Three bags, one along each axis, set off the lander's centre so they cross without touching.
  const off = 0.6;
  const bagR = (BEAGLE_BAG_DIA_M / 2) * k;
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xeee6d2, roughness: 0.82, metalness: 0 });
  const bagGeo = new THREE.CapsuleGeometry(bagR, (BEAGLE_BAG_LEN_M - BEAGLE_BAG_DIA_M) * k, 8, 20);
  const bagAt = (axis: 'x' | 'y' | 'z', x: number, y: number, z: number): void => {
    const bag = new THREE.Mesh(bagGeo, bagMat);
    bag.position.set(x * k, y * k, z * k);
    if (axis === 'x') bag.rotation.z = Math.PI / 2;
    if (axis === 'z') bag.rotation.x = Math.PI / 2;
    m.airbags.add(bag);
  };
  bagAt('x', 0, off, off);
  bagAt('y', off, 0, -off);
  bagAt('z', -off, -off, 0);
  m.airbags.visible = false;
  pivot.add(m.airbags);
  m.root.add(pivot);
  // The ball's reach: the lowest bag's underside, which is what the lander drops from.
  const radius = (off + BEAGLE_BAG_DIA_M / 2) * k;

  m.mainChute = {
    group: dgbParachute(k, { diameterM: BEAGLE_MAIN_M, totalM: 23, lines: 36 }),
    baseY: 2 * restY,
  };
  m.mainChute.group.visible = false;
  m.root.add(m.mainChute.group);

  const bridle = new THREE.Object3D();
  bridle.visible = false;
  m.root.add(bridle);
  m.airbagBall = {
    pivot,
    restY,
    radius,
    k,
    bridleLength: 0,
    bridle,
    radPlumes: [],
    petals: [],
    petalClosedRad: 0,
    inside: [],
    unfold,
    openSpan: 1.9 * k, // Wikipedia: 1.9 m unfolded (the model's own span, per its refs)
  };
  return m;
}

interface LeggedSpec {
  /** Aeroshell diameter (m) and the single disk-gap-band's nominal diameter (m). */
  aeroM: number;
  chuteM: number;
  /** The terminal engines' exits, in the lander model's own units: azimuth (rad), radius, height. */
  engines: [number, number, number][];
}

const DECK_ENGINES = (R: number, deckY: number): [number, number, number][] =>
  [0, 2, 4].map((k) => [k * (Math.PI / 3), R * 0.8, deckY - 0.68]);

/**
 * Mars legged powered landers (Viking, Phoenix, InSight): the lander rides folded in the
 * aeroshell at the aeroshell's real size under a disk-gap-band at its real size; its legs fold up
 * until leg_deploy; the terminal engines burn at their own exits, not at one central plume, and
 * cut at contact; arrays (Phoenix, InSight) stay closed until arrays_open. Aeroshell and chute
 * sizes are the record's (Viking's 16 m unverified, InSight's Phoenix-class); line lengths (2.3 ×
 * the diameter, as MSL's) and the folded legs' shape (a squash toward the body) are estimates.
 */
function leggedStack(spec: LeggedSpec): StackBuilder {
  return (lander, vehLen) => {
    const p = palette();
    const m = scaffold(lander);
    addAeroshell(m, p, vehLen);
    const k = (vehLen * 0.84) / spec.aeroM;
    m.parachuteBaseY = vehLen * 0.47;
    m.parachute = dgbParachute(k, {
      diameterM: spec.chuteM,
      totalM: spec.chuteM * 2.3,
      lines: 48,
    });
    m.parachute.position.y = m.parachuteBaseY;
    m.root.add(m.parachute);

    const own = (lander.userData.metresToScene as number | undefined) ?? k;
    lander.scale.multiplyScalar(k / own);
    lander.userData.metresToScene = k;
    lander.position.y = 0; // the footpads at the ground once the legs are out
    m.root.add(lander);
    lander.updateMatrixWorld(true);

    const legs = lander.getObjectByName('legs');
    const arrays = lander.getObjectByName('solar-arrays');
    const g = legs?.parent;
    const legTop = legs ? flyingBounds(legs).max.y : 0;
    m.deploy = {
      legs: (f) => {
        if (!legs) return;
        const sy = 0.45 + 0.55 * f;
        legs.scale.set(0.3 + 0.7 * f, sy, 0.3 + 0.7 * f);
        legs.position.y = legTop * (1 - sy);
      },
      arrays: (f) => {
        if (!arrays) return;
        arrays.visible = f > 0;
        arrays.scale.set(0.08 + 0.92 * f, 1, 1);
      },
    };
    m.deploy.legs?.(0);
    m.deploy.arrays?.(0);

    // Engine exits in the root's frame, for the scene's plumes.
    if (g) {
      g.updateMatrixWorld(true);
      m.root.updateMatrixWorld(true);
      m.plumeSites = spec.engines.map(([a, r, y]) =>
        m.root.worldToLocal(g.localToWorld(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r))),
      );
    }
    // The landed craft with legs and arrays out, for the camera.
    m.deploy.legs?.(1);
    m.deploy.arrays?.(1);
    lander.updateMatrixWorld(true);
    const full = new THREE.Box3().setFromObject(lander);
    const sz = full.getSize(new THREE.Vector3());
    m.landedFrame = { cy: (full.min.y + full.max.y) / 2, r: Math.max(sz.x, sz.z) * 0.55 };
    m.deploy.legs?.(0);
    m.deploy.arrays?.(0);
    m.retroPlumeAnchor.position.y = -vehLen * 0.16;
    m.root.add(m.retroPlumeAnchor);
    return m;
  };
}

/** Mars skycrane (Curiosity / Perseverance) — descent stage lowers the rover on tethers. */
/** MSL's bridles: the rover hung 7.5 m below the descent stage (NASA MSL landing press kit). */
const MSL_BRIDLE_M = 7.5;

/** Top of what flies (scene units, in the parent's frame): surface-only parts left out. */
function flyingTop(o: THREE.Object3D): number {
  const b = flyingBounds(o);
  return b.isEmpty() ? 0 : b.max.y;
}

/** Bounds of what flies and shows (in the parent's frame): surface-only parts, and a rover hidden
 *  inside its lander's closed petals, left out. */
export function flyingBounds(o: THREE.Object3D): THREE.Box3 {
  o.updateMatrixWorld(true);
  const inv = o.parent ? o.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const box = new THREE.Box3();
  o.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (let p: THREE.Object3D | null = mesh; p; p = p.parent)
      if (p.userData.surfaceOnly || p.userData.insidePetals) return;
    mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(inv));
  });
  return box;
}

function collectNamed(root: THREE.Object3D, name: string): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => void (o.name === name && out.push(o)));
  return out;
}

function buildSkycraneStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);

  // MSL's chute: one 21.35 m disk-gap-band, 80 lines, over 50 m long, on a 4.5 m aeroshell
  // (NASA NTRS 20130012763; JPL PIA16813). Hung from the backshell's top.
  const kChute = (vehLen * 0.84) / 4.5; // the aeroshell is drawn 0.84 vehLen across
  m.parachuteBaseY = vehLen * 0.47;
  m.parachute = dgbParachute(kChute, { diameterM: 21.35, totalM: 50, lines: 80 });
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  // The rover rides tucked under the MSL descent stage (showcase/msl-edl.ts), at the rover's
  // own metre scale; at skycrane_lower the scene lowers it 7.5 m on three bridles, and after
  // touchdown the stage flies away. The stage's eight canted engines carry their own plumes,
  // so the central retro plume is not used (it fired through the rover).
  m.landerMountY = -vehLen * 0.28;
  lander.position.y = m.landerMountY;
  m.root.add(lander);
  const k = (lander.userData.metresToScene as number | undefined) ?? (vehLen * 0.34) / 3.2;
  const roverTop = flyingTop(lander);
  m.descentStage = new THREE.Group();
  const stage = buildMslDescentStage();
  stage.scale.setScalar(k);
  m.descentStage.add(stage);
  m.descentStage.position.y = roverTop + 0.04 * k;
  m.descentStage.userData.restY = m.descentStage.position.y;
  m.descentStage.userData.bridleLength = MSL_BRIDLE_M * k;
  m.descentStage.userData.plumes = collectNamed(stage, 'mlePlume');
  m.root.add(m.descentStage);
  m.retro = new THREE.Group();

  // Three bridles and the umbilical, from the rover's deck to the bridle-umbilical device; the
  // scene stretches them (scale.y = the gap) as the rover is lowered.
  const tg = new THREE.BufferGeometry();
  const tp: number[] = [];
  for (const [x, z] of [
    [0.45, 0.55],
    [-0.45, 0.55],
    [0, -0.6],
    [0.1, 0],
  ]) {
    tp.push(x * k, 0, z * k, 0, 1, 0);
  }
  tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
  m.skycraneRigging.add(
    new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: 0xd4d6da })),
  );
  m.skycraneRigging.position.y = roverTop;
  m.skycraneRigging.scale.y = 0.04 * k;
  m.root.add(m.skycraneRigging);
  return m;
}

/** Venus sphere-cone aeroshell (Venera / Vega) — dense-atmosphere entry capsule.
 *  Fleshed out in D9; this base gives the named parts the scene needs. */
function buildVenusStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);

  // Venera's chute opened at about 62 km and was cut at about 50 km (Venera 13, Wikipedia); the
  // lander fell the rest of the way on air braking alone. Its size is not sourced: an estimate.
  m.parachuteBaseY = craftTop(lander);
  m.parachute = new THREE.Group();
  m.parachute.add(
    chuteStage(dgbParachute(1, { diameterM: vehLen * 0.8, totalM: vehLen * 1.8, lines: 32 }), 1),
  );
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  lander.position.y = 0;
  m.root.add(lander);

  // A ring-shaped drag disk that brakes the lander in the dense lower atmosphere.
  const disk = new THREE.Mesh(
    new THREE.TorusGeometry(vehLen * 0.42, vehLen * 0.05, 10, 28),
    p.metal,
  );
  disk.rotation.x = Math.PI / 2;
  disk.position.y = vehLen * 0.28;
  m.descentStage.add(disk);
  m.root.add(m.descentStage);
  m.retroPlumeAnchor.position.y = -vehLen * 0.1;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

/** Asteroid/small-body touch-and-go (Hayabusa / OSIRIS-REx) — no aeroshell,
 *  no chute, no legs. The sampler bus IS the whole craft; a TAG-contact retro
 *  puff fires from the horn tip. */
function buildAsteroidSamplerStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  m.landerMountY = 0;
  lander.position.y = 0;
  m.root.add(lander);

  // Single retro/gas-jet at the horn tip.
  m.retro = retroNozzles(1, 0, vehLen * 0.08, p.eng);
  m.retro.position.y = -vehLen * 0.22;
  m.root.add(m.retro);
  m.retroPlumeAnchor.position.y = -vehLen * 0.22;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

/** Comet lander (Philae / 67P) — no aeroshell, no chute, unpowered micro-g
 *  touchdown. The harpoon rig lives in the airbags group slot. */
function buildCometLanderStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  m.landerMountY = 0;
  lander.position.y = 0;
  m.root.add(lander);

  // Harpoon anchor rig in the airbags slot.
  const harpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, vehLen * 0.18, 8), p.eng);
  harpoon.position.y = -vehLen * 0.12;
  m.airbags.add(harpoon);
  m.airbags.visible = true;
  m.root.add(m.airbags);

  m.retroPlumeAnchor.position.y = -vehLen * 0.12;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

/** Jupiter probe stack (Galileo) — sphere-cone aeroshell + single parachute +
 *  instrument module. Never touches a surface. */
function buildJupiterProbeStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);

  // The Galileo probe rode its main chute down to signal loss (NSSDC timeline: pilot 17:05:52,
  // main 17:05:54). Its size is not sourced: an estimate, in the disk-gap-band form.
  m.parachuteBaseY = craftTop(lander);
  m.parachute = dgbParachute(1, { diameterM: vehLen, totalM: vehLen * 2.2, lines: 32 });
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  lander.position.y = 0;
  m.root.add(lander);
  m.retroPlumeAnchor.position.y = -vehLen * 0.1;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

/** Titan parachute stack (Huygens / Cassini-Huygens) — aeroshell + large
 *  parachute (Titan's thick atmosphere needs it). */
function buildTitanParachuteStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);

  // Huygens (ESA, Huygens engineering): an 8.30 m disk-gap-band main through the supersonic
  // phase, jettisoned after about 15 min for a 3.03 m stabiliser that carried the probe to the
  // surface. Line lengths (2.3 × the diameter, as MSL's) are an estimate. Scale: the probe model
  // in metres, or Huygens' 2.7 m shield across the old model.
  const k = (lander.userData.metresToScene as number | undefined) ?? vehLen / 2.7;
  m.parachuteBaseY = craftTop(lander);
  m.parachute = new THREE.Group();
  m.parachute.add(chuteStage(dgbParachute(k, { diameterM: 8.3, totalM: 19, lines: 48 }), 1));
  m.parachute.add(chuteStage(dgbParachute(k, { diameterM: 3.03, totalM: 7, lines: 32 }), 2));
  m.parachute.position.y = m.parachuteBaseY;
  m.root.add(m.parachute);

  lander.position.y = 0;
  m.root.add(lander);
  m.retroPlumeAnchor.position.y = -vehLen * 0.1;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

// ─── Dispatch ───────────────────────────────────────────────────────

type StackBuilder = (lander: THREE.Group, vehLen: number) => DescentModel;

/** siteId → dedicated stack builder. Falls back per-body when absent. */
/** Starship's return to Earth (Flight 5, 0.9.11 F3): the ship is its own heat shield, so no
 *  aeroshell and no chute — the ship scaled to the vehicle length, the landing-burn plume at its
 *  Raptors. The scene turns it belly-first for entry and upright at the landing flip. */
function buildStarshipReturnStack(lander: THREE.Group, vehLen: number): DescentModel {
  const m = scaffold(lander);
  const box = new THREE.Box3().setFromObject(lander);
  const h = Math.max(1e-6, box.max.y - box.min.y);
  const k = (vehLen * 1.4) / h;
  lander.scale.setScalar(k);
  // Centred on the vehicle origin, so the belly-first attitude turns it about its middle.
  lander.position.y = -((box.min.y + box.max.y) / 2) * k;
  m.root.add(lander);
  m.retroPlumeAnchor.position.y = -vehLen * 0.72;
  m.root.add(m.retroPlumeAnchor);
  return m;
}

const BUILDERS: Record<string, StackBuilder> = {
  'starship-flight-5': buildStarshipReturnStack,
  'starship-demo': buildStarshipReturnStack,
  'starship-mars-crew': buildStarshipReturnStack,
  // Apollo lunar landings — the LM descent with the CSM undock beat.
  apollo11: buildApolloLunarStack,
  apollo12: buildApolloLunarStack,
  apollo14: buildApolloLunarStack,
  apollo15: buildApolloLunarStack,
  apollo16: buildApolloLunarStack,
  apollo17: buildApolloLunarStack,
  // Skycrane
  curiosity: buildSkycraneStack,
  perseverance: buildSkycraneStack,
  // Airbag
  'mars-pathfinder': buildAirbagStack,
  spirit: buildAirbagStack,
  opportunity: buildAirbagStack,
  beagle2: buildBeagleStack,
  luna9: buildLunaCapsuleStack,
  // Mars retro
  // Aeroshells: Viking 3.5 m, Phoenix and InSight 2.65 m; chutes 16 m (unverified), 11.8 m, 11.8 m.
  'viking1-lander': leggedStack({
    aeroM: 3.5,
    chuteM: 16,
    engines: [0, 1, 2].map((k) => [k * ((2 * Math.PI) / 3), 0.82, 0.31]),
  }),
  phoenix: leggedStack({ aeroM: 2.65, chuteM: 11.8, engines: DECK_ENGINES(0.8, 0.95) }),
  insight: leggedStack({ aeroM: 2.65, chuteM: 11.8, engines: DECK_ENGINES(0.9, 1.0) }),
  // No nozzles: the braking rocket rode the parachute lines or container (unsourced, W8-S9), and
  // the generic ring floated as three black cones under the capsule (operator 2026-12-01).
  mars3: (l, v) => buildMarsRetroStack(l, v, 0),
  zhurong: (l, v) => buildMarsRetroStack(l, v, 4),
  schiaparelli: (l, v) => buildMarsRetroStack(l, v, 3),
  // Asteroid touch-and-go
  hayabusa1: buildAsteroidSamplerStack,
  'osiris-rex': buildAsteroidSamplerStack,
  // Jupiter probe
  'galileo-probe': buildJupiterProbeStack,
};

/** Earth capsule re-entry (Tier-1: Mercury/Gemini/Apollo CM/Soyuz/Dragon) — an
 *  ablative aeroshell entry, then drogue + main canopies to a splashdown/ground
 *  touchdown. No retro (aerodynamic; a Soyuz soft-landing burst can be added). */
/** Main-chute count per capsule — real recovery configurations. */
/**
 * Earth-return main parachutes, by capsule family: count, and the nominal diameter where it is
 * sourced (with the capsule height that sets the scale for the older capsule models).
 * Mercury: one 63 ft ringsail (Smithsonian NASM A19720466000). Gemini: one 84.2 ft ringsail
 * (NASA, Gemini parachute landing system). Apollo: three 83.6 ft ringsails (NASA NTRS
 * 19700026594); CM 3.23 m tall. Soyuz: one main of about 1,000 m² (Rostec), about 35.7 m across.
 * Vostok: one of 574 m², 27.0 m (RussianSpaceWeb, vostok-3ka-2). Dragon: four of 116 ft
 * (NASA Commercial Crew blog, 2019-09-17). Shenzhou: one of 1,200 m², 39.1 m (Spaceflight101).
 * Voskhod: count only; its size is not sourced. Capsule scale for the older models: Dragon 4 m
 * across, Shenzhou's re-entry module 2.52 m (Wikipedia infoboxes). Orion: three 116 ft mains
 * (NASA, AAS 24-173); crew module 3.35 m tall (capsules-commercial). Chang'e 5 and 6: one main of
 * about 50 m² (People's Daily, 26 Jun 2024), 8.0 m across; the returner's 1.24 m is the
 * cruise-stack drawing's, not a published size.
 */
const CAPSULE_MAINS: Record<
  string,
  { count: number; diameterM?: number; capsuleHeightM?: number; capsuleDiameterM?: number }
> = {
  mercury: { count: 1, diameterM: 19.2 },
  gemini: { count: 1, diameterM: 25.7 },
  'apollo-cm': { count: 3, diameterM: 25.5, capsuleHeightM: 3.23 },
  soyuz: { count: 1, diameterM: 35.7 },
  vostok: { count: 1, diameterM: 27.0 },
  voskhod: { count: 1 },
  dragon: { count: 4, diameterM: 35.4, capsuleDiameterM: 4.0 },
  shenzhou: { count: 1, diameterM: 39.1, capsuleDiameterM: 2.52 },
  orion: { count: 3, diameterM: 35.4, capsuleHeightM: 3.35 },
  'change-returner': { count: 1, diameterM: 8.0, capsuleDiameterM: 1.24 },
};

/**
 * The drogues before the mains, where sourced (Orion and Chang'e below): Soyuz two of 16 m² together (Rostec), Vostok one
 * braking chute of 18 m² (RussianSpaceWeb). Apollo and Dragon carried two; the other sizes are
 * not sourced, and an unsourced drogue is drawn at 0.18 × its main.
 */
const CAPSULE_DROGUES: Record<string, { count: number; diameterM?: number }> = {
  // Orion: two 23 ft drogues (AAS 24-173); Chang'e: one of 2 m² (People's Daily, 26 Jun 2024)
  orion: { count: 2, diameterM: 7.01 },
  'change-returner': { count: 1, diameterM: 1.6 },
  soyuz: { count: 2, diameterM: 3.19 },
  vostok: { count: 1, diameterM: 4.79 },
  'apollo-cm': { count: 2 },
  dragon: { count: 2 },
};

function buildEarthCapsuleStack(lander: THREE.Group, vehLen: number): DescentModel {
  const p = palette();
  const m = scaffold(lander);
  addAeroshell(m, p, vehLen);
  // A capsule is its own backshell: the generic cone stayed upright inside it and showed once the
  // capsule tilted on its riser (Gemini's reposition).
  m.root.remove(m.backshell);
  m.backshell = new THREE.Group();

  // Recovery mains: ringsail canopies (concentric sails with open slots, orange and white gores),
  // at their real size and count where it is sourced (operator 2026-11-23: the striped half-dome
  // "looks like in a cartoon"). The capsule hangs far below on lines about a canopy-width long.
  const capsuleId = (lander.userData.capsuleId as string | undefined) ?? 'mercury';
  const spec = CAPSULE_MAINS[capsuleId];
  const n = spec?.count ?? 1;
  const capTop = new THREE.Box3().setFromObject(lander).max.y;
  const k =
    (lander.userData.metresToScene as number | undefined) ??
    (spec?.capsuleHeightM ? landerHeight(lander) / spec.capsuleHeightM : undefined) ??
    (spec?.capsuleDiameterM ? landerWidth(lander) / spec.capsuleDiameterM : undefined);
  // Unsourced size: the old proportions (a canopy about three capsule heights across).
  const D = spec?.diameterM && k ? spec.diameterM * k : vehLen * (n >= 3 ? 2.0 : 2.8);
  const lineLen = D * 1.1;
  const confluence = new THREE.Vector3(0, capTop + D * 0.12, 0);
  // A cluster's canopies sit side by side, their skirts just touching.
  const spread = n > 1 ? (D * 0.5) / Math.sin(Math.PI / n) : 0;
  const chutes = new THREE.Group();
  const mains = chuteStage(new THREE.Group(), 2);
  chutes.add(mains);
  // The drogue that steadies the capsule before the mains (released as they open).
  const dSpec = CAPSULE_DROGUES[capsuleId];
  const dn = dSpec?.count ?? 1;
  const dD = dSpec?.diameterM && k ? dSpec.diameterM * k : D * 0.18;
  const drogue = chuteStage(new THREE.Group(), 1);
  const dConf = new THREE.Vector3(0, capTop + dD * 0.5, 0);
  const dSpread = dn > 1 ? dD * 0.7 : 0;
  for (let c = 0; c < dn; c++) {
    const ang = (c / dn) * Math.PI * 2;
    const at = new THREE.Vector3(
      Math.cos(ang) * dSpread,
      dConf.y + dD * 3,
      Math.sin(ang) * dSpread,
    );
    const canopy = ringsailCanopy(dD);
    canopy.position.copy(at);
    drogue.add(canopy, suspensionLines(dD * 0.47, at, dConf, 16));
  }
  chutes.add(drogue);
  const riser = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, capTop, 0),
    confluence,
  ]);
  chutes.add(new THREE.Line(riser, new THREE.LineBasicMaterial({ color: 0xd9dde2 })));
  for (let c = 0; c < n; c++) {
    const ang = n > 1 ? (c / n) * Math.PI * 2 : 0;
    const off = new THREE.Vector3(Math.cos(ang) * spread, 0, Math.sin(ang) * spread);
    const skirtY = confluence.y + Math.sqrt(Math.max(0, lineLen * lineLen - off.lengthSq()));
    const canopy = ringsailCanopy(D);
    canopy.position.set(off.x, skirtY, off.z);
    if (n > 1) {
      canopy.rotation.z = -Math.cos(ang) * 0.14; // the cluster fans outward
      canopy.rotation.x = Math.sin(ang) * 0.14;
    }
    const lines = suspensionLines(
      D * 0.47,
      new THREE.Vector3(off.x, skirtY, off.z),
      confluence,
      32,
    );
    if (c === 0 && capsuleId === 'apollo-cm') {
      // The first canopy and its lines hang from a pivot at the confluence, so the scene can
      // collapse it sideways (Apollo 15's main, deflated to a fifth of its diameter at 6,000 ft).
      const pivot = new THREE.Group();
      pivot.position.copy(confluence);
      canopy.position.sub(confluence);
      lines.position.sub(confluence);
      pivot.add(canopy, lines);
      mains.add(pivot);
      chutes.userData.deflatingMain = pivot;
    } else {
      mains.add(canopy, lines);
    }
  }
  m.parachute = chutes;
  m.parachuteBaseY = 0; // canopies already placed inside the group
  m.root.add(m.parachute);

  // Mercury's landing bag: a pleated skirt between the capsule and its heat shield, which drops
  // about 1.2 m on it after the main opens. The skirt hangs from the joint; the scene stretches
  // it to the drop as the shield falls.
  if (capsuleId === 'mercury' && k) {
    const rimR = vehLen * 0.42;
    const folds = 10;
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= folds * 2; i++) {
      prof.push(new THREE.Vector2(rimR * (i % 2 ? 0.93 : 1), -(i / (folds * 2))));
    }
    const skirt = new THREE.Mesh(
      new THREE.LatheGeometry(prof, 36),
      new THREE.MeshStandardMaterial({
        color: 0xc9c2b2,
        roughness: 0.85,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    );
    m.airbags.add(skirt);
    m.airbags.position.y = m.heatshieldBaseY;
    m.airbags.userData.dropScene = MERCURY_SHIELD_DROP_M * k;
    m.airbags.visible = false;
    m.root.add(m.airbags);
  }

  // Apollo's apex cover: the forward heat shield over the docking tunnel and the chute
  // compartment, jettisoned before the drogues (about 0.9 m high on the 3.23 m command module).
  if (capsuleId === 'apollo-cm') {
    const H = landerHeight(lander);
    const cover = new THREE.Mesh(
      new THREE.ConeGeometry(H * 0.15, H * 0.28, 28),
      new THREE.MeshStandardMaterial({ color: 0x5b5753, roughness: 0.8, metalness: 0.2 }),
    );
    cover.name = 'apex-cover';
    cover.position.y = capTop - H * 0.1 - vehLen * 0.02;
    m.root.add(cover);
  }

  lander.position.y = -vehLen * 0.02;
  const botY = new THREE.Box3().setFromObject(lander).min.y;
  // Soyuz drops its heat shield under the main (the profile's heatshield_sep): a shield disc
  // drawn to the descent module's width, for the jettison to show.
  if (capsuleId === 'soyuz' || capsuleId === 'shenzhou') {
    m.heatshield = sphereConeHeatshield(landerWidth(lander) * 0.46, p.shield, p.metal);
    m.heatshieldBaseY = botY;
    m.heatshield.position.y = botY;
    m.heatshield.rotation.x = Math.PI;
    m.root.add(m.heatshield);
  }
  // The soft-landing rockets (Voskhod, Soyuz) fire from the base, a metre above the ground.
  m.retroPlumeAnchor.position.y = botY;
  m.root.add(m.retroPlumeAnchor);
  // Where the risers meet the nose: the point a capsule that changes its hang pivots about.
  lander.userData.hangPivotY = capTop + lander.position.y;
  m.root.add(lander);
  return m;
}

/** How far Mercury's heat shield drops on its landing bag (m). */
const MERCURY_SHIELD_DROP_M = 1.2;

function landerWidth(o: THREE.Object3D): number {
  const v = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  return Math.max(v.x, v.z);
}

function landerHeight(o: THREE.Object3D): number {
  const b = new THREE.Box3().setFromObject(o);
  return b.max.y - b.min.y;
}

/**
 * A ringsail canopy `D` across (scene units), origin at the centre of its skirt: a shallow
 * crown of concentric sails with open slots between them and a vent at the apex, its gores
 * alternating orange and white.
 */
function ringsailCanopy(D: number): THREE.Group {
  const g = new THREE.Group();
  const R = D / 2;
  const height = D * 0.32; // inflated crown height above the skirt
  const gores = 24;
  const rings = 7;
  const orange = new THREE.Color(0xe0662a);
  const white = new THREE.Color(0xf1eee6);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  // The crown profile: radius r(t) and height y(t) for t from the vent (0) to the skirt (1).
  const at = (t: number): [number, number] => {
    const a = (0.12 + 0.88 * t) * (Math.PI / 2) * 0.92;
    return [(R * Math.sin(a)) / Math.sin((Math.PI / 2) * 0.92), (height * Math.cos(a)) / 1];
  };
  for (let ring = 0; ring < rings; ring++) {
    // Each sail covers most of its band; the rest is the open slot below it.
    const t0 = ring / rings;
    const t1 = t0 + (1 / rings) * 0.8;
    const pos: number[] = [];
    const col: number[] = [];
    for (let k = 0; k < gores; k++) {
      const a0 = (k / gores) * Math.PI * 2;
      const a1 = ((k + 1) / gores) * Math.PI * 2;
      const c = k % 2 === 0 ? orange : white;
      const [r0, y0] = at(t0);
      const [r1, y1] = at(t1);
      // Gores billow: the mid-gore bulges a little outward.
      const am = (a0 + a1) / 2;
      const quad = [
        [Math.cos(a0) * r0, y0, Math.sin(a0) * r0],
        [Math.cos(a1) * r0, y0, Math.sin(a1) * r0],
        [Math.cos(a1) * r1, y1, Math.sin(a1) * r1],
        [Math.cos(a0) * r1, y1, Math.sin(a0) * r1],
        [Math.cos(am) * r0 * 1.03, y0 + height * 0.01, Math.sin(am) * r0 * 1.03],
        [Math.cos(am) * r1 * 1.03, y1 + height * 0.01, Math.sin(am) * r1 * 1.03],
      ];
      for (const [a, b, e] of [
        [0, 4, 5],
        [0, 5, 3],
        [4, 1, 2],
        [4, 2, 5],
      ]) {
        for (const v of [a, b, e]) {
          pos.push(...quad[v]);
          col.push(c.r, c.g, c.b);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat));
  }
  // The skirt sits at y = 0: shift the crown down so its lowest ring is the skirt.
  g.children.forEach((c) => (c.position.y = -at(1)[1]));
  return g;
}

/** Per-body generic stack for missions without a dedicated builder. */
function genericFor(body: DescentBody): StackBuilder {
  if (body === 'moon') return buildLunarStack;
  if (body === 'venus') return buildVenusStack;
  if (body === 'earth') return buildEarthCapsuleStack;
  if (body === 'itokawa' || body === 'ryugu' || body === 'bennu' || body === 'eros')
    return buildAsteroidSamplerStack;
  if (body === 'jupiter') return buildJupiterProbeStack;
  if (body === 'titan') return buildTitanParachuteStack;
  if (body === 'comet_67p') return buildCometLanderStack;
  return (l, v) => buildMarsRetroStack(l, v, 3);
}

/**
 * Build the full EDL descent stack for a mission. `siteId` selects the terminal
 * lander model + any dedicated stack builder; `body` picks the generic fallback.
 * `vehLen` scales the whole stack (scene units).
 */
export function buildDescentModel(siteId: string, body: DescentBody, vehLen = 1): DescentModel {
  const lander = resolveLander(siteId, body);
  const build = BUILDERS[siteId] ?? genericFor(body);
  const model = build(lander, vehLen);
  return model;
}

/** Exposed for tests: site ids with a dedicated descent-stack builder. */
export const KNOWN_DESCENT_STACK_IDS = Object.keys(BUILDERS);
