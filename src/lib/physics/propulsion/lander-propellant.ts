import type { PropellantClass } from './propellant';

/**
 * What each powered landing burns, by the descent scene's `siteId`, as the class its flame is drawn
 * by (engine-plume.ts `PLUME_LOOK`): the Apollo LM's Aerozine 50, Luna's nitric acid and UDMH, Blue
 * Moon's hydrogen, the hydrazine monopropellant of the Mars landers, the solid RAD rockets, Raptor's
 * methane (W8, 2026-11-30). The evidence for each is in `lander-propellant-sources.ts`. Chang'e 3-6
 * and ispace's landers are "bipropellant" with the pair not named, drawn hypergolic; Voskhod and
 * Shenzhou fire solid soft-landing motors (operator 2026-12-01, W8-S13). Mars 3's braking rocket
 * has no source and keeps the default flame rather than a guessed one.
 */
export const LANDER_PROPELLANT_CLASS: Record<string, PropellantClass> = {
  apollo11: 'hypergolic',
  apollo12: 'hypergolic',
  apollo14: 'hypergolic',
  apollo15: 'hypergolic',
  apollo16: 'hypergolic',
  apollo17: 'hypergolic',
  artemis4: 'methalox',
  'starship-demo': 'methalox',
  'starship-flight-5': 'methalox',
  'starship-mars-crew': 'methalox',
  artemis5: 'hydrolox',
  'blue-moon-mk1': 'hydrolox',
  beresheet: 'hypergolic',
  'blue-ghost-m1': 'hypergolic',
  chandrayaan3: 'hypergolic',
  chandrayaan2: 'hypergolic',
  curiosity: 'hydrazine',
  perseverance: 'hydrazine',
  'im-1': 'methalox',
  'im-2': 'methalox',
  insight: 'hydrazine',
  phoenix: 'hydrazine',
  schiaparelli: 'hydrazine',
  viking1: 'hydrazine',
  'viking1-lander': 'hydrazine',
  luna9: 'hypergolic',
  luna16: 'hypergolic',
  luna17: 'hypergolic',
  luna21: 'hypergolic',
  luna24: 'hypergolic',
  'mars-pathfinder': 'solid',
  spirit: 'solid',
  opportunity: 'solid',
  tianwen1: 'hypergolic',
  zhurong: 'hypergolic',
  slim: 'hypergolic',
  'soyuz-11': 'solid',
  'soyuz-19': 'solid',
  'soyuz-t-15': 'solid',
  'soyuz-tm-31': 'solid',
  change3: 'hypergolic',
  change4: 'hypergolic',
  change5: 'hypergolic',
  change6: 'hypergolic',
  'hakuto-r-m1': 'hypergolic',
  'ispace-m2': 'hypergolic',
  'voskhod-1': 'solid',
  'voskhod-2': 'solid',
  'shenzhou-1': 'solid',
  'shenzhou-12': 'solid',
};

/** The class a lander's landing engine burns, or null when no source names it. */
export function landerPropellantClassOf(siteId: string): PropellantClass | null {
  return LANDER_PROPELLANT_CLASS[siteId] ?? null;
}
