/**
 * Models of five ESA craft that /fly drew with the generic payload (operator 2026-12-03:
 * every spacecraft has a real model). Metres, base on y = 0, front toward +z. Satellites stand with
 * the zenith up (the Earth-facing side down); LISA Pathfinder stands as it launched, the science
 * module on its propulsion module; IXV lies on its belly, nose toward +z.
 *
 * What makes each read as itself: LISA Pathfinder's octagonal science module with its solar deck on
 * the propulsion module's drum and engine bell; IXV's blunt lifting body, dark windward ceramic and
 * two aft body flaps; Aeolus's 1.5 m telescope looking 35 deg off nadir; Sentinel-1C's 12.3 m
 * five-panel SAR antenna beside the two three-panel wings; Biomass's 12 m gold mesh reflector on
 * its lattice boom over the bus and the feed.
 *
 * Dimensions and their sources (or "estimated"): docs/research/sources/2026-12-03-esa-craft-models-sourced.md.
 */
import * as THREE from 'three';
import type { ShowcaseModel, ShowcaseRef } from './types';
import { add, box, foilSheet, mat, strut, type Mat } from './kit';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function mats(): Record<string, Mat> {
  return {
    foil: mat(0xd2d5da, 0.55, 0.3, true),
    gold: mat(0xd6a53c, 0.55, 0.36, true),
    kapton: mat(0xc98d34, 0.5, 0.4, true),
    alu: mat(0x9aa0a8, 0.55, 0.42),
    aluDk: mat(0x5d6168, 0.55, 0.45),
    dark: mat(0x23262b, 0.4, 0.65),
    black: mat(0x101114, 0.3, 0.7, true),
    white: mat(0xe9e7e1, 0.2, 0.5),
    solar: mat(0x1f3568, 0.5, 0.3),
    cell: mat(0x93a2c4, 0.5, 0.4),
    back: mat(0xb9bcc2, 0.55, 0.45),
    ceramic: mat(0x26272b, 0.15, 0.85),
    ceramicTop: mat(0x8c9096, 0.15, 0.8),
    flap: mat(0x1b1c1f, 0.2, 0.8),
    meshGold: Object.assign(mat(0xc9ad5c, 0.5, 0.45), {
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
    radar: mat(0xcfd2d6, 0.35, 0.5),
    slot: mat(0x3a3d44, 0.3, 0.6),
    glass: mat(0x08090b, 0.3, 0.8),
  };
}

/** A cylinder or frustum on the y axis from y0 (radius r0) to y1 (radius r1). */
function cyl(
  g: THREE.Object3D,
  m: Mat,
  r0: number,
  r1: number,
  y0: number,
  y1: number,
  x = 0,
  z = 0,
  seg = 36,
  open = false,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, open), m);
  mesh.position.set(x, (y0 + y1) / 2, z);
  return add(g, mesh);
}

/** An octagonal prism on the y axis, a flat face toward +z, `r` the corner radius. */
function octagon(g: THREE.Object3D, m: Mat | Mat[], r: number, y0: number, y1: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, y1 - y0, 8, 1);
  geo.rotateY(Math.PI / 8);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.y = (y0 + y1) / 2;
  return add(g, mesh);
}

/** A solar panel w × h × 0.05, cells facing +z, with its cell lines. */
function cellPanel(M: Record<string, Mat>, w: number, h: number, nx: number, ny: number) {
  const p = new THREE.Group();
  const t = 0.05;
  p.add(
    new THREE.Mesh(new THREE.BoxGeometry(w, h, t), [M.alu, M.alu, M.alu, M.alu, M.solar, M.back]),
  );
  for (let i = 1; i < nx; i++)
    box(p, M.cell, 0.01, h - 0.05, 0.004, -w / 2 + (i * w) / nx, 0, t / 2 + 0.002);
  for (let j = 1; j < ny; j++)
    box(p, M.cell, w - 0.05, 0.01, 0.004, 0, -h / 2 + (j * h) / ny, t / 2 + 0.002);
  return p;
}

function solarWing(g: THREE.Object3D): THREE.Group {
  const w = new THREE.Group();
  w.userData.solarArray = true;
  g.add(w);
  return w;
}

/** Scale to `heightM` and stand on y = 0, centred in x and z. */
function finish(g: THREE.Group, heightM: number): THREE.Group {
  const b = new THREE.Box3().setFromObject(g);
  const k = heightM / (b.max.y - b.min.y);
  g.scale.setScalar(k);
  g.position.set(-((b.min.x + b.max.x) / 2) * k, -b.min.y * k, -((b.min.z + b.max.z) / 2) * k);
  const out = new THREE.Group();
  out.add(g);
  return out;
}

// ---------------------------------------------------------------------------------------------
// LISA Pathfinder
// ---------------------------------------------------------------------------------------------

export const LISA_PATHFINDER_H = 2.9;

const LPF_R = 1.15; // octagon corner radius: 2.1 m across the flats
const LPF_PM_Y0 = 0.3;
const LPF_PM_Y1 = 1.7;
const LPF_SM_Y1 = 2.7;

/** Foil sheets on the eight facets of an octagon of corner radius `r`, between y0 and y1. */
function facetFoil(g: THREE.Object3D, m: Mat, r: number, y0: number, y1: number): void {
  const apothem = r * Math.cos(Math.PI / 8);
  const w = 2 * r * Math.sin(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const f = foilSheet(m, w * 0.97, y1 - y0 - 0.06, 0.03);
    f.position.set(Math.sin(a) * (apothem + 0.012), (y0 + y1) / 2, Math.cos(a) * (apothem + 0.012));
    f.rotation.y = a;
    add(g, f);
  }
}

/**
 * LISA Pathfinder as it flew to L1: the octagonal science module (2.1 m across the flats, 1 m
 * tall) in silver foil with the solar array filling its top deck, stacked on the gold-wrapped
 * propulsion module with the main engine bell underneath.
 */
export function buildLisaPathfinder(): THREE.Group {
  const M = mats();
  const g = new THREE.Group();
  // Propulsion module: dark octagonal drum in gold foil, a ring at each end, the engine bell below.
  octagon(g, M.dark, LPF_R, LPF_PM_Y0, LPF_PM_Y1);
  facetFoil(g, M.gold, LPF_R, LPF_PM_Y0, LPF_PM_Y1);
  octagon(g, M.aluDk, LPF_R + 0.02, LPF_PM_Y0, LPF_PM_Y0 + 0.05);
  octagon(g, M.alu, LPF_R + 0.02, LPF_PM_Y1 - 0.05, LPF_PM_Y1);
  cyl(g, M.aluDk, 0.2, 0.2, 0.2, LPF_PM_Y0 + 0.02, 0, 0, 24);
  cyl(g, M.black, 0.34, 0.2, 0, 0.22, 0, 0, 28, true);
  for (let k = 0; k < 4; k++) {
    // thruster pod at the corner below the separation ring
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const pod = box(g, M.black, 0.16, 0.22, 0.16, 0, LPF_PM_Y1 - 0.28, 0);
    pod.position.set(Math.sin(a) * (LPF_R + 0.06), LPF_PM_Y1 - 0.28, Math.cos(a) * (LPF_R + 0.06));
    pod.rotation.y = a;
  }
  // Science module: silver foil on every facet, white radiator patches on four.
  octagon(g, M.dark, LPF_R - 0.01, LPF_PM_Y1, LPF_SM_Y1 - 0.06);
  facetFoil(g, M.foil, LPF_R - 0.01, LPF_PM_Y1, LPF_SM_Y1);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 8;
    const ap = (LPF_R - 0.01) * Math.cos(Math.PI / 8) + 0.03;
    const rad = box(g, M.white, 0.6, 0.5, 0.02, 0, 2.2, 0);
    rad.position.set(Math.sin(a) * ap, 2.2, Math.cos(a) * ap);
    rad.rotation.y = a;
  }
  // The solar array on the Sun-facing top deck.
  const arr = solarWing(g);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(LPF_R, LPF_R, 0.06, 8, 1), [
    M.alu,
    M.solar,
    M.back,
  ]);
  deck.geometry.rotateY(Math.PI / 8);
  deck.position.y = LPF_SM_Y1 + 0.03;
  arr.add(deck);
  const apothem = LPF_R * Math.cos(Math.PI / 8);
  const half = (x: number): number => Math.min(apothem, apothem * Math.SQRT2 - Math.abs(x));
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.22;
    box(arr, M.cell, 0.01, 0.004, 2 * half(x) - 0.06, x, LPF_SM_Y1 + 0.062, 0);
    box(arr, M.cell, 2 * half(x) - 0.06, 0.004, 0.01, 0, LPF_SM_Y1 + 0.062, x);
  }
  // Star tracker baffles and the low-gain antenna on the deck.
  cyl(g, M.black, 0.1, 0.07, LPF_SM_Y1 + 0.06, LPF_SM_Y1 + 0.2, -0.7, 0.55, 12);
  cyl(g, M.black, 0.1, 0.07, LPF_SM_Y1 + 0.06, LPF_SM_Y1 + 0.2, 0.7, 0.55, 12);
  cyl(g, M.white, 0.06, 0.16, LPF_SM_Y1 + 0.06, LPF_SM_Y1 + 0.18, 0.0, -0.65, 16);
  return finish(g, LISA_PATHFINDER_H);
}

// ---------------------------------------------------------------------------------------------
// IXV
// ---------------------------------------------------------------------------------------------

export const IXV_H = 1.5;

const IXV_L = 4.24;
const IXV_W = 2.2;

/** Superellipse point of half-width a and half-height b at angle t, exponent p (squarish). */
function superEllipse(a: number, b: number, t: number, p: number): [number, number] {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [a * Math.sign(c) * Math.abs(c) ** p, b * Math.sign(s) * Math.abs(s) ** p];
}

/** One half (windward `lower` or leeward) of the lofted body, in the sections' own order. */
function bodyHalf(lower: boolean, m: Mat): THREE.Mesh {
  const stations = 44;
  const ring = 28;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= stations; i++) {
    const t = i / stations; // 0 nose, 1 tail
    const z = IXV_L / 2 - t * IXV_L;
    // blunt rounded nose in plan, full width from about a third of the way back
    const wHalf =
      (IXV_W / 2) * Math.sqrt(Math.min(1, t / 0.32)) * (1 - 0.06 * Math.max(0, t - 0.7));
    const belly = 0.34 * (1 - t) ** 1.6 + 0.05; // the nose rides high, the belly flat aft
    const top = 0.55 + 0.95 * Math.min(1, Math.sqrt(t / 0.4)) * (1 - 0.25 * Math.max(0, t - 0.8));
    const yc = (belly + top) / 2;
    const hHalf = Math.max(0.001, (top - belly) / 2);
    for (let j = 0; j <= ring; j++) {
      const ang = (j / ring) * Math.PI * (lower ? -1 : 1);
      const [x, y] = superEllipse(wHalf, hHalf, ang, lower ? 0.35 : 0.5);
      pos.push(x, yc + y, z);
    }
  }
  for (let i = 0; i < stations; i++)
    for (let j = 0; j < ring; j++) {
      const a = i * (ring + 1) + j;
      const b = a + ring + 1;
      if (lower) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, m);
  (m as Mat).side = THREE.DoubleSide;
  return mesh;
}

/**
 * IXV: the wingless lifting body lying on its belly, nose toward +z: the dark C/SiC windward
 * shell and nose, the lighter leeward back, the flat aft face with its thrusters, and the two body
 * flaps at the tail lower corners, deflected a little.
 */
export function buildIxv(): THREE.Group {
  const M = mats();
  const g = new THREE.Group();
  add(g, bodyHalf(true, M.ceramic));
  add(g, bodyHalf(false, M.ceramicTop));
  // C/SiC nose cap, darker and a little proud of the shell.
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), M.flap);
  nose.scale.set(1.15, 0.55, 1.3);
  nose.position.set(0, 0.3, IXV_L / 2 - 0.24);
  add(g, nose);
  // Aft face: flat plate with the four thruster nozzles and the two flaps.
  box(g, M.flap, IXV_W * 0.92, 1.0, 0.04, 0, 0.62, -IXV_L / 2 + 0.02);
  for (const [x, y] of [
    [-0.55, 0.9],
    [0.55, 0.9],
    [-0.55, 0.45],
    [0.55, 0.45],
  ] as [number, number][]) {
    const n = cyl(g, M.black, 0.1, 0.05, 0, 0.14, x, -IXV_L / 2 - 0.05, 14);
    n.position.y = y;
    n.rotation.x = -Math.PI / 2;
  }
  for (const s of [-1, 1]) {
    const flap = box(g, M.flap, 0.7, 0.05, 0.6, s * 0.72, 0.12, -IXV_L / 2 - 0.22);
    flap.rotation.x = -0.28; // trailing edge down
    box(g, M.black, 0.1, 0.12, 0.12, s * 0.72, 0.18, -IXV_L / 2 + 0.05);
  }
  // Windward panel seams.
  for (let i = 0; i < 5; i++) {
    const z = -1.6 + i * 0.7;
    box(g, M.black, IXV_W * 0.8, 0.012, 0.02, 0, 0.05, z);
  }
  return finish(g, IXV_H);
}

/** The fleet entry's length (ESA: 5 m), which the line-up sizes the craft by. */
export const IXV_LENGTH = 5;

/**
 * IXV stood on its tail, nose up, as a showcase model is (the line-up lays winged craft back on the
 * runway through `pose`); /fly flies `buildIxv`, which lies on its belly.
 */
export function buildIxvUpright(): THREE.Group {
  const lying = buildIxv();
  lying.rotation.x = -Math.PI / 2;
  const g = new THREE.Group();
  g.add(lying);
  g.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(g);
  lying.position.set(0, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2);
  return g;
}

// ---------------------------------------------------------------------------------------------
// Aeolus
// ---------------------------------------------------------------------------------------------

export const AEOLUS_H = 3.6;

/** The telescope tube: dark open barrel, rim ring, spider and secondary mirror at the aperture. */
function telescope(g: THREE.Object3D, M: Record<string, Mat>, len: number, r: number): void {
  const t = new THREE.Group();
  const barrel = cyl(t, M.white, r, r, 0, len, 0, 0, 40, true);
  barrel.material = M.white;
  cyl(t, M.glass, r - 0.02, r - 0.02, 0.0, len, 0, 0, 40, true);
  (t.children[t.children.length - 1] as THREE.Mesh).material = Object.assign(
    mat(0x08090b, 0.3, 0.8),
    {
      side: THREE.BackSide,
    },
  );
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 40), M.alu);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = len;
  t.add(rim);
  // Primary mirror at the back of the tube, secondary on three spider legs.
  cyl(t, M.alu, r - 0.04, r - 0.04, 0.02, 0.06, 0, 0, 36);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + Math.PI / 6;
    strut(
      t,
      M.aluDk,
      V(Math.sin(a) * (r - 0.03), len * 0.92, Math.cos(a) * (r - 0.03)),
      V(0, len * 0.92, 0),
      0.012,
      5,
    );
  }
  cyl(t, M.black, 0.12, 0.12, len * 0.9, len * 0.94, 0, 0, 16);
  g.add(t);
}

/**
 * ADM-Aeolus: the box bus in gold foil with its radiator, the 1.5 m telescope tilted 35 deg off
 * nadir to the +x side, and the solar wings of two panels along the top, about 9 m tip to tip.
 */
export function buildAeolus(): THREE.Group {
  const M = mats();
  const g = new THREE.Group();
  const bx = 1.9;
  const by = 2.0;
  const bz = 4.3;
  const y0 = 1.9; // bus floor
  box(g, M.dark, bx - 0.12, by, bz - 0.12, 0, y0 + by / 2, 0);
  for (const s of [-1, 1]) {
    const f = foilSheet(M.gold, bz * 0.96, by * 0.96, 0.035);
    f.position.set(s * (bx / 2 + 0.01), y0 + by / 2, 0);
    f.rotation.y = s * (Math.PI / 2);
    add(g, f);
  }
  for (const s of [-1, 1]) {
    const f = foilSheet(M.kapton, bx * 0.96, by * 0.96, 0.035);
    f.position.set(0, y0 + by / 2, s * (bz / 2 + 0.01));
    f.rotation.y = s > 0 ? 0 : Math.PI;
    add(g, f);
  }
  box(g, M.black, bx + 0.04, 0.06, bz + 0.04, 0, y0, 0);
  box(g, M.white, bx + 0.02, 0.05, bz + 0.02, 0, y0 + by, 0);
  box(g, M.white, 0.02, 1.2, 1.9, -bx / 2 - 0.02, y0 + 1.0, -0.9); // radiator
  // The telescope: axis 35 deg off nadir toward +x, mounted on the lower +x edge of the bus.
  const tilt = (35 * Math.PI) / 180;
  const holder = new THREE.Group();
  holder.position.set(0.55, y0 + 0.45, 0.2);
  holder.rotation.z = Math.PI + tilt; // local +y (the aperture) toward (sin35, -cos35)
  g.add(holder);
  telescope(holder, M, 1.5, 0.82);
  strut(g, M.aluDk, V(0.2, y0 + 0.1, 0.2), V(0.55, y0 + 0.45, 0.2), 0.07, 8);
  // Solar wings on the top deck: yoke, then two panels each side (about 9 m tip to tip).
  const arr = solarWing(g);
  const top = y0 + by + 0.05;
  for (const s of [-1, 1]) {
    strut(arr, M.alu, V(s * (bx / 2), top, 0), V(s * (bx / 2 + 0.25), top, 0), 0.04, 6);
    for (let i = 0; i < 2; i++) {
      const p = cellPanel(M, 1.65, 3.2, 8, 12);
      p.rotation.x = -Math.PI / 2; // lies flat, cells up
      p.position.set(s * (bx / 2 + 0.25 + 0.83 + i * 1.7), top, 0);
      arr.add(p);
    }
  }
  // X-band patch, star trackers.
  cyl(g, M.black, 0.12, 0.08, y0 + by + 0.04, y0 + by + 0.28, 0.3, 1.5, 12);
  cyl(g, M.black, 0.12, 0.08, y0 + by + 0.04, y0 + by + 0.28, -0.3, -1.5, 12);
  return finish(g, AEOLUS_H);
}

// ---------------------------------------------------------------------------------------------
// Sentinel-1C
// ---------------------------------------------------------------------------------------------

export const SENTINEL1_H = 2.9;

/**
 * Sentinel-1C: the 3.9 × 2.6 × 2.5 m bus in black and gold foil, the 12.3 m five-panel C-band SAR
 * antenna hung on its +x side looking down and out, and the two three-panel wings along the top
 * (about 10 m tip to tip).
 */
export function buildSentinel1(): THREE.Group {
  const M = mats();
  const g = new THREE.Group();
  const bx = 2.6;
  const by = 2.5;
  const bz = 3.9;
  const y0 = 0.7;
  box(g, M.dark, bx - 0.12, by, bz - 0.12, 0, y0 + by / 2, 0);
  for (const s of [-1, 1]) {
    const f = foilSheet(M.gold, bz * 0.96, by * 0.96, 0.035);
    f.position.set(s * (bx / 2 + 0.012), y0 + by / 2, 0);
    f.rotation.y = s * (Math.PI / 2);
    add(g, f);
    const f2 = foilSheet(M.black, bx * 0.96, by * 0.96, 0.035);
    f2.position.set(0, y0 + by / 2, s * (bz / 2 + 0.012));
    f2.rotation.y = s > 0 ? 0 : Math.PI;
    add(g, f2);
  }
  box(g, M.white, bx + 0.02, 0.05, bz + 0.02, 0, y0 + by, 0);
  box(g, M.black, bx + 0.04, 0.06, bz + 0.04, 0, y0, 0);
  // The SAR antenna: five 2.46 × 0.84 m panels in line along z, tilted to look down and out.
  const ant = new THREE.Group();
  ant.position.set(bx / 2 + 0.55, y0 + 0.55, 0);
  ant.rotation.z = (-30 * Math.PI) / 180;
  g.add(ant);
  const pw = 12.3 / 5;
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * pw;
    const panel = new THREE.Group();
    // local: panel lies in the yz plane, face toward +x
    box(panel, M.radar, 0.1, 0.84, pw - 0.04, 0, 0, z);
    for (let k = 0; k < 6; k++)
      box(panel, M.slot, 0.012, 0.03, pw - 0.14, 0.056, -0.33 + k * 0.132, z);
    ant.add(panel);
  }
  // Hold-down arms from bus to antenna.
  for (const z of [-3, -1.2, 1.2, 3]) {
    strut(
      g,
      M.aluDk,
      V(bx / 2, y0 + 0.9, Math.max(-1.7, Math.min(1.7, z))),
      V(bx / 2 + 0.55, y0 + 0.55, z),
      0.04,
      6,
    );
  }
  // Two three-panel solar wings off the top deck.
  const arr = solarWing(g);
  const top = y0 + by + 0.05;
  for (const s of [-1, 1]) {
    strut(arr, M.alu, V(s * (bx / 2), top, 0), V(s * (bx / 2 + 0.2), top, 0), 0.04, 6);
    for (let i = 0; i < 3; i++) {
      const p = cellPanel(M, 1.27, 3.2, 6, 14);
      p.rotation.x = -Math.PI / 2;
      p.position.set(s * (bx / 2 + 0.2 + 0.64 + i * 1.3), top, 0);
      arr.add(p);
    }
  }
  cyl(g, M.white, 0.08, 0.2, y0 + by + 0.05, y0 + by + 0.3, -0.5, -1.2, 16);
  cyl(g, M.black, 0.1, 0.07, y0 + by + 0.05, y0 + by + 0.3, 0.6, 1.3, 12);
  return finish(g, SENTINEL1_H);
}

// ---------------------------------------------------------------------------------------------
// Biomass
// ---------------------------------------------------------------------------------------------

export const BIOMASS_H = 13.2;

const BIO_R = 6; // the reflector: 12 m across
const BIO_F = 7.9; // focal length, estimated: from the dish centre to the feed on the bus

/** The reflector's mesh surface: a paraboloid grid of radius `r`, opening toward local +z. */
function reflectorMesh(m: Mat, r: number, focal: number): THREE.Mesh {
  const rings = 14;
  const seg = 64;
  const pos: number[] = [0, 0, 0];
  const idx: number[] = [];
  for (let i = 1; i <= rings; i++) {
    const rr = (i / rings) * r;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(rr * Math.cos(a), rr * Math.sin(a), (rr * rr) / (4 * focal));
    }
  }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 1 + ((j + 1) % seg));
  for (let i = 1; i < rings; i++)
    for (let j = 0; j < seg; j++) {
      const a = 1 + (i - 1) * seg + j;
      const b = 1 + (i - 1) * seg + ((j + 1) % seg);
      idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, m);
}

/**
 * Biomass: the box bus with its feed array and one solar wing, and over it on the 7.5 m
 * three-stage lattice boom the 12 m gold mesh reflector, its hoop and cords, turned down toward
 * the feed.
 */
export function buildBiomass(): THREE.Group {
  const M = mats();
  const g = new THREE.Group();
  const bx = 2.5;
  const by = 2.5;
  const bz = 3.0;
  box(g, M.dark, bx - 0.12, by, bz - 0.12, 0, by / 2, 0);
  for (const s of [-1, 1]) {
    const f = foilSheet(M.gold, bz * 0.96, by * 0.96, 0.035);
    f.position.set(s * (bx / 2 + 0.012), by / 2, 0);
    f.rotation.y = s * (Math.PI / 2);
    add(g, f);
    const f2 = foilSheet(M.kapton, bx * 0.96, by * 0.96, 0.035);
    f2.position.set(0, by / 2, s * (bz / 2 + 0.012));
    f2.rotation.y = s > 0 ? 0 : Math.PI;
    add(g, f2);
  }
  box(g, M.black, bx + 0.04, 0.06, bz + 0.04, 0, 0.02, 0);
  box(g, M.white, bx + 0.02, 0.05, bz + 0.02, 0, by, 0);
  // The feed array on the top deck, aimed at the reflector.
  const feedAt = V(1.0, by + 0.05, 0);
  const hub = V(-2.6, by + 7.05, 0); // boom tip: 7.5 m from the root at 70 deg
  const toFeed = feedAt.clone().sub(hub).normalize();
  const feed = new THREE.Group();
  feed.position.copy(feedAt);
  feed.quaternion.setFromUnitVectors(V(0, 1, 0), toFeed.clone().negate());
  g.add(feed);
  box(feed, M.alu, 0.9, 0.12, 0.9, 0, 0.06, 0);
  for (const [x, z] of [
    [-0.25, -0.25],
    [0.25, -0.25],
    [-0.25, 0.25],
    [0.25, 0.25],
  ] as [number, number][])
    cyl(feed, M.white, 0.1, 0.18, 0.12, 0.42, x, z, 14);
  // The boom: three nested triangular lattice stages, 7.5 m from the deck to the reflector hub.
  const root = V(0, by + 0.05, 0);
  const dir = hub.clone().sub(root).normalize();
  const side = V(0, 0, 1);
  const up = dir.clone().cross(side).normalize();
  const stages = [
    { t0: 0, t1: 2.5, r: 0.16 },
    { t0: 2.5, t1: 5.0, r: 0.12 },
    { t0: 5.0, t1: 7.5, r: 0.09 },
  ];
  for (const st of stages) {
    const corners = [0, 1, 2].map((k) => {
      const a = (k * Math.PI * 2) / 3;
      return side
        .clone()
        .multiplyScalar(Math.cos(a) * st.r)
        .add(up.clone().multiplyScalar(Math.sin(a) * st.r));
    });
    for (const c of corners)
      strut(
        g,
        M.alu,
        root.clone().addScaledVector(dir, st.t0).add(c),
        root.clone().addScaledVector(dir, st.t1).add(c),
        0.018,
        5,
      );
    for (let b = 0; b <= 5; b++) {
      const at = root.clone().addScaledVector(dir, st.t0 + ((st.t1 - st.t0) * b) / 5);
      for (let k = 0; k < 3; k++)
        strut(
          g,
          M.aluDk,
          at.clone().add(corners[k]),
          at.clone().add(corners[(k + 1) % 3]),
          0.01,
          4,
        );
    }
  }
  // The reflector, centred on the hub, its opening toward the feed.
  const refl = new THREE.Group();
  refl.position.copy(hub);
  refl.quaternion.setFromUnitVectors(V(0, 0, 1), toFeed);
  g.add(refl);
  refl.add(reflectorMesh(M.meshGold, BIO_R, BIO_F));
  const depth = (BIO_R * BIO_R) / (4 * BIO_F);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(BIO_R, 0.06, 8, 72), M.alu);
  hoop.position.z = depth;
  refl.add(hoop);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI * 2) / 12;
    strut(refl, M.aluDk, V(0, 0, 0), V(Math.cos(a) * BIO_R, Math.sin(a) * BIO_R, depth), 0.012, 4);
  }
  cyl(refl, M.alu, 0.3, 0.3, -0.15, 0.1, 0, 0, 16).rotation.x = Math.PI / 2;
  // One solar wing off the +z side: two panels.
  const arr = solarWing(g);
  strut(arr, M.alu, V(0, by * 0.55, bz / 2), V(0, by * 0.55, bz / 2 + 0.25), 0.04, 6);
  for (let i = 0; i < 2; i++) {
    const p = cellPanel(M, 3.0, 2.6, 12, 10);
    p.rotation.x = 0;
    p.position.set(0, by * 0.55, bz / 2 + 0.25 + 1.3 + i * 2.65);
    p.rotation.x = -Math.PI / 2;
    arr.add(p);
  }
  return finish(g, BIOMASS_H);
}

// ---------------------------------------------------------------------------------------------

const WIKI = (page: string, what: string): ShowcaseRef => ({
  l: `Wikipedia — ${what}`,
  u: `https://en.wikipedia.org/wiki/${page}`,
});
const ESA = (u: string, what: string): ShowcaseRef => ({ l: `ESA — ${what}`, u });

/** Aeolus, Sentinel-1C and Biomass have no sourced length in the fleet, so each says how its height was judged. */
const EST = (basis: string): string =>
  `No length in the fleet; the model is drawn at ${basis} (see docs/research/sources/2026-12-03-esa-craft-models-sourced.md).`;

export const SHOWCASE: Record<string, ShowcaseModel> = {
  'lisa-pathfinder': {
    build: buildLisaPathfinder,
    heightM: LISA_PATHFINDER_H,
    diameterM: 2.1,
    refs: [
      WIKI(
        'LISA_Pathfinder',
        'LISA Pathfinder: launch mass 1,910 kg, science and propulsion modules',
      ),
      ESA(
        'https://www.esa.int/Science_Exploration/Space_Science/LISA_Pathfinder',
        'LISA Pathfinder',
      ),
    ],
  },
  ixv: {
    build: buildIxvUpright,
    heightM: IXV_LENGTH,
    pose: { kind: 'runway', top: '-z' },
    diameterM: 2.2,
    refs: [
      WIKI('Intermediate_eXperimental_Vehicle', 'IXV: 5 m long, 2.2 m wide, 1.5 m high, 1,845 kg'),
      ESA('https://www.esa.int/Enabling_Support/Space_Transportation/IXV', 'IXV, the lifting body'),
    ],
  },
  aeolus: {
    build: buildAeolus,
    heightM: AEOLUS_H,
    heightEstimate: EST('3.6 m, the 2.0 m bus with the telescope hung below it'),
    diameterM: 1.9,
    refs: [
      WIKI('ADM-Aeolus', 'Aeolus: ALADIN, 1.5 m telescope, launch mass'),
      ESA('https://www.esa.int/Applications/Observing_the_Earth/FutureEO/Aeolus', 'Aeolus'),
    ],
  },
  'sentinel-1c': {
    build: buildSentinel1,
    heightM: SENTINEL1_H,
    heightEstimate: EST('2.9 m, the 2.5 m bus with the antenna hung on its side'),
    diameterM: 2.6,
    refs: [
      WIKI('Sentinel-1', 'Sentinel-1: C-band SAR, 12.3 m antenna, body size'),
      ESA(
        'https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Sentinel-1/Facts_and_figures',
        'Sentinel-1 facts and figures',
      ),
    ],
  },
  biomass: {
    build: buildBiomass,
    heightM: BIOMASS_H,
    heightEstimate: EST('13.2 m, the bus with the 7.5 m boom and the 12 m reflector above it'),
    diameterM: 2.5,
    refs: [
      WIKI('Biomass_(satellite)', 'Biomass: P-band radar, 12 m reflector'),
      ESA(
        'https://www.esa.int/Applications/Observing_the_Earth/FutureEO/Biomass/Forest_satellite_s_big_antenna_opens_up',
        'Biomass reflector deployed on its 7.5 m boom',
      ),
    ],
  },
};

// /fly reaches these by builder name (fly-craft.ts), with the body diameter the cruise scales by.
buildLisaPathfinder.diameterM = SHOWCASE['lisa-pathfinder'].diameterM;
buildIxv.diameterM = SHOWCASE.ixv.diameterM;
buildAeolus.diameterM = SHOWCASE.aeolus.diameterM;
buildSentinel1.diameterM = SHOWCASE['sentinel-1c'].diameterM;
buildBiomass.diameterM = SHOWCASE.biomass.diameterM;
