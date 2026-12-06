import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createFarRidge, placeFarRidge, ridgeHeight } from './far-ridge';

describe('far ridge (W8-S23e/f)', () => {
  it('rises to a summit in the middle and falls to nothing at its ends', () => {
    for (const seed of [3, 7]) {
      expect(ridgeHeight(0, seed)).toBeGreaterThan(0.6);
      expect(ridgeHeight(-1, seed)).toBe(0);
      expect(ridgeHeight(1, seed)).toBe(0);
      for (let x = -1; x <= 1; x += 0.1) expect(ridgeHeight(x, seed)).toBeGreaterThanOrEqual(0);
    }
  });

  it('stands behind the subject as seen from the camera, at the angle it was asked for', () => {
    const ridge = createFarRidge({ heightDeg: 10, widthDeg: 60, color: 0x888888, seed: 7 });
    const cam = new THREE.Vector3(0, 1.4, 17);
    const subject = new THREE.Vector3(0, 0, 0);
    placeFarRidge(ridge, cam, subject, 0, 400);
    // beyond the subject, on the line from the camera
    expect(ridge.position.z).toBeCloseTo(-400, 6);
    expect(ridge.position.x).toBeCloseTo(0, 6);
    expect(ridge.position.y).toBe(0);
    // the summit (unit height) subtends heightDeg from the camera
    const range = 417;
    expect(Math.atan(ridge.scale.y / range) * (180 / Math.PI)).toBeCloseTo(10, 6);
    // and faces the camera
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(ridge.quaternion);
    expect(n.z).toBeGreaterThan(0.99);
  });
});
