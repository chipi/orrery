import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  addContextPlanetRings,
  uranusPoleScene,
  URANUS_RING_KM,
  URANUS_RADIUS_KM,
} from './fly-helio-rings';

// A grand-tour flyby of Saturn (Voyager 1 and 2, Pioneer 11) draws the context planet, not the
// destination mesh, so the rings must hang on the context Saturn too.
describe('context planets carry their rings', () => {
  it('gives the context Saturn a ring group and leaves the others bare', () => {
    const meshes = new Map<string, THREE.Mesh>(
      ['jupiter', 'saturn', 'uranus'].map((id) => [
        id,
        new THREE.Mesh(new THREE.SphereGeometry(1)),
      ]),
    );
    addContextPlanetRings(meshes, 4.8);
    expect(meshes.get('saturn')!.children.some((c) => c instanceof THREE.Group)).toBe(true);
    expect(meshes.get('jupiter')!.children).toHaveLength(0);
    expect(meshes.get('uranus')!.children).toHaveLength(0);
  });

  it('gives the context Uranus its nine rings, in an equator near upright to the ecliptic', () => {
    const meshes = new Map<string, THREE.Mesh>([
      ['uranus', new THREE.Mesh(new THREE.SphereGeometry(1))],
    ]);
    addContextPlanetRings(meshes, 4.8, 3.4);
    const rings = meshes.get('uranus')!.children[0] as THREE.Group;
    expect(rings.children).toHaveLength(9);
    // Innermost ring 6 at 1.64 radii, epsilon at 2.00 (NSSDCA).
    expect(URANUS_RING_KM[0] / URANUS_RADIUS_KM).toBeCloseTo(1.637, 3);
    expect(URANUS_RING_KM[8] / URANUS_RADIUS_KM).toBeCloseTo(2.001, 3);
    // The IAU north pole sits on the ecliptic-north side, 82.2 degrees from ecliptic north; Uranus
    // spins retrograde, so its right-hand spin axis is the opposite one, 97.8 degrees (the
    // obliquity, 97.77, plus its orbit's 0.77-degree tilt, within a degree). A ring plane is the
    // same either way round.
    const angle = (uranusPoleScene().angleTo(new THREE.Vector3(0, 1, 0)) * 180) / Math.PI;
    expect(angle).toBeGreaterThan(81.2);
    expect(angle).toBeLessThan(83.2);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(rings.quaternion);
    expect(n.angleTo(uranusPoleScene())).toBeLessThan(1e-6);
  });
});
