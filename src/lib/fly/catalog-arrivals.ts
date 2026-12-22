/**
 * Catalog orbiters' arrival acts (RFC-044 step 6e, decision 13): the conics JPL Horizons gives
 * around each insertion (static/data/fly-arrivals.json, scripts/fly/horizons-arrival-conics.ts),
 * flown through the same kernel as a /plan flight.
 */
import {
  EQUATORIAL_RADIUS_KM,
  GM_KM3_S2,
  sphereOfInfluenceKm,
  type ArrivalPlanet,
} from '$lib/physics/transfer/planet-constants';
import type { ArrivalSpec } from './arrival-spec';

export interface CatalogArrival {
  body: ArrivalPlanet;
  periapsisUtc: string;
  vInfKms: number;
  rpKm: number;
  raKm: number;
  predicted?: boolean;
}

let table: Record<string, CatalogArrival> | null = null;

export function setCatalogArrivals(json: { arrivals: Record<string, CatalogArrival> }): void {
  table = json.arrivals;
}

export function catalogArrivalsLoaded(): boolean {
  return table != null;
}

const SIM_EPOCH_MS = Date.UTC(2000, 0, 1);

/** The act for a catalog mission with Horizons conics; none when the data did not load. */
export function catalogArrivalSpec(
  id: string,
  flownDvKms?: number,
  releases?: string,
): ArrivalSpec | null {
  const c = table?.[id];
  if (!c) return null;
  return {
    body: c.body,
    radiusKm: EQUATORIAL_RADIUS_KM[c.body],
    input: {
      mu: GM_KM3_S2[c.body],
      soiKm: sphereOfInfluenceKm(c.body),
      vInf: c.vInfKms,
      kind: 'capture',
      rp: c.rpKm,
      ra: c.raKm,
    },
    ...(releases ? { releases: { name: releases } } : {}),
    catalog: {
      periapsisDay: (Date.parse(c.periapsisUtc) - SIM_EPOCH_MS) / 86_400_000,
      // A planned arrival's Δv is a plan, not a flight: the conics' own.
      ...(flownDvKms && !c.predicted ? { flownDvKms } : {}),
      ...(c.predicted ? { predicted: true } : {}),
    },
  };
}
