/**
 * Which /fly flights get the planet-centred arrival act (RFC-044 step 6), and the numbers it flies:
 * the body, the arrival v∞ from the trip's own dates (`missionDv`), and /plan's capture rule (the
 * same orbit /plan prices). Step 6a: a /plan Orbit flight to a body captured like a planet (the
 * planets, Ceres, Vesta, Psyche); 6b: a /plan Flyby of one. Moons, landings and real missions
 * follow (6c–6e).
 */
import {
  ENTRY_CEILING_KMS,
  ENTRY_RADIUS_KM,
  planCaptureOrbit,
} from '$lib/physics/transfer/capture';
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
import {
  MOONS,
  lowOrbitRadiusKm,
  moonOrbitRadiusKm,
} from '$lib/physics/transfer/moon-transfer.constants';
import type { MoonMissionDestId } from '$lib/physics/transfer/lambert-grid.constants';

export interface ArrivalSpec {
  /** The body the act's first frame is centred on (a moon trip's host). */
  body: ArrivalPlanet;
  radiusKm: number;
  input: ArrivalInput;
  /** A moon trip (6c): the host leg above ends at the moon's orbit; the moon leg (its moon-relative
   *  speed from the kernel's 3D arrival) is computed by the act, on demand. */
  moon?: { id: MoonMissionDestId; depDay: number; tofDays: number };
  /** A landing through an atmosphere (6d): the act ends at the entry interface, and the descent
   *  act flies this catalog mission's descent at the trip's entry speed (decisions 4, 5, 10). */
  lander?: ReferenceLander;
}

export interface ReferenceLander {
  missionId: string;
  /** The lander's name: a spacecraft name, the same in every language. */
  name: string;
  /** Its flown entry angle below the horizon (deg), from its descent profile. */
  entryAngleDeg: number;
  /** Its flown entry speed (km/s), from the same profile. */
  flownKms: number;
}

/** The catalog landing each atmospheric body's /plan landing flies (decision 5): Curiosity is
 *  /plan's default Mars payload. The angles and speeds are the profiles' own (a test holds them). */
export const REFERENCE_LANDERS: Readonly<Record<'mars' | 'venus' | 'titan', ReferenceLander>> = {
  mars: { missionId: 'curiosity', name: 'Curiosity', entryAngleDeg: 15.474, flownKms: 5.8454 },
  venus: { missionId: 'venera-13', name: 'Venera 13', entryAngleDeg: 19.5, flownKms: 11.2 },
  titan: { missionId: 'huygens', name: 'Huygens', entryAngleDeg: 65, flownKms: 6 },
};

export function planArrivalSpec(
  dest: string,
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
  targetMoon?: string,
): ArrivalSpec | null {
  if (targetMoon) return moonTripSpec(targetMoon, type, depDay, tofDays);
  if (type === 'LANDING') return entrySpec(dest, depDay, tofDays);
  if (!isArrivalPlanet(dest)) return null;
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

/** A moon trip's host leg: down the host's well to the moon's orbit. Phobos and Deimos hold no
 *  orbit 100 km up (their Hill spheres are ~17 and ~21 km): theirs is a rendezvous, in 6d. */
function moonTripSpec(
  id: string,
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
): ArrivalSpec | null {
  const moon = MOONS.find((x) => x.id === id);
  if (!moon || moon.id === 'phobos' || moon.id === 'deimos') return null;
  // Titan's landing goes through its air (Huygens); the airless moons' landings come later in 6d.
  if (type === 'FLYBY' || (type === 'LANDING' && moon.id !== 'titan')) return null;
  const host = moon.host as ArrivalPlanet;
  const v = vInfPair(depDay, depDay + tofDays, DESTINATIONS[host]);
  if (!v || !isFinite(lowOrbitRadiusKm(moon))) return null;
  return {
    body: host,
    radiusKm: EQUATORIAL_RADIUS_KM[host],
    input: {
      mu: GM_KM3_S2[host],
      soiKm: sphereOfInfluenceKm(host),
      vInf: v.arr,
      kind: 'meet',
      rp: moonOrbitRadiusKm(moon),
    },
    moon: { id: moon.id as MoonMissionDestId, depDay, tofDays },
    ...(type === 'LANDING' ? { lander: REFERENCE_LANDERS.titan } : {}),
  };
}

/** A landing through Mars's or Venus's air: down to the entry interface at the reference lander's
 *  angle; none when the trip would enter faster than any entry flown there (/plan refuses those). */
function entrySpec(dest: string, depDay: number, tofDays: number): ArrivalSpec | null {
  if (dest !== 'mars' && dest !== 'venus') return null;
  const v = vInfPair(depDay, depDay + tofDays, DESTINATIONS[dest]);
  if (!v) return null;
  const mu = GM_KM3_S2[dest];
  const re = ENTRY_RADIUS_KM[dest];
  if (Math.sqrt(v.arr * v.arr + (2 * mu) / re) > ENTRY_CEILING_KMS[dest]) return null;
  const lander = REFERENCE_LANDERS[dest];
  return {
    body: dest,
    radiusKm: EQUATORIAL_RADIUS_KM[dest],
    input: {
      mu,
      soiKm: sphereOfInfluenceKm(dest),
      vInf: v.arr,
      kind: 'entry',
      entryRadiusKm: re,
      entryAngleDeg: lander.entryAngleDeg,
    },
    lander,
  };
}

/** The CAPCOM wall's rows for a /plan flight's arrival (decision 8): the sphere-of-influence entry
 *  and the burn at periapsis, at the act's own times (MET days; periapsis at the flight time). */
export function planArrivalEvents(spec: ArrivalSpec, tofDays: number): MissionEvent[] {
  const path = arrivalPath(spec.input);
  const body = destinationLabel(spec.body);
  const alt = Math.round(path.rp - spec.radiusKm).toLocaleString();
  if (spec.moon) {
    const moon = destinationLabel(spec.moon.id);
    return [
      {
        met: tofDays + path.tStart / 86400,
        label: m.fly_arrival_beat_soi(),
        note: m.fly_arrival_cap_moon_meet({ moon }),
        type: 'nominal',
      },
      {
        met: tofDays,
        label: m.fly_arrival_beat_meet({ body: moon.toUpperCase() }),
        note: m.fly_arrival_cap_moon_meet({ moon }),
        type: 'nominal',
      },
    ];
  }
  if (spec.lander && !spec.moon) {
    return [
      {
        met: tofDays + path.tStart / 86400,
        label: m.fly_arrival_beat_soi(),
        note: m.fly_arrival_cap_entry_approach({
          body,
          deg: spec.lander.entryAngleDeg.toFixed(1),
          lander: spec.lander.name,
        }),
        type: 'nominal',
      },
      {
        met: tofDays + path.tEnd / 86400,
        label: m.fly_arrival_beat_entry(),
        note: m.fly_arrival_cap_entry({
          body,
          alt: Math.round(spec.input.entryRadiusKm! - spec.radiusKm).toLocaleString(),
          lander: spec.lander.name,
          v: (path.entrySpeed ?? 0).toFixed(2),
          flown: spec.lander.flownKms.toFixed(2),
        }),
        type: 'nominal',
      },
    ];
  }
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
