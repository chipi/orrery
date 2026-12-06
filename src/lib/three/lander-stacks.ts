import * as THREE from 'three';

/**
 * Lander stacks shared by /fly's acts: the descent (`descent-landers.ts`) and the cruise
 * (`fly-craft.ts`) fly a lander the same way, with the same parts stowed.
 */

/**
 * Parts stowed in flight and deployed only on the surface (hidden by the descent scene until
 * touchdown): solar arrays, petals and ramps, the rovers' masts and arms, InSight's instruments.
 * By site; a rover's 'rover' group rides on its lander and stays.
 */
export const STOWED: Record<string, readonly string[]> = {
  luna9: ['petals'],
  luna17: ['ramps', 'lid'],
  luna21: ['ramps', 'lid'],
  change3: ['ramps'],
  change4: ['ramps'],
  chandrayaan2: ['ramp', 'ramps', 'rover'],
  chandrayaan3: ['ramp', 'ramps', 'rover'],
  mars3: ['petals', 'rover'],
  phoenix: ['arm'], // the arrays open at arrays_open (descent-models leggedStack)
  insight: ['arm', 'seis', 'hp3', 'seis-tether', 'hp3-tether'],
  // Beagle 2's lid and panels open at petals_open (descent-models buildBeagleStack); the arm never did.
  beagle2: ['arm'],
  // Pathfinder's and MER's petals fly closed and open at petals_open (descent-scene folds them).
  'mars-pathfinder': ['mast', 'ramp', 'bagHeap'],
  spirit: ['mast', 'arm', 'solar-arrays'],
  opportunity: ['mast', 'arm', 'solar-arrays'],
  perseverance: ['mast', 'arm'],
  zhurong: ['ramps', 'mast', 'solar-arrays'],
};

/** Luna 17 and 21: Lunokhod riding the E-8 landing stage, on its deck between the ramps. */
export function lunokhodOnStage(east: Record<string, unknown>): THREE.Group {
  const stage = (east.buildLunaE8LandingStage as () => THREE.Group)();
  // The deck top, measured without the ramps (which slope above it).
  const ramps = stage.getObjectByName('ramps');
  const parent = ramps?.parent;
  ramps?.removeFromParent();
  const deckTop = new THREE.Box3().setFromObject(stage).max.y;
  if (ramps && parent) parent.add(ramps);
  const rover = (east.buildLunokhod as () => THREE.Group)();
  rover.name = 'rover';
  rover.position.y = deckTop;
  stage.add(rover);
  return stage;
}
