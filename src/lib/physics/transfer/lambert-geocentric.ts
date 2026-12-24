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
  moonEquatorialKm,
} from './lambert-geocentric-grid.constants';
import type { Vec3 } from '../ephemeris/planets';
import {
  DEFAULT_MOON_SITE,
  MOON_SITES,
  ascentLossKms,
  siteInclination,
  type MoonLaunchSite,
} from './moon-launch-sites';

export interface GeoTransfer {
  /** Trans-lunar injection ∆v from the circular LEO parking orbit, km/s (any plane change in it). */
  tli: number;
  /** Lunar-orbit-insertion ∆v into the circular low-lunar orbit, km/s (patched-conic). */
  loi: number;
  /** The ascent's loss of Earth's rotation against a due-east launch, km/s (decision 3). */
  ascentLoss: number;
  /** ascentLoss + TLI + LOI, km/s — the value the porkchop cell is shaded by. */
  total: number;
  /** The parking orbit's inclination to the equator, deg. */
  inclinationDeg: number;
  /** The plane change folded into the TLI when the site cannot reach the Moon's plane, deg. */
  planeChangeDeg: number;
  /** The transfer's speed just after the TLI, km/s (its launch energy). */
  depSpeedKms: number;
  /** False when the short-way Lambert has no feasible solution for this cell. */
  feasible: boolean;
}

/** Infeasible-cell sentinel (shared with the heliocentric grid's colour scale). */
const INFEASIBLE: GeoTransfer = {
  tli: DV_FAILED,
  loi: 0,
  ascentLoss: 0,
  total: DV_FAILED,
  inclinationDeg: NaN,
  planeChangeDeg: 0,
  depSpeedKms: NaN,
  feasible: false,
};

const DEG = Math.PI / 180;
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => scale(a, 1 / len(a));

/**
 * Geocentric Earth→Moon transfer ∆v for a `(departure day, time-of-flight)` cell launched from
 * `site` (RFC-046 decisions 1-3), days from the grid epoch; km and seconds inside.
 *
 * In Earth's equatorial frame of date: the Moon at arrival, at declination δ, sets the transfer
 * plane through Earth's centre; the launch time turns the parking orbit's node into it. When the
 * site reaches an inclination of at least |δ| (its azimuth limits), the parking orbit is inclined
 * i = max(latitude, |δ|) and the TLI, at the Moon's antipode, is in-plane (a 180° transfer, the
 * parking plane's pole given); the cell pays the ascent's loss of Earth's rotation for that
 * inclination. Otherwise the parking orbit is the site's highest inclination, the TLI at its
 * highest latitude under the antipode's longitude, and the transfer's plane change is in the TLI.
 * Both nodes of a plane are tried; the cheaper is the cell. TLI is the vector change from the
 * parking orbit's velocity; LOI the patched-conic capture of the vector v∞ against the Moon's
 * real velocity (ADR-085).
 */
export function geoTransferDv(
  depDay: number,
  tofDay: number,
  site: MoonLaunchSite = MOON_SITES[DEFAULT_MOON_SITE],
): GeoTransfer {
  const jdArr = EPOCH_JD + depDay + tofDay;
  const { pos: r2, vel: vMoon } = moonEquatorialKm(jdArr);
  const r2mag = len(r2);
  if (!(r2mag > 0)) return INFEASIBLE;
  const u = scale(r2, 1 / r2mag);
  const decDeg = Math.asin(u.z) / DEG;
  const { incDeg: inc, inPlane } = siteInclination(site, Math.abs(decDeg));
  const tofSec = tofDay * 86_400;
  const z: Vec3 = { x: 0, y: 0, z: 1 };

  let best: GeoTransfer = INFEASIBLE;
  for (const side of [1, -1]) {
    let r1: Vec3;
    let n: Vec3;
    if (inPlane) {
      // The plane holding u at inclination `inc`: its pole n ⊥ u with n·z = cos(inc).
      const e1 = unit(sub(z, scale(u, u.z)));
      const e2 = cross(u, e1);
      const a = Math.min(1, Math.cos(inc * DEG) / Math.cos(decDeg * DEG));
      n = unit({
        x: a * e1.x + side * Math.sqrt(1 - a * a) * e2.x,
        y: a * e1.y + side * Math.sqrt(1 - a * a) * e2.y,
        z: a * e1.z + side * Math.sqrt(1 - a * a) * e2.z,
      });
      r1 = scale(u, -R_LEO);
    } else {
      // The parking orbit's highest (or lowest) latitude point under the antipode's longitude.
      const ra = Math.atan2(-u.y, -u.x);
      const lat = Math.sign(-u.z || 1) * inc * DEG;
      const rHat = {
        x: Math.cos(lat) * Math.cos(ra),
        y: Math.cos(lat) * Math.sin(ra),
        z: Math.sin(lat),
      };
      r1 = scale(rHat, R_LEO);
      // there the parking orbit moves due east: its pole is rHat × east, east = z × rHat (unit)
      const east = unit(cross(z, rHat));
      n = unit(cross(rHat, east));
      if (side < 0) continue; // one such point a day reaches furthest toward the Moon
    }
    const vPark = scale(unit(cross(n, r1)), V_LEO_CIRC);
    const res = inPlane
      ? lambert(r1, r2, tofSec, MU_EARTH, { pole: n })
      : lambert(r1, r2, tofSec, MU_EARTH);
    if (!res) continue;
    const tli = len(sub(res.v1, vPark));
    const vInf = len(sub(res.v2, vMoon));
    const loi = Math.sqrt(vInf * vInf + (2 * MU_MOON) / R_LLO) - V_LLO_CIRC;
    const ascentLoss = ascentLossKms(site, inc);
    const total = ascentLoss + tli + loi;
    if (!isFinite(total) || total >= best.total) continue;
    const hTransfer = unit(cross(r1, res.v1));
    best = {
      tli,
      loi,
      ascentLoss,
      total,
      inclinationDeg: inc,
      planeChangeDeg: Math.acos(Math.max(-1, Math.min(1, dot(hTransfer, n)))) / DEG,
      depSpeedKms: len(res.v1),
      feasible: true,
    };
  }
  return best;
}
