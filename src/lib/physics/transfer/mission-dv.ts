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
import { vInfPair } from './lambert-grid';
import {
  DESTINATIONS,
  isMoonMissionDest,
  type DestinationId,
  type PlanDestinationId,
} from './lambert-grid.constants';
import { geoTransferDv } from './lambert-geocentric';
import { MU_EARTH, MU_MOON, R_LEO, R_LLO } from './lambert-geocentric-grid.constants';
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
  sphereOfInfluenceKm,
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
/** The fastest atmospheric entry flown at each body (km/s, inertial, at its entry interface): a
 *  landing that would arrive faster has no flown heat shield and is no landing (RFC-044 Q18).
 *  Mars: Pathfinder 7.264 km/s at radius 3522.2 km (Braun et al., AIAA 97-3663, NTRS 19980030782).
 *  Venus: Venera 8 (1972), about 11.6 km/s, above the Pioneer Venus probes' 11.54 at 200 km (A.
 *  Girija, Planetary Entry Probe Dataset, arXiv 2308.07005, Fig. 6; the Soviet figures carry about
 *  ±0.1 km/s; the science review, 2026-12-21). Titan: Huygens, about
 *  6 km/s at the 1270 km interface (ESA, Huygens descent timeline). */
export const ENTRY_CEILING_KMS: Record<string, number> = { mars: 7.264, venus: 11.6, titan: 6 };
/** Entry interface radius (km), where each ceiling was measured. */
const ENTRY_RADIUS_KM: Record<string, number> = {
  mars: 3522.2,
  venus: 6051.8 + 200,
  titan: 2574.7 + 1270,
};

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
  return Math.sqrt(vInf * vInf + (2 * MU_EARTH) / R_LEO) - Math.sqrt(MU_EARTH / R_LEO);
}

/** Capture at periapsis `rp` from `vInf` into an ellipse of apoapsis `ra` (km, km/s). */
export function captureBurn(vInf: number, mu: number, rp: number, ra: number): number {
  const a = (rp + ra) / 2;
  return Math.sqrt(vInf * vInf + (2 * mu) / rp) - Math.sqrt(mu * (2 / rp - 1 / a));
}

/** /plan's capture ellipse at a planet: periapsis 1.1 radii, apoapsis a third of the sphere of
 *  influence (km). */
export function planCaptureOrbit(id: ArrivalPlanet): { rp: number; ra: number } {
  return { rp: 1.1 * EQUATORIAL_RADIUS_KM[id], ra: sphereOfInfluenceKm(id) / 3 };
}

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
  const vc = Math.sqrt(mu / r);
  const vApo = Math.sqrt(mu * (2 / r - 2 / (r + R)));
  const vPeri = Math.sqrt(mu * (2 / R - 2 / (r + R)));
  return vc - vApo + vPeri;
}

/** From the periapsis `rp` of an ellipse with apoapsis `ra` to the surface at `R`. */
function descentFromEllipse(mu: number, rp: number, ra: number, R: number): number {
  const vp = Math.sqrt(mu * (2 / rp - 2 / (rp + ra)));
  const vApo = Math.sqrt(mu * (2 / rp - 2 / (rp + R)));
  const vPeri = Math.sqrt(mu * (2 / R - 2 / (rp + R)));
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
): MissionDv {
  return missionDvAll(dest, depDay, tofDays)[kind] ?? INFEASIBLE;
}

/** Every type a destination allows, from one transfer: a gas giant has no Landing. */
export function missionDvAll(
  dest: PlanDestinationId,
  depDay: number,
  tofDays: number,
): Partial<Record<MissionKind, MissionDv>> {
  if (dest === 'moon') return earthMoon(depDay, tofDays);
  if (isMoonMissionDest(dest))
    return planetMoon(
      MOONS.find((m) => m.id === dest)!,
      depDay,
      tofDays,
    );
  const body = DESTINATIONS[dest as DestinationId];
  if (!body) return {};
  const v = vInfPair(depDay, depDay + tofDays, body);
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

function earthMoon(depDay: number, tofDays: number): Partial<Record<MissionKind, MissionDv>> {
  const t = geoTransferDv(depDay, tofDays);
  if (!t.feasible) return { ORBIT: INFEASIBLE, LANDING: INFEASIBLE, FLYBY: INFEASIBLE };
  const tli: Burn = { kind: 'departure', dv: t.tli };
  // Launch energy of the trans-lunar orbit (negative: it stays bound to Earth).
  const vAfter = t.tli + Math.sqrt(MU_EARTH / R_LEO);
  const leg = { c3: vAfter * vAfter - (2 * MU_EARTH) / R_LEO };
  const loi: Burn = { kind: 'lunar-insertion', dv: t.loi };
  const descent: Burn = { kind: 'descent', dv: descentFromCircular(MU_MOON, R_LLO, R_LLO - 100) };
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
  // `departure` here is the departure v∞ (ADR-086's leg 1).
  const leg = {
    c3: t.departure * t.departure,
    vInfDep: t.departure,
    vInfArr: t.vInfMoon,
    outOfPlaneDeg: t.outOfPlaneDeg,
  };
  const dep: Burn = { kind: 'departure', dv: departureBurn(t.departure) };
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
