/**
 * Points for a line redrawn every frame (the /fly coast previews), written into the line's own
 * buffers instead of new ones: a new attribute each frame is a new GL buffer, freed only when the
 * garbage collector reaches the old one. The buffers grow when more points come than fit, and the
 * draw range limits the line to the points given. Dash distances are filled in place, as
 * `Line.computeLineDistances` would, for a dashed material.
 *
 * Two sets of buffers take turns: writing into the one the previous frame is still drawing from
 * made the GPU wait (about 5% fewer frames on Voyager 1's cruise, SwiftShader, 2026-12-11).
 */
import * as THREE from 'three';

interface Slot {
  pos: THREE.BufferAttribute;
  dist: THREE.BufferAttribute;
}

const slots = new WeakMap<THREE.BufferGeometry, { pair: (Slot | null)[]; next: number }>();

const makeSlot = (cap: number): Slot => ({
  pos: new THREE.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage),
  dist: new THREE.BufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage),
});

export function setLinePoints(line: THREE.Line, points: Float32Array): void {
  const geom = line.geometry as THREE.BufferGeometry;
  const n = points.length / 3;
  let turn = slots.get(geom);
  if (!turn) slots.set(geom, (turn = { pair: [null, null], next: 0 }));
  let slot = turn.pair[turn.next];
  if (!slot || slot.pos.count < n) slot = turn.pair[turn.next] = makeSlot(Math.max(n, 1));
  turn.next ^= 1;
  const pos = slot.pos;
  const dist = slot.dist;
  geom.setAttribute('position', pos);
  geom.setAttribute('lineDistance', dist);
  const p = pos.array as Float32Array;
  const d = dist.array as Float32Array;
  p.set(points);
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  let run = 0;
  for (let i = 0; i < n; i++) {
    const x = points[i * 3],
      y = points[i * 3 + 1],
      z = points[i * 3 + 2];
    if (i > 0)
      run += Math.hypot(x - points[i * 3 - 3], y - points[i * 3 - 2], z - points[i * 3 - 1]);
    d[i] = run;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  pos.needsUpdate = true;
  dist.needsUpdate = true;
  geom.setDrawRange(0, n);
  // three's own sphere spans every point in the buffer, the stale ones past the draw range too.
  const sphere = (geom.boundingSphere ??= new THREE.Sphere());
  if (n === 0) {
    sphere.set(sphere.center.set(0, 0, 0), 0);
    return;
  }
  sphere.center.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  let r2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = points[i * 3] - sphere.center.x;
    const dy = points[i * 3 + 1] - sphere.center.y;
    const dz = points[i * 3 + 2] - sphere.center.z;
    r2 = Math.max(r2, dx * dx + dy * dy + dz * dz);
  }
  sphere.radius = Math.sqrt(r2);
}
