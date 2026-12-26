/** Rocky rubble-pile small bodies with no bespoke map yet borrow Phobos, a real asteroid-like rocky
 *  surface, as an honest stand-in rather than a blank sphere. */
const ROCKY_STAND_IN = new Set([
  'itokawa',
  'ryugu',
  'bennu',
  'eros',
  'comet_67p',
  // no map in the texture pack yet
  'ceres',
  'vesta',
  'psyche',
]);

/** The texture pack's name for a body's 2k map (`/textures/2k_<name>.jpg`): Venus by its cloud
 *  tops, Earth by its day map (there is no 2k_earth.jpg), a rocky small body by the stand-in. */
export function bodyTextureName(id: string): string {
  if (id === 'venus') return 'venus_atmosphere';
  if (id === 'earth') return 'earth_daymap';
  return ROCKY_STAND_IN.has(id) ? 'phobos' : id;
}
