/**
 * The launch sites of the Earth→Moon chart (RFC-046 decision 2): the six that flew to the Moon.
 * Latitude and longitude from the catalogue (`static/data/fleet/launch-site/*.json`); the allowed launch azimuths
 * or sourced inclinations from each site's `source` (a reference-ledger id, R46–R51). A site's parking-orbit inclinations follow: cos i =
 * sin(azimuth) · cos(latitude), the lowest due east (i = latitude).
 */

import { MU_EARTH_KM3_S2 } from '../util/constants';
import { circularSpeed, planeChangeDvKms } from '../mechanics/orbits';
import {
  inclinationForAzimuth as inclinationForAzimuthAt,
  steeringLossKms,
} from '../ascent/azimuth';
import type { MoonSiteId } from './moon-site-ids';

/** LEO parking-orbit radius, km (≈ 200 km altitude above R⊕ 6378 km). */
export const R_LEO = 6578;
/** Circular speed in the LEO parking orbit, km/s (≈ 7.784). */
export const V_LEO_CIRC = circularSpeed(R_LEO, MU_EARTH_KM3_S2);

export interface MoonLaunchSite {
  id: MoonSiteId;
  /** The catalogue entry (`static/data/fleet/launch-site/<catalogId>.json`). */
  catalogId: string;
  latDeg: number;
  /** East longitude, deg (the catalogue's): where /fly's flight starts (decision 12). */
  lonDeg: number;
  /** Allowed launch azimuths, degrees from north, clockwise (eastward launches: 0–180)… */
  azimuthsDeg?: [number, number];
  /** …or the site's sourced parking-orbit inclinations alone (Baikonur's standard three). */
  inclinationsDeg?: number[];
  /** True when no primary source for a range was found (Sriharikota, Tanegashima, Vostochny;
   *  searched 2026-12-24 and 2026-12-25: single missions' azimuths and secondary ranges only, e.g.
   *  PSLV-C45's 140° in ISRO's launch kit, MHI's H-IIA User's Manual v4.0 gives none): the site is modelled as reaching any plane from due east (its latitude) to polar,
   *  and `source` is the flown plane, a check, not a limit (ADR-111). */
  noPrimaryRange?: true;
  /** Where the limits come from (a reference-ledger id); `secondary` when not a primary source. */
  source: string;
  secondary?: boolean;
}

// The ids, the default and the parser live in a module of their own, so the data loaders that name
// a site (data/plan.ts) do not pull the sites' physics into every route.
export { DEFAULT_MOON_SITE, MOON_SITE_IDS, parseMoonSite, type MoonSiteId } from './moon-site-ids';

/** The missions each site flew to the Moon (names, never translated): its option's last part. */
export const MOON_SITE_MISSIONS: Record<MoonSiteId, string> = {
  kennedy: 'Apollo, Artemis I',
  baikonur: 'Luna',
  vostochny: 'Luna 25',
  sriharikota: 'Chandrayaan-3',
  wenchang: "Chang'e 5",
  tanegashima: 'SLIM',
};

const DEG = Math.PI / 180;

/**
 * The parking-orbit inclination a site launches into for a transfer plane that needs at least
 * `needDeg` (the Moon's declination at arrival), and whether that plane is reached without a plane
 * change. An azimuth range reaches every inclination from its due-east-most to its farthest; a
 * list reaches only its values.
 */
export function siteInclination(
  site: MoonLaunchSite,
  needDeg: number,
): { incDeg: number; inPlane: boolean } {
  let options: number[];
  if (site.inclinationsDeg) options = [...site.inclinationsDeg].sort((a, b) => a - b);
  else {
    const [azMin, azMax] = site.azimuthsDeg!;
    const inc = (az: number) => inclinationForAzimuth(site.latDeg, az);
    const lo = inc(Math.min(Math.max(90, azMin), azMax));
    const hi = inc(Math.abs(azMin - 90) > Math.abs(azMax - 90) ? azMin : azMax);
    if (needDeg <= hi) return { incDeg: Math.max(lo, needDeg), inPlane: true };
    return { incDeg: hi, inPlane: false };
  }
  // of the sourced planes that reach the Moon's, the one whose ascent costs least
  const reach = options.filter((i) => i >= needDeg);
  if (reach.length === 0) return { incDeg: options[options.length - 1], inPlane: false };
  const cost = (i: number) => ascentLossKms(site, i);
  return { incDeg: reach.reduce((a, b) => (cost(b) < cost(a) ? b : a)), inPlane: true };
}

/** The six sites (RFC-046 decision 2; latitudes from the catalogue, limits from `source`). */
export const MOON_SITES: Record<MoonSiteId, MoonLaunchSite> = {
  kennedy: {
    id: 'kennedy',
    catalogId: 'lc-39a',
    latDeg: 28.6082,
    lonDeg: -80.6041,
    azimuthsDeg: [72, 108],
    source: 'R46',
  },
  baikonur: {
    id: 'baikonur',
    catalogId: 'baikonur-200',
    latDeg: 46.04,
    lonDeg: 63.03,
    inclinationsDeg: [51.5, 64.8, 72.6],
    source: 'R47',
  },
  vostochny: {
    id: 'vostochny',
    catalogId: 'vostochny-1s',
    latDeg: 51.8828,
    lonDeg: 128.3328,
    // no primary range found; Luna 25 flew 51.73° (R50), the first launch there due east
    azimuthsDeg: [0, 90],
    noPrimaryRange: true,
    source: 'R50',
    secondary: true,
  },
  sriharikota: {
    id: 'sriharikota',
    catalogId: 'sriharikota-slp',
    latDeg: 13.7361,
    lonDeg: 80.2354,
    // no primary range found; Chandrayaan-3 flew 21.3° at azimuth 107° (R48)
    azimuthsDeg: [90, 180],
    noPrimaryRange: true,
    source: 'R48',
  },
  wenchang: {
    id: 'wenchang',
    catalogId: 'wenchang-lc-101',
    latDeg: 19.6147,
    lonDeg: 110.9514,
    // R51 gives an inclination range, ~19°–100°+, no azimuths: due east (its latitude) to polar
    azimuthsDeg: [0, 90],
    source: 'R51',
    secondary: true,
  },
  tanegashima: {
    id: 'tanegashima',
    catalogId: 'tanegashima-yoshinobu',
    latDeg: 30.4007,
    lonDeg: 130.9755,
    // no primary range found; H-IIA F17 planned 30.0° (a dogleg), XRISM and SLIM flew 31° (R49)
    azimuthsDeg: [90, 180],
    noPrimaryRange: true,
    source: 'R49',
  },
};

/** The parking orbit's inclination for a launch azimuth flown from latitude `latDeg` (deg), Earth's
 *  rotation counted, at the parking orbit's speed (`ascent/azimuth.ts`). */
export function inclinationForAzimuth(latDeg: number, azDeg: number): number {
  return inclinationForAzimuthAt(latDeg, azDeg, V_LEO_CIRC);
}

/**
 * What a launch into inclination `incDeg` costs against a due-east launch (km/s, decision 3): above
 * the latitude, the extra speed relative to the ground the rocket must give the same orbit, the
 * orbit's inertial heading β (sin β = cos i / cos φ) taking less of Earth's rotation than due east;
 * below it (Tanegashima's 30.0° from 30.4° N, H-IIA F17's planned orbit), a due-east launch and a dogleg, the plane
 * change 2·v·sin(Δi/2) at the parking orbit's speed.
 */
export function ascentLossKms(site: MoonLaunchSite, incDeg: number): number {
  if (incDeg < site.latDeg) return planeChangeDvKms(V_LEO_CIRC, (site.latDeg - incDeg) * DEG);
  return steeringLossKms(site.latDeg, incDeg, V_LEO_CIRC);
}
