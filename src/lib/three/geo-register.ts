/**
 * Ties a coast scene's Earth to geography for a moment the source places on the map: the Earth is
 * turned so the ground under the craft is the real one and the craft heads on its real azimuth.
 * The coast's drawn orbit is a diagram, not a ground track, so only that moment is true.
 *
 * Texture frame of a three.js SphereGeometry with an equirectangular day map: Greenwich on +x,
 * north on +y, east toward −z.
 */
import * as THREE from 'three';

const RAD = Math.PI / 180;

/** The unit direction of (lat, lon) in the Earth texture's frame. */
export function geoDir(latDeg: number, lonDeg: number): THREE.Vector3 {
  const la = latDeg * RAD;
  const lo = lonDeg * RAD;
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
}

/** East, north and up at (lat, lon) in the texture's frame. */
function geoBasis(latDeg: number, lonDeg: number) {
  const la = latDeg * RAD;
  const lo = lonDeg * RAD;
  const up = geoDir(latDeg, lonDeg);
  const north = new THREE.Vector3(
    -Math.sin(la) * Math.cos(lo),
    Math.cos(la),
    Math.sin(la) * Math.sin(lo),
  );
  const east = new THREE.Vector3(-Math.sin(lo), 0, -Math.cos(lo));
  return { east, north, up };
}

/**
 * The Earth's orientation that puts (lat, lon) under a craft at scene direction `up`, flying along
 * `tangent` on `headingDeg` (clockwise from north).
 */
export function geoRegister(
  up: THREE.Vector3,
  tangent: THREE.Vector3,
  latDeg: number,
  lonDeg: number,
  headingDeg: number,
): THREE.Quaternion {
  const u = up.clone().normalize();
  const t = tangent.clone().addScaledVector(u, -tangent.dot(u)).normalize();
  const w = u.clone().cross(t);
  const az = headingDeg * RAD;
  const north = t.clone().multiplyScalar(Math.cos(az)).addScaledVector(w, Math.sin(az));
  const east = t.clone().multiplyScalar(Math.sin(az)).addScaledVector(w, -Math.cos(az));
  const g = geoBasis(latDeg, lonDeg);
  const scene = new THREE.Matrix4().makeBasis(east, north, u);
  const local = new THREE.Matrix4().makeBasis(g.east, g.north, g.up).transpose();
  return new THREE.Quaternion().setFromRotationMatrix(scene.multiply(local));
}
