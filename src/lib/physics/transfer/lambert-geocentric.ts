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
import * as v3 from '../util/vec3';
import { combinedPlaneChangeDvKms } from '../mechanics/orbits';

// bound once: vitest's module transform makes each imported call a property read (vec3.ts)
const { cross, len, scale, sub, unit } = v3;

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
  /** The transfer plane's pole and the parking orbit's, unit vectors in the equatorial frame of
   *  date (the same plane unless the site cannot reach the Moon's): what /fly draws (decision 12). */
  transferPole?: Vec3;
  parkingPole?: Vec3;
  /** The solved transfer itself (equatorial frame of date, km and km/s): the TLI point and the
   *  velocity just after the burn, and the time of flight (s). /fly draws the coast from it with
   *  the kernel's propagateConic (audit K3): the path drawn is the one costed. */
  tliPosKm?: Vec3;
  tliVelKms?: Vec3;
  tofS?: number;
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

/**
 * Geocentric Earth→Moon transfer ∆v for a `(departure day, time-of-flight)` cell launched from
 * `site` (RFC-046 decisions 1-3), days from the grid epoch; km and seconds inside.
 *
 * In Earth's equatorial frame of date: the Moon at arrival, at declination δ, sets the transfer
 * plane through Earth's centre; the launch time turns the parking orbit's node into it. When the
 * site reaches an inclination of at least |δ| (its azimuth limits), the parking orbit is inclined
 * i = max(latitude, |δ|) (or its cheapest sourced plane) and the TLI, at the Moon's antipode, is
 * in-plane (a 180° transfer, the plane's pole given); the cell pays the ascent's cost for that
 * inclination. Otherwise the parking orbit is the site's highest plane and the transfer is flown
 * in the nearest plane holding the Moon (inclination |δ|), the plane change Δi = |δ| − i folded
 * into the TLI by the law of cosines. Both nodes of a plane are tried; the cheaper is the cell. TLI is the vector change from the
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
  // The transfer is solved in the plane the Moon needs: the parking plane itself when the site
  // reaches it, else the plane of inclination |δ| (the nearest), the plane change Δi = |δ| − i
  // folded into the TLI at the parking orbit's speed (the law of cosines).
  const planeInc = inPlane ? inc : Math.abs(decDeg);
  const dI = inPlane ? 0 : (Math.abs(decDeg) - inc) * DEG;
  for (const side of [1, -1]) {
    // The plane holding u at inclination `planeInc`: its pole n ⊥ u with n·z = cos(planeInc).
    const e1 = unit(sub(z, scale(u, u.z)));
    const e2 = cross(u, e1);
    const a = Math.min(1, Math.cos(planeInc * DEG) / Math.cos(decDeg * DEG));
    const n = unit({
      x: a * e1.x + side * Math.sqrt(1 - a * a) * e2.x,
      y: a * e1.y + side * Math.sqrt(1 - a * a) * e2.y,
      z: a * e1.z + side * Math.sqrt(1 - a * a) * e2.z,
    });
    const r1 = scale(u, -R_LEO);
    const vPark = scale(unit(cross(n, r1)), V_LEO_CIRC);
    const res = lambert(r1, r2, tofSec, MU_EARTH, { pole: n });
    if (!res) continue;
    const vP = len(res.v1);
    const tli = inPlane ? len(sub(res.v1, vPark)) : combinedPlaneChangeDvKms(vP, V_LEO_CIRC, dI);
    const vInf = len(sub(res.v2, vMoon));
    const loi = Math.sqrt(vInf * vInf + (2 * MU_MOON) / R_LLO) - V_LLO_CIRC;
    const ascentLoss = ascentLossKms(site, inc);
    const total = ascentLoss + tli + loi;
    if (!isFinite(total) || total >= best.total) continue;
    best = {
      tli,
      loi,
      ascentLoss,
      total,
      inclinationDeg: inc,
      planeChangeDeg: dI / DEG,
      depSpeedKms: vP,
      feasible: true,
      transferPole: n,
      parkingPole: inPlane ? n : parkingPoleUnder(r1, inc),
      tliPosKm: r1,
      tliVelKms: res.v1,
      tofS: tofSec,
    };
  }
  return best;
}

/**
 * The pole of the parking plane of inclination `incDeg` that passes closest to the TLI point `r1`:
 * its farthest-from-the-equator point under r1 (same right ascension), short of r1's declination
 * by the plane change the TLI folds in. Prograde (pole north).
 */
function parkingPoleUnder(r1: Vec3, incDeg: number): Vec3 {
  const ra = Math.atan2(r1.y, r1.x);
  // a plane's southernmost point lies toward its pole's right ascension
  const s = r1.z < 0 ? 1 : -1;
  const si = Math.sin(incDeg * DEG);
  return { x: s * si * Math.cos(ra), y: s * si * Math.sin(ra), z: Math.cos(incDeg * DEG) };
}
