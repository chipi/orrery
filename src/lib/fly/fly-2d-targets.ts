import type {
  DestinationId,
  MoonMissionDestId,
} from '$lib/physics/transfer/lambert-grid.constants';
import { MOONS } from '$lib/physics/transfer/moon-transfer.constants';

/**
 * What the 2D canvas draws besides Earth, the origin (G-12a): the active destination; for a
 * planetary-moon flight the host planet plus the named moon; and every body the path flies past
 * (B1). A Sun-target mission keeps no destination body (the scene's Mars is a stand-in there), but
 * its flybys (Parker's Venus) are drawn.
 */
export interface Draw2dTargets {
  /** Body whose orbit ring, live disc and label are drawn; null for a Sun-target mission. */
  bodyId: DestinationId | null;
  /** The named moon drawn on a short ring around the host. */
  moonId: MoonMissionDestId | null;
  /** The other bodies the path passes, in MET order, each with a ring, a disc and a label. */
  flybyIds: DestinationId[];
}

export function select2dTargets(
  activeDestination: DestinationId,
  targetMoon: MoonMissionDestId | null,
  sunTarget: boolean,
  flybys: readonly DestinationId[] = [],
): Draw2dTargets {
  let bodyId: DestinationId | null = activeDestination;
  let moonId: MoonMissionDestId | null = null;
  if (sunTarget) bodyId = null;
  else if (targetMoon) {
    bodyId = MOONS.find((m) => m.id === targetMoon)?.host ?? activeDestination;
    moonId = targetMoon;
  }
  return { bodyId, moonId, flybyIds: flybys.filter((id) => id !== bodyId) };
}

/** Orbital period (days) of a destination moon, for its dot's phase on the short ring. */
export function moonPeriodDays(id: MoonMissionDestId): number {
  return MOONS.find((m) => m.id === id)!.periodDays;
}
