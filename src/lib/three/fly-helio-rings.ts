import * as THREE from 'three';

/** Hang Saturn's rings on the context-planet Saturn: a flyby of Saturn on a mission bound elsewhere
 *  (Voyager 1 and 2, Pioneer 11) draws the context mesh, not the destination mesh, which has its own
 *  ring group. Uranus gets its own (Voyager 2's flyby). */
export function addContextPlanetRings(
  meshes: Map<string, THREE.Mesh>,
  saturnSize: number,
  uranusSize?: number,
): void {
  const saturn = meshes.get('saturn');
  if (saturn) saturn.add(buildSaturnRings(saturnSize));
  const uranus = meshes.get('uranus');
  if (uranus && uranusSize) uranus.add(buildUranusRings(uranusSize));
}

/** Uranus' equatorial radius and its nine main rings (6, 5, 4, alpha, beta, eta, gamma, delta,
 *  epsilon), km from the centre: NASA NSSDCA Uranian Ring Fact Sheet
 *  (https://nssdc.gsfc.nasa.gov/planetary/factsheet/uranringfact.html). */
export const URANUS_RADIUS_KM = 25_559;
export const URANUS_RING_KM = [
  41_837, 42_234, 42_571, 44_718, 45_661, 47_176, 47_627, 48_300, 51_149,
] as const;
/** Uranus' north pole, J2000 equatorial (IAU WGCCRE 2015, Archinal et al. 2018): the rings lie in
 *  its equator, nearly upright to the plane of the planets. */
const URANUS_POLE_RA_DEG = 257.311;
const URANUS_POLE_DEC_DEG = -15.175;
const OBLIQUITY_J2000_DEG = 23.4393;

/** Uranus' pole as a scene direction (x = ecliptic X, y = ecliptic Z, z = ecliptic Y). */
export function uranusPoleScene(): THREE.Vector3 {
  const d = Math.PI / 180;
  const a = URANUS_POLE_RA_DEG * d;
  const de = URANUS_POLE_DEC_DEG * d;
  const e = OBLIQUITY_J2000_DEG * d;
  const xq = Math.cos(de) * Math.cos(a);
  const yq = Math.cos(de) * Math.sin(a);
  const zq = Math.sin(de);
  const ye = yq * Math.cos(e) + zq * Math.sin(e);
  const ze = -yq * Math.sin(e) + zq * Math.cos(e);
  return new THREE.Vector3(xq, ze, ye).normalize();
}

/** Uranus' rings: narrow and dark, at their real radii in planet radii, in the equator's plane. The
 *  epsilon ring, the brightest and widest, is drawn twice as wide as the others so it reads. */
export function buildUranusRings(size: number): THREE.Group {
  const group = new THREE.Group();
  const width = size * 0.008;
  URANUS_RING_KM.forEach((km, i) => {
    const r = (km / URANUS_RADIUS_KM) * size;
    const w = i === URANUS_RING_KM.length - 1 ? width * 2 : width;
    const geo = new THREE.RingGeometry(r - w / 2, r + w / 2, 128);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9aa3ab,
      transparent: true,
      opacity: i === URANUS_RING_KM.length - 1 ? 0.6 : 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(geo, mat));
  });
  // RingGeometry lies in its XY plane (normal +Z): turn that normal onto the pole.
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), uranusPoleScene());
  return group;
}

/** Build a Saturn-style multi-band ring system around a body of the
 *  given radius. Re-uses the canonical C / B / A / Cassini / Encke / F
 *  band ratios shipped for /explore (commit ce7e97a20) but rescaled to
 *  /fly's much smaller body diameters. Returns a group the caller can
 *  add/remove as a unit when the destination switches between Saturn
 *  and another body. */
export function buildSaturnRings(size: number): THREE.Group {
  const r0 = size * 1.4;
  const rOuter = size * 2.6;
  const span = rOuter - r0;
  const group = new THREE.Group();
  const bands: Array<{ inner: number; outer: number; color: number; opacity: number }> = [
    { inner: 0.0, outer: 0.18, color: 0x8a7858, opacity: 0.35 },
    { inner: 0.18, outer: 0.55, color: 0xf1d7a3, opacity: 0.62 },
    { inner: 0.55, outer: 0.6, color: 0x4a3f2c, opacity: 0.18 },
    { inner: 0.6, outer: 0.92, color: 0xddc497, opacity: 0.5 },
    { inner: 0.92, outer: 0.94, color: 0x4a3f2c, opacity: 0.15 },
    { inner: 0.94, outer: 1.0, color: 0xe4d191, opacity: 0.28 },
  ];
  for (const b of bands) {
    const geo = new THREE.RingGeometry(r0 + b.inner * span, r0 + b.outer * span, 96);
    const mat = new THREE.MeshBasicMaterial({
      color: b.color,
      transparent: true,
      opacity: b.opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(geo, mat));
  }
  group.rotation.x = Math.PI / 2.2;
  return group;
}
