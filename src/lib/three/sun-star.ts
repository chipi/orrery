/**
 * The Sun seen from the outer Solar System: from 40 AU and beyond it is a point, the brightest
 * star in the sky, not a disc (Voyager 1's look-back past Saturn). A soft additive glow at the
 * scene origin, sized to a fixed share of the frame, drawn only while the look-back runs.
 */
import * as THREE from 'three';
import { TEXTURE_2D } from './texture-canvas';

/** The glow's radius as a share of the frame height. */
const STAR_FRAC = 0.014;

function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d', TEXTURE_2D)!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.12, 'rgba(255,248,230,0.9)');
  r.addColorStop(0.3, 'rgba(255,226,170,0.18)');
  r.addColorStop(1, 'rgba(255,210,140,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSunStar(scene: THREE.Scene) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.visible = false;
  sprite.renderOrder = 998;
  scene.add(sprite);
  return {
    /** Shown at the origin for `camera`, or hidden. */
    update(camera: THREE.PerspectiveCamera, on: boolean) {
      sprite.visible = on;
      if (!on) return;
      const d = camera.position.length();
      const frameH = 2 * d * Math.tan((camera.fov * Math.PI) / 360);
      sprite.scale.setScalar(2 * STAR_FRAC * frameH);
    },
  };
}
