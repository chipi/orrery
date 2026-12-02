import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { hideDiagramLines } from './hero-clean-frame';

describe('hideDiagramLines', () => {
  it('hides the orbit lines and the tube for one render, keeps the ship and the planets', () => {
    const scene = new THREE.Scene();
    const ring = new THREE.LineLoop();
    const hill = new THREE.LineSegments();
    const off = new THREE.LineLoop();
    off.visible = false;
    const planet = new THREE.Mesh();
    const tube = new THREE.Mesh();
    const ship = new THREE.Group();
    const rigging = new THREE.Line();
    ship.add(rigging);
    scene.add(ring, hill, off, planet, tube, ship);

    const restore = hideDiagramLines(scene, ship, [tube, null]);
    expect([ring.visible, hill.visible, tube.visible]).toEqual([false, false, false]);
    expect([planet.visible, ship.visible, rigging.visible]).toEqual([true, true, true]);

    restore();
    expect([ring.visible, hill.visible, tube.visible]).toEqual([true, true, true]);
    // a line already off stays off
    expect(off.visible).toBe(false);
  });
});
