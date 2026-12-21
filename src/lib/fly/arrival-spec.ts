/**
 * Which /fly flights get the planet-centred arrival act (RFC-044 step 6), and the numbers it flies:
 * the body, the arrival v∞ from the trip's own dates (`missionDv`), and /plan's capture rule (the
 * same orbit /plan prices). Step 6a: a /plan Orbit flight to a body captured like a planet (the
 * planets, Ceres, Vesta, Psyche). Flybys, moons, landings and real missions follow (6b–6e).
 */
import { missionDv, planCaptureOrbit } from '$lib/physics/transfer/mission-dv';
import {
  EQUATORIAL_RADIUS_KM,
  GM_KM3_S2,
  isArrivalPlanet,
  sphereOfInfluenceKm,
  type ArrivalPlanet,
} from '$lib/physics/transfer/planet-constants';
import type { ArrivalInput } from '$lib/physics/transfer/arrival-path';
import type { PlanSelectionType } from '$lib/fly-mission-apply';

export interface ArrivalSpec {
  body: ArrivalPlanet;
  radiusKm: number;
  input: ArrivalInput;
}

export function planArrivalSpec(
  dest: string,
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
  targetMoon?: string,
): ArrivalSpec | null {
  if (type !== 'ORBIT' || targetMoon || !isArrivalPlanet(dest)) return null;
  const m = missionDv(dest, 'ORBIT', depDay, tofDays);
  if (!m.feasible || m.vInfArr == null) return null;
  return {
    body: dest,
    radiusKm: EQUATORIAL_RADIUS_KM[dest],
    input: {
      mu: GM_KM3_S2[dest],
      soiKm: sphereOfInfluenceKm(dest),
      vInf: m.vInfArr,
      kind: 'capture',
      ...planCaptureOrbit(dest),
    },
  };
}
