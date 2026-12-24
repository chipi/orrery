/**
 * Launch azimuth and orbit inclination: the one home (audit K1, 2026-12-24) for the Lab's
 * `launch-azimuth` card and the Moon chart's launch sites. A launch heading β (degrees from north,
 * clockwise) from latitude φ puts the orbit at cos i = sin β · cos φ: due east (90°) gives i = φ,
 * the least a site can reach without a dogleg.
 */
import { EARTH_SIDEREAL_DAY_S, R_EARTH_EQ_KM } from '../util/constants';

const DEG = Math.PI / 180;

/** Earth's rotation speed at the equator (km/s). */
export const V_EARTH_EQUATOR_KMS = (2 * Math.PI * R_EARTH_EQ_KM) / EARTH_SIDEREAL_DAY_S;

/**
 * The heading for an orbit of inclination `incDeg` from latitude `latDeg` on a non-rotating Earth
 * (deg): sin β = cos i / cos φ. A prograde orbit is launched to the northeast (0°–90°), a retrograde
 * one to the south-southwest (180°–270°: a sun-synchronous orbit from Vandenberg). Null below the
 * latitude: no heading reaches it.
 */
export function azimuthForInclination(latDeg: number, incDeg: number): number | null {
  const s = Math.cos(incDeg * DEG) / Math.cos(latDeg * DEG);
  if (Math.abs(s) > 1 + 1e-12) return null;
  const b = Math.asin(Math.max(-1, Math.min(1, s))) / DEG;
  return s >= 0 ? b : 180 - b;
}

/**
 * The orbit's inclination for a heading flown over the ground (deg), Earth's rotation counted: the
 * rocket's velocity relative to the ground plus the rotation (v_eq · cos φ, eastward) is the
 * orbit's inertial velocity at `vOrbitKms`, whose heading sets the plane. Apollo 11's 72.058° from
 * Kennedy gives 32.9° in its parking orbit (flown: 32.521°).
 */
export function inclinationForAzimuth(latDeg: number, azDeg: number, vOrbitKms: number): number {
  const cphi = Math.cos(latDeg * DEG);
  const vRot = V_EARTH_EQUATOR_KMS * cphi;
  const b = azDeg * DEG;
  const vRel = -vRot * Math.sin(b) + Math.sqrt(vOrbitKms ** 2 - (vRot * Math.cos(b)) ** 2);
  const beta = Math.atan2(vRel * Math.sin(b) + vRot, vRel * Math.cos(b));
  return Math.acos(Math.min(1, Math.sin(beta) * cphi)) / DEG;
}

/**
 * The ascent's share of Earth's rotation lost by steering to inclination `incDeg` at or above the
 * latitude (km/s): the extra speed relative to the ground the rocket gives an orbit of speed
 * `vOrbitKms` whose inertial heading β (sin β = cos i / cos φ) takes less of the rotation than due
 * east. Zero due east.
 */
export function steeringLossKms(latDeg: number, incDeg: number, vOrbitKms: number): number {
  const cphi = Math.cos(latDeg * DEG);
  const vRot = V_EARTH_EQUATOR_KMS * cphi;
  const sinB = Math.min(1, Math.cos(incDeg * DEG) / cphi);
  const cosB = Math.sqrt(1 - sinB * sinB);
  const vRel = Math.hypot(vOrbitKms * sinB - vRot, vOrbitKms * cosB);
  return vRel - (vOrbitKms - vRot);
}
