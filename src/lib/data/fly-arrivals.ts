import { get } from './core';
import { catalogArrivalsLoaded, setCatalogArrivals } from '$lib/fly/catalog-arrivals';

let pending: Promise<void> | null = null;

/** Fetch the catalog orbiters' arrival conics once (RFC-044 step 6e); resolves when set. */
export function ensureFlyArrivals(): Promise<void> {
  if (catalogArrivalsLoaded()) return Promise.resolve();
  pending ??= get<{ arrivals: never }>('fly-arrivals.json')
    .then(setCatalogArrivals)
    .catch((err: unknown) => {
      pending = null;
      throw err;
    });
  return pending;
}
