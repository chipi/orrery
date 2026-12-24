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
import { arrivalPath, arrivalUAt, type ArrivalInput } from '$lib/physics/transfer/arrival-path';
import { visViva } from '$lib/physics/mechanics/orbits';
import * as m from '$lib/paraglide/messages';
import { destinationLabel } from '$lib/destination-label';
import type { MissionEvent } from '$types/mission';
import type { DescentBody } from '$lib/physics/descent/descent-physics';
import { MU_BODY_M3_S2, R_BODY_M } from '$lib/physics/descent/descent-physics-constants';
import type { PlanSelectionType } from '$lib/fly-mission-apply';
import { horizonsOrbitsLoaded } from '$lib/physics/ephemeris/horizons-orbits';
import { isAnalyticPlanet } from '$lib/physics/ephemeris/planets';
import { NO_LOOPS, type LoopFamily } from '$lib/physics/transfer/loops';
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
  /** A catalog mission's arrival (6e, decision 13): conics fit to JPL Horizons, periapsis on the
   *  sim day Horizons gives (a /plan flight's is its arrival day), the burn as flown where sourced. */
  catalog?: { periapsisDay: number; flownDvKms?: number; predicted?: boolean };
  /** A probe the orbiter carried and released before arrival (Mars Express' Beagle 2): its own
   *  descent act follows this one. A spacecraft name, the same in every language. */
  releases?: { name: string; enteredBeforeBurn?: boolean };
  /** A moon's pass inside the arrival that reshaped the hyperbola (decision 17: Galileo at Io). The
   *  act's first leg (`input`) ends at the moon's orbit; this second leg leaves it on the new
   *  hyperbola into the burn. `day`: the pass's sim day. */
  assist?: { moon: string; day: number; altKm: number; input: ArrivalInput };
  /** An arrival on an ion engine (decision 18: Dawn): no conic, the flown positions (fetched with
   *  the act, `data`), from capture to one turn of the first science orbit. */
  spiral?: {
    path: string;
    captureDay: number;
    scienceDay: number;
    endDay: number;
    captureKm: number;
    scienceRadiusKm: number;
    periodS: number;
    data?: import('./spiral-path').SpiralData;
  };
}

export interface ReferenceLander {
  missionId: string;
  /** 'entry': through an atmosphere (the act ends at the interface); 'powered': an airless landing
   *  on Chandrayaan-3's engines (the act ends in orbit; decision 11). */
  kind: 'entry' | 'powered' | 'touch';
  /** A powered landing the lander cannot make here, and why (the integrator's verdict). */
  noLanding?: 'thrust' | 'propellant';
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
  mars: {
    missionId: 'curiosity',
    kind: 'entry',
    name: 'Curiosity',
    entryAngleDeg: 15.474,
    flownKms: 5.8454,
  },
  venus: {
    missionId: 'venera-13',
    kind: 'entry',
    name: 'Venera 13',
    entryAngleDeg: 19.5,
    flownKms: 11.2,
  },
  titan: { missionId: 'huygens', kind: 'entry', name: 'Huygens', entryAngleDeg: 65, flownKms: 6 },
};

/** Pluto and the small bodies sit on JPL Horizons orbits, fetched data: when /fly's load of them
 *  failed, there is no arrival speed to compute, so no act (the cruise ends as before). */
function orbitKnown(dest: string): boolean {
  return horizonsOrbitsLoaded() || isAnalyticPlanet(dest);
}

export function planArrivalSpec(
  dest: string,
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
  targetMoon?: string,
  family: LoopFamily = NO_LOOPS,
): ArrivalSpec | null {
  if (!orbitKnown(dest)) return null;
  if (targetMoon) return moonTripSpec(targetMoon, type, depDay, tofDays);
  if (dest === 'bennu') {
    if (type === 'FLYBY') return null;
    const v = vInfPair(depDay, depDay + tofDays, DESTINATIONS.bennu, family);
    if (!v) return null;
    return {
      body: 'bennu' as ArrivalPlanet,
      radiusKm: R_BODY_M.bennu / 1000,
      input: rendezvousInput('bennu', v.arr),
      ...(type === 'LANDING' ? { lander: touchLander('bennu') } : {}),
    };
  }
  if (type === 'LANDING') {
    if (dest === 'mars' || dest === 'venus') return entrySpec(dest, depDay, tofDays, family);
    // An airless planet or dwarf planet: captured as for an orbit, then Chandrayaan-3's descent.
    const orbit = planArrivalSpec(dest, 'ORBIT', depDay, tofDays, undefined, family);
    return orbit ? { ...orbit, lander: poweredLander(dest) } : null;
  }
  if (!isArrivalPlanet(dest)) return null;
  // The arrival speed as missionDv takes it (lambert-grid's vInfPair), without loading the whole
  // mission formula into /fly's first load.
  const body = DESTINATIONS[dest as keyof typeof DESTINATIONS];
  const v = body ? vInfPair(depDay, depDay + tofDays, body, family) : null;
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
 *  orbit 100 km up (their Hill spheres are ~17 and ~21 km): their leg is a rendezvous. */
function moonTripSpec(
  id: string,
  type: PlanSelectionType,
  depDay: number,
  tofDays: number,
): ArrivalSpec | null {
  const moon = MOONS.find((x) => x.id === id);
  if (!moon) return null;
  // Titan's landing goes through its air (Huygens); the airless moons' on Chandrayaan-3's engines.
  if (type === 'FLYBY') return null;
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
    ...(type === 'LANDING'
      ? {
          lander:
            moon.id === 'titan'
              ? REFERENCE_LANDERS.titan
              : moon.id === 'phobos' || moon.id === 'deimos'
                ? touchLander(moon.id)
                : poweredLander(moon.id),
        }
      : {}),
  };
}

/** A rendezvous holds 20 km above a small body's surface, Hayabusa2's home position at Ryugu,
 *  except at Bennu, where it holds where OSIRIS-REx first orbited (Orbital A from 2018-12-31, 1.6 to
 *  2.1 km from Bennu's centre, NASA): each body's catalog mission (decision 5). */
export const STATION_ALT_KM = 20;
const STATION_RADIUS_KM: Partial<Record<DescentBody, number>> = { bennu: 1.75 };

/** A small body's touch-and-go (decision 5): OSIRIS-REx's at Bennu as flown; Hayabusa2's (it touched
 *  Ryugu) at Phobos and Deimos, at their gravity. */
export function touchLander(body: string): ReferenceLander {
  return body === 'bennu'
    ? {
        missionId: 'osiris-rex',
        kind: 'touch',
        name: 'OSIRIS-REx',
        entryAngleDeg: 90,
        flownKms: 0.0001,
      }
    : {
        missionId: 'hayabusa2',
        kind: 'touch',
        name: 'Hayabusa2',
        entryAngleDeg: 90,
        flownKms: 0.000034,
      };
}

/** The rendezvous at a small body: from 50 station distances out to the station, matching its
 *  speed there (the burn /plan prices as "Match {body}'s speed"). */
export function rendezvousInput(body: DescentBody, vInf: number): ArrivalInput {
  const rp = STATION_RADIUS_KM[body] ?? R_BODY_M[body] / 1000 + STATION_ALT_KM;
  return { mu: MU_BODY_M3_S2[body] / 1e9, soiKm: rp * 50, vInf, kind: 'rendezvous', rp };
}

/** Where Chandrayaan-3, as built, cannot land from a 100 × 30 km orbit (decision 11), and why: the
 *  descent integrator's verdict, which a test re-runs. Every other airless body it lands on. */
export const POWERED_NO_LANDING: Readonly<Record<string, 'thrust' | 'propellant'>> = {
  mercury: 'thrust',
  ganymede: 'propellant',
};

/** Where an airless landing's descent starts at `body`: the 30 km low point of a 100 × 30 km orbit,
 *  as Chandrayaan-3's did at the Moon, at that body's speed there (m/s). */
export function poweredDescentStartMs(body: DescentBody): number {
  const mu = MU_BODY_M3_S2[body];
  const R = R_BODY_M[body];
  const rp = R + 30_000;
  const a = (rp + R + 100_000) / 2;
  return visViva(rp, a, mu);
}

/** The airless landing's lander: Chandrayaan-3, the catalog's robotic Moon landing (decision 5). */
export function poweredLander(body: string): ReferenceLander {
  return {
    missionId: 'chandrayaan3',
    kind: 'powered',
    name: 'Chandrayaan-3',
    entryAngleDeg: 1.9,
    flownKms: 1.683,
    ...(POWERED_NO_LANDING[body] ? { noLanding: POWERED_NO_LANDING[body] } : {}),
  };
}

/** A landing through Mars's or Venus's air: down to the entry interface at the reference lander's
 *  angle; none when the trip would enter faster than any entry flown there (/plan refuses those). */
function entrySpec(
  dest: string,
  depDay: number,
  tofDays: number,
  family: LoopFamily = NO_LOOPS,
): ArrivalSpec | null {
  if (dest !== 'mars' && dest !== 'venus') return null;
  const v = vInfPair(depDay, depDay + tofDays, DESTINATIONS[dest], family);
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
        note: m.fly_arrival_cap_moon_soi({ host: body, moon }),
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
  if (spec.lander?.kind === 'entry' && !spec.moon) {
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
  if (path.kind === 'rendezvous') {
    return [
      {
        met: tofDays + path.tStart / 86400,
        label: m.hud_approach(),
        note: m.fly_arrival_cap_rdv_approach({ body }),
        type: 'nominal',
      },
      {
        met: tofDays,
        label: m.fly_arrival_row_rdv(),
        note: m.fly_arrival_cap_rdv({
          body,
          dv: path.dv.toFixed(2),
          dist:
            path.rp - spec.radiusKm < 10
              ? (path.rp - spec.radiusKm).toFixed(1)
              : Math.round(path.rp - spec.radiusKm).toLocaleString(),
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

/** The first leg's share of an act with a moon pass (Galileo: approach to Io, then Io to JOI). */
export const ASSIST_LEG_SHARE = 0.4;

/** The sim days the act spans, from the sphere of influence to the end of its first orbit (or its
 *  end): one conic's periapsis on Horizons' time or the flight's arrival day; with a moon pass, the
 *  pass joins the two legs. */
export function arrivalActDays(spec: ArrivalSpec, arrDay: number): { start: number; end: number } {
  if (spec.spiral) return { start: spec.spiral.captureDay, end: spec.spiral.endDay };
  const p = arrivalPath(spec.input);
  if (spec.assist) {
    const p2 = arrivalPath(spec.assist.input);
    return {
      start: spec.assist.day - (p.tEnd - p.tStart) / 86400,
      end: spec.assist.day + (p2.tEnd - p2.tStart) / 86400,
    };
  }
  const peri = spec.catalog?.periapsisDay ?? arrDay;
  return { start: peri + p.tStart / 86400, end: peri + p.tEnd / 86400 };
}

/** The act's playback fraction at a sim day inside it: a wall event the act plays (JOI) opens it
 *  there. */
export function arrivalUAtDay(spec: ArrivalSpec, day: number, arrDay: number): number {
  if (spec.spiral) {
    const { captureDay, endDay } = spec.spiral;
    return Math.min(1, Math.max(0, (day - captureDay) / (endDay - captureDay)));
  }
  const p = arrivalPath(spec.input);
  if (spec.assist) {
    if (day < spec.assist.day)
      return ASSIST_LEG_SHARE * arrivalUAt(p, p.tEnd - (spec.assist.day - day) * 86400);
    const p2 = arrivalPath(spec.assist.input);
    return (
      ASSIST_LEG_SHARE +
      (1 - ASSIST_LEG_SHARE) * arrivalUAt(p2, p2.tStart + (day - spec.assist.day) * 86400)
    );
  }
  return arrivalUAt(p, (day - (spec.catalog?.periapsisDay ?? arrDay)) * 86400);
}
