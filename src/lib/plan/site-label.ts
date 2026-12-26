import * as m from '$lib/paraglide/messages';
import {
  MOON_SITES,
  MOON_SITE_MISSIONS,
  type MoonSiteId,
} from '$lib/physics/transfer/moon-launch-sites';

/** A launch site's name (a place: translated). */
export function siteName(id: MoonSiteId): string {
  const names: Record<MoonSiteId, () => string> = {
    kennedy: m.plan_site_kennedy,
    baikonur: m.plan_site_baikonur,
    vostochny: m.plan_site_vostochny,
    sriharikota: m.plan_site_sriharikota,
    wenchang: m.plan_site_wenchang,
    tanegashima: m.plan_site_tanegashima,
  };
  return names[id]();
}

/** A LAUNCH SITE option (RFC-046 round 1): name, latitude, flown missions, and "2nd-hand" when its
 *  planes come from a secondary source. */
export function siteOption(id: MoonSiteId, locale: string): string {
  const s = MOON_SITES[id];
  const text = m.plan_site_option({
    site: siteName(id).toUpperCase(),
    lat: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(s.latDeg),
    missions: MOON_SITE_MISSIONS[id],
  });
  return s.secondary ? `${text} · ${m.plan_site_secondary()}` : text;
}
