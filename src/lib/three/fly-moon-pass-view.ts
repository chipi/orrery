import * as THREE from 'three';
import { buildSaturnRings } from './fly-helio-rings';
import type { FlightBeat, PassMoon, PassPlanet, PassSmallBody } from '$lib/fly/flight-beats';
import { applyReleases, createReleaseDrift } from './fly-part-release';
import { rockGeometry } from './fly-rock';
import { TEXTURE_2D } from './texture-canvas';

/**
 * The in-orbit beats of Galileo, Cassini and Juno (flight-beats.ts, sights `moon_pass` and
 * `plunge`): their own small scene, drawn instead of the cruise while the beat plays, as the cruise
 * scene's planets are drawn for the solar system, not for a pass a thousand kilometres up.
 *
 * - A moon pass: the moon large in front, the planet behind it, the craft crossing the frame over
 *   the beat's span.
 * - A planet pass (no moon: Juno's first perijove, Huygens' release, Cassini's first ring dive):
 *   the planet's limb below, the craft crossing above it.
 * - The plunge: the craft falling into the planet's clouds; it burns up at the beat's moment (a
 *   third into its span) and the planet holds after it.
 * - A small body the craft stays beside (no planet): 67P, Vesta, Ceres or Ryugu, large in front,
 *   the craft holding off it. Shaped as fly-rock draws it (Ceres round), coloured, not textured.
 *
 * Not to scale: the moon and the planet are framed for the shot.
 *
 * Enceladus carries its plume: jets of ice from the four "tiger stripe" fractures at its south
 * pole (NASA, 2005-07-14 pass: "a huge cloud of water vapor over the area"), lit from behind.
 * Its pole is turned to the upper left, on the limb, so the plume stands against space.
 */

/** The share of a plunge beat's span at its moment: beatSpan puts a third of the span before it. */
export const PLUNGE_AT_F = 1 / 3;

/** What a pass beat shows (flight-beats.ts `planet`, `moon`, the plunge). */
export interface PassShot {
  planet: PassPlanet | null;
  moon: PassMoon | PassSmallBody | null;
  plunge: boolean;
  /** The mission's beats and the flight time: a part they release leaves the craft. */
  beats?: readonly FlightBeat[];
  metS?: number;
}

const TEXTURE: Record<PassPlanet | Exclude<PassMoon, 'phoebe'>, string> = {
  jupiter: '2k_jupiter.jpg',
  saturn: '2k_saturn.jpg',
  io: '2k_io.jpg',
  europa: '2k_europa.jpg',
  ganymede: '2k_ganymede.jpg',
  enceladus: '2k_enceladus.jpg',
  titan: '2k_titan.jpg',
};

/** The small bodies' colours: 67P and Ryugu are among the darkest surfaces known, Vesta brighter. */
const SMALL_BODY: Record<PassSmallBody, { color: number; round: boolean }> = {
  '67p': { color: 0x45423f, round: false },
  vesta: { color: 0x8f877a, round: false },
  ceres: { color: 0x6a6763, round: true },
  ryugu: { color: 0x4a4541, round: false },
};

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function starfield(): THREE.Points {
  const n = 1800;
  const pos = new Float32Array(n * 3);
  let seed = 4099;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < n; i++) {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u) * 900;
    pos.set([r * Math.cos(th), u * 900, r * Math.sin(th)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.2, sizeAttenuation: false }),
  );
}

/** A disc fading to nothing at its rim, so the burn-up glows round instead of drawing a square. */
/** The plume: particles in four narrow jets off the south pole (local -y), denser near the surface,
 *  out to PLUME_LENGTH moon radii. Positions are fixed; the moon's spin carries them. */
const PLUME_LENGTH = 1.6;
const ENCELADUS_POLE = new THREE.Vector3(-0.75, 0.62, 0.2).normalize();
const POLE_TURN = new THREE.Quaternion().setFromUnitVectors(
  new THREE.Vector3(0, -1, 0),
  ENCELADUS_POLE,
);
function plume(map: THREE.Texture | null): THREE.Points {
  const n = 6000;
  const pos = new Float32Array(n * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < n; i++) {
    const jet = i % 4;
    // The stripes run roughly parallel near the pole: four sources along a short line.
    const x0 = (jet - 1.5) * 0.18;
    const h = Math.pow(rnd(), 1.8) * PLUME_LENGTH;
    const spread = 0.06 + 0.32 * h;
    pos[i * 3] = x0 + (rnd() - 0.5) * spread;
    pos[i * 3 + 1] = -1 - h;
    pos[i * 3 + 2] = (rnd() - 0.5) * spread;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(
    g,
    new THREE.PointsMaterial({
      map,
      color: 0xcfe4ff,
      size: 0.07,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
}

function softDisc(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d', TEXTURE_2D);
  if (!g) return null;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createMoonPassView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(starfield());
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 2000);
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.6);
  sun.position.set(-10, 3, 6);
  scene.add(sun, new THREE.AmbientLight(0x404858, 0.25));

  const loader = new THREE.TextureLoader();
  const textures = new Map<string, THREE.Texture>();
  const texture = (file: string) => {
    let t = textures.get(file);
    if (!t) {
      t = loader.load(`/textures/${file}`);
      t.colorSpace = THREE.SRGBColorSpace;
      textures.set(file, t);
    }
    return t;
  };

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.MeshStandardMaterial({ roughness: 1 }),
  );
  const rings = buildSaturnRings(1);
  planet.add(rings);
  const moon = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
    new THREE.SphereGeometry(1, 64, 48),
    new THREE.MeshStandardMaterial({ roughness: 1 }),
  );
  const moonSphere = moon.geometry;
  let moonShape = '';
  scene.add(planet, moon);
  const enceladusPlume = plume(softDisc());
  enceladusPlume.visible = false;
  moon.add(enceladusPlume);

  // The burn-up of a plunge: a hot glow where the craft meets the clouds.
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softDisc(),
      color: 0xffa050,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(glow);

  // A new program only when a material gains or loses its map: needsUpdate set on every frame
  // made three.js rebuild both materials' program parameters each frame of the beat.
  const setMap = (mat: THREE.MeshStandardMaterial, map: THREE.Texture | null): void => {
    if (!mat.map !== !map) mat.needsUpdate = true;
    mat.map = map;
  };

  const craftHolder = new THREE.Group();
  scene.add(craftHolder);
  const releaseDrift = createReleaseDrift(scene);
  let craftSource: THREE.Object3D | null = null;

  /** Use a copy of the cruise's craft model (shared geometry), sized for this scene. */
  function setCraft(model: THREE.Object3D | null): void {
    if (model === craftSource) return;
    craftSource = model;
    craftHolder.clear();
    if (!model) return;
    const copy = model.clone(true);
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.scale.setScalar(1);
    copy.visible = true;
    const size = new THREE.Box3().setFromObject(copy).getSize(new THREE.Vector3());
    copy.scale.setScalar(0.45 / (Math.max(size.x, size.y, size.z) || 1));
    craftHolder.add(copy);
  }

  /** Set the scene up for the beat at `f` (0 to 1 over its span), without drawing it. */
  function pose(aspect: number, f: number, shot: PassShot): void {
    camera.position.set(0, 0, 0);
    camera.lookAt(0, 0, -1);
    glow.visible = false;
    enceladusPlume.visible = false;
    craftHolder.visible = true;
    craftHolder.rotation.set(0.3, f * 1.5, 0);
    const small =
      shot.moon != null && shot.moon in SMALL_BODY ? (shot.moon as PassSmallBody) : null;
    const shape = small && !SMALL_BODY[small].round ? small : 'sphere';
    if (shape !== moonShape) {
      moonShape = shape;
      moon.geometry = shape === 'sphere' ? moonSphere : rockGeometry(shape);
    }
    planet.visible = shot.planet != null;
    if (shot.planet) {
      const pm = planet.material as THREE.MeshStandardMaterial;
      setMap(pm, texture(TEXTURE[shot.planet]));
      pm.color.set(0xffffff);
      rings.visible = shot.planet === 'saturn';
    }

    if (small) {
      // Beside a small body: the body large below left, the craft holding off it, drifting.
      moon.visible = true;
      const mm = moon.material as THREE.MeshStandardMaterial;
      setMap(mm, null);
      mm.color.set(SMALL_BODY[small].color);
      moon.scale.setScalar(1.25);
      moon.position.set(-1.3, -0.9, -9);
      moon.rotation.set(0.4, -0.5 + f * 0.6, 0.2);
      craftHolder.position.set(1.1 - 0.5 * f, 0.45 - 0.1 * f, -4.2);
    } else if (shot.plunge) {
      // The clouds fill the lower frame; the craft falls into them and is gone.
      moon.visible = false;
      planet.scale.setScalar(60);
      planet.position.set(0, -62, -30);
      planet.rotation.set(0.25, f * 0.2, 0);
      rings.rotation.set(Math.PI / 2.05, 0, 0);
      const fall = smooth(0, PLUNGE_AT_F, f);
      craftHolder.position.set(0.15, 1.1 - 2.6 * fall, -7 - 2 * fall);
      craftHolder.visible = f < PLUNGE_AT_F;
      const burn = smooth(PLUNGE_AT_F - 0.06, PLUNGE_AT_F, f) * (1 - smooth(PLUNGE_AT_F, 0.7, f));
      glow.visible = burn > 0.01;
      glow.position.set(0.15, -1.5, -9);
      glow.scale.setScalar(0.4 + 2.2 * burn);
      glow.material.opacity = burn;
    } else if (shot.moon) {
      // The moon large below left, the planet behind; the craft crosses over the moon.
      moon.visible = true;
      const mm = moon.material as THREE.MeshStandardMaterial;
      if (shot.moon === 'phoebe') {
        setMap(mm, null);
        mm.color.set(0x3b3733);
      } else {
        setMap(mm, texture(TEXTURE[shot.moon as Exclude<PassMoon, 'phoebe'>]));
        mm.color.set(0xffffff);
      }
      moon.scale.setScalar(1.9);
      moon.position.set(-1.1, -1.7, -7);
      moon.rotation.set(0.1, -0.6 + f * 0.25, 0);
      if (shot.moon === 'enceladus') {
        // The south pole on the upper-left limb, the plume against space; the moon turns
        // about it.
        moon.quaternion.setFromAxisAngle(ENCELADUS_POLE, f * 0.25).multiply(POLE_TURN);
        enceladusPlume.visible = true;
      }
      planet.scale.setScalar(shot.moon === 'phoebe' ? 2.5 : 9);
      planet.position.set(5, 2.6, shot.moon === 'phoebe' ? -160 : -60);
      planet.rotation.set(0.05, 0.4, 0);
      rings.rotation.set(Math.PI / 2.1, 0, 0.12);
      craftHolder.position.set(2.4 - 4.4 * f, 0.55 - 0.25 * f, -5);
    } else {
      // A planet pass: the limb below, the craft crossing above it.
      moon.visible = false;
      planet.scale.setScalar(14);
      planet.position.set(0, -15.2, -16);
      planet.rotation.set(0.35, f * 0.4, 0);
      rings.rotation.set(Math.PI / 2.15, 0, 0.1);
      craftHolder.position.set(2.2 - 4.4 * f, 0.6, -5);
    }
    const release =
      shot.beats && shot.metS != null ? applyReleases(craftHolder, shot.beats, shot.metS) : null;
    releaseDrift.update(craftHolder, craftHolder.visible ? release : null);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  return {
    setCraft,
    /** The scene and camera, for the cruise warm-up to link their programs ahead (ADR-106). */
    scene,
    camera,
    pose,
    /** Draw the beat at `f` (0 to 1 over its span) with `renderer`. */
    render(renderer: THREE.WebGLRenderer, aspect: number, f: number, shot: PassShot): void {
      pose(aspect, f, shot);
      renderer.render(scene, camera);
    },
  };
}
