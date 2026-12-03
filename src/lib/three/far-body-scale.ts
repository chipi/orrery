/**
 * The helio scene draws every planet at the orrery's overview size (Earth 2.6 units at 80 units/AU,
 * about 1,900× true), which reads right from above the ecliptic. In a flyby shot the camera sits
 * by one body, and the others at that size read as neighbours: BepiColombo's first Mercury flyby
 * showed Earth and the Moon over Mercury's shoulder from 104 million km. During a flyby every body
 * but the one flown past is drawn no wider than `FAR_BODY_MAX_RAD` from the camera, a point of
 * light, as it would be.
 */

/** Angular radius (rad) of a body the flyby is not about: about 2 px at a 50° field on 800 px. */
export const FAR_BODY_MAX_RAD = 0.0026;

/** The Sun's radius in AU (696,000 km). In a flyby it is drawn at this true size: from Mercury,
 *  1.4° across (Earth sees 0.53°); at the overview size it filled a quarter of the frame behind BepiColombo's last
 *  Mercury pass (storyboard 10). */
export const SUN_TRUE_RADIUS_AU = 0.004652;

/** The scale a body of `radius` (scene units, at scale 1) `dist` from the camera takes so it is no
 *  wider than `maxRad`, never above its own `base` scale. */
export function farBodyScale(
  radius: number,
  dist: number,
  base = 1,
  maxRad = FAR_BODY_MAX_RAD,
): number {
  if (!(radius > 0)) return base;
  return Math.min(base, (maxRad * dist) / radius);
}
