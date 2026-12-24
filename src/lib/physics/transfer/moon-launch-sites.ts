/**
 * The launch sites of the Earth→Moon chart (RFC-046 decision 2): the six that flew to the Moon.
 * Latitude and longitude from the catalogue (`static/data/fleet/launch-site/*.json`); the allowed launch azimuths
 * or sourced inclinations from each site's `source` (a reference-ledger id, R46–R51). A site's parking-orbit inclinations follow: cos i =
 * sin(azimuth) · cos(latitude), the lowest due east (i = latitude).
 */

import { MU_EARTH_KM3_S2 } from '../util/constants';
import type { MoonSiteId } from './moon-site-ids';

/** LEO parking-orbit radius, km (≈ 200 km altitude above R⊕ 6378 km). */
export const R_LEO = 6578;
/** Circular speed in the LEO parking orbit, km/s (≈ 7.784). */
export const V_LEO_CIRC = Math.sqrt(MU_EARTH_KM3_S2 / R_LEO);

export interface MoonLaunchSite {
  id: MoonSiteId;
  /** The catalogue entry (`static/data/fleet/launch-site/<catalogId>.json`). */
  catalogId: string;
  latDeg: number;
  /** East longitude, deg (the catalogue's): where /fly's flight starts (decision 12). */
  lonDeg: number;
  /** Allowed launch azimuths, degrees from north, clockwise (eastward launches: 0–180)… */
  azimuthsDeg?: [number, number];
  /** …or the site's sourced parking-orbit inclinations alone (Baikonur's standard three). Where no
   *  range is sourced, a flown plane stands in (Sriharikota, Tanegashima, Vostochny): the model
   *  then charges a plane change beyond it that no source says the site needs (ADR-111). */
  inclinationsDeg?: number[];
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
    // R50's 51.73°, to the grid's tenth
    inclinationsDeg: [51.7],
    source: 'R50',
    secondary: true,
  },
  sriharikota: {
    id: 'sriharikota',
    catalogId: 'sriharikota-slp',
    latDeg: 13.7361,
    lonDeg: 80.2354,
    inclinationsDeg: [21.3],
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
    inclinationsDeg: [30.0, 31.0],
    source: 'R49',
  },
};

/** Earth's rotation speed at the equator (km/s): 2π · 6,378.137 km a sidereal day. */
const V_EQUATOR_KMS = (2 * Math.PI * 6378.137) / 86_164.0905;

/**
 * The parking orbit's inclination for a launch azimuth measured on the ground (deg). The rocket's
 * ground velocity plus Earth's rotation (v_eq · cos φ, eastward) is the orbit's inertial velocity,
 * whose heading β sets the plane: cos i = sin β · cos φ. Apollo 11's 72.058° from Kennedy gives
 * 32.9° (flown: 32.521°, R34).
 */
export function inclinationForAzimuth(latDeg: number, azDeg: number): number {
  const cphi = Math.cos(latDeg * DEG);
  const vRot = V_EQUATOR_KMS * cphi;
  const b = azDeg * DEG;
  const vRel = -vRot * Math.sin(b) + Math.sqrt(V_LEO_CIRC ** 2 - (vRot * Math.cos(b)) ** 2);
  const beta = Math.atan2(vRel * Math.sin(b) + vRot, vRel * Math.cos(b));
  return Math.acos(Math.min(1, Math.sin(beta) * cphi)) / DEG;
}

/**
 * What a launch into inclination `incDeg` costs against a due-east launch (km/s, decision 3): above
 * the latitude, the extra speed relative to the ground the rocket must give the same orbit, the
 * orbit's inertial heading β (sin β = cos i / cos φ) taking less of Earth's rotation than due east;
 * below it (Tanegashima's 30.0° from 30.4° N, H-IIA F17's planned orbit), a due-east launch and a dogleg, the plane
 * change 2·v·sin(Δi/2) at the parking orbit's speed.
 */
export function ascentLossKms(site: MoonLaunchSite, incDeg: number): number {
  if (incDeg < site.latDeg) return 2 * V_LEO_CIRC * Math.sin(((site.latDeg - incDeg) * DEG) / 2);
  const cphi = Math.cos(site.latDeg * DEG);
  const vRot = V_EQUATOR_KMS * cphi;
  const sinB = Math.min(1, Math.cos(incDeg * DEG) / cphi);
  const cosB = Math.sqrt(1 - sinB * sinB);
  const vRel = Math.hypot(V_LEO_CIRC * sinB - vRot, V_LEO_CIRC * cosB);
  return vRel - (V_LEO_CIRC - vRot);
}
