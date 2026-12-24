import * as THREE from 'three';
import { buildAtmosphereGlow } from '$lib/three/atmosphere-glow';
import { BoldArrow } from './bold-arrow';
import { portraitFov } from './phone-framing';
import { R_MOON_KM } from '$lib/orbital/cislunar/cislunar-geometry';
import { R_EARTH_EQ_KM } from '$lib/physics/util/constants';

/**
 * Static cislunar-scene builder (ADR-058). Extracted from
 * src/routes/fly/+page.svelte onMount during W9 wave 8 (#279).
 *
 * Concern: the cislunar scene is an Earth-centred frame for Moon
 * missions — different scale, camera, and central body from the
 * heliocentric scene. Initial scene construction (lights, Earth +
 * Moon meshes, SoI rings) is mechanical and benefits from being a
 * builder function the component calls once at mount.
 *
 * Per the math-vs-UX separation: this module is UX (Three.js
 * primitives + scene wiring). It takes scalar inputs, returns scene
 * + camera + ref handles. The component owns layer-toggle
 * subscriptions, animation loop, render-loop coupling. Texture URLs
 * are passed in as parameters so the builder stays SvelteKit-base
 * agnostic.
 *
 * Scale rationale: SCALE_CISLUNAR = 1/10000 maps 1 km to 1e-4 world
 * units. Earth-Moon distance (384,400 km) → 38.44u, which fills a
 * 60° FOV at ~100u camera distance comfortably. Earth + Moon at
 * their true radii read as small but identifiable; the SoI rings
 * (Earth = 924,000 km → 92u; Moon = 66,100 km → 6.6u) frame the
 * scale.
 */

export interface CislunarSceneOptions {
  /** container.clientWidth / container.clientHeight at mount time. */
  aspect: number;
  /** Earth surface texture URL (e.g. `${base}/textures/2k_earth_daymap.jpg`). */
  earthTextureUrl: string;
  /** Optional 4K Earth daymap, lazy-loaded on close approach (ADR-073 Layer B). */
  earthTextureUrl4k?: string;
  /** Moon surface texture URL (e.g. `${base}/textures/2k_moon.jpg`). */
  moonTextureUrl: string;
  /** Optional 4K Moon daymap, lazy-loaded on close approach (ADR-073 Layer B). */
  moonTextureUrl4k?: string;
}

export interface CislunarSceneHandles {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** 1 km = 1e-4 world units. Exposed so the component (or downstream
   *  builders for trajectory lines / spacecraft sprites) can scale
   *  ECI-km positions into the same scene without re-deriving it. */
  scaleCislunar: number;
  /** Directional light proxying the Sun for shading; the frame loop sets it to the flight's
   *  date (cislunar-sun.ts). */
  sun: THREE.DirectionalLight;
  /** Earth mesh at origin. Component uses for raycasting / hover. */
  earth: THREE.Mesh;
  /** Moon mesh. Position is updated per frame by the component from
   *  moonEciPos(simDay) in the cislunar scale. */
  moon: THREE.Mesh;
  /** ADR-073 Layer B — call from the animation loop with the current
   *  camera distance in km so the scene can lazy-load + swap 4K
   *  daymaps for Earth and Moon on close approach. No-op if the
   *  corresponding `*TextureUrl4k` wasn't supplied. */
  updateTextureLod: (cameraDistanceKm: { earth: number; moon: number }) => void;
  /** ADR-073 Layer B — call from cleanup() to dispose lazy-loaded 4K
   *  textures that aren't reachable through the scene graph. */
  disposeLod: () => void;
  /** Earth sphere-of-influence torus (924,000 km radius). Hidden by
   *  default; component flips visibility when the 'soi' Science Lens
   *  layer toggles. */
  earthSoI: THREE.Mesh;
  /** Moon SoI (66,100 km). Child of `moon`, so it tracks Moon motion
   *  automatically. Same hidden-by-default visibility model. */
  moonSoI: THREE.Mesh;
  /** Cislunar Science Lens overlays (ADR-058 follow-up). All hidden
   *  by default; component flips .visible from onLayerChange callbacks
   *  and updates positions / directions per frame in the animate loop.
   *  Anchored at ECI km coords, scaled to scene units by SCALE_CISLUNAR.
   */
  overlays: CislunarOverlays;
}

export interface CislunarOverlays {
  /** Earth-gravity arrow (blue) on the spacecraft → Earth direction. */
  gravityEarth: BoldArrow;
  /** Moon-gravity arrow (gray) on the spacecraft → Moon direction. */
  gravityMoon: BoldArrow;
  /** Velocity tangent arrow (accent blue). */
  velocity: BoldArrow;
  /** Centripetal arrow (red), points toward the dominant body. */
  centripetal: BoldArrow;
  /** Perigee marker (pink) — placed each frame at the orbit's min-r
   *  point with respect to the active central body. */
  periMarker: THREE.Mesh;
  /** Apogee marker (blue) — same shape, max-r. */
  apoMarker: THREE.Mesh;
  /** Engine-off coast preview line — dashed yellow, two-body integrator
   *  under Earth gravity. */
  coastLine: THREE.Line;
}

const SCALE_CISLUNAR = 1 / 10000;

/** The diagram's fill light. The crew's own views (Earthrise, the Blue Marble) drop it to
 *  `CISLUNAR_AMBIENT_CREW`: no fill in space, so Earth's night side is night, as on the film. */
export const CISLUNAR_AMBIENT = 0.22 * Math.PI;
export const CISLUNAR_AMBIENT_CREW = 0.02 * Math.PI;

/** Earth SoI radius (km). Pulled out so callers / tests can refer to
 *  the same value if they need to compute related geometry. */
export const EARTH_SOI_KM = 924_000;
/** Moon SoI radius (km). */
export const MOON_SOI_KM = 66_100;

/** The cislunar camera's landscape field of view (deg); a phone widens it (phone-framing.ts). */
export const CISLUNAR_FOV = 55;

export function buildCislunarScene(opts: CislunarSceneOptions): CislunarSceneHandles {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    portraitFov(CISLUNAR_FOV, opts.aspect),
    opts.aspect,
    0.01,
    4000,
  );

  // × Math.PI restores the r128 look under three r155+ physical lights (#203).
  // The ambient fill is low enough that night sides read as night (Earth's crescent from the
  // Moon, the Moon's dark limb); the frame loop sets the Sun to the flight's date (cislunar-sun.ts).
  const ambient = new THREE.AmbientLight(0xeeeeff, CISLUNAR_AMBIENT);
  ambient.name = 'cislunar-ambient';
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff4d0, 1.8 * Math.PI);
  sun.name = 'cislunar-sun';
  sun.position.set(1000, 200, 1000);
  scene.add(sun);

  const texLoader = new THREE.TextureLoader();

  // ADR-073 Layer B — Earth + Moon get the same lazy 2K→4K swap as
  // the surface routes. Thresholds expressed in km so the same
  // mechanism applies regardless of the SCALE_CISLUNAR conversion.
  // Earth radius ≈ 6371 km; Moon ≈ 1737 km. Swap to 4K when camera
  // gets within ~3× body radius; revert at ~4× (hysteresis).
  const EARTH_LOD_4K_IN_KM = R_EARTH_EQ_KM * 3;
  const EARTH_LOD_2K_OUT_KM = R_EARTH_EQ_KM * 4;
  const MOON_LOD_4K_IN_KM = R_MOON_KM * 3;
  const MOON_LOD_2K_OUT_KM = R_MOON_KM * 4;

  // Earth at origin. True physical radius scaled by SCALE_CISLUNAR.
  const earthTex2k = texLoader.load(opts.earthTextureUrl);
  earthTex2k.colorSpace = THREE.SRGBColorSpace;
  let earthTex4k: THREE.Texture | null = null;
  let earth4kLoadStarted = false;
  let earthLodLevel: '2k' | '4k' = '2k';
  const earthMaterial = new THREE.MeshStandardMaterial({
    map: earthTex2k,
    color: 0xffffff,
    roughness: 0.6,
  });
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(R_EARTH_EQ_KM * SCALE_CISLUNAR, 96, 64),
    earthMaterial,
  );
  earth.name = 'cislunar-earth';
  scene.add(earth);
  scene.add(
    buildAtmosphereGlow({
      radius: R_EARTH_EQ_KM * SCALE_CISLUNAR,
      thickness: 150 * SCALE_CISLUNAR,
      sunDir: sun.position,
    }),
  );

  // Moon — position updated each frame from moonEciPos(simDay).
  const moonTex2k = texLoader.load(opts.moonTextureUrl);
  moonTex2k.colorSpace = THREE.SRGBColorSpace;
  let moonTex4k: THREE.Texture | null = null;
  let moon4kLoadStarted = false;
  let moonLodLevel: '2k' | '4k' = '2k';
  const moonMaterial = new THREE.MeshStandardMaterial({
    map: moonTex2k,
    color: 0xffffff,
    roughness: 0.95,
  });
  const moon = new THREE.Mesh(
    // Fine enough for a limb seen from a low lunar orbit through a long lens (Earthrise).
    new THREE.SphereGeometry(R_MOON_KM * SCALE_CISLUNAR, 192, 128),
    moonMaterial,
  );
  scene.add(moon);

  function ensureEarth4kLoaded(): void {
    if (earth4kLoadStarted || !opts.earthTextureUrl4k) return;
    earth4kLoadStarted = true;
    texLoader.load(
      opts.earthTextureUrl4k,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        earthTex4k = tex;
      },
      undefined,
      () => {
        earth4kLoadStarted = false;
      },
    );
  }
  function ensureMoon4kLoaded(): void {
    if (moon4kLoadStarted || !opts.moonTextureUrl4k) return;
    moon4kLoadStarted = true;
    texLoader.load(
      opts.moonTextureUrl4k,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        moonTex4k = tex;
      },
      undefined,
      () => {
        moon4kLoadStarted = false;
      },
    );
  }
  function updateTextureLod({
    earth: earthDistKm,
    moon: moonDistKm,
  }: {
    earth: number;
    moon: number;
  }): void {
    if (opts.earthTextureUrl4k) {
      if (earthDistKm <= EARTH_LOD_4K_IN_KM) {
        ensureEarth4kLoaded();
        if (earthTex4k && earthLodLevel !== '4k') {
          earthMaterial.map = earthTex4k;
          earthMaterial.needsUpdate = true;
          earthLodLevel = '4k';
        }
      } else if (earthDistKm >= EARTH_LOD_2K_OUT_KM && earthLodLevel !== '2k') {
        earthMaterial.map = earthTex2k;
        earthMaterial.needsUpdate = true;
        earthLodLevel = '2k';
      }
    }
    if (opts.moonTextureUrl4k) {
      if (moonDistKm <= MOON_LOD_4K_IN_KM) {
        ensureMoon4kLoaded();
        if (moonTex4k && moonLodLevel !== '4k') {
          moonMaterial.map = moonTex4k;
          moonMaterial.needsUpdate = true;
          moonLodLevel = '4k';
        }
      } else if (moonDistKm >= MOON_LOD_2K_OUT_KM && moonLodLevel !== '2k') {
        moonMaterial.map = moonTex2k;
        moonMaterial.needsUpdate = true;
        moonLodLevel = '2k';
      }
    }
  }
  function disposeLod(): void {
    earthTex4k?.dispose();
    moonTex4k?.dispose();
  }

  // SoI rings — wired to the Science Lens 'soi' layer toggle (the
  // component owns the subscription). Both hidden by default; component
  // flips .visible when the toggle fires.
  const earthSoI = new THREE.Mesh(
    new THREE.TorusGeometry(EARTH_SOI_KM * SCALE_CISLUNAR, 0.08, 8, 96),
    new THREE.MeshBasicMaterial({
      color: 0x6aa9ff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  earthSoI.rotation.x = Math.PI / 2;
  earthSoI.visible = false;
  scene.add(earthSoI);

  const moonSoI = new THREE.Mesh(
    new THREE.TorusGeometry(MOON_SOI_KM * SCALE_CISLUNAR, 0.04, 8, 64),
    new THREE.MeshBasicMaterial({
      color: 0xff9b6a,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  moonSoI.rotation.x = Math.PI / 2;
  moonSoI.visible = false;
  // Child of moon so the ring tracks lunar motion without per-frame
  // book-keeping in the render loop.
  moon.add(moonSoI);

  // ─── Science Lens overlays (ADR-058 follow-up) ─────────────────
  // Each overlay is hidden by default; component owns the
  // onLayerChange subscriptions + per-frame position updates.
  const ARROW_LEN = 4;
  const ARROW_HEAD_LEN = 0.7;
  const ARROW_HEAD_W = 0.4;

  const gravityEarth = new BoldArrow(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 0, 0),
    ARROW_LEN,
    0x6aa9ff,
    ARROW_HEAD_LEN,
    ARROW_HEAD_W,
  );
  gravityEarth.setLabel('EARTH g', '#a8caff');
  gravityEarth.visible = false;
  scene.add(gravityEarth);

  const gravityMoon = new BoldArrow(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 0),
    ARROW_LEN,
    0xcfcfcf,
    ARROW_HEAD_LEN,
    ARROW_HEAD_W,
  );
  gravityMoon.setLabel('MOON g', '#dcdcdc');
  gravityMoon.visible = false;
  scene.add(gravityMoon);

  const velocity = new BoldArrow(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 0),
    ARROW_LEN,
    0x8aa0ff,
    ARROW_HEAD_LEN,
    ARROW_HEAD_W,
  );
  velocity.setLabel('VELOCITY', '#c4d0ff');
  velocity.visible = false;
  scene.add(velocity);

  const centripetal = new BoldArrow(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 0, 0),
    ARROW_LEN,
    0xff6b6b,
    ARROW_HEAD_LEN,
    ARROW_HEAD_W,
  );
  centripetal.setLabel('CENTRIPETAL', '#ffb3b3');
  centripetal.visible = false;
  scene.add(centripetal);

  const periMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 14, 14),
    new THREE.MeshBasicMaterial({
      color: 0xff6b6b,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    }),
  );
  periMarker.renderOrder = 999;
  periMarker.visible = false;
  scene.add(periMarker);

  const apoMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 14, 14),
    new THREE.MeshBasicMaterial({
      color: 0x6aa9ff,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    }),
  );
  apoMarker.renderOrder = 999;
  apoMarker.visible = false;
  scene.add(apoMarker);

  const coastLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineDashedMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.75,
      dashSize: 0.5,
      gapSize: 0.3,
    }),
  );
  coastLine.visible = false;
  scene.add(coastLine);

  return {
    scene,
    camera,
    scaleCislunar: SCALE_CISLUNAR,
    sun,
    earth,
    moon,
    earthSoI,
    moonSoI,
    updateTextureLod,
    disposeLod,
    overlays: {
      gravityEarth,
      gravityMoon,
      velocity,
      centripetal,
      periMarker,
      apoMarker,
      coastLine,
    },
  };
}
