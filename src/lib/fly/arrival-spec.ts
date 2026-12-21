/**
 * Which /fly flights get the planet-centred arrival act (RFC-044 step 6), and the numbers it flies:
 * the body, the arrival v∞ from the trip's own dates (`missionDv`), and /plan's capture rule (the
 * same orbit /plan prices). Step 6a: a /plan Orbit flight to a body captured like a planet (the
 * planets, Ceres, Vesta, Psyche); 6b: a /plan Flyby of one. Moons, landings and real missions
 * follow (6c–6e).
 */
import { planCaptureOrbit } from '$lib/physics/transfer/capture';
import { vInfPair } from '$lib/physics/transfer/lambert-grid';
import { DESTINATIONS } from '$lib/physics/transfer/lambert-grid.constants';
import {
  EQUATORIAL_RADIUS_KM,
  GM_KM3_S2,
  isArrivalPlanet,
  sphereOfInfluenceKm,
  type ArrivalPlanet,
} from '$lib/physics/transfer/planet-constants';
import { arrivalPath, type ArrivalInput } from '$lib/physics/transfer/arrival-path';
import * as m from '$lib/paraglide/messages';
import { destinationLabel } from '$lib/destination-label';
import type { MissionEvent } from '$types/mission';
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
  if (type === 'LANDING' || targetMoon || !isArrivalPlanet(dest)) return null;
  // The arrival speed as missionDv takes it (lambert-grid's vInfPair), without loading the whole
  // mission formula into /fly's first load.
  const body = DESTINATIONS[dest as keyof typeof DESTINATIONS];
  const v = body ? vInfPair(depDay, depDay + tofDays, body) : null;
  if (!v) return null;
  return {
    body: dest,
    radiusKm: EQUATORIAL_RADIUS_KM[dest],
    input: {
      mu: GM_KM3_S2[dest],
      soiKm: sphereOfInfluenceKm(dest),
      vInf: v.arr,
      // A flyby passes at the capture rule's periapsis (decision 9): /plan's flyby has no distance of
      // its own, its cost does not depend on one.
      ...(type === 'FLYBY'
        ? { kind: 'flyby' as const, rp: planCaptureOrbit(dest).rp }
        : { kind: 'capture' as const, ...planCaptureOrbit(dest) }),
    },
  };
}

/** The CAPCOM wall's rows for a /plan flight's arrival (decision 8): the sphere-of-influence entry
 *  and the burn at periapsis, at the act's own times (MET days; periapsis at the flight time). */
export function planArrivalEvents(spec: ArrivalSpec, tofDays: number): MissionEvent[] {
  const path = arrivalPath(spec.input);
  const body = destinationLabel(spec.body);
  const alt = Math.round(path.rp - spec.radiusKm).toLocaleString();
  const flyby = path.kind === 'flyby';
  return [
    {
      met: tofDays + path.tStart / 86400,
      label: m.fly_arrival_beat_soi(),
      note: flyby
        ? m.fly_arrival_cap_flyby_approach({ body, alt })
        : m.fly_arrival_cap_approach({ body, alt }),
      type: 'nominal',
    },
    {
      met: tofDays,
      label: flyby ? m.fly_arrival_beat_closest() : m.fly_arrival_beat_burn(),
      note: flyby
        ? m.fly_arrival_cap_flyby({ body, deg: Math.round(path.turnDeg ?? 0).toLocaleString() })
        : m.fly_arrival_cap_burn({ body, dv: path.dv.toFixed(2) }),
      type: 'nominal',
    },
  ];
}
