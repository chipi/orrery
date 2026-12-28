/**
 * What a mission burns after leaving Earth's parking orbit (RFC-044): the one cost /plan's cells,
 * its exact-date readout, the Lab and MCP read. A mission is a destination, a type (Orbit, Landing,
 * Flyby) and the dates; its burns are:
 *
 *   departure — from the 200 km parking orbit to the transfer: √(v∞² + 2µ⊕/r) − √(µ⊕/r)
 *               (the Earth→Moon chart's TLI, from the same orbit);
 *   capture   — at a planet, into a long ellipse at periapsis: periapsis 1.1 radii, apoapsis a third
 *               of the sphere of influence (/plan's one rule; real missions keep their own orbits);
 *   rendezvous — at Bennu, Phobos or Deimos, matching its speed: the arrival v∞ (Ceres, Vesta and
 *               Psyche are captured like a planet, decision 20);
 *   moon insertion — at a planet's moon, the best 3D approach into a 100 km orbit (#681);
 *   descent   — from that orbit to an airless surface (a Hohmann fall, then the touchdown speed);
 *   entry-landing — Venus, Mars and Titan: the atmosphere brakes, the lander pays only its last part;
 *               an entry faster than any flown there is no landing (`limit`).
 *
 * A flyby burns nothing at the destination. The transfer is the one 3D Lambert solver (ADR-108).
 */
import { DEFAULT_MOON_SITE, MOON_SITES, type MoonSiteId } from './moon-launch-sites';
import { NO_LOOPS, familyFor, type LoopFamily } from './loops';
import { circularSpeed, visViva } from '../mechanics/orbits';
import { vInfPair } from './lambert-grid';
import { captureBurn, ENTRY_CEILING_KMS, ENTRY_RADIUS_KM, planCaptureOrbit } from './capture';
import {
  DESTINATIONS,
  isMoonMissionDest,
  type DestinationId,
  type PlanDestinationId,
} from './lambert-grid.constants';
import { geoTransferDv } from './lambert-geocentric';
import { MU_EARTH, MU_MOON, R_LEO, R_LLO, V_LEO_CIRC } from './lambert-geocentric-grid.constants';
import { interplanetaryMoonDv } from './moon-transfer';
import {
  MOONS,
  MU_HOST,
  lowOrbitRadiusKm,
  moonOrbitRadiusKm,
  type MoonParams,
} from './moon-transfer.constants';
import {
  EQUATORIAL_RADIUS_KM,
  GM_KM3_S2,
  isArrivalPlanet,
  type ArrivalPlanet,
} from './planet-constants';

export type MissionKind = 'ORBIT' | 'LANDING' | 'FLYBY';

export type BurnKind =
  | 'departure'
  | 'capture'
  | 'rendezvous'
  | 'moon-insertion'
  | 'lunar-insertion'
  | 'descent'
  | 'entry-landing';

export interface Burn {
  kind: BurnKind;
  /** km/s */
  dv: number;
}

export interface MissionDv {
  feasible: boolean;
  burns: Burn[];
  /** The sum of the burns, km/s: what a /plan cell is shaded by. */
  total: number;
  /** Launch energy of the transfer, km²/s² (what a rocket's payload-versus-C3 curve is read at). */
  c3: number | null;
  /** Hyperbolic excess at departure and arrival, km/s (the arrival speed a flyby passes at). */
  vInfDep: number | null;
  vInfArr: number | null;
  /** A moon trip: how far the arrival comes in out of the moon's plane, deg. */
  outOfPlaneDeg?: number;
  /** A landing through an atmosphere: the speed at its edge, km/s (it sizes the heat shield). */
  entrySpeed?: number;
  /** Why a transfer that exists is still no mission: the entry is faster than any flown. */
  limit?: 'entry-speed';
}

const INFEASIBLE: MissionDv = {
  feasible: false,
  burns: [],
  total: NaN,
  c3: null,
  vInfDep: null,
  vInfArr: null,
};

/** The propulsive part of an atmospheric landing (km/s): the burns after the atmosphere and the
 *  parachute have done the braking. Mars: ~0.3 km/s, derived for an MSL-class lander (390 kg of
 *  hydrazine, 298 kg used, Isp ~220 s assumed; drag removes >99 % of the energy, Grover, Cichy &
 *  Desai, NTRS 20080034655) — no primary figure was found. Venus and Titan: none (Venera, Vega and
 *  Huygens landed on drag, parachutes and a crush ring or a parachute alone). */
export const ENTRY_LANDING_KMS: Record<string, number> = { mars: 0.3, venus: 0, titan: 0 };
export { ENTRY_CEILING_KMS, ENTRY_RADIUS_KM };

/** An entry-landing: departure plus the propulsive part, if the entry is no faster than flown. */
function entryLanding(
  body: string,
  dep: Burn,
  vInf: number,
  mu: number,
  leg: Partial<MissionDv>,
): MissionDv {
  const entrySpeed = Math.sqrt(vInf * vInf + (2 * mu) / ENTRY_RADIUS_KM[body]);
  const m = done([dep, { kind: 'entry-landing', dv: ENTRY_LANDING_KMS[body] }], {
    ...leg,
    entrySpeed,
  });
  return entrySpeed > ENTRY_CEILING_KMS[body] ? { ...m, feasible: false, limit: 'entry-speed' } : m;
}

/** Departure burn from the parking orbit for a hyperbolic excess `vInf` (km/s). */
export function departureBurn(vInf: number): number {
  return Math.sqrt(vInf * vInf + (2 * MU_EARTH) / R_LEO) - V_LEO_CIRC;
}

export { captureBurn, planCaptureOrbit };

/** /plan's capture orbit as a reader sees it: the lowest point above the surface, the farthest from
 *  the centre (km) and the period (days). */
export function planCaptureOrbitSummary(id: ArrivalPlanet): {
  periapsisAltKm: number;
  apoapsisKm: number;
  periodDays: number;
} {
  const { rp, ra } = planCaptureOrbit(id);
  const a = (rp + ra) / 2;
  return {
    periapsisAltKm: rp - EQUATORIAL_RADIUS_KM[id],
    apoapsisKm: ra,
    periodDays: (2 * Math.PI * Math.sqrt((a * a * a) / GM_KM3_S2[id])) / 86400,
  };
}

/** From a circular orbit of radius `r` to the surface at radius `R`: a Hohmann fall, then the
 *  touchdown burn that cancels the speed at the surface (impulsive). */
export function descentFromCircular(mu: number, r: number, R: number): number {
  const aFall = (r + R) / 2;
  const vc = circularSpeed(r, mu);
  const vApo = visViva(r, aFall, mu);
  const vPeri = visViva(R, aFall, mu);
  return vc - vApo + vPeri;
}

/** The low point the Moon descent starts from (km above the surface): Apollo's powered-descent
 *  initiation, 14.9 km (its descent profile). */
export const MOON_PDI_ALT_KM = 15;
/**
 * The powered descent from MOON_PDI_ALT_KM to touchdown (km/s): the kernel's descent integrator
 * (integrateDescent, the one /fly lands with) flying Apollo 11's descent profile from the low point
 * of the descent orbit, gravity losses included. A constant so /plan carries the number and not
 * the integrator; mission-dv.test recomputes it with the integrator and holds the two together
 * (operator F2, 2026-12-25). Apollo 11's flown descent was 6,930 ft/s = 2.112 km/s (Mission Report
 * Table 7-V, REFERENCE_CASES.apollo11.poweredDescentDv): the integrator flies 1.0 % more.
 */
export const MOON_POWERED_DESCENT_KMS = 2.1336;

/**
 * A Moon landing from the circular orbit of radius `r` (km/s): the descent-orbit burn down to
 * MOON_PDI_ALT_KM, then the powered descent (MOON_POWERED_DESCENT_KMS). Apollo 11 flew about
 * 2.09 km/s for the two (~23 + ~2,065 m/s); this gives 2.153.
 */
export function moonLandingFromCircular(mu: number, r: number, R: number): number {
  const rp = R + MOON_PDI_ALT_KM;
  const doi = circularSpeed(r, mu) - visViva(r, (r + rp) / 2, mu);
  return doi + MOON_POWERED_DESCENT_KMS;
}

/** From the periapsis `rp` of an ellipse with apoapsis `ra` to the surface at `R`. */
function descentFromEllipse(mu: number, rp: number, ra: number, R: number): number {
  const aFall = (rp + R) / 2;
  const vp = visViva(rp, (rp + ra) / 2, mu);
  const vApo = visViva(rp, aFall, mu);
  const vPeri = visViva(R, aFall, mu);
  return vp - vApo + vPeri;
}

const sum = (burns: Burn[]) => burns.reduce((s, b) => s + b.dv, 0);
const done = (burns: Burn[], extra: Partial<MissionDv>): MissionDv => {
  const total = sum(burns);
  return {
    feasible: Number.isFinite(total),
    burns,
    total,
    c3: null,
    vInfDep: null,
    vInfArr: null,
    ...extra,
  };
};

export const MISSION_KINDS: readonly MissionKind[] = ['ORBIT', 'LANDING', 'FLYBY'];

/** The burns of a mission to `dest` of type `kind`, leaving `depDay` (days from 2026-01-01) and
 *  flying `tofDays`. Pluto and the small bodies need the Horizons orbits loaded. */
export function missionDv(
  dest: PlanDestinationId,
  kind: MissionKind,
  depDay: number,
  tofDays: number,
  family: LoopFamily = NO_LOOPS,
  site: MoonSiteId = DEFAULT_MOON_SITE,
): MissionDv {
  return missionDvAll(dest, depDay, tofDays, family, site)[kind] ?? INFEASIBLE;
}

/** Every type a destination allows, from one transfer: a gas giant has no Landing. `family`: the
 *  loops round the Sun first (RFC-045), for the loop destinations only; the Moon and the moon trips
 *  ignore it. `site`: the Moon's launch site (RFC-046); the other destinations ignore it. */
export function missionDvAll(
  dest: PlanDestinationId,
  depDay: number,
  tofDays: number,
  family: LoopFamily = NO_LOOPS,
  site: MoonSiteId = DEFAULT_MOON_SITE,
): Partial<Record<MissionKind, MissionDv>> {
  if (dest === 'moon') return earthMoon(depDay, tofDays, site);
  if (isMoonMissionDest(dest))
    return planetMoon(
      MOONS.find((m) => m.id === dest)!,
      depDay,
      tofDays,
    );
  const body = DESTINATIONS[dest as DestinationId];
  if (!body) return {};
  const v = vInfPair(depDay, depDay + tofDays, body, familyFor(dest, family));
  if (!isArrivalPlanet(dest)) {
    // Bennu: its gravity is negligible, so orbiting or landing is matching its speed.
    const rendezvous = (): MissionDv =>
      v
        ? done(
            [
              { kind: 'departure', dv: departureBurn(v.dep) },
              { kind: 'rendezvous', dv: v.arr },
            ],
            legOf(v),
          )
        : INFEASIBLE;
    return { ORBIT: rendezvous(), LANDING: rendezvous(), FLYBY: flyby(v) };
  }
  const out: Partial<Record<MissionKind, MissionDv>> = { FLYBY: flyby(v) };
  const mu = GM_KM3_S2[dest];
  const R = EQUATORIAL_RADIUS_KM[dest];
  const { rp, ra } = planCaptureOrbit(dest);
  const dep = (vv: { dep: number }): Burn => ({ kind: 'departure', dv: departureBurn(vv.dep) });
  out.ORBIT = v
    ? done([dep(v), { kind: 'capture', dv: captureBurn(v.arr, mu, rp, ra) }], legOf(v))
    : INFEASIBLE;
  if (GAS_GIANTS.has(dest)) return out;
  if (!v) out.LANDING = INFEASIBLE;
  else if (dest in ENTRY_LANDING_KMS) out.LANDING = entryLanding(dest, dep(v), v.arr, mu, legOf(v));
  else
    out.LANDING = done(
      [
        dep(v),
        { kind: 'capture', dv: captureBurn(v.arr, mu, rp, ra) },
        { kind: 'descent', dv: descentFromEllipse(mu, rp, ra, R) },
      ],
      legOf(v),
    );
  return out;
}

const GAS_GIANTS = new Set(['jupiter', 'saturn', 'uranus', 'neptune']);

const legOf = (v: { dep: number; arr: number }) => ({
  c3: v.dep * v.dep,
  vInfDep: v.dep,
  vInfArr: v.arr,
});

function flyby(v: { dep: number; arr: number } | null): MissionDv {
  return v ? done([{ kind: 'departure', dv: departureBurn(v.dep) }], legOf(v)) : INFEASIBLE;
}

function earthMoon(
  depDay: number,
  tofDays: number,
  site: MoonSiteId,
): Partial<Record<MissionKind, MissionDv>> {
  const t = geoTransferDv(depDay, tofDays, MOON_SITES[site]);
  if (!t.feasible) return { ORBIT: INFEASIBLE, LANDING: INFEASIBLE, FLYBY: INFEASIBLE };
  // The departure: the TLI (any plane change folded in) plus what reaching the transfer's plane cost
  // the ascent against a due-east launch (RFC-046 decision 3).
  const tli: Burn = { kind: 'departure', dv: t.tli + t.ascentLoss };
  // Launch energy of the trans-lunar orbit (negative: it stays bound to Earth).
  const leg = { c3: t.depSpeedKms * t.depSpeedKms - (2 * MU_EARTH) / R_LEO };
  const loi: Burn = { kind: 'lunar-insertion', dv: t.loi };
  const descent: Burn = {
    kind: 'descent',
    dv: moonLandingFromCircular(MU_MOON, R_LLO, R_LLO - 100),
  };
  return {
    ORBIT: done([tli, loi], leg),
    LANDING: done([tli, loi, descent], leg),
    FLYBY: done([tli], leg),
  };
}

/** The radius inside which a moon, not its planet, holds an orbit (Hill), km. */
export function hillRadiusKm(moon: MoonParams): number {
  return moonOrbitRadiusKm(moon) * Math.cbrt(moon.muMoon / (3 * MU_HOST[moon.host]));
}

function planetMoon(
  moon: MoonParams,
  depDay: number,
  tofDays: number,
): Partial<Record<MissionKind, MissionDv>> {
  const host = DESTINATIONS[moon.host as DestinationId];
  const t = interplanetaryMoonDv(depDay, depDay + tofDays, tofDays / 365.25, host, moon);
  if (!t.feasible) return { ORBIT: INFEASIBLE, LANDING: INFEASIBLE, FLYBY: INFEASIBLE };
  const leg = {
    c3: t.vInfDep * t.vInfDep,
    vInfDep: t.vInfDep,
    vInfArr: t.vInfMoon,
    outOfPlaneDeg: t.outOfPlaneDeg,
  };
  const dep: Burn = { kind: 'departure', dv: departureBurn(t.vInfDep) };
  if (lowOrbitRadiusKm(moon) > hillRadiusKm(moon)) {
    // Phobos and Deimos hold nothing 100 km up (their Hill spheres are ~17 and ~21 km): arriving
    // is matching their speed, as at a small body.
    const rendezvous = done([dep, { kind: 'rendezvous', dv: t.vInfMoon }], leg);
    return { ORBIT: rendezvous, LANDING: rendezvous, FLYBY: done([dep], leg) };
  }
  const moi: Burn = { kind: 'moon-insertion', dv: t.moi };
  const landing =
    moon.id in ENTRY_LANDING_KMS
      ? entryLanding(moon.id, dep, t.vInfMoon, moon.muMoon, leg)
      : done(
          [
            dep,
            moi,
            {
              kind: 'descent',
              dv: descentFromCircular(moon.muMoon, lowOrbitRadiusKm(moon), moon.radiusKm),
            },
          ],
          leg,
        );
  return { ORBIT: done([dep, moi], leg), LANDING: landing, FLYBY: done([dep], leg) };
}
