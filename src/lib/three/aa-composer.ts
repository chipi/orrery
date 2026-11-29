import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';

/**
 * An EffectComposer whose scene target is multisampled. A scene drawn into a composer misses the
 * renderer's own antialias, so planet limbs, rings and every orbit line stepped in single pixels on
 * each /explore tier with bloom. `samples` 0 gives the plain composer.
 */
export function createAaComposer(
  renderer: Pick<THREE.WebGLRenderer, 'getSize' | 'getPixelRatio'>,
  samples: number,
): EffectComposer {
  const size = renderer.getSize(new THREE.Vector2());
  const w = Math.max(1, size.x);
  const h = Math.max(1, size.y);
  const ratio = renderer.getPixelRatio();
  const target = new THREE.WebGLRenderTarget(w * ratio, h * ratio, {
    type: THREE.HalfFloatType,
    samples: Math.max(0, Math.floor(samples)),
  });
  target.texture.name = 'EffectComposer.rt1';
  const composer = new EffectComposer(renderer as THREE.WebGLRenderer, target);
  composer.setSize(w, h);
  return composer;
}
