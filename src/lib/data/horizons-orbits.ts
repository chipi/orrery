import { get } from './core';
import { horizonsOrbitsLoaded, setHorizonsOrbits } from '$lib/physics/ephemeris/horizons-orbits';

let pending: Promise<void> | null = null;

/** Fetch the JPL Horizons snapshots once (Pluto and the small bodies); resolves when set. */
export function ensureHorizonsOrbits(): Promise<void> {
  if (horizonsOrbitsLoaded()) return Promise.resolve();
  pending ??= get<{ bodies: unknown }>('small-body-orbits.json')
    .then(setHorizonsOrbits)
    .catch((err: unknown) => {
      pending = null;
      throw err;
    });
  return pending;
}
