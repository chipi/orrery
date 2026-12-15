import * as THREE from 'three';
import { TEXTURE_2D } from './texture-canvas';

/**
 * Vega 1's balloon beat (flight-beats.ts, sight `balloon`): its own small scene in metres, drawn
 * instead of the cruise while the beat plays. The envelope and its gondola hang in Venus' middle
 * cloud layer, the cloud deck streams past below, and the light comes up from the night side into
 * day as the balloon crosses the terminator. The deck moves faster than to scale: the 46.5 hours
 * play over a few seconds, and at true scale it would be a smear.
 */

/** The share of the balloon's flight, entry to last signal, at which it crossed into day: the
 *  terminator at 1985-06-12 12:20 UT (MET 179.1275 d) in the span 177.6973-179.636 d (PDS Vega 1
 *  balloon catalogue; flight-beats.ts). */
export const BALLOON_TERMINATOR_F = (179.1275 - 177.6973) / (179.636 - 177.6973);

const NIGHT = new THREE.Color(0x1c140e);
const DAY = new THREE.Color(0xb98d52);

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Cloud streaks drawn out along the wind (x): stretched noise, seamless in both axes. */
function deckTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d', TEXTURE_2D);
  if (!ctx) return null;
  const img = ctx.createImageData(W, H);
  let seed = 977;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const waves = Array.from({ length: 24 }, (_, i) => ({
    fx: 1 + Math.floor(rand() * (i < 8 ? 2 : 4)),
    fy: 1 + Math.floor(rand() * (6 + i)),
    ph: rand() * Math.PI * 2,
    a: 1 / (1 + i * 0.35),
  }));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (const w of waves)
        v += w.a * Math.sin(((w.fx * x) / W + (w.fy * y) / H) * Math.PI * 2 + w.ph);
      const g = Math.max(0, Math.min(255, 150 + v * 38));
      const i = (y * W + x) * 4;
      img.data[i] = g;
      img.data[i + 1] = g;
      img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.anisotropy = 4;
  return tex;
}

export function createBalloonView() {
  const scene = new THREE.Scene();
  scene.background = NIGHT.clone();
  scene.fog = new THREE.Fog(NIGHT.clone(), 60, 900);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 3000);
  camera.position.set(17, -2, 27);
  camera.lookAt(0, -7.5, 0);

  const ambient = new THREE.HemisphereLight(0xffe0b0, 0x2a1a0c, 0.05);
  const sun = new THREE.DirectionalLight(0xffd9a0, 0);
  sun.position.set(-40, 25, 10);
  scene.add(ambient, sun);

  const deckMap = deckTexture();
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(3000, 3000),
    new THREE.MeshLambertMaterial({ color: 0xd8b070, map: deckMap }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = -60;
  scene.add(deck);

  // The envelope, the tether and the gondola under it, with its antenna on top.
  const balloon = new THREE.Group();
  const envelope = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 40, 24),
    new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: 0.55 }),
  );
  const metal = new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.4, metalness: 0.6 });
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 9, 6), metal);
  tether.position.y = -1.7 - 4.5;
  const gondola = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), metal);
  gondola.position.y = -1.7 - 9 - 0.6;
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 12), metal);
  antenna.position.y = gondola.position.y + 0.75;
  balloon.add(envelope, tether, gondola, antenna);
  scene.add(balloon);

  const light = new THREE.Color();
  return {
    /** For the cruise warm-up to link its programs before the film reaches the beat. */
    scene,
    camera,
    /** Draw the beat at `f` (0 at entry, 1 at the last signal) with `renderer`. */
    render(renderer: THREE.WebGLRenderer, aspect: number, f: number): void {
      // The Sun rises slowly at the balloon's pace: dark until the terminator, then climbing.
      const day = smooth(BALLOON_TERMINATOR_F - 0.03, 1, f);
      light.copy(NIGHT).lerp(DAY, day);
      (scene.background as THREE.Color).copy(light);
      scene.fog!.color.copy(light);
      ambient.intensity = 0.35 + 0.65 * day;
      sun.intensity = 2.2 * day;
      sun.position.set(-40, 4 + 30 * day, 10);
      if (deckMap) deckMap.offset.x = -f * 14;
      balloon.position.y = 0.4 * Math.sin(f * Math.PI * 6);
      balloon.rotation.y = f * 1.2;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
  };
}
