import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { addSilhouetteOutline } from './silhouette-outline';

describe('addSilhouetteOutline', () => {
  it('gives each mesh one dark back-face edge on its own geometry, and none to the edges', () => {
    const root = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const b = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshStandardMaterial());
    a.add(b);
    root.add(a);
    const dispose = addSilhouetteOutline(root);
    addSilhouetteOutline(root);
    const edges: THREE.Mesh[] = [];
    root.traverse((o) => {
      if (o.name === 'silhouette-outline') edges.push(o as THREE.Mesh);
    });
    // twice over: the second pass outlines the two meshes again, never an edge
    expect(edges).toHaveLength(4);
    for (const e of edges) {
      expect([a.geometry, b.geometry]).toContain(e.geometry);
      const m = e.material as THREE.MeshBasicMaterial;
      expect(m.side).toBe(THREE.BackSide);
      expect(m.color.getHex()).toBeLessThan(0x202020);
    }
    // the bounds the hero framing reads are the craft's own
    expect(new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).x).toBeCloseTo(2);
    dispose();
  });
});
