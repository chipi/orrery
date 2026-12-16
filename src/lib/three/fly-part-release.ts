import * as THREE from 'three';
import { beatSpan, type FlightBeat } from '$lib/fly/flight-beats';

/**
 * A part a beat releases (`releases`: Galileo's probe, Huygens off Cassini): the craft flies
 * without it from the beat's moment on, and through the rest of the beat a copy drifts off from
 * where it sat, away from the craft's centre. The drift is not to scale: at the real separation
 * speeds (tens of centimetres a second) the probe would not visibly move in the beat.
 */

/** Craft sizes (the bounding diagonal, booms included) the copy drifts over the rest of its beat:
 *  at 1.6 Galileo's probe left the frame before the beat ended. */
const DRIFT_SIZES = 0.6;

export interface Release {
  part: THREE.Object3D;
  /** 0 at the release, 1 at the beat's end. */
  t: number;
}

/** Hide in `craft` each part released by `metS` (show it again before); the release in
 *  progress, or null. */
export function applyReleases(
  craft: THREE.Object3D,
  beats: readonly FlightBeat[],
  metS: number,
): Release | null {
  let active: Release | null = null;
  for (const b of beats) {
    if (!b.releases) continue;
    const part = craft.getObjectByName(b.releases);
    if (!part) continue;
    part.visible = metS < b.metS;
    const { to } = beatSpan(b);
    if (metS >= b.metS && metS <= to) active = { part, t: (metS - b.metS) / (to - b.metS) };
  }
  return active;
}

/** The drifting copy of a released part, added to `parent` (a scene, in world space). */
export function createReleaseDrift(parent: THREE.Object3D) {
  let copy: THREE.Object3D | null = null;
  let copyOf: THREE.Object3D | null = null;
  const at = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const box = new THREE.Box3();
  const size = new THREE.Vector3();

  return {
    update(craft: THREE.Object3D, release: Release | null): void {
      if (!release) {
        if (copy) copy.visible = false;
        return;
      }
      const { part, t } = release;
      if (copyOf !== part) {
        copy?.removeFromParent();
        copy = part.clone(true);
        copy.traverse((o) => (o.visible = true));
        parent.add(copy);
        copyOf = part;
      }
      craft.updateWorldMatrix(true, true);
      part.matrixWorld.decompose(at, quat, scale);
      box.setFromObject(craft).getCenter(centre);
      box.getSize(size);
      const away = at.clone().sub(centre);
      if (away.lengthSq() < 1e-12) away.set(0, 0, 1);
      copy!.position.copy(at).addScaledVector(away.normalize(), size.length() * DRIFT_SIZES * t);
      copy!.quaternion.copy(quat);
      copy!.scale.copy(scale);
      copy!.visible = true;
    },
  };
}
