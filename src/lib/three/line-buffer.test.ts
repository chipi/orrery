import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { setLinePoints } from './line-buffer';

// The /fly coast previews set a new position attribute (and a new geometry) every frame: three
// makes a GL buffer for each, freed only when the garbage collector gets to the old attribute.
const dashed = () => new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial());
const pts = (n: number, k = 1) => Float32Array.from({ length: n * 3 }, (_, i) => (i % 7) * k);

describe('setLinePoints', () => {
  it('alternates between two sets of attributes while the points fit', () => {
    const line = dashed();
    const seen = new Set<unknown>();
    for (let i = 0; i < 6; i++) {
      setLinePoints(line, pts(50 - i, i + 1));
      seen.add(line.geometry.attributes.position);
      seen.add(line.geometry.attributes.lineDistance);
    }
    expect(seen.size).toBe(4);
  });

  // Writing into the buffer the frame before is still drawing from stalled it: about 5% fewer
  // frames on Voyager 1's cruise with the coast layer on (SwiftShader, 2026-12-11).
  it('never writes into the attributes it gave the previous frame', () => {
    const line = dashed();
    setLinePoints(line, pts(20));
    const prev = line.geometry.attributes.position;
    setLinePoints(line, pts(20, 2));
    expect(line.geometry.attributes.position).not.toBe(prev);
    expect(Array.from(prev.array.slice(0, 3))).toEqual([0, 1, 2]);
  });

  it('draws only the points given', () => {
    const line = dashed();
    setLinePoints(line, pts(50));
    setLinePoints(line, pts(20));
    expect(line.geometry.drawRange).toMatchObject({ start: 0, count: 20 });
  });

  it('gives the same positions and dash distances as a fresh line', () => {
    const line = dashed();
    setLinePoints(line, pts(60));
    const next = pts(30, 5);
    setLinePoints(line, next);
    const ref = dashed();
    ref.geometry.setAttribute('position', new THREE.BufferAttribute(next, 3));
    ref.computeLineDistances();
    const a = line.geometry.attributes.position.array;
    const d = line.geometry.attributes.lineDistance.array;
    const rd = ref.geometry.attributes.lineDistance.array;
    for (let i = 0; i < next.length; i++) expect(a[i]).toBe(next[i]);
    for (let i = 0; i < 30; i++) expect(d[i]).toBeCloseTo(rd[i], 4);
  });

  it('grows when more points come than fit', () => {
    const line = dashed();
    setLinePoints(line, pts(10));
    setLinePoints(line, pts(100));
    expect(line.geometry.drawRange.count).toBe(100);
    expect(line.geometry.attributes.position.count).toBeGreaterThanOrEqual(100);
  });

  it('keeps a bounding sphere around the points drawn', () => {
    const line = dashed();
    setLinePoints(line, Float32Array.from([0, 0, 0, 10, 0, 0, 999, 999, 999]));
    setLinePoints(line, Float32Array.from([0, 0, 0, 10, 0, 0]));
    expect(line.geometry.boundingSphere!.radius).toBeCloseTo(5, 4);
  });
});
