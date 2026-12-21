/**
 * Earth→(planetary moon) multi-leg transfer ∆v (ADR-086). A mission to a moon
 * of a giant planet (or Mars) is a patched-conic chain, and this returns the
 * two impulses the /plan porkchop shades a cell by:
 *
 *   • **departure** — the heliocentric Earth→host-planet transfer's departure
 *     ∆v (µ_Sun), identical to the existing interplanetary porkchop's departure
 *     term. The spacecraft is NOT captured at the host — its hyperbolic arrival
 *     v∞ is carried straight into the moon leg (no separate host-capture burn).
 *   • **moi** — the moon-orbit insertion. Fall down the host's gravity well from
 *     the interplanetary arrival v∞ to the moon's orbital radius, meet the moon on
 *     the best 3D approach (#681: the arrival v∞'s direction against the moon's
 *     orbital plane, the arrival timed to meet the moon), then capture into a low
 *     circular moon orbit (µ_moon).
 *
 * A two-body teaching estimate (both legs in 3D: RFC-043, #681), the giant-planet analogue of the geocentric
 * Earth→Moon model (ADR-085) — same honesty bar: it ships only if the numbers
 * match reality (Europa direct-EOI ~5 km/s, Galileo Europa flyby v∞ ~6 km/s).
 * Real missions use gravity-assist tours to slash the moon leg; the direct
 * patched-conic here is the honest *upper* bound, and the caption says so.
 */

import { lambert } from '$lib/physics/transfer/lambert';
import { bestMoonArrival } from '$lib/physics/transfer/moon-arrival';
import { moonOrbitPole } from '$lib/physics/ephemeris/moon-planes';
import { SIM_DAY_0_JD } from '$lib/physics/ephemeris/bodies';
import { DV_FAILED } from '$lib/physics/transfer/lambert-grid';
import { bodyHelio, bodyHelioVel } from '$lib/physics/transfer/helio-state';
import {
  EARTH_ORBIT,
  HELIO_GRID_EPOCH_SIM_DAY,
  MU_SUN,
} from '$lib/physics/transfer/lambert-grid.constants';
import {
  MU_HOST,
  R_HOST,
  lowOrbitRadiusKm,
  moonOrbitRadiusKm,
  type MoonParams,
} from './moon-transfer.constants';

const AU_PER_YR_TO_KMS = 4.7404;

/** Heliocentric elements of the host planet (same shape the porkchop grid uses). */
export interface HostElements {
  /** The host planet's id (its JPL position). */
  id: string;
  a: number;
  meanMotionRadPerDay: number;
}

export interface MoonMissionDv {
  /** Heliocentric Earth→host departure ∆v, km/s. */
  departure: number;
  /** Moon-orbit insertion ∆v, km/s. */
  moi: number;
  /** departure + moi — the value the porkchop cell is shaded by, km/s. */
  total: number;
  /** Arrival v∞ at the host planet, km/s (diagnostic / honesty checks). */
  vInfHost: number;
  /** Speed relative to the moon on arrival, km/s: what a flyby passes at, and what an entry
   *  (Titan) starts from. */
  vInfMoon: number;
  /** How far the arrival comes in out of the moon's orbital plane, deg (#681). */
  outOfPlaneDeg: number;
  /** False when the heliocentric leg has no feasible Lambert solution. */
  feasible: boolean;
}

const INFEASIBLE: MoonMissionDv = {
  departure: DV_FAILED,
  moi: 0,
  total: DV_FAILED,
  vInfHost: 0,
  vInfMoon: 0,
  outOfPlaneDeg: 0,
  feasible: false,
};

/**
 * Multi-leg ∆v for an Earth→moon mission cell. `depDay`/`arrDay` index the
 * heliocentric Earth→host leg (days from epoch), `tofYr` its time of flight
 * (years); `host` are the host planet's heliocentric elements; `moon` its params.
 */
export function interplanetaryMoonDv(
  depDay: number,
  arrDay: number,
  tofYr: number,
  host: HostElements,
  moon: MoonParams,
): MoonMissionDv {
  // ── Leg 1: heliocentric Earth → host planet ──
  // Grid days count from 2026-01-01; the elements are at J2000.
  const t1 = depDay + HELIO_GRID_EPOCH_SIM_DAY;
  const t2 = arrDay + HELIO_GRID_EPOCH_SIM_DAY;
  const sol = lambert(bodyHelio(t1, EARTH_ORBIT), bodyHelio(t2, host), tofYr, MU_SUN);
  if (!sol) return INFEASIBLE;

  // VECTOR hyperbolic excesses (B1): the transfer's velocity (Lagrange f/g) minus Earth's and
  // the host's own velocity on their eccentric orbits. A scalar |vDest − v2| collapses on fast
  // transfers, where the speeds match but the vectors diverge, and v∞ is squared into the
  // well-drop below; "the planet moves tangentially" misses an eccentric host's radial motion.
  const vE = bodyHelioVel(t1, EARTH_ORBIT);
  const vH = bodyHelioVel(t2, host);
  const departure =
    Math.hypot(sol.v1.x - vE.x, sol.v1.y - vE.y, sol.v1.z - vE.z) * AU_PER_YR_TO_KMS;
  const vInfVec = {
    x: (sol.v2.x - vH.x) * AU_PER_YR_TO_KMS,
    y: (sol.v2.y - vH.y) * AU_PER_YR_TO_KMS,
    z: (sol.v2.z - vH.z) * AU_PER_YR_TO_KMS,
  };
  const vInfHost = Math.hypot(vInfVec.x, vInfVec.y, vInfVec.z);

  // ── Leg 2: host well → moon-orbit insertion (patched-conic, in 3D) ──
  // The arrival's direction against the moon's orbital plane on the arrival date (both J2000
  // ecliptic): the best approach the host's gravity allows, the arrival timed to meet the moon.
  const arrival = bestMoonArrival(
    vInfVec,
    moonOrbitPole(moon.id, t2 + SIM_DAY_0_JD),
    MU_HOST[moon.host],
    moonOrbitRadiusKm(moon),
    R_HOST[moon.host],
  );
  const vInfMoon = arrival.vRel;
  const rLo = lowOrbitRadiusKm(moon);
  const moi =
    Math.sqrt(vInfMoon * vInfMoon + (2 * moon.muMoon) / rLo) - Math.sqrt(moon.muMoon / rLo);

  const total = departure + moi;
  if (!isFinite(total)) return INFEASIBLE;
  return {
    departure,
    moi,
    total,
    vInfHost,
    vInfMoon,
    outOfPlaneDeg: arrival.outOfPlaneDeg,
    feasible: true,
  };
}
