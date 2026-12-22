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
import { MOONS, moonOrbitRadiusKm } from '$lib/physics/transfer/moon-transfer.constants';
import type { ArrivalSpec } from './arrival-spec';

export interface CatalogArrival {
  body: ArrivalPlanet;
  periapsisUtc: string;
  vInfKms: number;
  hyperbolaRpKm: number;
  rpKm: number;
  raKm: number;
  predicted?: boolean;
  assist?: { moon: string; utc: string; altKm: number; vInfKms: number };
}

let table: Record<string, CatalogArrival> | null = null;

export function setCatalogArrivals(json: { arrivals: Record<string, CatalogArrival> }): void {
  table = json.arrivals;
}

export function catalogArrivalsLoaded(): boolean {
  return table != null;
}

const SIM_EPOCH_MS = Date.UTC(2000, 0, 1);
const simDayOf = (utc: string) => (Date.parse(utc) - SIM_EPOCH_MS) / 86_400_000;

/** The act for a catalog mission with Horizons conics; none when the data did not load. */
export function catalogArrivalSpec(
  id: string,
  flownDvKms?: number,
  releases?: { name: string; enteredBeforeBurn?: boolean },
): ArrivalSpec | null {
  const c = table?.[id];
  if (!c) return null;
  const mu = GM_KM3_S2[c.body];
  const capture = (soiKm: number, vInf: number) =>
    ({ mu, soiKm, vInf, kind: 'capture', rp: c.rpKm, ra: c.raKm }) as const;
  const moon = c.assist && MOONS.find((x) => x.id === c.assist!.moon);
  // Galileo: the approach ends at Io's orbit; Io's pass hands the second hyperbola the burn.
  const assist =
    c.assist && moon
      ? {
          moon: c.assist.moon,
          day: simDayOf(c.assist.utc),
          altKm: c.assist.altKm,
          input: capture(moonOrbitRadiusKm(moon), c.assist.vInfKms),
        }
      : undefined;
  return {
    body: c.body,
    radiusKm: EQUATORIAL_RADIUS_KM[c.body],
    input: assist
      ? {
          mu,
          soiKm: sphereOfInfluenceKm(c.body),
          vInf: c.vInfKms,
          kind: 'meet',
          rp: c.hyperbolaRpKm,
          endRadiusKm: assist.input.soiKm,
        }
      : capture(sphereOfInfluenceKm(c.body), c.vInfKms),
    ...(assist ? { assist } : {}),
    ...(releases ? { releases } : {}),
    catalog: {
      periapsisDay: simDayOf(c.periapsisUtc),
      // A planned arrival's Δv is a plan, not a flight: the conics' own.
      ...(flownDvKms && !c.predicted ? { flownDvKms } : {}),
      ...(c.predicted ? { predicted: true } : {}),
    },
  };
}
