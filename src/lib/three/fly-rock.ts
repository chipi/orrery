/**
 * One look for every small body the /fly flyby cinema shows (asteroids, comet nuclei, Kuiper Belt
 * objects): a lumpy, cratered rock about as big as a sphere of radius 1, stretched to the body's
 * published axis ratios where they are known. Deterministic per id, so a body looks the same on
 * every visit. The flyby review (2026-11-26, F15) found the destinations drawn as smooth spheres
 * and the passing bodies as a stretched icosahedron, two looks for one kind of thing.
 *
 * Axis ratios (long : mid : short) are the commonly published shape-model extents; they shape the
 * stand-in only. The lumps and craters are drawn, not sourced.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { get } from '$lib/data/core';

const AXES: Record<string, [number, number, number]> = {
  eros: [34.4, 11.2, 11.2],
  itokawa: [535, 294, 209],
  ryugu: [1004, 1004, 876],
  bennu: [565, 535, 508],
  didymos: [851, 849, 620],
  dimorphos: [177, 174, 116],
  '67p': [4.1, 3.3, 1.8],
  halley: [15, 8, 8],
  arrokoth: [36, 20, 10],
  vesta: [572, 557, 446],
  psyche: [278, 238, 171],
  donaldjohanson: [8, 3.5, 3.5],
  leucus: [60, 36, 30],
  gaspra: [18.2, 10.5, 8.9],
  ida: [59.8, 25.4, 18.6],
  mathilde: [66, 48, 46],
  steins: [6.7, 5.8, 4.5],
  lutetia: [121, 101, 75],
  dinkinesh: [0.8, 0.75, 0.7],
};
const ROUND: [number, number, number] = [1, 0.88, 0.8];

/**
 * The silhouettes the sources name, on top of the axis ratios (the boards called the rocks
 * stand-ins, 0.9.13):
 * - two lobes and a neck along the long axis: 67P, "two lobes ... the 'neck' region between them"
 *   (ESA, "Comet cliffs"); Arrokoth, "two distinct lobes, connected by a narrow neck" (NASA,
 *   Arrokoth facts). `at` is the neck's place along the long axis (direction cosine), `depth`
 *   how far it pinches: drawing choices.
 * - a spinning top, a raised equatorial ridge and pointed poles: Ryugu and Bennu, "so-called
 *   'spinning-top' shapes, characterized by a raised equatorial ridge" (Science News, 2019, on the
 *   Hayabusa2 and OSIRIS-REx teams' papers); Ryugu's ridge "much more pronounced". `ridge` is a
 *   drawing choice.
 */
const SHAPE: Record<string, { neck?: { at: number; depth: number }; ridge?: number }> = {
  '67p': { neck: { at: 0.28, depth: 0.42 } },
  arrokoth: { neck: { at: 0.18, depth: 0.5 } },
  ryugu: { ridge: 0.55 },
  bennu: { ridge: 0.35 },
};

/** The silhouette's radial factor along a unit direction (1 where the body has no shape). */
export function silhouette(id: string, d: THREE.Vector3): number {
  const sh = SHAPE[id];
  if (!sh) return 1;
  let k = 1;
  if (sh.neck) k *= 1 - sh.neck.depth * Math.exp(-(((d.x - sh.neck.at) / 0.2) ** 2));
  if (sh.ridge) {
    // A double cone (1 at the equator and the poles, 0.71 between), blended into the sphere.
    const rho = Math.hypot(d.x, d.z);
    k *= 1 - sh.ridge + sh.ridge / (rho + Math.abs(d.y));
  }
  return k;
}

function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function randomDir(r: () => number): THREE.Vector3 {
  const z = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a));
}

/** The radial factor of the rock along a unit direction: lumps, then craters with a raised rim. */
function relief(
  d: THREE.Vector3,
  lumps: [THREE.Vector3, number][],
  craters: [THREE.Vector3, number][],
): number {
  let k = 1;
  for (const [c, a] of lumps) k += a * Math.exp(-(1 - d.dot(c)) / 0.18);
  for (const [c, rad] of craters) {
    const t = Math.acos(Math.min(1, d.dot(c))) / rad;
    if (t < 1) k -= rad * 0.6 * (1 - t * t);
    else if (t < 1.35) k += rad * 0.2 * Math.sin(((t - 1) / 0.35) * Math.PI);
  }
  return k;
}

/** Axis ratios for a body id, normalised so the rock's volume matches a unit sphere's. */
export function rockAxes(id: string): [number, number, number] {
  const [a, b, c] = AXES[id] ?? ROUND;
  const g = Math.cbrt(a * b * c);
  return [a / g, b / g, c / g];
}

/**
 * The bodies with a published shape model (0.9.17): Itokawa, the Gaskell model from Hayabusa's
 * AMICA images (HAY-A-AMICA-5-ITOKAWASHAPE-V1.0, NASA PDS, CC0), its Q=64 grid thinned to every
 * fourth vertex (3,072 triangles), in `static/data/shape-models/<id>.json`. Loaded on demand; the
 * stand-in rock shows until it arrives.
 */
const SHAPE_MODELS = new Set(['itokawa']);
const shapes = new Map<string, THREE.BufferGeometry>();
const shapeLoads = new Map<string, Promise<THREE.BufferGeometry | null>>();

export function hasShapeModel(id: string): boolean {
  return SHAPE_MODELS.has(id);
}

/**
 * A shape model's geometry: centred, scaled so its volume is a unit sphere's (as the stand-in's
 * axes are), shaded by height as the stand-in is.
 */
export function shapeModelGeometry(doc: {
  positions: number[];
  indices: number[];
}): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(doc.positions);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(doc.indices);
  // Volume by the divergence theorem over the closed mesh.
  let vol = 0;
  const ix = doc.indices;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3];
    vol +=
      (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) -
        pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) +
        pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) /
      6;
  }
  const k = Math.cbrt(((4 / 3) * Math.PI) / Math.abs(vol));
  geo.scale(k, k, k);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const d = new THREE.Vector3();
  let mean = 0;
  for (let i = 0; i < p.count; i++) mean += d.fromBufferAttribute(p, i).length() / p.count;
  for (let i = 0; i < p.count; i++) {
    const v = THREE.MathUtils.clamp(
      0.8 + (d.fromBufferAttribute(p, i).length() / mean - 1) * 1.2,
      0.45,
      1.15,
    );
    col.set([v, v, v], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Load a body's shape model once; null when it has none or the file fails (the stand-in stays). */
export function loadRockShape(id: string): Promise<THREE.BufferGeometry | null> {
  if (!SHAPE_MODELS.has(id)) return Promise.resolve(null);
  let load = shapeLoads.get(id);
  if (!load) {
    load = get<{ positions: number[]; indices: number[] }>(`shape-models/${id}.json`)
      .then((doc) => {
        const geo = shapeModelGeometry(doc);
        shapes.set(id, geo);
        return geo;
      })
      .catch(() => null);
    shapeLoads.set(id, load);
  }
  return load;
}

/** A rock of about unit radius for `id`: its shape model once loaded, else the stand-in. */
export function rockGeometry(id: string): THREE.BufferGeometry {
  const shape = shapes.get(id);
  if (shape) return shape.clone();
  return standInGeometry(id);
}

/** The stand-in: a lumpy, cratered rock on the body's axis ratios, shaded by height. */
function standInGeometry(id: string): THREE.BufferGeometry {
  const r = rng(id);
  const lumps: [THREE.Vector3, number][] = Array.from({ length: 10 }, () => [
    randomDir(r),
    (r() - 0.4) * 0.16,
  ]);
  const craters: [THREE.Vector3, number][] = Array.from({ length: 34 }, () => [
    randomDir(r),
    0.08 + r() ** 2 * 0.3,
  ]);
  const geo = mergeVertices(
    new THREE.IcosahedronGeometry(1, 5).deleteAttribute('normal').deleteAttribute('uv'),
  );
  const [ax, ay, az] = rockAxes(id);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const k = relief(d, lumps, craters);
    const r = k * silhouette(id, d);
    p.setXYZ(i, d.x * r * ax, d.y * r * ay, d.z * r * az);
    const v = THREE.MathUtils.clamp(0.8 + (k - 1) * 2.4, 0.45, 1.15);
    col.set([v, v, v], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Small bodies drawn as rocks; planets, Ceres and Pluto stay spheres. */
const ROCKS = new Set([
  ...Object.keys(AXES),
  'eurybates',
  'polymele',
  'orus',
  'patroclus',
  'menoetius',
]);

export function isRockBody(id: string): boolean {
  return ROCKS.has(id);
}
