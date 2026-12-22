/**
 * The arrival act as legs (RFC-044 step 6c): one leg for a planet (approach, burn or pass, first
 * orbit), two for a moon trip (decision 3): the host-centred leg down to the moon's orbit, then the
 * moon-centred leg, the insertion into a 100 km orbit from the moon-relative speed the kernel's 3D
 * arrival gives (`interplanetaryMoonDv`, the same number /plan prices). Loaded with the act, not in
 * /fly's first load.
 */
import { arrivalClock, arrivalPath, type ArrivalPath } from '$lib/physics/transfer/arrival-path';
import { interplanetaryMoonDv } from '$lib/physics/transfer/moon-transfer';
import { MOONS, lowOrbitRadiusKm, MU_HOST } from '$lib/physics/transfer/moon-transfer.constants';
import { DESTINATIONS, type PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';
import { CLOSE_WINDOW_S } from '$lib/orbital/arrival-director';
import { ENTRY_RADIUS_KM } from '$lib/physics/transfer/capture';
import { R_BODY_M } from '$lib/physics/descent/descent-physics-constants';
import { ASSIST_LEG_SHARE, rendezvousInput, type ArrivalSpec } from './arrival-spec';
import { spiralPath } from './spiral-path';
import type { DescentBody } from '$lib/physics/descent/descent-physics';

export interface ArrivalLeg {
  body: PlanDestinationId;
  radiusKm: number;
  path: ArrivalPath;
  /** Playback fraction 0..1 within the leg → seconds from the leg's periapsis. */
  clock: (u: number) => number;
  /** The leg's share of the act's bar. */
  share: number;
  /** Real seconds from the act's start (the host's sphere of influence) to the leg's start. */
  startS: number;
  /** The moon leg: the host leg's arrival angle out of the moon's plane (deg). */
  outOfPlaneDeg?: number;
  /** The host leg of a moon trip: the moon it meets, and its orbit. */
  meets?: { id: PlanDestinationId; orbitRadiusKm: number };
}

/** The host leg's share of a moon trip's act: the moon frame (the burn and the orbit) gets more. */
export const HOST_LEG_SHARE = 0.4;

export function arrivalLegs(spec: ArrivalSpec): ArrivalLeg[] {
  if (spec.spiral?.data) {
    // Dawn (decision 18): the flown positions, played at an even pace (no burn to slow for).
    const sp = spec.spiral;
    const scienceIndex = Math.round(((sp.scienceDay - sp.captureDay) * 86400) / sp.data!.stepS);
    const path = spiralPath(sp.data!, spec.input.mu, scienceIndex, sp.scienceRadiusKm, sp.periodS);
    return [
      {
        body: spec.body,
        radiusKm: spec.radiusKm,
        path,
        clock: (u) => path.tStart + Math.min(1, Math.max(0, u)) * (path.tEnd - path.tStart),
        share: 1,
        startS: 0,
      },
    ];
  }
  const first = arrivalPath(spec.input);
  const host: ArrivalLeg = {
    body: spec.body,
    radiusKm: spec.radiusKm,
    path: first,
    clock: arrivalClock(first, CLOSE_WINDOW_S),
    share: spec.moon ? HOST_LEG_SHARE : 1,
    startS: 0,
  };
  if (spec.assist) {
    // A moon's pass inside the arrival (decision 17, Galileo at Io): one frame, two conics, the
    // first ending at the moon's orbit where the pass hands over.
    const second = arrivalPath(spec.assist.input);
    host.share = ASSIST_LEG_SHARE;
    host.meets = {
      id: spec.assist.moon as PlanDestinationId,
      orbitRadiusKm: spec.assist.input.soiKm,
    };
    return [
      host,
      {
        body: spec.body,
        radiusKm: spec.radiusKm,
        path: second,
        clock: arrivalClock(second, CLOSE_WINDOW_S),
        share: 1 - ASSIST_LEG_SHARE,
        startS: first.tEnd - first.tStart,
      },
    ];
  }
  if (!spec.moon) return [host];
  const moon = MOONS.find((x) => x.id === spec.moon!.id)!;
  const { depDay, tofDays } = spec.moon;
  const k = interplanetaryMoonDv(
    depDay,
    depDay + tofDays,
    tofDays / 365.25,
    DESTINATIONS[moon.host as keyof typeof DESTINATIONS],
    moon,
  );
  const rLo = lowOrbitRadiusKm(moon);
  // The moon's sphere of influence in the host's field (Laplace): where its leg begins.
  const aMoon = spec.input.rp!;
  const soiMoon = aMoon * Math.pow(moon.muMoon / MU_HOST[moon.host], 0.4);
  // A landing (Titan) falls to its entry interface at the reference lander's angle; an orbit is
  // the insertion into the 100 km orbit.
  const small = moon.id === 'phobos' || moon.id === 'deimos';
  const second = arrivalPath(
    small
      ? rendezvousInput(moon.id as DescentBody, k.vInfMoon)
      : spec.lander?.kind === 'entry'
        ? {
            mu: moon.muMoon,
            soiKm: soiMoon,
            vInf: k.vInfMoon,
            kind: 'entry',
            entryRadiusKm: ENTRY_RADIUS_KM[moon.id],
            entryAngleDeg: spec.lander.entryAngleDeg,
          }
        : { mu: moon.muMoon, soiKm: soiMoon, vInf: k.vInfMoon, kind: 'capture', rp: rLo, ra: rLo },
  );
  host.meets = { id: moon.id as PlanDestinationId, orbitRadiusKm: aMoon };
  return [
    host,
    {
      body: moon.id as PlanDestinationId,
      radiusKm: small ? R_BODY_M[moon.id as DescentBody] / 1000 : moon.radiusKm,
      path: second,
      clock: arrivalClock(second, CLOSE_WINDOW_S),
      share: 1 - HOST_LEG_SHARE,
      startS: first.tEnd - first.tStart,
      outOfPlaneDeg: k.outOfPlaneDeg,
    },
  ];
}

/** The leg the act is in at playback fraction `u`, and where in it. */
export function legAt(
  legs: ArrivalLeg[],
  u: number,
): { leg: ArrivalLeg; index: number; t: number; sinceStartS: number } {
  let start = 0;
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    const end = start + leg.share;
    if (u < end || i === legs.length - 1) {
      const local = Math.min(1, Math.max(0, (u - start) / leg.share));
      const t = leg.clock(local);
      return { leg, index: i, t, sinceStartS: leg.startS + (t - leg.path.tStart) };
    }
    start = end;
  }
  throw new Error('no legs');
}
