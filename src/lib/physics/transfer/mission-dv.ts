/**
 * What a mission burns after leaving Earth's parking orbit (RFC-044): the one cost /plan's cells,
 * its exact-date readout, the Lab and MCP read. A mission is a destination, a type (Orbit, Landing,
 * Flyby) and the dates; its burns are:
 *
 *   departure — from the 200 km parking orbit to the transfer: √(v∞² + 2µ⊕/r) − √(µ⊕/r)
 *               (the Earth→Moon chart's TLI, from the same orbit);
 *   capture   — at a planet, into a long ellipse at periapsis: periapsis 1.1 radii, apoapsis a third
 *               of the sphere of influence (/plan's one rule; real missions keep their own orbits);
 *   rendezvous — at a small body, matching its speed: the arrival v∞;
 *   moon insertion — at a planet's moon, the best 3D approach into a 100 km orbit (#681);
 *   descent   — from that orbit to an airless surface (a Hohmann fall, then the touchdown speed);
 *   entry-landing — Venus, Mars and Titan: the atmosphere brakes, the lander pays only its last part.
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
import { MOONS, lowOrbitRadiusKm, type MoonParams } from './moon-transfer.constants';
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
/** Entry interface altitude (km) for the entry-speed readout. */
const ENTRY_ALTITUDE_KM: Record<string, number> = { mars: 125, venus: 200, titan: 1270 };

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

/** The burns of a mission to `dest` of type `kind`, leaving `depDay` (days from 2026-01-01) and
 *  flying `tofDays`. Pluto and the small bodies need the Horizons orbits loaded. */
export function missionDv(
  dest: PlanDestinationId,
  kind: MissionKind,
  depDay: number,
  tofDays: number,
): MissionDv {
  if (dest === 'moon') return earthMoon(kind, depDay, tofDays);
  if (isMoonMissionDest(dest))
    return planetMoon(
      MOONS.find((m) => m.id === dest)!,
      kind,
      depDay,
      tofDays,
    );

  const body = DESTINATIONS[dest as DestinationId];
  if (!body) return INFEASIBLE;
  const v = vInfPair(depDay, depDay + tofDays, body);
  if (!v) return INFEASIBLE;
  const leg = { c3: v.dep * v.dep, vInfDep: v.dep, vInfArr: v.arr };
  const burns: Burn[] = [{ kind: 'departure', dv: departureBurn(v.dep) }];
  if (kind === 'FLYBY') return done(burns, leg);

  if (!isArrivalPlanet(dest)) {
    // A small body: its gravity is negligible, so orbiting or landing is matching its speed.
    burns.push({ kind: 'rendezvous', dv: v.arr });
    return done(burns, leg);
  }
  const mu = GM_KM3_S2[dest];
  const R = EQUATORIAL_RADIUS_KM[dest];
  if (kind === 'LANDING' && dest in ENTRY_LANDING_KMS) {
    burns.push({ kind: 'entry-landing', dv: ENTRY_LANDING_KMS[dest] });
    const rEntry = R + ENTRY_ALTITUDE_KM[dest];
    return done(burns, { ...leg, entrySpeed: Math.sqrt(v.arr * v.arr + (2 * mu) / rEntry) });
  }
  const { rp, ra } = planCaptureOrbit(dest);
  burns.push({ kind: 'capture', dv: captureBurn(v.arr, mu, rp, ra) });
  if (kind === 'LANDING') burns.push({ kind: 'descent', dv: descentFromEllipse(mu, rp, ra, R) });
  return done(burns, leg);
}

function earthMoon(kind: MissionKind, depDay: number, tofDays: number): MissionDv {
  const t = geoTransferDv(depDay, tofDays);
  if (!t.feasible) return INFEASIBLE;
  const burns: Burn[] = [{ kind: 'departure', dv: t.tli }];
  if (kind !== 'FLYBY') burns.push({ kind: 'lunar-insertion', dv: t.loi });
  if (kind === 'LANDING')
    burns.push({ kind: 'descent', dv: descentFromCircular(MU_MOON, R_LLO, R_LLO - 100) });
  return done(burns, {});
}

function planetMoon(
  moon: MoonParams,
  kind: MissionKind,
  depDay: number,
  tofDays: number,
): MissionDv {
  const host = DESTINATIONS[moon.host as DestinationId];
  const t = interplanetaryMoonDv(depDay, depDay + tofDays, tofDays / 365.25, host, moon);
  if (!t.feasible) return INFEASIBLE;
  // `departure` here is the departure v∞ (ADR-086's leg 1).
  const leg = {
    c3: t.departure * t.departure,
    vInfDep: t.departure,
    vInfArr: t.vInfHost,
    outOfPlaneDeg: t.outOfPlaneDeg,
  };
  const burns: Burn[] = [{ kind: 'departure', dv: departureBurn(t.departure) }];
  if (kind === 'FLYBY') return done(burns, leg);
  if (kind === 'LANDING' && moon.id in ENTRY_LANDING_KMS) {
    burns.push({ kind: 'entry-landing', dv: ENTRY_LANDING_KMS[moon.id] });
    return done(burns, leg);
  }
  burns.push({ kind: 'moon-insertion', dv: t.moi });
  if (kind === 'LANDING') {
    const r = lowOrbitRadiusKm(moon);
    burns.push({ kind: 'descent', dv: descentFromCircular(moon.muMoon, r, moon.radiusKm) });
  }
  return done(burns, leg);
}
