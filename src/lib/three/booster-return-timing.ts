/**
 * When a booster return plays, apart from the scene itself: LaunchScene needs these on every
 * launch, while booster-return-scene.ts (and its booster, ship and pad models) is imported only
 * when a flight has a full-frame return (route budget, scripts/route-budget.json).
 */
import { LANDING_HOLD_S } from '$lib/physics/ascent/ascent-physics';
import type { Landing } from './landing-inset';

export type ReturnLauncher = 'falcon-9' | 'new-glenn' | 'falcon-heavy';

/** The return scene for a launch profile, or null when it has none (the inset plays instead). */
export function returnLauncherFor(profileId: string): ReturnLauncher | null {
  return profileId === 'falcon-9' || profileId === 'new-glenn' || profileId === 'falcon-heavy'
    ? profileId
    : null;
}

export type BoosterReturnLanding = Landing & { entryBurnS: number };

/** Seconds the scene opens before the entry burn. */
export const RETURN_LEAD_S = 8;
export const RETURN_HOLD_S = LANDING_HOLD_S;

export function returnWindow(l: BoosterReturnLanding): [number, number] {
  return [l.entryBurnS - RETURN_LEAD_S, l.touchdownS + RETURN_HOLD_S];
}

/** A tower catch with a sourced return (UXD-052 amendment): Super Heavy has no entry burn, so its
 *  sourced boostback dates the return instead. */
export type TowerCatchLanding = Landing & { boostbackEndS: number };

/** The catch opens this long before the landing burn: Flight 5's "Super Heavy is supersonic" mark
 *  (T+6:06) falls 22 s before its landing burn (docs/research/sources/2026-11-30-starship-flight-5-return-sourced.md). */
export const CATCH_LEAD_S = 22;

export function catchWindow(l: TowerCatchLanding): [number, number] {
  return [l.landingBurnS - CATCH_LEAD_S, l.touchdownS + RETURN_HOLD_S];
}
