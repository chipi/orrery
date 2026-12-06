/**
 * Glow-line: a tube mesh along a trajectory, for the shader-driven mission arcs (past bright,
 * future dim) of the heliocentric and cislunar cruises. Orbit rings and other fixed-width lines
 * use Line2 / LineMaterial, which hold a constant pixel width at every camera distance.
 */
import * as THREE from 'three';

/**
 * Build a tube BufferGeometry along already-scaled `points`, with a per-vertex
 * `aT` attribute (0→1 along the length) so a gradient/progress shader (the
 * past-bright / future-dim trajectory material) can drive a bright-behind /
 * dim-ahead split. The cross-section ring is oriented flat to the XZ plane, so
 * out-of-plane climbs still render with the right vertical shape. Mirrors the
 * heliocentric trajectory tube — used for the cislunar mission arc too. Each vertex also carries
 * its ring's centre (`aCentre`), so a shader can redraw the tube at a fixed pixel width.
 */
export function buildTubeFromPoints(points: THREE.Vector3[], radius: number): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  if (points.length < 2) return geom;
  const radialSegs = 8;
  const ringCount = points.length;
  const vertsPerRing = radialSegs + 1;
  const positions = new Float32Array(ringCount * vertsPerRing * 3);
  const aTArr = new Float32Array(ringCount * vertsPerRing);
  const centres = new Float32Array(ringCount * vertsPerRing * 3);
  for (let i = 0; i < ringCount; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(ringCount - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    const sNx = -tz / tLen;
    const sNz = tx / tLen;
    const t = i / (ringCount - 1);
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const idx = i * vertsPerRing + r;
      positions[idx * 3 + 0] = p.x + radius * Math.sin(theta) * sNx;
      positions[idx * 3 + 1] = p.y + radius * Math.cos(theta);
      positions[idx * 3 + 2] = p.z + radius * Math.sin(theta) * sNz;
      aTArr[idx] = t;
      centres.set([p.x, p.y, p.z], idx * 3);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < ringCount - 1; i++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = i * vertsPerRing + r;
      const b = (i + 1) * vertsPerRing + r;
      const c = (i + 1) * vertsPerRing + r + 1;
      const d = i * vertsPerRing + r + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('aT', new THREE.BufferAttribute(aTArr, 1));
  geom.setAttribute('aCentre', new THREE.BufferAttribute(centres, 3));
  geom.computeVertexNormals();
  return geom;
}
