/**
 * The craft the /fly Earth-orbit coast draws. Its own module because ascent-scene already imports
 * fly-craft, so neither can host it without a cycle.
 */
import type * as THREE from 'three';
import type { EarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';
import { buildGenericPayload } from './ascent-scene';
import { buildCapsuleById } from './capsule-models';
import { fitCraft, flyCraftInOrbit } from './fly-craft';

export function buildOrbitCraft(
  coast: Pick<EarthOrbitCoast, 'missionId' | 'capsuleId' | 'satellite'>,
): THREE.Group {
  // The full showcase craft (CSM, Soyuz, Dragon) when /fly preloaded one; else the capsule.
  const craft = flyCraftInOrbit(coast.missionId);
  if (craft) return fitCraft(craft, craft.children.length > 1 ? 3 : 1.6);
  // A satellite with no model of its own (the Vega payloads, 2026-12-03) takes the generic payload
  // the ascent releases: buildCapsuleById would fall back to a Mercury capsule.
  if (coast.satellite) {
    const g = fitCraft(buildGenericPayload(), 1.6);
    g.userData.orbitCraft = 'generic-payload';
    return g;
  }
  return buildCapsuleById(coast.capsuleId);
}
