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
import { SIM_DAY_EPOCH_MS } from '$lib/physics/util/constants';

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

/** An arrival on an ion engine (Dawn, decision 18): the flown positions' summary. */
export interface CatalogSpiral {
  body: ArrivalPlanet;
  path: string;
  captureUtc: string;
  captureKm: number;
  scienceUtc: string;
  scienceRadiusKm: number;
  periodS: number;
  endUtc: string;
}

let table: Record<string, CatalogArrival> | null = null;
let spirals: Record<string, CatalogSpiral[]> = {};

export function setCatalogArrivals(json: {
  arrivals: Record<string, CatalogArrival>;
  spirals?: Record<string, CatalogSpiral[]>;
}): void {
  table = json.arrivals;
  spirals = json.spirals ?? {};
}

/** A mission's arrival acts in order: Dawn's two spirals, or one act from the conics. */
export function catalogArrivalSpecs(
  id: string,
  flownDvKms?: number,
  releases?: { name: string; enteredBeforeBurn?: boolean },
): ArrivalSpec[] {
  const sp = spirals[id];
  if (sp)
    return sp.map((x) => {
      const captureDay = simDayOf(x.captureUtc);
      return {
        body: x.body,
        radiusKm: EQUATORIAL_RADIUS_KM[x.body],
        input: { mu: GM_KM3_S2[x.body], soiKm: x.captureKm, vInf: 0, kind: 'spiral' },
        spiral: {
          path: x.path,
          captureDay,
          scienceDay: simDayOf(x.scienceUtc),
          endDay: simDayOf(x.endUtc),
          captureKm: x.captureKm,
          scienceRadiusKm: x.scienceRadiusKm,
          periodS: x.periodS,
        },
        catalog: { periapsisDay: captureDay },
      };
    });
  const one = catalogArrivalSpec(id, flownDvKms, releases);
  return one ? [one] : [];
}

export function catalogArrivalsLoaded(): boolean {
  return table != null;
}

const simDayOf = (utc: string) => (Date.parse(utc) - SIM_DAY_EPOCH_MS) / 86_400_000;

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

/** The films that stay at their planet after the act (RFC-044 step 6g, decision 19): the tour's
 *  data file and whether the planet has rings. */
const TOURS: Readonly<Record<string, { path: string; rings: boolean }>> = {
  juno: { path: 'fly-tours/juno.json', rings: false },
  cassini: { path: 'fly-tours/cassini.json', rings: true },
  galileo: { path: 'fly-tours/galileo.json', rings: false },
};

export function catalogTour(id: string | undefined): { path: string; rings: boolean } | null {
  return (id && TOURS[id]) || null;
}
