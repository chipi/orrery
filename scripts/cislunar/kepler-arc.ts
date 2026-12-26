/**
 * The Earth-centred Kepler arc between two points in a given time (a Lambert transfer), sampled
 * by time. The hybrid-waypoint generator draws each coast with it: the analytic coast shapes
 * (cislunar-geometry's apogee-at-the-Moon ellipses) take about five days by their own timing, so
 * squeezed into a flown three-day coast the craft dawdled at the Moon and raced past Earth.
 *
 * The kernel's solver and propagator (RFC-043): the short way around r1 × r2, elliptic only (every
 * cislunar coast is one); null otherwise.
 */
import type { Vec3 } from '../../src/lib/physics/ephemeris/planets.ts';
import { lambert, propagateConic } from '../../src/lib/physics/transfer/lambert.ts';

export type V3 = Vec3;

/** Position (same units as r1) `dtS` seconds after leaving r1, or null if no such arc. */
export function lambertArc(r1: V3, r2: V3, tofS: number, mu: number): ((dtS: number) => V3) | null {
  // The short way around r1 × r2: prograde about +z when that normal points north, else retrograde.
  const nz = r1.x * r2.y - r1.y * r2.x;
  const s = lambert(r1, r2, tofS, mu, { retrograde: nz < 0 });
  if (!s || !(s.a > 0)) return null;
  return propagateConic(r1, s.v1, mu);
}
