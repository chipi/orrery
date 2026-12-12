/**
 * The cruise configurations of the craft whose showcase model is the landed one (W5 group C,
 * operator 2026-11-27): the JPL Mars entry stacks (cruise stage on top, backshell, heat shield),
 * ExoMars 2016 (Schiaparelli on the TGO), Chang'e 5/6 (orbiter, returner, lander, ascender),
 * Chandrayaan-3 (propulsion module under Vikram) and Luna 9's Ye-6 bus. /fly flies them between
 * the planets; no /fleet entry, so no SHOWCASE export (as msl-edl.ts).
 *
 * Metres, upright as on the launcher, base on y = 0. Sizes and their sources, and which are
 * estimates, are in docs/research/sources/2026-11-27-w5-cruise-sourced.md.
 */
import * as THREE from 'three';
import { add, box, crinkle, lathe, mat, strut, type Mat } from './kit';
import { SHOWCASE as MARS_ORBITERS } from './mars-orbiters';
import { SHOWCASE as LUNAR_EAST } from './lunar-landers-east';
import { SHOWCASE as LUNAR_WEST } from './lunar-landers-west';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const az = (a: number, r: number, y: number): THREE.Vector3 =>
  V(Math.sin(a) * r, y, Math.cos(a) * r);

interface P {
  backshell: Mat;
  shield: Mat;
  alu: Mat;
  aluDark: Mat;
  white: Mat;
  gold: Mat;
  silver: Mat;
  cell: Mat;
  dark: Mat;
  tape: Mat;
  cork: Mat;
}

// Colours are judged from photos; no source states them (the sources doc says so per craft).
function palette(): P {
  return {
    backshell: mat(0xd8d2c2, 0.15, 0.7),
    shield: mat(0x2b2723, 0.1, 0.85),
    alu: mat(0xb9bcc1, 0.7, 0.38),
    aluDark: mat(0x7e8187, 0.6, 0.5),
    white: mat(0xe9e7e0, 0.15, 0.55),
    gold: mat(0xc99a38, 0.55, 0.4, true),
    silver: mat(0xcfcdc7, 0.55, 0.4, true),
    cell: mat(0x22305e, 0.6, 0.3),
    dark: mat(0x1d1e22, 0.4, 0.65),
    tape: mat(0x8a8d93, 0.5, 0.5),
    cork: mat(0x9a7650, 0.1, 0.85),
  };
}

function cyl(
  g: THREE.Object3D,
  m: Mat,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 24,
): THREE.Mesh {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z);
  return add(g, c);
}

function ring(g: THREE.Object3D, m: Mat, R: number, tube: number, y: number): THREE.Mesh {
  const t = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 56), m);
  t.rotation.x = Math.PI / 2;
  t.position.y = y;
  return add(g, t);
}

/** A flat annular sector of solar cells at height y, facing up. */
function cellSector(
  g: THREE.Object3D,
  m: Mat,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  y: number,
): THREE.Mesh {
  const geo = new THREE.RingGeometry(r0, r1, 10, 1, a0, a1 - a0);
  const s = new THREE.Mesh(geo, m);
  s.rotation.x = -Math.PI / 2;
  s.position.y = y;
  return add(g, s);
}

/** A 70° sphere-cone heat shield, nose down at y = 0, radius R at its shoulder. */
function heatShield(g: THREE.Object3D, P: P, R: number, m = P.shield): number {
  const h = R * 0.32;
  lathe(
    g,
    m,
    [
      [0, 0],
      [R * 0.2, R * 0.015],
      [R * 0.42, R * 0.07],
      [R * 0.97, h * 0.95],
      [R, h],
    ],
    48,
  );
  return h;
}

/** Thermal-blanket band: a crinkled open cylinder. */
function blanketBand(g: THREE.Object3D, m: Mat, r: number, h: number, y: number, seg = 24): void {
  const geo = crinkle(new THREE.CylinderGeometry(r, r, h, seg, 3, true), r * 0.006);
  const c = new THREE.Mesh(geo, m);
  c.position.y = y;
  g.add(c);
}

function thrusterCluster(g: THREE.Object3D, P: P, at: THREE.Vector3, out: THREE.Vector3): void {
  const side = new THREE.Vector3(-out.z, 0, out.x).normalize();
  box(g, P.aluDark, 0.16, 0.12, 0.16, at.x, at.y, at.z);
  for (const s of [-1, 1]) {
    const p = at.clone().addScaledVector(side, s * 0.06);
    cyl(g, P.dark, 0.012, 0.035, 0.09, p.x, at.y - 0.1, p.z, 10);
  }
}

// ─── MSL / Mars 2020: the doughnut cruise stage on a 4.5 m aeroshell ──────────────────────

/**
 * Curiosity and Perseverance (Mars 2020 is "almost identical", its press kit p.37). Sourced:
 * the 4.5 m aeroshell and 3.0 m stack, the doughnut stage "about five times wider than it is
 * tall" whose hole sits over the parachute cone, six array panels on its upper face, ten
 * radiators round the rim, two clusters of four thrusters, two 0.48 m propellant spheres.
 * Estimates: the 4.0 m stage width, the backshell's two cone angles.
 */
export function buildMslCruise(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const R = 2.25;
  const hs = heatShield(g, P, R);
  // biconic backshell up to the parachute cone
  lathe(
    g,
    P.backshell,
    [
      [R, hs],
      [R - 0.04, hs + 0.06],
      [1.5, hs + 0.95],
      [1.05, hs + 1.35],
      [0.82, hs + 1.42],
    ],
    48,
  );
  ring(g, P.tape, R - 0.02, 0.025, hs + 0.04);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    strut(g, P.tape, az(a, R - 0.06, hs + 0.08), az(a, 1.52, hs + 0.93), 0.008, 4);
  }
  cyl(g, P.white, 0.72, 0.82, 0.3, 0, hs + 1.57, 0, 36);
  // the ring: inner wall round the parachute cone, outer wall with its ten radiators
  const y0 = 2.12;
  const y1 = 2.8;
  lathe(
    g,
    P.silver,
    [
      [0.92, y1],
      [0.92, y0],
      [2.0, y0],
      [2.0, y1],
    ],
    60,
  );
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + 0.1;
    const fin = box(
      g,
      P.white,
      0.55,
      0.62,
      0.03,
      Math.sin(a) * 2.03,
      (y0 + y1) / 2,
      Math.cos(a) * 2.03,
    );
    fin.rotation.y = a;
  }
  // upper face: six array panels with a gap between each
  cellSector(g, P.aluDark, 0.92, 2.0, 0, TAU, y1 + 0.001);
  for (let k = 0; k < 6; k++) {
    const a0 = (k / 6) * TAU + 0.03;
    cellSector(g, P.cell, 1.0, 1.95, a0, a0 + TAU / 6 - 0.06, y1 + 0.006);
  }
  // propellant spheres and thruster clusters under the ring
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), P.alu);
    t.position.set(s * 1.45, y0 - 0.12, 0.3 * s);
    g.add(t);
    thrusterCluster(g, P, V(0, y0 - 0.05, s * 1.85), V(0, 0, s));
  }
  // medium- and low-gain horns on the stage
  cyl(g, P.white, 0.2, 0.08, 0.2, 1.4, y1 + 0.1, 0.6, 18);
  cyl(g, P.alu, 0.04, 0.06, 0.16, -1.3, y1 + 0.08, -0.7, 10);
  return g;
}

// ─── MER / Pathfinder / Phoenix / InSight: the 2.65 m class ────────────────────────────────

/** Backshell of the 2.65 m aeroshells: one cone to the parachute can. */
function smallBackshell(g: THREE.Object3D, P: P, R: number, y0: number, top: number): void {
  lathe(
    g,
    P.backshell,
    [
      [R, y0],
      [R - 0.03, y0 + 0.05],
      [0.62, top - 0.08],
      [0.55, top],
    ],
    44,
  );
  ring(g, P.tape, R - 0.015, 0.018, y0 + 0.03);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    strut(g, P.tape, az(a, R - 0.04, y0 + 0.06), az(a, 0.64, top - 0.1), 0.006, 4);
  }
}

/** The disc stage of MER and Pathfinder: cells on the upper face round a central hub. */
function discStage(g: THREE.Object3D, P: P, R: number, y0: number, stackTop: number): void {
  const top = stackTop - 0.18;
  const deck = top - 0.08;
  lathe(
    g,
    P.silver,
    [
      [0.5, y0],
      [R, deck - 0.12],
      [R, deck],
      [0.5, deck],
    ],
    48,
  );
  cellSector(g, P.aluDark, 0.5, R, 0, TAU, deck + 0.001);
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * TAU + 0.02;
    cellSector(g, P.cell, 0.55, R - 0.04, a0, a0 + TAU / 8 - 0.04, deck + 0.005);
  }
  blanketBand(g, P.gold, 0.5, top - y0, (top + y0) / 2, 16);
  // medium-gain horn and the star scanner on the hub
  cyl(g, P.white, 0.14, 0.06, 0.18, 0.2, top + 0.09, 0, 16);
  box(g, P.dark, 0.12, 0.1, 0.12, -0.25, top + 0.05, 0.1);
  for (const s of [-1, 1]) thrusterCluster(g, P, V(s * (R - 0.15), deck - 0.16, 0), V(s, 0, 0));
}

/** Spirit and Opportunity: "2.65 meters diameter, 1.6 meters tall" (MER press kit). */
export function buildMerCruise(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const R = 1.325;
  const hs = heatShield(g, P, R);
  smallBackshell(g, P, R, hs, 1.0);
  discStage(g, P, R, 1.0, 1.6);
  return g;
}

/** Mars Pathfinder: the 2.65 m, 70° aeroshell is sourced; the stage and stack height (1.5 m)
 *  are MER's, its successor, an estimate. */
export function buildPathfinderCruise(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const R = 1.325;
  const hs = heatShield(g, P, R);
  smallBackshell(g, P, R, hs, 0.94);
  discStage(g, P, R, 0.94, 1.5);
  return g;
}

/** The winged stage of Phoenix and InSight: a short 0.95 m cylinder, two fixed wings. */
function wingedStage(g: THREE.Object3D, P: P, y0: number, stackTop: number, span: number): void {
  const top = stackTop - 0.16;
  const r = 0.475;
  blanketBand(g, P.silver, r, top - y0, (top + y0) / 2, 20);
  cyl(g, P.aluDark, r, r, 0.02, 0, top, 0, 24);
  const wl = span / 2 - r - 0.08;
  const ym = (top + y0) / 2;
  for (const s of [-1, 1]) {
    strut(g, P.alu, V(s * r, ym, 0), V(s * (r + 0.08), ym, 0), 0.03, 8);
    // decagonal-cornered panel, cells on the side facing up the stack (the Sun)
    const shape = new THREE.Shape();
    const w = 0.42;
    shape.moveTo(0, -w);
    shape.lineTo(wl - 0.15, -w);
    shape.lineTo(wl, -w + 0.15);
    shape.lineTo(wl, w - 0.15);
    shape.lineTo(wl - 0.15, w);
    shape.lineTo(0, w);
    const back = new THREE.Mesh(new THREE.ShapeGeometry(shape), P.aluDark);
    const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), P.cell);
    for (const [m, dy] of [
      [back, -0.006],
      [face, 0.006],
    ] as const) {
      m.rotation.x = -Math.PI / 2;
      if (s < 0) m.rotation.z = Math.PI;
      m.position.set(s * (r + 0.08), ym + dy, 0);
      g.add(m);
    }
  }
  cyl(g, P.white, 0.12, 0.05, 0.16, 0.15, top + 0.08, 0.15, 14);
  for (const s of [-1, 1]) thrusterCluster(g, P, V(0, y0 + 0.08, s * (r + 0.06)), V(0, 0, s));
}

/** Phoenix: "Diameter 2.64 meters, height 1.74 meters; span of cruise solar arrays 3.6 meters"
 *  (press kit Quick Facts). The 0.95 m core is InSight's (same lineage), an estimate. */
export function buildPhoenixCruise(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const R = 1.32;
  const hs = heatShield(g, P, R);
  smallBackshell(g, P, R, hs, 1.3);
  wingedStage(g, P, 1.22, 1.74, 3.6);
  return g;
}

/** InSight: the 2.64 m aeroshell 1.6 m tall, a third heat shield and two thirds backshell; the
 *  0.95 m cruise core with two wings spanning 3.4 m (press kit pp.33-34). Core height: estimate. */
export function buildInSightCruise(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const R = 1.32;
  heatShield(g, P, R);
  const hs = 0.53;
  cyl(g, P.shield, R, R, hs - R * 0.32, 0, (hs + R * 0.32) / 2, 0, 48);
  smallBackshell(g, P, R, hs, 1.6);
  wingedStage(g, P, 1.55, 1.95, 3.4);
  return g;
}

// ─── ExoMars 2016: Schiaparelli on top of the TGO ─────────────────────────────────────────

/**
 * ESA: Schiaparelli "installed at the top of the TGO", held by the Main Separation Assembly at
 * three brackets in its back cover, so the heat shield faces away. EDM 2.4 m across the heat
 * shield (ESA summary), 1.8 m tall (Wikipedia only); the cone shapes are estimates.
 */
export function buildExoMars2016(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const tgo = MARS_ORBITERS['exomars-tgo'].build();
  g.add(tgo);
  const top = new THREE.Box3().setFromObject(tgo).max.y;
  const R = 1.2;
  const backTop = top + 1.32;
  lathe(
    g,
    P.cork,
    [
      [0.55, top + 0.04],
      [0.6, top + 0.12],
      [R - 0.03, backTop - 0.05],
      [R, backTop],
    ],
    44,
  );
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.3;
    box(g, P.aluDark, 0.14, 0.1, 0.14, Math.sin(a) * 0.62, top + 0.07, Math.cos(a) * 0.62);
  }
  const shield = new THREE.Group();
  heatShield(shield, P, R, P.cork);
  shield.rotation.x = Math.PI;
  shield.position.y = backTop + R * 0.32;
  g.add(shield);
  ring(g, P.tape, R, 0.02, backTop);
  return g;
}

// ─── Chang'e 5 / 6: orbiter, returner, lander, ascender ───────────────────────────────────

/**
 * Bottom to top as launched: the orbiter, the returner above it, the lander, the ascender on
 * the lander (Aviation Week; Wikipedia: "The Ascender is on the top of the Lander"). The lander
 * and ascender are the showcase model; the orbiter's size, wings and the returner's truss are
 * estimates (no published geometry found).
 */
export function buildChange5Stack(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const R = 1.55;
  const oh = 1.6;
  const oct = new THREE.CylinderGeometry(R, R, oh, 8, 3, true);
  const body = new THREE.Mesh(crinkle(oct, 0.008), P.gold);
  body.position.y = 0.3 + oh / 2;
  g.add(body);
  cyl(g, P.aluDark, R, R, 0.03, 0, 0.3 + oh, 0, 8);
  cyl(g, P.aluDark, R, R, 0.03, 0, 0.3, 0, 8);
  cyl(g, P.aluDark, 0.16, 0.36, 0.32, 0, 0.16, 0, 20);
  for (const s of [-1, 1]) {
    strut(g, P.alu, V(s * R, 0.3 + oh * 0.6, 0), V(s * (R + 0.35), 0.3 + oh * 0.6, 0), 0.04, 8);
    for (let k = 0; k < 2; k++) {
      const x = s * (R + 0.35 + 0.95 + k * 1.9);
      box(g, P.cell, 1.85, 0.03, 1.6, x, 0.3 + oh * 0.6, 0).rotation.x = 0;
      box(g, P.aluDark, 1.85, 0.02, 1.6, x, 0.3 + oh * 0.6 - 0.025, 0);
    }
  }
  // the returner: a small capsule standing on the orbiter, inside the lander's support truss
  const y0 = 0.3 + oh;
  lathe(
    g,
    P.cork,
    [
      [0, y0],
      [0.62, y0 + 0.02],
      [0.6, y0 + 0.2],
      [0.32, y0 + 0.95],
      [0, y0 + 1.0],
    ],
    36,
  );
  const lander = LUNAR_EAST['change-5'].build();
  const lb = new THREE.Box3().setFromObject(lander);
  const ly = y0 + 1.1 - lb.min.y;
  lander.position.y = ly;
  g.add(lander);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    strut(g, P.alu, az(a, R * 0.85, y0), az(a + TAU / 16, 1.0, y0 + 1.1), 0.03, 6);
  }
  return g;
}

// ─── Chandrayaan-3: Vikram on the propulsion module ───────────────────────────────────────

/**
 * Wikipedia: the propulsion module is "box-like ... with a large solar panel mounted on one side
 * and a cylindrical mounting structure for the lander (the Intermodular Adapter Cone) on top".
 * Vikram is the showcase model (2.0 × 2.0 × 1.17 m, ISRO). The module's 2.0 × 1.5 × 2.0 m box,
 * the panel and cone sizes are estimates.
 */
export function buildChandrayaan3Stack(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  const w = 2.0;
  const h = 1.5;
  const y0 = 0.25;
  const pm = new THREE.Mesh(crinkle(new THREE.BoxGeometry(w, h, w, 6, 4, 6), 0.008), P.gold);
  pm.position.y = y0 + h / 2;
  g.add(pm);
  cyl(g, P.aluDark, 0.12, 0.3, 0.25, 0, 0.125, 0, 18);
  // one large panel on the +x side, folded out on its yoke
  strut(g, P.alu, V(w / 2, y0 + h / 2, 0), V(w / 2 + 0.4, y0 + h / 2, 0), 0.04, 8);
  box(g, P.cell, 2.4, 0.03, 1.9, w / 2 + 0.4 + 1.2, y0 + h / 2, 0);
  box(g, P.aluDark, 2.4, 0.02, 1.9, w / 2 + 0.4 + 1.2, y0 + h / 2 - 0.025, 0);
  // the Intermodular Adapter Cone
  const top = y0 + h;
  cyl(g, P.silver, 0.55, 0.75, 0.45, 0, top + 0.225, 0, 32);
  const vikram = LUNAR_WEST['vikram-cy3'].build();
  const vb = new THREE.Box3().setFromObject(vikram);
  vikram.position.y = top + 0.45 - vb.min.y - 0.25;
  g.add(vikram);
  return g;
}

// ─── Luna 9: the Ye-6 bus ─────────────────────────────────────────────────────────────────

/**
 * Russianspaceweb: the 58 cm landing capsule on top, a 1 m cylindrical compartment, the KTDU-5A
 * at the bottom, two avionics containers on the sides (dropped before the braking burn).
 * 2.7 m long (Wikipedia). The tank sizes and the containers' shapes are estimates.
 */
export function buildLuna9Cruise(): THREE.Group {
  const P = palette();
  const g = new THREE.Group();
  // engine and its four verniers
  cyl(g, P.dark, 0.1, 0.22, 0.35, 0, 0.175, 0, 20);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    cyl(g, P.dark, 0.025, 0.05, 0.12, Math.sin(a) * 0.4, 0.42, Math.cos(a) * 0.4, 10);
  }
  // spherical fuel tank inside the toroidal oxidiser tank
  const sph = new THREE.Mesh(new THREE.SphereGeometry(0.45, 28, 18), P.alu);
  sph.position.y = 0.8;
  g.add(sph);
  ring(g, P.alu, 0.48, 0.17, 0.62);
  // control compartment
  cyl(g, P.silver, 0.5, 0.5, 0.75, 0, 1.6, 0, 28);
  ring(g, P.aluDark, 0.5, 0.02, 1.25);
  ring(g, P.aluDark, 0.5, 0.02, 1.97);
  // the two side containers
  for (const s of [-1, 1]) {
    cyl(g, P.silver, 0.22, 0.22, 0.85, s * 0.78, 1.35, 0, 18);
    cyl(g, P.aluDark, 0.22, 0.12, 0.1, s * 0.78, 0.88, 0, 18);
    strut(g, P.aluDark, V(s * 0.5, 1.6, 0), V(s * 0.58, 1.6, 0), 0.03, 6);
  }
  // nitrogen jets and the small radio antennas
  for (const s of [-1, 1]) cyl(g, P.dark, 0.012, 0.03, 0.08, 0, 1.95, s * 0.52, 8);
  strut(g, P.alu, V(0.3, 1.98, 0.3), V(0.55, 2.4, 0.55), 0.008, 4);
  strut(g, P.alu, V(-0.3, 1.98, -0.3), V(-0.55, 2.4, -0.55), 0.008, 4);
  // the landing capsule on its cradle
  cyl(g, P.aluDark, 0.22, 0.32, 0.18, 0, 2.06, 0, 20);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 16), P.gold);
  cap.position.y = 2.41;
  g.add(cap);
  return g;
}
