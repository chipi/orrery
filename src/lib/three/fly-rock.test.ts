import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  hasShapeModel,
  isRockBody,
  rockAxes,
  rockGeometry,
  shapeModelGeometry,
  silhouette,
} from './fly-rock';

describe('fly-rock', () => {
  it('keeps a unit-sphere volume and the published long axis', () => {
    const [a, b, c] = rockAxes('eros');
    expect(a * b * c).toBeCloseTo(1, 6);
    expect(a / b).toBeCloseTo(34.4 / 11.2, 6);
  });

  it('is the same rock on every build of one id, and another rock for another id', () => {
    const p = (id: string) => Array.from(rockGeometry(id).attributes.position.array.slice(0, 30));
    expect(p('gaspra')).toEqual(p('gaspra'));
    expect(p('gaspra')).not.toEqual(p('ida'));
  });

  it('stays about the size of a unit sphere along its axes', () => {
    const box = new THREE.Box3().setFromBufferAttribute(
      rockGeometry('itokawa').attributes.position as THREE.BufferAttribute,
    );
    const [a, , c] = rockAxes('itokawa');
    expect(box.max.x).toBeGreaterThan(a * 0.8);
    expect(box.max.x).toBeLessThan(a * 1.3);
    expect(box.max.z).toBeLessThan(c * 1.3);
  });

  it('draws small bodies as rocks and keeps planets and dwarf planets round', () => {
    expect(isRockBody('didymos')).toBe(true);
    expect(isRockBody('patroclus')).toBe(true);
    for (const id of ['mars', 'jupiter', 'ceres', 'pluto']) expect(isRockBody(id)).toBe(false);
  });
});

describe('silhouette — the shapes the sources name', () => {
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
  it('67P and Arrokoth pinch at a neck along the long axis, not at their ends', () => {
    for (const id of ['67p', 'arrokoth']) {
      const neck = Math.min(...[0.1, 0.2, 0.3].map((x) => silhouette(id, at(x, 1, 0))));
      expect(neck).toBeLessThan(0.7);
      expect(silhouette(id, at(1, 0, 0))).toBeGreaterThan(0.95);
      expect(silhouette(id, at(-1, 0, 0))).toBeGreaterThan(0.95);
    }
  });
  it('Ryugu and Bennu: the equator and the poles stand out of the mid-latitudes, Ryugu more', () => {
    for (const id of ['ryugu', 'bennu']) {
      expect(silhouette(id, at(1, 0, 0))).toBeCloseTo(1, 6);
      expect(silhouette(id, at(0, 1, 0))).toBeCloseTo(1, 6);
      expect(silhouette(id, at(1, 1, 0))).toBeLessThan(0.9);
    }
    expect(silhouette('ryugu', at(1, 1, 0))).toBeLessThan(silhouette('bennu', at(1, 1, 0)));
  });
  it('a body without a named shape keeps its rock', () => {
    expect(silhouette('vesta', at(0.3, 1, 0))).toBe(1);
  });
});

// Itokawa's published shape (0.9.17): the Gaskell model, thinned to 3,072 triangles.
describe('Itokawa flies its shape model', () => {
  const doc = JSON.parse(
    readFileSync(resolve(process.cwd(), 'static/data/shape-models/itokawa.json'), 'utf8'),
  ) as { positions: number[]; indices: number[] };

  it('the file is the thinned model: 3,072 triangles, closed, long axis on x', () => {
    expect(doc.indices.length / 3).toBe(3072);
    const geo = shapeModelGeometry(doc);
    geo.computeBoundingBox();
    const s = new THREE.Vector3();
    geo.boundingBox!.getSize(s);
    expect(s.x).toBeGreaterThan(s.y);
    expect(s.y).toBeGreaterThan(s.z);
    // 558 x 301 x 241 m in the model; the published extents are 535 x 294 x 209 m.
    expect(s.x / s.z).toBeGreaterThan(2);
    expect(s.x / s.z).toBeLessThan(2.7);
  });

  it("is scaled to a unit sphere's volume, as the stand-in rocks are", () => {
    const geo = shapeModelGeometry(doc);
    const p = geo.attributes.position.array as Float32Array;
    const ix = geo.index!.array;
    let vol = 0;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3];
      vol +=
        (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
          p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
          p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) /
        6;
    }
    // Positive: every triangle faces out.
    expect(vol).toBeCloseTo((4 / 3) * Math.PI, 3);
  });

  it('the stand-in shows until the model loads, and only Itokawa has one', () => {
    expect(hasShapeModel('itokawa')).toBe(true);
    expect(hasShapeModel('bennu')).toBe(false);
    // The stand-in is the icosphere (detail 5), not the 1,617-vertex model.
    expect(rockGeometry('itokawa').attributes.position.count).not.toBe(1617);
  });
});
