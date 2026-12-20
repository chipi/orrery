/**
 * Earth→Moon geocentric transfer ∆v (ADR-085). The heliocentric sibling is
 * `computeDv` in `lambert-grid.ts`; this is the μ_Earth / patched-conic-LOI
 * path for the Moon. Pure functions — unit-tested against Apollo TLI/LOI
 * bands, precomputed into `earth-to-moon.json`, and dispatched by the grid
 * driver on `kind: 'geo'`.
 */

import { lambert } from './lambert';
import { DV_FAILED } from './lambert-grid';
import {
  EPOCH_JD,
  MU_EARTH,
  MU_MOON,
  R_LLO,
  R_LEO,
  V_LEO_CIRC,
  V_LLO_CIRC,
  moonEclipticXYKm,
  moonSpeedKmS,
} from './lambert-geocentric-grid.constants';

export interface GeoTransfer {
  /** Trans-lunar injection ∆v from the circular LEO parking orbit, km/s. */
  tli: number;
  /** Lunar-orbit-insertion ∆v into the circular low-lunar orbit, km/s (patched-conic). */
  loi: number;
  /** TLI + LOI, km/s — the value the porkchop cell is shaded by. */
  total: number;
  /** False when the short-way Lambert has no feasible solution for this cell. */
  feasible: boolean;
}

/** Infeasible-cell sentinel (shared with the heliocentric grid's colour scale). */
const INFEASIBLE: GeoTransfer = { tli: DV_FAILED, loi: 0, total: DV_FAILED, feasible: false };

/**
 * Geocentric Earth→Moon transfer ∆v for a `(departure day, time-of-flight)`
 * cell. Departure and TOF are in **days** from the grid epoch; all internal
 * physics is km / seconds (ADR-085 D2/D5).
 *
 * - r2 = Moon ecliptic position at arrival (km); r1 = LEO radius antipodal to
 *   r2 (perigee-opposite-apogee — exact perigee at the min-∆v cell).
 * - TLI = geocentric transfer speed at LEO − circular LEO speed.
 * - LOI = patched-conic insertion: v∞ (transfer speed at the Moon vs the
 *   Moon's own speed, scalar/tangential — the same approximation the
 *   heliocentric arrival ∆v uses) → hyperbolic-to-circular capture.
 */
export function geoTransferDv(depDay: number, tofDay: number): GeoTransfer {
  const jdArr = EPOCH_JD + depDay + tofDay;
  const r2 = moonEclipticXYKm(jdArr);
  const r2mag = Math.hypot(r2[0], r2[1]);
  if (r2mag <= 0) return INFEASIBLE;

  // r1: LEO radius, antipodal to the arrival direction (ADR-085 D2).
  const r1: [number, number] = [(-r2[0] / r2mag) * R_LEO, (-r2[1] / r2mag) * R_LEO];

  const tofSec = tofDay * 86_400;
  // Every transfer here sweeps exactly 180° (departure opposite the Moon), where 3D has no defined
  // plane: the ecliptic pole gives it (RFC-043 decision 12). One curve covers the fast and the slow
  // (phasing) transfers out to the 14 d TOF axis (ADR-085).
  const res = lambert(
    { x: r1[0], y: r1[1], z: 0 },
    { x: r2[0], y: r2[1], z: 0 },
    tofSec,
    MU_EARTH,
    { pole: { x: 0, y: 0, z: 1 } },
  );
  // RFC-043 step 1: hyperbolic transfers stay infeasible until step 4 (decision 14).
  if (!res || res.a < 0) return INFEASIBLE;

  // TLI — both speeds geocentric. The transfer is ≥99.9% tangential at LEO
  // (perigee of the 180° arc), so the scalar departure ∆v is exact to 2nd order.
  const tli = Math.abs(Math.hypot(res.v1.x, res.v1.y, res.v1.z) - V_LEO_CIRC);

  // LOI — patched-conic at the Moon with a VECTOR v∞ (review fix — a scalar
  // |v2 − vMoon| collapses on fast transfers and inverts the TOF gradient,
  // teaching "faster is cheaper", which is false). The 180° antipodal geometry
  // makes the semi-latus-rectum exact: p = 2·r1·r2/(r1+r2). Decompose the
  // arrival velocity into tangential (along the Moon's motion) + radial
  // (perpendicular to it); the Moon's velocity is ~tangential. Fast arrivals
  // carry a large radial component the scalar form ignored.
  const p = (2 * R_LEO * r2mag) / (R_LEO + r2mag);
  const vt2 = Math.sqrt(MU_EARTH * p) / r2mag; // tangential (horizontal) speed at the Moon
  const v2 = Math.hypot(res.v2.x, res.v2.y, res.v2.z);
  const vr2 = Math.sqrt(Math.max(0, v2 * v2 - vt2 * vt2)); // radial (climb) speed
  const vMoon = moonSpeedKmS(jdArr);
  const vInf = Math.hypot(vr2, vt2 - vMoon);
  const loi = Math.sqrt(vInf * vInf + (2 * MU_MOON) / R_LLO) - V_LLO_CIRC;

  const total = tli + loi;
  if (!isFinite(total)) return INFEASIBLE;
  return { tli, loi, total, feasible: true };
}
