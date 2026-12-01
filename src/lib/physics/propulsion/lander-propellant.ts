import type { PropellantClass } from './propellant';

/**
 * What each powered landing burns, by the descent scene's `siteId`, as the class its flame is drawn
 * by (engine-plume.ts `PLUME_LOOK`): the Apollo LM's Aerozine 50, Luna's nitric acid and UDMH, Blue
 * Moon's hydrogen, the hydrazine monopropellant of the Mars landers, the solid RAD rockets, Raptor's
 * methane (W8, 2026-11-30). The evidence for each is in `lander-propellant-sources.ts`. A lander
 * missing here has no source that names its propellant (Chang'e 3-6's 7500 N engine, ispace's
 * landers, Mars 3's braking rocket, the Voskhod and Shenzhou soft-landing engines): it keeps the
 * default flame rather than a guessed one.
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
};

/** The class a lander's landing engine burns, or null when no source names it. */
export function landerPropellantClassOf(siteId: string): PropellantClass | null {
  return LANDER_PROPELLANT_CLASS[siteId] ?? null;
}
