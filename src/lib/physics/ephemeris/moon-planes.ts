/**
 * The orbital planes of the nine moons /plan flies to (#681), for pricing an arrival that comes in
 * out of the moon's plane. Each moon's mean orbit from JPL Solar System Dynamics, "Planetary
 * Satellite Mean Elements" (https://ssd.jpl.nasa.gov/sats/elem/, epoch 2000-01-01.5 TDB, read
 * 2026-12-20): inclination and node referred to the moon's local Laplace plane, whose pole is given
 * in ICRF; the node regresses with the listed period. Triton's elements are referred to Neptune's
 * equator, whose pole is the IAU WGCCRE 2015 model (Archinal et al. 2018, Celest. Mech. Dyn. Astr.
 * 130:22, doi:10.1007/s10569-017-9805-5; values as in NAIF pck00011.tpc).
 */
import type { Vec3 } from './planets';

interface MoonPlane {
  /** The reference plane's pole, ICRF right ascension and declination (deg). */
  poleRaDeg: number;
  poleDecDeg: number;
  /** Inclination to the reference plane and node (deg), at the epoch. */
  iDeg: number;
  nodeDeg: number;
  /** Period of the node's precession (years); 0 when JPL lists none. */
  nodePeriodYr: number;
  /** The JPL ephemeris the elements come from. */
  source: string;
}

/** JPL's table, as printed (Laplace frame; Triton: Neptune's equator). */
const PLANES: Record<string, MoonPlane> = {
  phobos: {
    poleRaDeg: 317.7,
    poleDecDeg: 52.9,
    iDeg: 1.1,
    nodeDeg: 169.2,
    nodePeriodYr: 2.3,
    source: 'MAR099',
  },
  deimos: {
    poleRaDeg: 316.6,
    poleDecDeg: 53.5,
    iDeg: 1.8,
    nodeDeg: 54.3,
    nodePeriodYr: 56.2,
    source: 'MAR099',
  },
  io: {
    poleRaDeg: 268.1,
    poleDecDeg: 64.5,
    iDeg: 0,
    nodeDeg: 0,
    nodePeriodYr: 0,
    source: 'JUP365',
  },
  europa: {
    poleRaDeg: 268.1,
    poleDecDeg: 64.5,
    iDeg: 0.5,
    nodeDeg: 184.0,
    nodePeriodYr: 30.202,
    source: 'JUP365',
  },
  ganymede: {
    poleRaDeg: 268.2,
    poleDecDeg: 64.6,
    iDeg: 0.2,
    nodeDeg: 58.5,
    nodePeriodYr: 137.812,
    source: 'JUP365',
  },
  callisto: {
    poleRaDeg: 268.7,
    poleDecDeg: 64.8,
    iDeg: 0.3,
    nodeDeg: 309.1,
    nodePeriodYr: 577.264,
    source: 'JUP365',
  },
  enceladus: {
    poleRaDeg: 40.6,
    poleDecDeg: 83.5,
    iDeg: 0,
    nodeDeg: 0,
    nodePeriodYr: 0,
    source: 'SAT441',
  },
  titan: {
    poleRaDeg: 36.4,
    poleDecDeg: 84.0,
    iDeg: 0.3,
    nodeDeg: 78.6,
    nodePeriodYr: 687.37,
    source: 'SAT441',
  },
  // Neptune's equator at J2000 (its pole moves with N, below); Triton is retrograde.
  triton: {
    poleRaDeg: 299.36,
    poleDecDeg: 43.46,
    iDeg: 157.3,
    nodeDeg: 177.7,
    nodePeriodYr: 299.4,
    source: 'NEP098',
  },
};

const D2R = Math.PI / 180;
const OBLIQUITY_J2000 = 23.4392911 * D2R;
const JD_J2000 = 2451545.0;

const unit = (raDeg: number, decDeg: number): Vec3 => ({
  x: Math.cos(decDeg * D2R) * Math.cos(raDeg * D2R),
  y: Math.cos(decDeg * D2R) * Math.sin(raDeg * D2R),
  z: Math.sin(decDeg * D2R),
});
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
/** ICRF (equatorial) to the ecliptic of J2000, the frame the heliocentric positions use. */
const toEcliptic = (v: Vec3): Vec3 => ({
  x: v.x,
  y: v.y * Math.cos(OBLIQUITY_J2000) + v.z * Math.sin(OBLIQUITY_J2000),
  z: -v.y * Math.sin(OBLIQUITY_J2000) + v.z * Math.cos(OBLIQUITY_J2000),
});

export function hasMoonPlane(id: string): boolean {
  return id in PLANES;
}

/**
 * The moon's orbital pole (its angular momentum direction, a unit vector in the J2000 ecliptic
 * frame) on Julian date `jd`. The node moves by its precession period (regressing for a prograde
 * orbit, advancing for a retrograde one); Triton's reference pole follows the IAU Neptune model.
 */
export function moonOrbitPole(id: string, jd: number): Vec3 {
  const p = PLANES[id];
  if (!p) throw new Error(`no orbital plane for '${id}'`);
  let ra = p.poleRaDeg;
  let dec = p.poleDecDeg;
  if (id === 'triton') {
    const T = (jd - JD_J2000) / 36525;
    const N = (357.85 + 52.316 * T) * D2R;
    ra = 299.36 + 0.7 * Math.sin(N);
    dec = 43.46 - 0.51 * Math.cos(N);
  }
  const L = unit(ra, dec);
  // The reference plane's ascending node on the ICRF equator, and the in-plane axis 90° ahead.
  const x = norm(cross({ x: 0, y: 0, z: 1 }, L));
  const y = cross(L, x);
  const years = (jd - JD_J2000) / 365.25;
  const i = p.iDeg * D2R;
  const rate = p.nodePeriodYr > 0 ? (360 / p.nodePeriodYr) * -Math.sign(Math.cos(i) || 1) : 0;
  const node = (p.nodeDeg + rate * years) * D2R;
  const pole = {
    x: Math.sin(i) * Math.sin(node) * x.x - Math.sin(i) * Math.cos(node) * y.x + Math.cos(i) * L.x,
    y: Math.sin(i) * Math.sin(node) * x.y - Math.sin(i) * Math.cos(node) * y.y + Math.cos(i) * L.y,
    z: Math.sin(i) * Math.sin(node) * x.z - Math.sin(i) * Math.cos(node) * y.z + Math.cos(i) * L.z,
  };
  return toEcliptic(norm(pole));
}
