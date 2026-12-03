/**
 * Apollo 8's ten lunar orbits as flown, written into the mission's hybrid waypoints.
 *
 *   npx tsx scripts/cislunar/apollo8-lunar-orbits.ts
 *
 * The hybrid generator sampled the stay every ~1.4 h, slower than the 2 h orbit, so the spline
 * through those samples drew three slow loops in a plane square to the Earth–Moon line: Earth
 * never set, and the craft never came round the limb to see it rise. This replaces the samples
 * between LOI and TEI with the orbits themselves:
 *
 *  - LOI-1 at 069:08 GET into 60.0 × 168.5 nmi (111 × 312 km), two revolutions;
 *  - LOI-2 at 073:35 GET to 60.7 × 59.7 nmi (about 112 km circular), eight more;
 *  - TEI at 089:19 GET (the profile's events).
 *
 * Source: NASA Apollo 8 Flight Journal, day 3 "Lunar Encounter" and day 4 (LOI-1, LOI-2, TEI);
 * Apollo 8 Mission Report (MSC-PA-R-69-1), table of lunar orbit parameters.
 *
 * The plane holds the Earth–Moon line, tilted 12° about it (the profile's inclination), and the
 * craft goes round retrograde, as Apollo's did. Its phase puts Earth over the limb at 075:49 GET,
 * when Anders took AS08-14-2383; that also puts LOI and TEI behind the Moon, as they were.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { moonEciPos, R_MOON_KM } from '../../src/lib/orbital/cislunar/cislunar-geometry.ts';

const FILE = 'static/data/missions/moon/apollo8.json';
const MU_MOON = 4902.8; // km^3/s^2
const LOI1 = 69 + 8 / 60 + 5 / 3600;
const LOI2 = 73 + 35 / 60 + 7 / 3600;
const TEI = 89 + 19 / 60 + 16 / 3600;
const EARTHRISE = 75 + 49 / 60 + 7 / 3600;
const ORBIT1 = { peri: 111, apo: 312 };
const ORBIT2 = { peri: 111, apo: 112 };
// Eleven a revolution keeps the mission under validate-data's 200-waypoint cap; the renderer
// splines between them.
const PER_REV = 11;
const d = (h: number) => h / 24;

type V = { x: number; y: number; z: number };
const add = (a: V, b: V, k = 1): V => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const scale = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross = (a: V, b: V): V => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const unit = (a: V) => scale(a, 1 / Math.hypot(a.x, a.y, a.z));
const period = (o: { peri: number; apo: number }) => {
  const a = R_MOON_KM + (o.peri + o.apo) / 2;
  return (2 * Math.PI * Math.sqrt((a * a * a) / MU_MOON)) / 3600;
};

const json = JSON.parse(readFileSync(FILE, 'utf8'));
const profile = json.flight.cislunar_profile;
// The hybrid waypoints are written with the departure at sim-day 0; the renderer turns them to
// the real date (cislunar-geometry.ts buildFromWaypoints).
const dep = 0;
const rows: number[][] = profile.waypoints_km;
const stay = rows.filter((r) => r[0] >= d(LOI1) - 1e-3 && r[0] <= d(TEI) + 1e-3);
const centre = scale(
  stay.reduce((s, r) => add(s, { x: r[1], y: r[2], z: r[3] }), { x: 0, y: 0, z: 0 }),
  1 / stay.length,
);

// The orbit's plane, fixed at the photograph: u toward Earth, w along the track.
const moonAt = (h: number) => moonEciPos(dep + d(h));
const u = unit(scale(moonAt(EARTHRISE), -1));
const L = unit(cross(moonAt(EARTHRISE), add(moonAt(EARTHRISE + 1), moonAt(EARTHRISE), -1)));
const w0 = unit(cross(L, u));
const tilt = (12 * Math.PI) / 180;
const w = unit(add(scale(w0, Math.cos(tilt)), cross(u, w0), Math.sin(tilt)));

// Angle from the sub-Earth point, falling as the craft comes round from the far side. Earth's
// centre clears the limb at 90° + the horizon dip.
const rCirc = R_MOON_KM + (ORBIT2.peri + ORBIT2.apo) / 2;
const riseAngle = Math.PI / 2 + Math.acos(R_MOON_KM / rCirc);
const T1 = period(ORBIT1);
const T2 = period(ORBIT2);
const angleAt = (h: number) => {
  const after = (EARTHRISE - Math.max(h, LOI2)) / T2;
  const before = h < LOI2 ? (LOI2 - h) / T1 : 0;
  return riseAngle + 2 * Math.PI * (after + before);
};
const loiAngle = angleAt(LOI1);
const radiusAt = (h: number, a: number) => {
  const o = h < LOI2 ? ORBIT1 : ORBIT2;
  const rp = R_MOON_KM + o.peri;
  const ra = R_MOON_KM + o.apo;
  const e = (ra - rp) / (ra + rp);
  return (rp * (1 + e)) / (1 + e * Math.cos(a - loiAngle)); // periselene at LOI
};

const orbit: number[][] = [];
const step = Math.min(T1, T2) / PER_REV;
const n = Math.ceil((TEI - LOI1) / step);
for (let i = 0; i <= n; i++) {
  const h = LOI1 + ((TEI - LOI1) * i) / n;
  const a = angleAt(h);
  const p = add(centre, add(scale(u, Math.cos(a)), w, Math.sin(a)), radiusAt(h, a));
  orbit.push([Number(d(h).toFixed(4)), Math.round(p.x), Math.round(p.y), Math.round(p.z)]);
}
const deg = (a: number) => Math.round(((((a * 180) / Math.PI) % 360) + 360) % 360);
console.log(
  `LOI at ${deg(loiAngle)}° from the sub-Earth point, TEI at ${deg(angleAt(TEI))}° (far side is 90..270); ${orbit.length} samples, T1 ${T1.toFixed(2)} h, T2 ${T2.toFixed(2)} h`,
);

profile.waypoints_km = [
  ...rows.filter((r) => r[0] < d(LOI1) - 1e-3),
  ...orbit,
  ...rows.filter((r) => r[0] > d(TEI) + 1e-3),
];
profile.waypoints_source =
  'Hybrid generator outside lunar orbit; the ten lunar orbits from the Apollo 8 Flight Journal and Mission Report (LOI-1 069:08 GET 60.0 x 168.5 nmi, LOI-2 073:35 GET 60.7 x 59.7 nmi, TEI 089:19 GET), phased to the Earthrise photograph at 075:49 GET (scripts/cislunar/apollo8-lunar-orbits.ts)';
writeFileSync(FILE, JSON.stringify(json, null, 2) + '\n');
