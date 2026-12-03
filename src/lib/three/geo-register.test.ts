import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { geoDir, geoRegister } from './geo-register';

describe('geoRegister', () => {
  const up = new THREE.Vector3(0.3, 0.2, 0.93).normalize();
  const tangent = new THREE.Vector3(1, 0, -0.3);
  const q = geoRegister(up, tangent, 27.9, -78.6, 106);

  it('puts the ground point under the craft', () => {
    expect(geoDir(27.9, -78.6).applyQuaternion(q).distanceTo(up)).toBeLessThan(1e-9);
  });

  it('heads the craft on its azimuth: a point downrange lies along the flight path', () => {
    const t = tangent.clone().addScaledVector(up, -tangent.dot(up)).normalize();
    // A step of 1 deg of arc east-south-east (azimuth 106) from the ground point.
    const az = (106 * Math.PI) / 180;
    const lat = 27.9 + Math.cos(az);
    const lon = -78.6 + Math.sin(az) / Math.cos((27.9 * Math.PI) / 180);
    const d = geoDir(lat, lon).applyQuaternion(q).sub(up).normalize();
    expect(d.dot(t)).toBeGreaterThan(0.99);
  });

  it('keeps east to the right of north, as seen from above', () => {
    const n = geoDir(28.9, -78.6).applyQuaternion(q).sub(up);
    const e = geoDir(27.9, -77.6).applyQuaternion(q).sub(up);
    expect(n.cross(e).dot(up)).toBeLessThan(0);
  });
});
