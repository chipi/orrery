/**
 * The craft's own narrow-angle camera looking back at Earth (Voyager 1's Pale Blue Dot, plan of
 * 2026-12-03). At its 0.42° field the scene's orbit rings, labels and trajectory would cross the
 * frame as walls, so the view renders one layer only: the Earth as a dot and the band of
 * scattered sunlight it sat in. The Sun is outside the frame; the band runs toward it, as the
 * streaks in PIA00452 do.
 */
import * as THREE from 'three';
import { TEXTURE_2D } from './texture-canvas';

/** The render layer of the narrow-angle view; nothing else in the helio scene uses it. */
export const NARROW_ANGLE_LAYER = 7;

/** Earth's share of the frame height: a dot of a few pixels (the real one was under a pixel). */
const DOT_FRAC = 0.006;
/** The band's width as a share of the frame height. */
const BAND_FRAC = 0.16;
/** Where Earth sits across the frame (NDC x), right of centre as in PIA00452. */
const EARTH_NDC_X = 0.22;

/** The screen angle (radians, counter-clockwise from +x) from `from` toward `to`, both NDC. */
export function screenAngle(
  from: { x: number; y: number },
  to: { x: number; y: number },
  aspect: number,
): number {
  return Math.atan2(to.y - from.y, (to.x - from.x) * aspect);
}

function bandTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d', TEXTURE_2D)!;
  const across = g.createLinearGradient(0, 0, 0, 64);
  across.addColorStop(0, 'rgba(0,0,0,0)');
  across.addColorStop(0.5, 'rgba(255,255,255,1)');
  across.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = across;
  g.fillRect(0, 0, 256, 64);
  // Fainter away from the Sun (the +x end points at it).
  g.globalCompositeOperation = 'destination-in';
  const along = g.createLinearGradient(0, 0, 256, 0);
  along.addColorStop(0, 'rgba(0,0,0,0.35)');
  along.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = along;
  g.fillRect(0, 0, 256, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createNarrowAngleView(scene: THREE.Scene) {
  const dot = new THREE.Sprite(
    new THREE.SpriteMaterial({ color: 0x9cc0ff, depthTest: false, depthWrite: false }),
  );
  const band = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: bandTexture(),
      color: 0xd9b48c,
      opacity: 0.32,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    }),
  );
  band.renderOrder = 1;
  dot.renderOrder = 2;
  const sprites = new THREE.Group();
  for (const s of [dot, band]) {
    s.layers.set(NARROW_ANGLE_LAYER);
    sprites.add(s);
  }
  scene.add(sprites);
  const ndc = new THREE.Vector3();
  const sunNdc = new THREE.Vector3();
  const saved = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 0, mask: 0 };

  return {
    /** The dot and the band, for the cruise warm-up: drawn by a camera on their layer alone, they
     *  see none of the scene's lights, and their programs are keyed that way. */
    sprites,
    /**
     * Turns `camera` into the craft's camera at `craft`, looking at `earth` with `fovDeg`, for one
     * render; `restore` puts it back. The Sun is at the scene origin.
     */
    aim(
      camera: THREE.PerspectiveCamera,
      craft: THREE.Vector3,
      earth: THREE.Vector3,
      fovDeg: number,
    ) {
      saved.pos.copy(camera.position);
      saved.quat.copy(camera.quaternion);
      saved.fov = camera.fov;
      saved.mask = camera.layers.mask;
      camera.position.copy(craft);
      camera.up.set(0, 1, 0);
      camera.lookAt(earth);
      camera.fov = fovDeg;
      camera.updateProjectionMatrix();
      const hfov = 2 * Math.atan(Math.tan((fovDeg * Math.PI) / 360) * camera.aspect);
      camera.rotateY((EARTH_NDC_X * hfov) / 2);
      camera.updateMatrixWorld();
      camera.layers.set(NARROW_ANGLE_LAYER);

      const d = craft.distanceTo(earth);
      const frameH = 2 * d * Math.tan((fovDeg * Math.PI) / 360);
      dot.position.copy(earth);
      dot.scale.setScalar(DOT_FRAC * frameH);
      ndc.copy(earth).project(camera);
      sunNdc.set(0, 0, 0).project(camera);
      // Behind the camera the projection flips; the Sun is never there in a look-back.
      const angle = screenAngle(ndc, sunNdc, camera.aspect);
      band.position.copy(earth);
      band.scale.set(frameH * camera.aspect * 3, BAND_FRAC * frameH, 1);
      (band.material as THREE.SpriteMaterial).rotation = angle;
      dot.visible = band.visible = true;
    },
    restore(camera: THREE.PerspectiveCamera) {
      camera.position.copy(saved.pos);
      camera.quaternion.copy(saved.quat);
      camera.fov = saved.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      camera.layers.mask = saved.mask;
    },
    dispose() {
      scene.remove(sprites);
      for (const s of [dot, band]) {
        s.material.map?.dispose();
        s.material.dispose();
      }
    },
  };
}
