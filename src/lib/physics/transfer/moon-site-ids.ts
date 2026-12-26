/** The Moon chart's launch sites by id (RFC-046 decision 2); their limits and physics are
 *  `moon-launch-sites.ts`, which re-exports these. */
export const MOON_SITE_IDS = [
  'kennedy',
  'baikonur',
  'vostochny',
  'sriharikota',
  'wenchang',
  'tanegashima',
] as const;
export type MoonSiteId = (typeof MOON_SITE_IDS)[number];
export const DEFAULT_MOON_SITE: MoonSiteId = 'kennedy';

/** A site from a URL or tool parameter; anything else is the default. */
export function parseMoonSite(v: unknown): MoonSiteId {
  return (MOON_SITE_IDS as readonly unknown[]).includes(v) ? (v as MoonSiteId) : DEFAULT_MOON_SITE;
}
