import { moonPhasesLoaded, registerMoonPhases } from '$lib/physics/ephemeris/moon-phases';

let pending: Promise<void> | null = null;

/**
 * Load the moons' orbital-longitude fit (ADR-112) for /fly's and /explore's decorative moons, once.
 * It is its own chunk, so the routes' JS doesn't carry it (route budgets).
 */
export function ensureMoonPhases(): Promise<void> {
  if (moonPhasesLoaded()) return Promise.resolve();
  pending ??= import('$lib/physics/ephemeris/moon-phases.generated')
    .then((m) => registerMoonPhases(m.MOON_PHASES))
    .catch((err: unknown) => {
      pending = null;
      throw err;
    });
  return pending;
}
