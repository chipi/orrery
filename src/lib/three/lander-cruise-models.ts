import * as THREE from 'three';
import { heroGold, heroSolar, heroDark, heroWhite, heroMetal } from './hero-materials';
import { buildStarshipShip } from './starship-ship';

/** The detailed ship, lit like a showcase craft (a neutral rim, not the stand-ins' warm one). */
function starshipShip(): THREE.Group {
  const g = buildStarshipShip();
  g.userData.detailed = true;
  return g;
}

/**
 * The older cruise stand-ins still in use: the line-up's Orion, the small-body craft the
 * asteroid descents draw, and Starship's cruise ship. Every other mission's /fly cruise craft is
 * its showcase model or stack (fly-craft.ts, showcase/cruise-stacks.ts; W5 2026-11-27).
 *
 * Style matches `interplanetary-spacecraft-models.ts`: PBR MeshStandardMaterial
 * driven by the scene's IBL environment (installHeroEnvironment). Every builder
 * returns a THREE.Group roughly 1.5–2 units long (the /fly scene scales it).
 */

function dispose(group: THREE.Group): void {
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      const mm = m.material as THREE.Material | THREE.Material[];
      if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
      else mm.dispose();
    }
  });
}

// ── Reusable cruise-craft parts ───────────────────────────────────────────

/** Boxy equipment bus. */
function bus(w: number, h: number, d: number, color = 0xd9b45a): THREE.Mesh {
  // color arg maps: GOLD_FOIL → heroGold, BUS_GREY → heroWhite(grey), WHITE_MLI → heroWhite
  let mat: THREE.MeshStandardMaterial;
  if (color === 0xd9b863 || color === 0xd9b45a) {
    mat = heroGold();
  } else if (color === 0xb8b8b8) {
    mat = heroWhite(0xb8b8b8);
  } else {
    mat = heroWhite(color);
  }
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

/** A flat solar-array wing at ±x offset. */
function solarWing(w: number, h: number, x: number): THREE.Mesh {
  const wing = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02 * w, h), heroSolar());
  wing.position.x = x;
  return wing;
}

/** High-gain dish on a short boom facing +z. */
function dish(radius: number): THREE.Mesh {
  // Partial SphereGeometry is open at the base — DoubleSide prevents see-through.
  const mat = heroWhite(0xeef0f2);
  mat.side = THREE.DoubleSide;
  const d = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2.3),
    mat,
  );
  d.rotation.x = -Math.PI / 2;
  return d;
}

/** Thin antenna / boom rod. */
function boom(len: number, r = len * 0.02): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), heroMetal(0x9aa0a8));
}

// ── Orion ─────────────────────────────────────────────────────────────────

/**
 * Orion/ESM cruise: blunt capsule + ESM cylinder with 4 solar array wings
 * in a cross pattern + main engine bell.
 */
function buildOrionCruise(): THREE.Group {
  const g = new THREE.Group();

  // Crew module — blunt cone
  // Heat shield (the cone's base) on the ESM, apex forward.
  const cm = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.4, 20), heroWhite(0xf0f0ea));
  cm.position.y = 0.92;

  // European Service Module — cylinder
  const esm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.82, 20), heroWhite(0xb8b8b8));
  esm.position.y = 0.22;

  // Engine bell
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.28, 16), heroDark());
  bell.position.y = -0.28;

  // Four solar array wings in cross — pairs on X and Z
  g.add(solarWing(0.82, 0.36, -0.72));
  g.add(solarWing(0.82, 0.36, 0.72));
  const wZ1 = solarWing(0.82, 0.36, 0);
  wZ1.rotation.y = Math.PI / 2;
  wZ1.position.z = -0.72;
  const wZ2 = solarWing(0.82, 0.36, 0);
  wZ2.rotation.y = Math.PI / 2;
  wZ2.position.z = 0.72;
  g.add(wZ1, wZ2);

  g.add(cm, esm, bell);
  return g;
}

// ── Small-body sample / rendezvous craft ──────────────────────────────────

function buildHayabusa1Cruise(): THREE.Group {
  // Boxy bus, two solar wings, a downward sampler horn, ion-engine cluster.
  const g = new THREE.Group();
  const body = bus(0.7, 0.5, 0.7, 0xd9b863);
  g.add(body, solarWing(1.6, 0.6, -1.0), solarWing(1.6, 0.6, 1.0));
  // Open-ended frustum (sampler horn) → DoubleSide to avoid see-through.
  const hornMat = heroWhite(0xb8b8b8);
  hornMat.side = THREE.DoubleSide;
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.5, 16, 1, true), hornMat);
  horn.position.y = -0.5;
  const hgd = dish(0.28);
  hgd.position.set(0, 0.28, 0.4);
  // Ion thruster nozzles at the aft face.
  for (const x of [-0.15, 0.15]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 12), heroDark());
    t.position.set(x, 0, -0.42);
    t.rotation.x = Math.PI / 2;
    g.add(t);
  }
  g.add(horn, hgd);
  return g;
}

function buildOsirisRexCruise(): THREE.Group {
  // Boxy bus, two angled solar wings in a V, the TAGSAM sampler arm extended.
  const g = new THREE.Group();
  const body = bus(0.65, 0.8, 0.65, 0xf0f0ea);
  g.add(body);
  const wl = solarWing(1.3, 0.55, -0.95);
  wl.rotation.z = 0.35;
  const wr = solarWing(1.3, 0.55, 0.95);
  wr.rotation.z = -0.35;
  g.add(wl, wr);
  // TAGSAM arm — a boom reaching down-forward with a sampler head.
  const arm = boom(0.7);
  arm.position.set(0, -0.55, 0.2);
  arm.rotation.x = 0.5;
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16),
    heroWhite(0xb8b8b8),
  );
  head.position.set(0, -0.85, 0.4);
  const hgd = dish(0.24);
  hgd.position.set(0, 0.45, 0.35);
  g.add(arm, head, hgd);
  return g;
}

function buildNearShoemakerCruise(): THREE.Group {
  // NEAR Shoemaker, in metres: octagonal prism bus (1.7 m across flats, 1.7 m tall), a fixed
  // 1.5 m high-gain dish on top, four 1.8 x 1.2 m panels flat in a "windmill" cross round the
  // top of the bus, instruments and the 450 N thruster on the bottom deck.
  const g = new THREE.Group();
  const H = 1.7;
  const R = 0.85 / Math.cos(Math.PI / 8);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 8), heroGold());
  body.rotation.y = Math.PI / 8; // a flat faces each panel arm
  body.position.y = H / 2;
  g.add(body);
  const panelMat = heroSolar();
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 1.2), panelMat);
    panel.position.set(0.85 + 0.9, 0, 0.3); // offset off the arm axis: the windmill
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.06), heroMetal(0x9aa0a8));
    strut.position.set(1.0, 0, 0);
    arm.add(panel, strut);
    arm.rotation.y = (i * Math.PI) / 2;
    arm.position.y = H * 0.9;
    g.add(arm);
  }
  const standTop = H + 0.3;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.14, 0.3, 12),
    heroMetal(0x9aa0a8),
  );
  stand.position.y = H + 0.15;
  const dishMat = heroWhite(0xe4e6e8);
  dishMat.side = THREE.DoubleSide;
  const sr = 1.6; // sphere radius of the concave cap; rim radius 0.75 m
  const hgd = new THREE.Mesh(
    new THREE.SphereGeometry(sr, 28, 8, 0, Math.PI * 2, 0, Math.asin(0.75 / sr)),
    dishMat,
  );
  hgd.rotation.x = Math.PI; // vertex down, concave face up
  hgd.position.y = standTop + sr;
  g.add(stand, hgd);
  const instr = heroDark();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.3), instr);
    box.position.set(Math.cos(a) * 0.55, -0.1, Math.sin(a) * 0.55);
    box.rotation.y = -a;
    g.add(box);
  }
  const nozMat = heroDark();
  nozMat.side = THREE.DoubleSide;
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 16, 1, true), nozMat);
  nozzle.rotation.x = Math.PI;
  nozzle.position.y = -0.15;
  g.add(nozzle);
  return g;
}

// ── Dispatch ──────────────────────────────────────────────────────────────

const BUILDERS: Record<string, () => THREE.Group> = {
  // The /fleet line-up's Orion (lineup-catalog.ts); /fly flies the showcase Orion.
  artemis4: buildOrionCruise,
  // The asteroid descents draw these at the sampler bus's size (descent-models.ts).
  hayabusa1: buildHayabusa1Cruise,
  'osiris-rex': buildOsirisRexCruise,
  'near-shoemaker': buildNearShoemakerCruise,
  // Starship is its own transit vehicle: the ship the coast, the Earth return and the Mars
  // landings fly (starship-ship.ts; W5).
  'starship-demo': starshipShip,
  'starship-mars-crew': starshipShip,
};

/**
 * The cruise-configuration model for a lander mission (its transit stack), or
 * null when the mission has no dedicated cruise builder (keeps the sprite).
 */
export function buildLanderCruiseCraft(missionId: string): THREE.Group | null {
  const fn = BUILDERS[missionId];
  if (!fn) return null;
  const g = fn();
  g.userData.dispose = () => dispose(g);
  return g;
}

/** Public for testing / colophon enumeration. */
export const CRUISE_MISSION_IDS = Object.keys(BUILDERS);
