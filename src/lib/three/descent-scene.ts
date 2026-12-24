/**
 * Descent scene — the /fly Entry, Descent & Landing render (RFC-034 §9), the
 * inverse of ascent-scene.ts. Consumes the headless descent trajectory
 * (integrateDescent) and stages a body-local Three.js scene: a curved lit
 * destination body (Moon / Mars / Venus, textured) that GROWS below a
 * descending lander, a per-body sky (airless black, thin Martian salmon, thick
 * Venusian amber), the EDL stack (aeroshell, parachute, skycrane / retro /
 * airbags) shedding its parts on the physics beats, a retro plume, and a
 * smooth cinematic camera. Kilometre scene units — the body centred a full
 * radius below the landing site so the surface sits at y=0 and the lander
 * descends toward it, the same "own frame" as the ascent scene.
 *
 * Mounted by DescentScene.svelte in /fly. Implements FlightPhaseScene so the
 * shared ascent-renderer composer drives it unchanged.
 */

import {
  applyGroundDetail,
  applyLunarLambert,
  hasGroundDetail,
  makeGroundRocks,
  makeGroundTexture,
} from './descent-ground';
import * as THREE from 'three';
import { buildAtmosphereGlow } from './atmosphere-glow';
import { plumeCone } from './engine-plume';
import { createRocketFlame, type RocketFlame } from './rocket-flame';
import { landerPropellantClassOf } from '$lib/physics/propulsion/lander-propellant';
import {
  buildDescentShots,
  descentPoseAt,
  LEG_FISHEYE_DEG,
  shotAt,
  type DescentShotKind,
} from '../orbital/descent-director';
import { lunarSkyAt, surfaceVector, type LunarSky } from '../orbital/lunar-sky';
import { createDustStream } from './descent-dust';
import { createFarRidge, placeFarRidge } from './far-ridge';
import { SHADOW_SUN_MAX_DEG, type Signature } from '$lib/fly/mission-direction';
import { BoldArrow } from './bold-arrow';
import { SeparationBurst } from './separation-burst';
import {
  bodyGravity,
  type DescentBody,
  type DescentEvent,
  type DescentState,
} from '$lib/physics/descent/descent-physics';
import { R_BODY_M } from '$lib/physics/descent/descent-physics-constants';
import { sepProgress } from '$lib/orbital/ascent-cameras';
import { buildDescentModel } from '$lib/three/descent-models';
import { buildSmallBody, type SmallBodyId } from '$lib/three/small-body-shapes';
import type { FlightPhaseScene, ForceKey } from '$lib/three/flight-phase-scene';
import { blueMoonRcs } from './showcase/blue-moon-mk2';
import { TEXTURE_2D } from './texture-canvas';
import { R_EARTH_KM } from '$lib/physics/util/constants';

/** Body mean radius (km, scene units). */
const SMALL_BODIES = new Set<DescentBody>(['comet_67p', 'itokawa', 'ryugu', 'bennu', 'eros']);

/** Drawn craft size on a small body (m): the real spacecraft, not the exaggerated planetary stack. */
const SMALL_CRAFT_M = 6;
/** Land landings on snow: Voskhod 2 came down on 19 March 1965 in "the frozen taiga" 180 km north
 *  of Perm, the rescuers reaching the crew through chest-deep snow (Russian Space Web, "Voskhod-2
 *  lands in the wild", russianspaceweb.com/voskhod2-landing.html). */
const SNOW_SITES = new Set(['voskhod-2']);
const PHILAE_M = 1;

const R_BODY_KM: Record<DescentBody, number> = {
  moon: R_BODY_M.moon / 1000,
  mars: R_BODY_M.mars / 1000,
  venus: R_BODY_M.venus / 1000,
  titan: R_BODY_M.titan / 1000,
  earth: R_BODY_M.earth / 1000,
  jupiter: R_BODY_M.jupiter / 1000,
  mercury: R_BODY_M.mercury / 1000,
  comet_67p: R_BODY_M.comet_67p / 1000,
  itokawa: R_BODY_M.itokawa / 1000,
  ryugu: R_BODY_M.ryugu / 1000,
  bennu: R_BODY_M.bennu / 1000,
  eros: R_BODY_M.eros / 1000,
  io: R_BODY_M.io / 1000,
  europa: R_BODY_M.europa / 1000,
  ganymede: R_BODY_M.ganymede / 1000,
  callisto: R_BODY_M.callisto / 1000,
  enceladus: R_BODY_M.enceladus / 1000,
  triton: R_BODY_M.triton / 1000,
  pluto: R_BODY_M.pluto / 1000,
  ceres: R_BODY_M.ceres / 1000,
  vesta: R_BODY_M.vesta / 1000,
  psyche: R_BODY_M.psyche / 1000,
  phobos: R_BODY_M.phobos / 1000,
  deimos: R_BODY_M.deimos / 1000,
};

/** Per-body sky/atmosphere grading — inverse of the ascent "blue → black". */
interface SkyConfig {
  high: THREE.Color; // colour at the entry interface (near space)
  low: THREE.Color; // colour just above the surface (in the murk)
  stars: boolean;
  fadeKm: number; // altitude over which sky transitions high → low
  rim?: { color: number; opacity: number };
}
const JUPITER_DEEP = new THREE.Color('#2a1608');
const AIRLESS_SKY: SkyConfig = {
  high: new THREE.Color('#03040a'),
  low: new THREE.Color('#05060c'),
  stars: true,
  fadeKm: 5,
};
const SKY: Record<DescentBody, SkyConfig> = {
  moon: {
    high: new THREE.Color('#03040a'),
    low: new THREE.Color('#05060c'),
    stars: true,
    fadeKm: 5,
  },
  // Airless like the Moon — black sky to the horizon, stars in daylight.
  mercury: {
    high: new THREE.Color('#03040a'),
    low: new THREE.Color('#0a0806'),
    stars: true,
    fadeKm: 5,
  },
  mars: {
    high: new THREE.Color('#060608'),
    low: new THREE.Color('#c99a72'),
    stars: true,
    fadeKm: 55,
    rim: { color: 0xd8a882, opacity: 0.28 },
  },
  venus: {
    high: new THREE.Color('#2a1a0a'),
    low: new THREE.Color('#e0a84c'),
    stars: false,
    fadeKm: 90,
    rim: { color: 0xffb347, opacity: 0.5 },
  },
  titan: {
    high: new THREE.Color('#0a0805'),
    low: new THREE.Color('#c88a3c'),
    stars: false, // opaque orange haze
    fadeKm: 200,
    rim: { color: 0xd8933c, opacity: 0.45 },
  },
  // Earth re-entry — the inverse of a launch: black space at the entry
  // interface fades to a bright blue daytime sky as the capsule drops into
  // the troposphere, with the iconic blue atmospheric limb on the horizon.
  earth: {
    high: new THREE.Color('#02040a'),
    low: new THREE.Color('#6fa8dc'),
    stars: true,
    fadeKm: 100,
    rim: { color: 0x6fb7ff, opacity: 0.45 },
  },
  jupiter: {
    high: new THREE.Color('#0b0805'),
    low: new THREE.Color('#c8a878'),
    stars: false, // deep banded cloud murk (no surface)
    fadeKm: 300,
    rim: { color: 0xd8b88a, opacity: 0.4 },
  },
  // Airless micro-g bodies — black sky, stars, near-instant fade.
  comet_67p: {
    high: new THREE.Color('#020305'),
    low: new THREE.Color('#050608'),
    stars: true,
    fadeKm: 2,
  },
  itokawa: {
    high: new THREE.Color('#03040a'),
    low: new THREE.Color('#05060c'),
    stars: true,
    fadeKm: 1,
  },
  ryugu: {
    high: new THREE.Color('#03040a'),
    low: new THREE.Color('#05060c'),
    stars: true,
    fadeKm: 1,
  },
  bennu: {
    high: new THREE.Color('#03040a'),
    low: new THREE.Color('#05060c'),
    stars: true,
    fadeKm: 1,
  },
  eros: {
    high: new THREE.Color('#03040a'),
    low: new THREE.Color('#05060c'),
    stars: true,
    fadeKm: 2,
  },
  // The airless bodies a /plan landing reaches: black sky to the horizon, as the Moon's.
  io: AIRLESS_SKY,
  europa: AIRLESS_SKY,
  ganymede: AIRLESS_SKY,
  callisto: AIRLESS_SKY,
  enceladus: AIRLESS_SKY,
  triton: AIRLESS_SKY,
  pluto: AIRLESS_SKY,
  ceres: AIRLESS_SKY,
  vesta: AIRLESS_SKY,
  psyche: AIRLESS_SKY,
  phobos: AIRLESS_SKY,
  deimos: AIRLESS_SKY,
};

/** Rendered lander length (km, world units) — exaggerated so it reads against
 *  the body curvature, matching the ascent scene's treatment. */
export const DESCENT_VEHICLE_LENGTH_KM = 1.0;

/** Science-Lens force-vector palette (matches the HUD legend + ascent scene). */
export const FORCE_COLORS = {
  thrust: 0x54e08a,
  weight: 0xff5a5a,
  drag: 0x5aa0ff,
  velocity: 0x8aa0ff,
} as const;

export interface DescentSceneOptions {
  aspect: number;
  /** Trajectory length (s): the camera director cuts its shots across it. */
  durationS?: number;
  body: DescentBody;
  /** Surface texture URL (e.g. `${base}/textures/2k_mars.jpg`). */
  bodyTextureUrl?: string;
  /** Landing-site coordinates — orients the globe so the real geography sits under the lander. */
  landingSite?: { lat: number; lon: number };
  /** Exaggeration for the lander length (km). Default DESCENT_VEHICLE_LENGTH_KM. */
  vehicleLengthKm?: number;
  /** Landing-site id → the dedicated descent-stack + terminal lander model. */
  siteId: string;
  /** Descent beats — drives scrub-safe EDL separation timing. */
  events?: DescentEvent[];
  /** Peak aero-heating proxy from the summary — normalises the entry fireball
   *  glow so it peaks at peak heating regardless of body. */
  peakHeatFlux?: number;
  /** Sun shadow map size (px), from the quality tier; 0 or absent = no shadows (W8 G2). The
   *  renderer must have its shadow map on. */
  shadowMapSize?: number;
  /** Touchdown instant (ISO UTC): on the Moon, light the site with that minute's Sun and put Earth
   *  in its sky (W8 G3). */
  touchdownUtc?: string;
  /** Earth's day map, for Earth in the lunar sky. */
  earthTextureUrl?: string;
  /** The mission's ADR-101 signature: `shadow` asks for the shadow shot in the landed hold. */
  signature?: Signature | null;
}

export interface DescentScene extends FlightPhaseScene<DescentState> {
  /** The EDL phase active at the last setState() — for the HUD. */
  readonly activePhaseKind: string;
  /** `prior`: the state a moment earlier on the trajectory, from which an airless lander's
   *  braking attitude is read (scrub-exact). */
  setState(s: DescentState, prior?: DescentState): void;
  /** The director's shot at the last setState(), for the camera caption. */
  readonly shotKind: DescentShotKind;
}

/** The key light's colour on a landing in the lunar night. */
const EARTHSHINE = 0x9fb4d8;
const DEG_RAD = Math.PI / 180;

/** Earth is drawn this far off (km): its true 384 000 km is past the far plane; scaled to keep
 *  its true angular size. */
const SKY_EARTH_KM = 60_000;

/**
 * Earth in the lunar sky (W8 G3): at its true angular size, lit by the Sun from the true direction
 * (so its phase is right, the night side dark, no ambient), and turned on its axis so the side
 * facing the Moon is the side that faced it.
 */
function makeSkyEarth(
  url: string,
  sky: LunarSky,
  dir: THREE.Vector3,
  pole: THREE.Vector3,
  sunDir: THREE.Vector3,
): THREE.Mesh {
  const r = (R_EARTH_KM * SKY_EARTH_KM) / sky.earthDistanceKm;
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 64, 32),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, sunDir: { value: sunDir.clone() } },
      vertexShader: `varying vec2 vUv; varying vec3 vN;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // 60 000 km out is at the far plane's edge of the depth range (0.01 km near): drawn first
      // without a depth test, so the ground drawn after it still hides it below the horizon.
      depthTest: false,
      depthWrite: false,
      fragmentShader: `uniform sampler2D map; uniform vec3 sunDir; varying vec2 vUv; varying vec3 vN;
void main() { float l = max(0.0, dot(normalize(vN), sunDir));
gl_FragColor = vec4(texture2D(map, vUv).rgb * (0.06 + 1.1 * l), 1.0);
#include <colorspace_fragment>
}`,
    }),
  );
  // Earth's own frame: north +Y, the meridian of longitude 0 at +X, east toward -Z (SphereGeometry
  // with an equirectangular map). Map its axis and its sub-Moon point onto the scene's.
  const subMoonLocal = new THREE.Vector3(...surfaceVector(sky.subMoon.latDeg, sky.subMoon.lonDeg));
  const basis = (up: THREE.Vector3, toward: THREE.Vector3) => {
    const a = toward.clone().addScaledVector(up, -toward.dot(up)).normalize();
    return new THREE.Matrix4().makeBasis(a, up, new THREE.Vector3().crossVectors(a, up));
  };
  const local = basis(new THREE.Vector3(0, 1, 0), subMoonLocal);
  const world = basis(pole.clone().normalize(), dir.clone().negate().normalize());
  mesh.quaternion.setFromRotationMatrix(world.multiply(local.transpose()));
  mesh.position.copy(dir).normalize().multiplyScalar(SKY_EARTH_KM);
  mesh.renderOrder = -1;
  return mesh;
}

/**
 * Where the sun's shadow camera looks for a craft at `craft` (scene km, ground at y = 0) under a
 * sun along unit `sunDir`: at the point on the ground where the craft's shadow falls, from far
 * enough up the sun's ray to take in the craft, so one small square of shadow map covers the craft
 * and its shadow at any height. Pure.
 */
export function sunShadowFrame(
  craft: { x: number; y: number; z: number },
  sunDir: { x: number; y: number; z: number },
  extentKm: number,
): { target: [number, number, number]; light: [number, number, number]; far: number } {
  const up = Math.max(0, craft.y) / Math.max(0.05, sunDir.y);
  const target: [number, number, number] = [craft.x - sunDir.x * up, 0, craft.z - sunDir.z * up];
  const back = up + extentKm * 2;
  return {
    target,
    light: [target[0] + sunDir.x * back, sunDir.y * back, target[2] + sunDir.z * back],
    // A low sun throws the shadow 1/tan(elevation) craft heights down-sun, deeper from the light.
    far: back + extentKm * (2 + 2 / Math.max(0.05, sunDir.y)),
  };
}

/**
 * Starship's pitch (vehicle rotation about z) on its return: belly-first (π/2, body level) until
 * the landing flip, then upright, engines down (0), over `flipS` (smoothstep). Pure.
 */
export function starshipPitch(t: number, flipT: number, flipS: number): number {
  const f = Math.min(1, Math.max(0, (t - flipT) / flipS));
  return (Math.PI / 2) * (1 - f * f * (3 - 2 * f));
}

/**
 * The Ship's flaps and hot-gas RCS (starship-ship.ts userData), pure in t so a scrub is exact:
 * through the belly-first fall the flaps steer a few degrees and the RCS pods puff in turn; across
 * the landing flip every pod fires hard, then they go quiet for the Raptor burn.
 */
export function starshipControls(
  ship: THREE.Object3D,
  t: number,
  flipT: number,
  flipS: number,
  frame: number,
): void {
  const flaps = ship.userData.flaps as
    { pivot: THREE.Object3D; base: number; side: number; fwd: boolean }[] | undefined;
  const rcs = ship.userData.rcs as THREE.Object3D[] | undefined;
  const belly = t < flipT;
  for (const fl of flaps ?? []) {
    // Fore and aft work against each other (pitch trim); left and right split (roll).
    const trim = Math.sin(t * 0.45 + (fl.fwd ? 0 : Math.PI));
    const roll = Math.sin(t * 0.8) * fl.side * 0.4;
    const swing = belly ? (trim + roll) * 0.3 : 0;
    fl.pivot.rotation.y = fl.base + swing * fl.side * (fl.fwd ? 1 : -1);
  }
  const hard = t >= flipT - 1 && t < flipT + flipS + 1;
  (rcs ?? []).forEach((p, i) => {
    const puff = belly && !hard && Math.sin(t * 1.9 + i * 2.1) > 0.45;
    p.visible = hard || puff;
    if (p.visible) {
      const k = hard ? 1.4 + 0.2 * Math.sin(frame * 1.3 + i) : 0.6;
      p.scale.set(k, k, k);
    }
  });
}

export function createDescentScene(opts: DescentSceneOptions): DescentScene {
  const vehLen = opts.vehicleLengthKm ?? DESCENT_VEHICLE_LENGTH_KM;
  const body = opts.body;
  const rBody = R_BODY_KM[body];
  const sky = SKY[body];

  const scene = new THREE.Scene();
  scene.background = sky.high.clone();
  // A small body (asteroid, comet) is drawn at true scale against a craft of a few metres: the clip
  // planes close in to match (the 120 000 km far plane only serves the planets' star sphere).
  const small = SMALL_BODIES.has(body);
  const camera = new THREE.PerspectiveCamera(
    46,
    opts.aspect,
    small ? 0.0002 : 0.01,
    small ? 400 : 120_000,
  );

  // ── Lighting: a warm sun toward the camera hemisphere + a cool fill so the
  //    shadowed limb never crushes to black (×π for r155+ physical lights, #203).
  const sunDir = new THREE.Vector3(0.35, 0.55, 0.75).normalize();
  // A small body gets a low, hard sun from one side, so relief casts light and shade.
  if (SMALL_BODIES.has(opts.body)) sunDir.set(0.85, 0.32, 0.4).normalize();
  const sun = new THREE.DirectionalLight(
    0xfff4d0,
    (SMALL_BODIES.has(opts.body) ? 2.2 : 1.0) * Math.PI,
  );
  sun.position.copy(sunDir).multiplyScalar(1000);
  scene.add(sun);
  // Under the real lunar sun the fill drops to about what earthshine gives: shadows on the airless
  // Moon are near black, and the shadow shot (W8 shot 4) is the shadow.
  const realLunarSky = opts.body === 'moon' && !!opts.touchdownUtc;
  scene.add(
    new THREE.AmbientLight(
      0xeeeeff,
      (SMALL_BODIES.has(opts.body) ? 0.12 : realLunarSky ? 0.1 : 0.3) * Math.PI,
    ),
  );

  // ── Destination body: a big textured sphere a full radius below the landing
  //    site (surface at y=0), oriented so the site's geography sits under the
  //    lander. As altitude → 0 the camera follows the lander down and the body
  //    fills the frame — the "growing below" of a descent.
  const texLoader = new THREE.TextureLoader();
  let bodyTex: THREE.Texture | null = null;
  if (opts.bodyTextureUrl) {
    bodyTex = texLoader.load(opts.bodyTextureUrl);
    bodyTex.colorSpace = THREE.SRGBColorSpace;
  }
  const bodyMat = new THREE.MeshStandardMaterial({
    map: bodyTex ?? null,
    color: bodyTex ? 0xffffff : 0x9a6a4a,
    roughness: 0.92,
    metalness: 0.02,
  });
  // A small body is its own procedural shape (not the Moon-like textured sphere), sunk so that the
  // touchdown point on it is the scene's y = 0.
  const shape = small ? buildSmallBody(body as SmallBodyId) : null;
  const bodyMesh =
    shape?.mesh ?? new THREE.Mesh(new THREE.SphereGeometry(rBody, 128, 128), bodyMat);
  if (!shape && hasGroundDetail(body)) {
    const gt = makeGroundTexture(body);
    if (gt) applyGroundDetail(bodyMat, body, gt, 1, SNOW_SITES.has(opts.siteId));
  }
  if (body === 'moon') applyLunarLambert(bodyMat);
  bodyMesh.position.set(0, -rBody, 0);
  const siteC = opts.landingSite ?? { lat: 0, lon: 0 };
  const latR = (siteC.lat * Math.PI) / 180;
  const lonR = (siteC.lon * Math.PI) / 180;
  const siteNormal = new THREE.Vector3(
    Math.cos(latR) * Math.cos(lonR),
    Math.sin(latR),
    -Math.cos(latR) * Math.sin(lonR),
  );
  bodyMesh.quaternion.setFromUnitVectors(shape?.up ?? siteNormal, new THREE.Vector3(0, 1, 0));
  let earthInSky: THREE.Mesh | null = null;
  if (realLunarSky) {
    const lunar = lunarSkyAt(new Date(opts.touchdownUtc!));
    // The site's north is free in the scene: turn the Moon about the vertical so the real sun
    // stands at the azimuth the director lights from, keeping its real height and Earth with it.
    const v = (a: [number, number, number]) =>
      new THREE.Vector3(...a).applyQuaternion(bodyMesh.quaternion);
    // A landing in the lunar night (Luna 16 and 24 at their sourced times) is lit by Earth alone:
    // the key light becomes earthshine, dim and blue-grey, from Earth's direction.
    const night = v(lunar.sun).y < 0;
    const key = night ? v(lunar.earth) : v(lunar.sun);
    const yaw = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.atan2(sunDir.x, sunDir.z) - Math.atan2(key.x, key.z),
    );
    bodyMesh.quaternion.premultiply(yaw);
    const trueSun = v(lunar.sun).normalize();
    const earthDir = v(lunar.earth);
    sunDir.copy(night ? earthDir : trueSun).normalize();
    sun.position.copy(sunDir).multiplyScalar(1000);
    if (night) {
      sun.color.set(EARTHSHINE);
      sun.intensity = earthDir.y > 0 ? 0.3 * Math.PI : 0;
    }
    if (earthDir.y > -0.05 && opts.earthTextureUrl) {
      earthInSky = makeSkyEarth(opts.earthTextureUrl, lunar, earthDir, v(lunar.earthPole), trueSun);
      scene.add(earthInSky);
    }
  }
  if (shape) {
    // Pivot the shape so its touchdown point (not its centre) sits at the origin.
    bodyMesh.position
      .copy(shape.landDir)
      .multiplyScalar(-shape.landR)
      .applyQuaternion(bodyMesh.quaternion);
  }
  scene.add(bodyMesh);
  // The body is a 128-segment sphere: under the landing site its flat facet sits up to ~2 km
  // below y = 0, so a capsule "on" the sea floated above the water. A flat local sea at y = 0
  // takes the hull and an inverted apex under (Apollo splashdowns, B1 a). Shown only near the
  // water: from altitude its flat colour reads as a dark disc on the textured ocean.
  let localSea: THREE.Mesh | null = null;
  if (body === 'earth' && /^(apollo|skylab)/.test(opts.siteId)) {
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(rBody * 0.02, 96),
      new THREE.MeshStandardMaterial({ color: 0x0f1f45, roughness: 0.55, metalness: 0.05 }),
    );
    sea.rotation.x = -Math.PI / 2;
    scene.add(sea);
    localSea = sea;
  }
  const groundRocks = hasGroundDetail(body) ? makeGroundRocks(body) : null;
  if (groundRocks) scene.add(groundRocks);
  if (groundRocks && body === 'moon')
    applyLunarLambert(groundRocks.material as THREE.MeshStandardMaterial);

  // A soft contact shadow on the ground under a small-body lander: it fades as the craft lifts, so
  // a bounce (Philae) reads. A spherical cap hugging the local surface.
  const craftM = body === 'comet_67p' ? PHILAE_M : SMALL_CRAFT_M;
  let contactShadow: THREE.Mesh | null = null;
  const contactMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  if (shape) {
    const rc = shape.landR + 0.00012;
    const reach = (craftM * 1.1) / 1000 / rc;
    const cap = new THREE.SphereGeometry(rc, 32, 8, 0, Math.PI * 2, 0, reach);
    const cp = cap.attributes.position;
    const cc = new Float32Array(cp.count * 4);
    for (let i = 0; i < cp.count; i++) {
      const ang = Math.acos(Math.min(1, cp.getY(i) / rc));
      cc.set([0, 0, 0, Math.max(0, 1 - ang / reach) ** 1.5], i * 4);
    }
    cap.setAttribute('color', new THREE.BufferAttribute(cc, 4));
    contactShadow = new THREE.Mesh(cap, contactMat);
    contactShadow.position.set(0, -shape.landR, 0);
    contactShadow.visible = false;
    scene.add(contactShadow);
  }

  // The atmosphere seen from above: a glow brightest at the limb, fading out 2 % of the radius up,
  // on the day side only, in the body's own tint (a flat shell drew a hard ring round the body).
  let rimMesh: THREE.Object3D | null = null;
  if (sky.rim) {
    const c = new THREE.Color(sky.rim.color);
    const hi = c.clone().lerp(new THREE.Color(0xffffff), 0.45);
    const rim = buildAtmosphereGlow({
      radius: rBody,
      thickness: rBody * 0.02,
      sunDir,
      low: [c.r, c.g, c.b],
      high: [hi.r, hi.g, hi.b],
      strength: Math.min(1, sky.rim.opacity * 2),
      haze: sky.rim.opacity,
    });
    rim.position.copy(bodyMesh.position);
    rimMesh = rim;
    scene.add(rim);
  }

  // ── Star field (airless bodies + high Mars) — golden-angle scatter.
  const starGeo = new THREE.BufferGeometry();
  const starN = 1600;
  const starPos = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const a = i * 2.399963;
    const z = 1 - (2 * (i + 0.5)) / starN;
    const r = Math.sqrt(1 - z * z);
    starPos[i * 3] = Math.cos(a) * r * 60_000;
    starPos[i * 3 + 1] = Math.abs(z) * 60_000 + 300;
    starPos[i * 3 + 2] = Math.sin(a) * r * 60_000;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xdfeaff,
      size: 80,
      sizeAttenuation: true,
      transparent: true,
    }),
  );
  stars.visible = sky.stars;
  if (small) {
    stars.scale.setScalar(300 / 60_000);
    (stars.material as THREE.PointsMaterial).size = 80 * (300 / 60_000);
  }
  scene.add(stars);

  // ── Vehicle: the EDL descent stack. The scene animates its STANDARD parts
  //    (heat-shield, backshell, parachute, descent stage, airbags) so the EDL
  //    choreography is mission-agnostic.
  const vehicle = new THREE.Group();
  const rBodyRef = vehLen * 0.05; // plume scale reference
  const model = buildDescentModel(opts.siteId, body, vehLen);
  vehicle.add(model.root);
  // Small body: scale the whole stack so the lander is its real size (the stack is built at the
  // planetary exaggeration, ~1 km); the body keeps its true radius.
  let craftK = 1;
  if (small) {
    const ext = new THREE.Box3().setFromObject(model.lander).getSize(new THREE.Vector3());
    const m = body === 'comet_67p' ? PHILAE_M : SMALL_CRAFT_M;
    craftK = m / 1000 / (Math.max(ext.x, ext.y, ext.z) || 1);
  }
  // A small-body lander rests on its feet: lift it so its lowest point, not its centre, is at y = 0.
  const smallLift = small
    ? (-new THREE.Box3().setFromObject(model.lander).min.y + 0.1) * craftK
    : 0;
  // Seen from far the craft is a speck (a small body's wide shots, a big body's opening): a
  // screen-sized marker keeps it findable.
  const marker = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0.5, 0], 3),
    ),
    new THREE.PointsMaterial({
      color: 0xffd23c,
      size: 9,
      sizeAttenuation: false,
      depthTest: false,
      transparent: true,
    }),
  );
  marker.visible = false;
  marker.renderOrder = 10;
  vehicle.add(marker);
  // Rest bounds of each flying part (in its parent's frame), for the director to frame what is
  // actually there: the aeroshell, the craft, a sky crane climbing off the rover on its bridles.
  const restBox = (o: THREE.Object3D): THREE.Box3 | null => {
    model.root.updateMatrixWorld(true);
    const inv = o.parent ? o.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
    const b = new THREE.Box3();
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh || mesh.name === 'mlePlume') return;
      for (let p: THREE.Object3D | null = mesh; p && p !== o.parent; p = p.parent)
        if (p.userData.surfaceOnly) return;
      mesh.geometry.computeBoundingBox();
      b.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(inv));
    });
    if (b.isEmpty()) return null;
    // Relative to the part's own position, so its live position can be added back.
    return b.translate(o.position.clone().negate());
  };
  // An airbag lander rides in its ball's pivot: framed as a sphere of the ball's live size.
  const ball = model.airbagBall;
  // What the camera must keep in frame (the framing audit test reads it).
  model.lander.userData.frameSubject = true;
  if (ball) ball.pivot.userData.frameSubject = true;
  let ballR = ball?.restY ?? 0;
  const parts: { o: THREE.Object3D; box: THREE.Box3 }[] = [];
  for (const o of [model.lander, model.descentStage, model.backshell, model.heatshield]) {
    if (ball && o === model.lander) continue;
    const box = restBox(o);
    if (box) parts.push({ o, box });
  }
  const roverRestCy =
    parts.find((p) => p.o === model.lander)?.box.getCenter(new THREE.Vector3()).y ?? 0;
  const liveCore = (t: number): { cy: number; r: number } => {
    // A legged lander on the ground: frame it whole, legs and arrays out.
    if (model.landedFrame && touchdownT != null && t >= touchdownT) return model.landedFrame;
    // An opening lander (Beagle 2's lid and panels): frame its whole opened span.
    if (ball?.openSpan && petalsT != null && t >= petalsT)
      return { cy: ball.restY, r: ball.openSpan * 0.6 };
    const b = new THREE.Box3();
    if (ball && model.lander.visible) {
      const c = ball.pivot.position;
      b.setFromCenterAndSize(c.clone(), new THREE.Vector3(2 * ballR, 2 * ballR, 2 * ballR));
    }
    for (const p of parts) {
      if (!p.o.visible) continue;
      // The jettisoned heat shield falls away: not part of the subject once it goes.
      if (p.o === model.heatshield && p.o.position.y < model.heatshieldBaseY - vehLen * 0.2)
        continue;
      const box = p.box.clone();
      // Gemini's capsule lies across the frame on its two-point bridle: size the shot to the tilt.
      if (isGemini && p.o === model.lander)
        box.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(p.o.quaternion));
      b.union(box.translate(p.o.position));
    }
    if (b.isEmpty()) return { cy: vehLen * 0.3, r: vehLen * 0.62 };
    const c = b.getCenter(new THREE.Vector3());
    const sz = b.getSize(new THREE.Vector3());
    return { cy: c.y, r: Math.max(sz.y, Math.hypot(sz.x, sz.z) * 0.8) * 0.55 };
  };

  // Surface-only deployables (planted flag, driven-off rover, splayed petals) are
  // baked into the reused LANDED model but must NOT show while the craft is still
  // flying. Collect them once; the scene reveals them only at touchdown.
  // How far the deployed chute reaches above its attachment (vehicle lengths): MSL's 50 m
  // system towers about nine aeroshell lengths over the capsule.
  const chuteSpan =
    new THREE.Box3().setFromObject(model.parachute).max.y / vehLen - model.parachuteBaseY / vehLen;
  const mainSpan = model.mainChute
    ? new THREE.Box3().setFromObject(model.mainChute.group).max.y / vehLen
    : 0;
  const surfaceOnly: THREE.Object3D[] = [];
  const flightOnly: THREE.Object3D[] = []; // the reverse: Apollo's contact probes
  // Shown only in the surface still, a photo from days later, and hidden in it (the J-missions'
  // rover parked beside the LM, and folded in its bay).
  const stillOnly: THREE.Object3D[] = [];
  const stillHidden: THREE.Object3D[] = [];
  model.lander.traverse((o) => {
    if (o.userData?.surfaceOnly) surfaceOnly.push(o);
    if (o.userData?.flightOnly) flightOnly.push(o);
    if (o.userData?.stillOnly) stillOnly.push(o);
    if (o.userData?.stillHidden) stillHidden.push(o);
  });

  // Separation-event bursts (flash + debris) at the heat-shield jettison and the
  // backshell / chute-cut. Parented to the vehicle at the sep planes; driven by
  // sepProgress in updateForces() so they stay scrub-exact.
  const DESCENT_BURST_S = 2.2;
  const heatshieldBurst = new SeparationBurst({ scale: vehLen * 0.5, particleColor: 0xffd9b0 });
  heatshieldBurst.position.y = model.heatshieldBaseY;
  vehicle.add(heatshieldBurst);
  const backshellBurst = new SeparationBurst({ scale: vehLen * 0.44, particleColor: 0xeaf1ff });
  backshellBurst.position.y = model.backshellBaseY;
  vehicle.add(backshellBurst);

  scene.add(vehicle);

  // Retro plume, lit only while braking: the same glowing-gas jet as every booster landing
  // (rocket-flame.ts), from the exit downstream, coloured as the landing engine burns
  // (lander-propellant.ts; a lander no source names keeps the default) and shaped to the air it
  // fires into: in vacuum the exhaust opens from the bell into a wide fan, in Mars's thin air less,
  // in Earth's air (and under a Starship) it holds a column. Layered cones, widest at the nozzle
  // and coming to a point, read as solid geometry (operator 2026-11-30: "perfect cones").
  const landingFlip = opts.events?.some((e) => e.type === 'landing_flip') ?? false;
  const burns = landerPropellantClassOf(opts.siteId) ?? 'kerosene';
  const spread = body === 'earth' || landingFlip ? 3.4 : body === 'mars' ? 5 : 7;
  // Decomposed hydrazine is all but clear (Viking's and the sky crane's plumes are invisible in
  // every frame of film), a hypergolic plume in vacuum nearly so (the LM ascent on TV, Blue Ghost's
  // SCALPSS footage): what shows is a faint glow at the bell and the dust the jet raises
  // (operator 2026-12-01, W8-S6: true to life over readable).
  const faintJet = burns === 'hydrazine' || burns === 'hypergolic';
  const jetLen = faintJet ? 0.36 : 1;
  const landingJet = createRocketFlame(
    [[0, 0]],
    rBodyRef * 0.22,
    vehLen * 0.32 * jetLen,
    burns,
    spread,
  );
  landingJet.group.rotation.z = Math.PI; // the plume group below is turned to fire down
  const jets: RocketFlame[] = [landingJet];
  const jetGain = burns === 'hydrazine' ? 0.14 : burns === 'hypergolic' ? 0.18 : 1;
  const plume = new THREE.Group();
  plume.add(landingJet.group);
  // The sky crane's eight engines: the model's cones become jets from each bell (Mars, hydrazine).
  for (const cone of (model.descentStage?.userData.plumes as THREE.Mesh[] | undefined) ?? []) {
    const g = cone.geometry as THREE.ConeGeometry;
    // two cones per engine, outer first: one jet each
    if (g.parameters.radius < 0.3) {
      (cone.material as THREE.Material).visible = false;
      continue;
    }
    (cone.material as THREE.Material).visible = false;
    const j = createRocketFlame([[0, 0]], 0.15, g.parameters.height * 1.2 * jetLen, burns, spread);
    j.group.position.y = g.parameters.height / 2; // the cone's apex, at the bell's exit
    j.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.name = 'mlePlume'; // not part of the stage's framed bounds
    });
    cone.add(j.group);
    jets.push(j);
  }
  plume.name = 'retro-plume';
  plume.rotation.z = Math.PI; // fire down (−Y)
  plume.visible = false;
  model.retroPlumeAnchor.add(plume);
  // A lander with its engine exits known burns a plume at each (Viking's three pods, the deck
  // landers' three), and cuts them at contact; others burn the one central plume.
  const sitePlumes = (model.plumeSites ?? []).map((at) => {
    // A clone shares the jet's materials, so the one update drives every exit. (Cloning the
    // materials dropped their shading hook: Viking's three burned as flat white cones.)
    const c = plume.clone();
    c.name = 'site-plume';
    c.position.copy(at);
    c.visible = false;
    model.root.add(c);
    return c;
  });

  // The Luna E-8 stage: the main engine cuts at main_cutoff and two small verniers burn on until
  // engine_cutoff (drawn: their size and spacing).
  const mainCutT = (opts.events ?? []).find((e) => e.type === 'main_cutoff')?.t;
  // A lander whose own thrusters bring it down after the main engine cuts (Blue Ghost) burns
  // those instead: each a small vacuum fan from its exit, the way it fires.
  const rcsK = (model.lander.userData.metresToScene as number | undefined) ?? vehLen * 0.5;
  const rcsPlumes =
    mainCutT == null
      ? []
      : (model.rcsSites ?? []).map(({ at, dir }) => {
          const g = new THREE.Group();
          g.name = 'rcs-plume';
          // about 200 N each on hypergolics in vacuum: a glow at the exit, no more (W8-S6; sized by eye)
          const len = 0.25 * rcsK;
          const cone = plumeCone(0.08 * rcsK, len, 0xffe2b0, 0.07, THREE.AdditiveBlending, true);
          cone.position.y = -len / 2;
          g.add(cone);
          g.position.copy(at);
          g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
          g.visible = false;
          model.root.add(g);
          return g;
        });
  const vernierPlumes =
    mainCutT == null || rcsPlumes.length > 0
      ? []
      : [-1, 1].map((sx) => {
          const v = plume.clone();
          v.name = 'vernier-plume';
          v.position.set(sx * rBodyRef * 2.2, 0, 0);
          v.visible = false;
          model.retroPlumeAnchor.add(v);
          return v;
        });

  // ── Entry fireball — a plasma cap at the heat-shield + a wake streaming up
  //    behind the descending vehicle, glowing with the (normalised) aero-heating
  //    proxy so it peaks at peak heating then fades. The iconic hypersonic bow.
  const heatRef = Math.max(1, opts.peakHeatFlux ?? 1);
  const plasma = new THREE.Group();
  // Soft radial falloff, no edge: a camera-facing sprite hugging the shield, not a lit sphere.
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d', TEXTURE_2D);
    if (g) {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const plasmaCap = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe2b0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  plasmaCap.scale.set(vehLen * 1.5, vehLen * 1.5, 1);
  plasmaCap.position.y = -vehLen * 0.3; // just below the heat-shield
  // The wake: a camera-facing soft streak, faded across its width as well as along its length,
  // so it has no edge from any view. A cone mesh here read as a hard triangle when the camera
  // looked down the capsule's axis.
  const wakeTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const g = c.getContext('2d', TEXTURE_2D);
    if (g) {
      const img = g.createImageData(64, 256);
      for (let y = 0; y < 256; y++) {
        const t = 1 - y / 255; // 0 at the vehicle (bottom), 1 at the far end (top)
        const along = Math.pow(1 - t, 1.5) * Math.min(1, t * 6);
        for (let x = 0; x < 64; x++) {
          const u = (x - 31.5) / 32;
          const a = along * Math.exp(-(u * u) / (2 * 0.16)) * (1 - u * u);
          const i = (y * 64 + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(255 * Math.max(0, a));
        }
      }
      g.putImageData(img, 0, 0);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const plasmaTrail = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: wakeTex,
      color: 0xff7a2c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  plasmaTrail.scale.set(vehLen * 0.9, vehLen * 2.6, 1);
  plasmaTrail.position.y = vehLen * 1.25; // streams UP behind the descent
  // Starship (Flight 5) re-enters belly-first: the shock glow sits under the belly (the plasma
  // group is held level), and there is no capsule wake column.
  if (opts.events?.some((e) => e.type === 'landing_flip')) {
    plasmaCap.scale.set(vehLen * 1.3, vehLen * 0.8, 1);
    plasmaCap.position.y = -vehLen * 0.1;
    (plasmaCap.material as THREE.SpriteMaterial).color.set(0xff8a3c);
    plasmaTrail.visible = false;
  }
  plasma.add(plasmaCap, plasmaTrail);
  plasma.visible = false;
  vehicle.add(plasma);
  const plasmaCapMat = plasmaCap.material as THREE.SpriteMaterial;
  const plasmaTrailMat = plasmaTrail.material as THREE.SpriteMaterial;

  // ── Touchdown dust — a disc kicked up on the surface as the vehicle nears the
  //    ground under retro / airbags, flaring at touchdown. Body-tinted.
  // Starship (Flight 5) lands its burn on the sea: white spray, not grey dust.
  const overSea = body === 'earth' && opts.events?.some((e) => e.type === 'landing_flip') === true;
  const dustColor =
    body === 'mars' ? 0xa8603f : body === 'venus' ? 0xb08a50 : overSea ? 0xcfdbe4 : 0x8f8b86;
  // Starship's three Raptors light a far bigger flame than a lander's retro (the plume is sized
  // off a capsule-scale body).
  // A touch-and-go gas jet is tiny against a 6 m craft: drawn larger so the back-away reads.
  const plumeK = opts.events?.some((e) => e.type === 'landing_flip') ? 2.5 : small ? 1.3 : 1;
  const dustTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d', TEXTURE_2D);
    if (g) {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const dust = new THREE.Mesh(
    new THREE.PlaneGeometry(vehLen * 3, vehLen * 3),
    new THREE.MeshBasicMaterial({
      color: dustColor,
      map: dustTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  dust.rotation.x = -Math.PI / 2; // flat on the surface
  dust.position.y = vehLen * 0.02;
  dust.visible = false;
  const dustMat = dust.material as THREE.MeshBasicMaterial;
  scene.add(dust);
  // The streaming grains over the disc (W8 G4): flat sheets on an airless body, a billow with air.
  // The sea landing keeps its spray disc alone.
  const dustStream = overSea
    ? null
    : createDustStream(
        dustColor,
        vehLen,
        body === 'moon' || body === 'mercury',
        opts.signature === 'leg_cam' ? 0.2 : undefined,
      );
  // The mountain behind a surface still (W8-S23e/f): Mount Sharp in Curiosity's selfie, hazed into
  // the dust-laden sky; Hadley Delta behind the LM, grey and sunlit with no air to soften it.
  const farRidge =
    opts.signature === 'rover_selfie'
      ? createFarRidge({ heightDeg: 7, widthDeg: 70, color: 0xb98a63, seed: 3 })
      : opts.signature === 'rover_still'
        ? createFarRidge({ heightDeg: 11, widthDeg: 80, color: 0x75716c, seed: 7 })
        : null;
  if (farRidge) scene.add(farRidge);
  if (dustStream) scene.add(dustStream.points);
  if (dustStream?.sheet) scene.add(dustStream.sheet);

  // Crash debris: a few dark pieces thrown out of the impact, shown from touchdown.
  const debris = new THREE.Group();
  debris.visible = false;
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x55524e, roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const piece = new THREE.Mesh(
      new THREE.BoxGeometry(vehLen * 0.12, vehLen * 0.05, vehLen * 0.08),
      debrisMat,
    );
    const a = i * 2.4;
    piece.position.set(
      Math.cos(a) * vehLen * (0.7 + 0.25 * i),
      vehLen * 0.02,
      Math.sin(a) * vehLen * (0.5 + 0.15 * i),
    );
    piece.rotation.set(i, a, i * 0.7);
    piece.scale.setScalar(1 - i * 0.08);
    debris.add(piece);
  }
  scene.add(debris);

  // ── Science-Lens force vectors (thrust up / weight down / drag up / velocity down).
  const forces = new THREE.Group();
  forces.visible = false;
  const mkArrow = (hex: number): BoldArrow =>
    new BoldArrow(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), vehLen, hex);
  const arrThrust = mkArrow(FORCE_COLORS.thrust);
  const arrWeight = mkArrow(FORCE_COLORS.weight);
  const arrDrag = mkArrow(FORCE_COLORS.drag);
  const arrVel = mkArrow(FORCE_COLORS.velocity);
  arrThrust.setLabel('RETRO', '#8fe8b0');
  arrWeight.setLabel('WEIGHT', '#ffb3b3');
  arrDrag.setLabel('DRAG', '#a8c8ff');
  arrVel.setLabel('VELOCITY', '#c4d0ff');
  forces.add(arrThrust, arrWeight, arrDrag, arrVel);
  scene.add(forces);
  let showForces = false;
  const forceVisible: Record<ForceKey, boolean> = {
    thrust: false,
    weight: false,
    drag: false,
    velocity: false,
  };
  const anyForceOn = (): boolean =>
    forceVisible.thrust || forceVisible.weight || forceVisible.drag || forceVisible.velocity;
  let lastState: DescentState | null = null;

  // Force scaling: thrust + weight share a scale so their balance reads honestly.
  const FORCE_REF_N = 60_000; // maps to ~2·vehLen
  const DRAG_REF_N = 200_000;
  const SPEED_REF_MS = 300;
  const _v = new THREE.Vector3();
  const updateForces = (s: DescentState): void => {
    const origin = new THREE.Vector3(0, vehicle.position.y, 0);
    const setArrow = (arr: BoldArrow, key: ForceKey, dy: number, lenKm: number): void => {
      const on = forceVisible[key] && lenKm > vehLen * 0.05 && dy !== 0;
      arr.visible = on;
      if (!on) return;
      arr.position.copy(origin);
      _v.set(0, dy, 0).normalize();
      arr.setDirection(_v);
      // Head proportional to arrow length so the aspect matches the coast arrows.
      arr.setLength(lenKm, lenKm * 0.3, lenKm * 0.1);
    };
    // Thrust — retro, up.
    setArrow(arrThrust, 'thrust', 1, s.thrustN > 0 ? (s.thrustN / FORCE_REF_N) * vehLen * 1.0 : 0);
    // Weight — toward the body centre, down.
    const weightN = s.massKg * bodyGravity(s.altM, body);
    setArrow(arrWeight, 'weight', -1, (weightN / FORCE_REF_N) * vehLen * 1.0);
    // Velocity — descending, down.
    setArrow(arrVel, 'velocity', -1, (s.velocityMs / SPEED_REF_MS) * vehLen * 1.0);
    // Drag — opposes the descent, up.
    setArrow(arrDrag, 'drag', 1, (s.dragN / DRAG_REF_N) * vehLen * 0.7);
  };

  // Separation event METs (undefined ⇒ that beat never fires).
  const metOf = (type: DescentEvent['type']): number | undefined =>
    opts.events?.find((e) => e.type === type)?.t;
  const hsT = metOf('heatshield_sep');
  const bsT = metOf('backshell_sep');
  const chuteT = metOf('parachute_deploy');
  // Two-stage chutes: parts marked chuteStage 1 (a drogue, Huygens' main, Venera's chute) are
  // released at parachute_jettison; parts marked 2 (capsule mains, Huygens' stabiliser) open then.
  const chuteJetT = metOf('parachute_jettison');
  const airbagT = metOf('airbag_deploy');
  const retroT = metOf('retro_ignition');
  // Soyuz 1: the main never came out and the reserve fouled the drogue, so both stream up
  // from the capsule as a thin, unopened rope of canopy.
  const failedMain = opts.siteId === 'soyuz-1';
  const flipT = metOf('entry_flip');
  // Gemini: the offset centre of gravity trims the capsule off the flight line in entry (the lift
  // the bank steers), and under the main it is hauled from a vertical hang into the two-point
  // suspension, nose up 35 deg above horizontal, for the splashdown.
  const isGemini = opts.siteId.startsWith('gemini');
  const isViking = opts.siteId.startsWith('viking');
  const GEMINI_TRIM_RAD = 0.33; // drawn: an offset-CG trim of about 19 deg, not a sourced figure
  const REPO_DELAY_S = 6;
  const REPO_S = 8;
  const REPO_RAD = Math.PI / 2 - (35 * Math.PI) / 180; // from vertical to 35 deg off horizontal
  const landerHome = model.lander.position.clone();
  // A body hanging at rest has its centre of mass under the riser, so the capsule tilts about its
  // own centre (drawn: the box centre, not the sourced CG), and two bridle legs run up from the
  // nose and the aft attach point to the riser end.
  const geminiBox = isGemini ? parts.find((p) => p.o === model.lander)?.box : undefined;
  const geminiC = geminiBox ? landerHome.y + geminiBox.getCenter(new THREE.Vector3()).y : 0;
  const geminiBridle = geminiBox
    ? new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([0, 1, 2].map(() => new THREE.Vector3())),
        new THREE.LineBasicMaterial({ color: 0xd9dde2 }),
      )
    : undefined;
  if (geminiBridle) {
    geminiBridle.visible = false;
    geminiBridle.frustumCulled = false;
    model.root.add(geminiBridle);
  }
  // Apollo command module (apollo7 .. skylab-4): lifting entry at an offset trim, rolled to steer;
  // the apex cover goes before the drogues.
  const isApollo = model.lander.userData.capsuleId === 'apollo-cm';
  const APOLLO_TRIM_RAD = 0.42; // drawn: the trim angle is not in the profile (L/D 0.3 is)
  const APOLLO_ROLL_RAD = 1.1; // drawn: the bank is flown to the guidance, not sourced
  const APOLLO_ROLL_PERIOD_S = 22;
  // Apollo at splashdown (B1 a). The mains are cut loose and sag onto the sea; the capsule
  // plunges, bobs and settles about a third under (drawn, not a sourced draft). Five of the
  // flights turned over apex-down (stable II) and were righted by three bags inflated at the apex
  // (NASA SP-4029; Apollo 12 MR 11.3.1): capsule_inverted and capsule_upright in the profile.
  const invertT = metOf('capsule_inverted');
  const uprightT = metOf('capsule_upright');
  // Apollo 12 landed "extremely hard", about 15 g (MR12 9.15): a deeper plunge and a jolt.
  const HARD_SPLASH = new Set(['apollo12-splashdown']);
  // Apollo 14: one main stayed fouled on the command module until swimmers cut it loose (A14-MR
  // 9.15, Apollo Flight Journal).
  const FOULED_MAIN = new Set(['apollo14-splashdown']);
  const SPLASH_DRAFT = 0.3;
  const apolloBox = isApollo ? new THREE.Box3().setFromObject(model.lander) : undefined;
  const apolloCentreY = apolloBox
    ? apolloBox.getCenter(new THREE.Vector3()).y - model.root.position.y
    : 0;
  let uprightBags: THREE.Group | undefined;
  if (apolloBox && invertT != null) {
    // Three bags on the apex (drawn: about a fifth of the capsule's height across).
    const sz = apolloBox.getSize(new THREE.Vector3());
    const top = apolloBox.max.y - model.root.position.y - model.lander.position.y;
    uprightBags = new THREE.Group();
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const bag = new THREE.Mesh(new THREE.SphereGeometry(sz.y * 0.11, 16, 12), bagMat);
      bag.position.set(Math.cos(a) * sz.x * 0.09, top + sz.y * 0.06, Math.sin(a) * sz.x * 0.09);
      uprightBags.add(bag);
    }
    uprightBags.visible = false;
    model.lander.add(uprightBags);
  }
  const apexT = metOf('apex_cover_jettison');
  const apexHomeY = model.root.getObjectByName('apex-cover')?.position.y ?? 0;
  // Vostok: the entry hatch blows off and the cosmonaut leaves in the seat; later the seat drops
  // away and the cosmonaut hangs from a personal parachute while the empty capsule goes on.
  const ejectT = metOf('eject');
  const seatSepT = metOf('seat_sep');
  const ejHatch = model.lander.getObjectByName('entry-hatch');
  const ejSeatG = model.lander.getObjectByName('cosmonaut-seat');
  const ejSeat = ejSeatG?.getObjectByName('seat');
  const ejMan = ejSeatG?.getObjectByName('cosmonaut');
  const ejChute = ejSeatG?.getObjectByName('personal-chute');
  const ejHatchHome = ejHatch?.position.clone();
  const ejHatchQ = ejHatch?.quaternion.clone();
  const ejSeatHome = ejSeatG?.position.clone();
  // Mercury: the retropack drops away early in the descent. Liberty Bell 7: the side hatch blows
  // after splashdown and the flooding capsule settles lower and tilts.
  const retroPack = model.lander.getObjectByName('retropack');
  const packHome = retroPack?.position.clone();
  const packQ = retroPack?.quaternion.clone();
  const PACK_DROP_AT_S = 1;
  const hatchT = metOf('hatch_blow');
  const sideHatch = model.lander.getObjectByName('side-hatch');
  const sideHatchHome = sideHatch?.position.clone();
  const sideHatchQ = sideHatch?.quaternion.clone();
  const HATCH_FLY_S = 3;
  const SETTLE_S = 40;
  const SETTLE_TILT_RAD = 0.6;
  const landerH = new THREE.Box3().setFromObject(model.lander).getSize(new THREE.Vector3()).y;
  const landerHomeQ = model.lander.quaternion.clone();
  const EJECT_OUT_M = 9; // drawn, in capsule metres: the seat clears the sphere
  const EJECT_S = 2.5;
  const SEAT_FALL = 1.2; // drawn: the seat drops away (m/s^2 in the capsule frame)
  const CHUTE_OPEN_S = 2;
  // Starship (Flight 5): belly-first through entry, then the landing flip to tail-down as the
  // landing burn lights, over LANDING_FLIP_S.
  const landingFlipT = metOf('landing_flip');
  const LANDING_FLIP_S = 4;
  const touchdownT = metOf('touchdown');
  // A lander with a contact beat (Apollo's probes, the engine cutoff): the last LOW_SCALE_ALT_M
  // are drawn at the craft's own scale, as the airbag ball's are. The craft is drawn about 36 times
  // its real size, so a 1.7 m probe reach or a 1 m drop would be lost in the km altitude.
  const cutoffT = metOf('engine_cutoff');
  const metresToScene = model.lander.userData.metresToScene as number | undefined;
  const lowK =
    !ball && metresToScene != null && (cutoffT != null || metOf('contact_light') != null)
      ? metresToScene
      : null;
  const LOW_SCALE_ALT_M = 60;
  // Airbag landers: the bridle, the cut (the backshell's flyaway when there is no backshell_sep),
  // the bounces and roll after first contact, rest, and the petals.
  const bridleT = metOf('bridle_lower');
  const cutT = metOf('bridle_cut');
  const restT = metOf('at_rest');
  const petalsT = metOf('petals_open');
  const legsT = metOf('leg_deploy');
  const arraysT = metOf('arrays_open');
  const rampT = metOf('ramp_deploy');
  const egressT = metOf('rover_egress');
  const RAMP_S = 6;
  const EGRESS_S = 22;
  let groundDeploy: { ramps: (f: number) => void; egress: (f: number) => void } | undefined;
  model.lander.traverse((o) => {
    if (o.userData.groundDeploy) groundDeploy = o.userData.groundDeploy;
  });
  const LEG_S = 4;
  const ARRAY_S = 8;
  /** Landers that ended tipped over, by site (rad about the base): SLIM ended nose-down (JAXA);
   *  Odysseus came to rest about 30 degrees above horizontal (Intuitive Machines); Athena on its
   *  side in a crater (no angle published: drawn at 85 degrees). */
  const END_TIP_RAD: Record<string, number> = { slim: -1.4, 'im-1': 1.05, 'im-2': 1.48 };
  const SWINGS_UNDER_CHUTE = new Set(['beagle2']);
  /** How long the whole chute stays framed after each stage opens: long enough to read drogues, then mains. */
  const CHUTE_OPENING_SHOT_S = 8;
  // A hard impact (touchdown faster than a lander can survive): the engine is off from the contact
  // loss / cutoff, the craft tumbles over the last seconds and ends broken on its side.
  const tdEvent = opts.events?.find((e) => e.type === 'touchdown');
  const crashed = !ball && !small && tdEvent != null && tdEvent.velocityMs > 20;
  const crashCutT = crashed ? (cutoffT ?? metOf('probe_signal_lost')) : undefined;
  const CRASH_TUMBLE_S = 8;
  const CRASH_END_TIP_RAD = 1.35;
  const CRASH_DUST_S = 6;
  const shellSepT = bsT ?? cutT;
  const tdDownrangeKm = opts.events?.find((e) => e.type === 'touchdown')?.downrangeKm ?? 0;
  const BRIDLE_S = 6; // MER's bridle paid out in about 6 s (MER landing press kit)
  const INFLATE_S = 1; // drawn over a second; Pathfinder's bags filled in about 0.3 s
  const RETRACT_S = 6; // the real retraction took about an hour: at_rest/petals notes say so
  const PETAL_S = 6;
  const CHUTE_RELEASE_S = 4; // Beagle 2's main chute lets go at first impact and drifts off
  const BALL_SCALE_ALT_M = 30;
  const lowerT = metOf('skycrane_lower');
  const LOWER_S = 6;
  const FLYAWAY_S = 10;
  const smooth01 = (x: number): number => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };
  // Slow the EDL separations (item 4) so heat-shield jettison + chute-cut linger
  // as a held beat rather than a snap.
  const HS_SEP_S = 4.5;
  const BS_SEP_S = 4.5;
  // Entry attitude flip: hold tip-first for FLIP_HOLD_S after the beat, then pitch
  // to heat-shield-forward over FLIP_S (descent-seconds; the beat is slow-mo'd).
  const FLIP_HOLD_S = 6;
  const FLIP_S = 30;
  // Apollo CSM/LM undock: hold docked, then the CSM separates over UNDOCK_S.
  const UNDOCK_HOLD_S = 3;
  const UNDOCK_S = 16;

  // The camera director: cuts and moves keyed to trajectory time (descent-director.ts).
  // The shadow shot only where it is true (ADR-101): the mission's signature, the real sun low
  // over the site, and a tier that draws shadows.
  const sunEl = Math.asin(sunDir.y) / DEG_RAD;
  const shadowShot =
    opts.signature === 'shadow' &&
    realLunarSky &&
    !!opts.shadowMapSize &&
    sun.color.getHex() !== EARTHSHINE &&
    sunEl > 0 &&
    sunEl < SHADOW_SUN_MAX_DEG;
  const shots = buildDescentShots(
    opts.durationS ?? opts.events?.find((e) => e.type === 'touchdown')?.t ?? 600,
    opts.events ?? [],
    opts.siteId,
    {
      ...(shadowShot ? { shadow: { sunAz: Math.atan2(sunDir.x, sunDir.z) } } : {}),
      // Only Perseverance's descent stage carried a down-look camera (ADR-101 eyes).
      ...(opts.signature === 'skycrane_over' ? { crane: true } : {}),
      ...(crashed ? { impact: true } : {}),
      // Curiosity's arm-camera portrait on the surface (ADR-101 eyes: arm_cam).
      ...(opts.signature === 'rover_selfie' ? { selfie: true } : {}),
      // Apollo 15's surface photo of the LM, flag and rover, where the rover is parked.
      ...(opts.signature === 'rover_still' && model.lander.getObjectByName('lrv-parked')
        ? { still: { sunAz: Math.atan2(sunDir.x, sunDir.z) } }
        : {}),
      // IM-1's camera looking down a landing leg (ADR-101 eyes), where the model marks that leg.
      ...(opts.signature === 'leg_cam' && model.lander.getObjectByName('legCamHip')
        ? { leg: true }
        : {}),
    },
  );
  // Big airless/atmosphere bodies open on an establishing wide of the landing region (small bodies
  // already open wide on the whole body; Earth capsules keep their own framing). The Moon's is
  // short: from 15 km a 7 m LM is a speck, and a minute of screen on it read as no lander at all
  // (Apollo 17's powered descent, storyboard 4).
  const openAfterS =
    small || body === 'earth' || body === 'jupiter'
      ? 0
      : (body === 'moon' ? 0.12 : 0.3) *
        (opts.durationS ?? opts.events?.find((e) => e.type === 'touchdown')?.t ?? 600);
  let frame = 0;
  // IM-1's landing frames are ultra-wide, the legs bent round the bottom and the hull squeezed at
  // the edge (Intuitive Machines, 28 Feb 2024): the leg shot is a full-frame fisheye.
  let fisheye: number | null = null;
  let shotKind: DescentShotKind = 'wide';
  let activePhaseKind = 'ballistic_entry';

  // Powered-descent attitude on an airless body: the lander points its engine along its
  // thrust, which tilts from vertical by the horizontal braking it must do against the
  // vertical support it needs (gravity less the orbital relief of its horizontal speed). An
  // Apollo LM brakes almost horizontally from 1.7 km/s and pitches upright only near the
  // ground. From the trajectory itself when the caller passes the state a moment earlier
  // (`prior`), so a scrub shows the attitude of the moment shown; else from successive frames
  // (held across a jump — the 20 s-before-touchdown frame kept the braking tilt, operator
  // 2026-11-23).
  let tiltRad = 0;
  let prevT: number | null = null;
  let prevVh = 0;
  let prevVd = 0;
  const airless = body === 'moon' || body === 'eros';
  const tiltFrom = (a: DescentState, b: DescentState, dt: number): number => {
    const vhOf = (x: DescentState) =>
      Math.sqrt(Math.max(0, x.velocityMs * x.velocityMs - x.velDownMs * x.velDownMs));
    const g = bodyGravity(b.altM, body);
    const vh = vhOf(b);
    const aH = Math.max(0, (vhOf(a) - vh) / dt);
    const aV = Math.max(
      0.05,
      g - (vh * vh) / (R_BODY_M[body] + b.altM) + (a.velDownMs - b.velDownMs) / dt,
    );
    return Math.atan2(aH, aV);
  };
  // W8 G2: the sun casts the craft's shadow on the ground (the shadow shot, the landed hold). One
  // small shadow camera follows the shadow (sunShadowFrame) rather than one map over the whole
  // landing region, whose texels would be larger than the craft. Plumes, glows and the dust are
  // transparent and cast nothing.
  const shadowExtent =
    new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3()).length() * craftK;
  if (opts.shadowMapSize) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(opts.shadowMapSize, opts.shadowMapSize);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -shadowExtent * 1.2;
    sc.right = sc.top = shadowExtent * 1.2;
    sc.near = 0;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = shadowExtent * 0.002;
    scene.add(sun.target);
    vehicle.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if ((o as THREE.Mesh).isMesh && mat && !mat.transparent) o.castShadow = true;
    });
    bodyMesh.receiveShadow = true;
    if (groundRocks) groundRocks.castShadow = groundRocks.receiveShadow = true;
  }
  const followSun = (): void => {
    const f = sunShadowFrame(vehicle.position, sunDir, shadowExtent);
    sun.target.position.set(...f.target);
    sun.position.set(...f.light);
    if (sun.shadow.camera.far !== f.far) {
      sun.shadow.camera.far = f.far;
      sun.shadow.camera.updateProjectionMatrix();
    }
  };

  const setState = (s: DescentState, prior?: DescentState): void => {
    frame++;
    activePhaseKind = s.phaseKind;
    // An airbag ball's last BALL_SCALE_ALT_M (the bridle cut, the fall, the hops) are drawn at the
    // craft's own scale: in km the 21 m fall and a 16 m bounce would be a hundredth of the drawn
    // ball. Above, the km altitude continues from there (a constant lift; continuous, monotone).
    const inTail = ball != null && touchdownT != null && s.t > touchdownT;
    const craftY = lowK
      ? s.altM <= LOW_SCALE_ALT_M
        ? s.altM * lowK
        : LOW_SCALE_ALT_M * lowK + (s.altM - LOW_SCALE_ALT_M) / 1000
      : !ball
        ? s.altKm
        : s.altM <= BALL_SCALE_ALT_M
          ? s.altM * ball.k
          : BALL_SCALE_ALT_M * ball.k + (s.altM - BALL_SCALE_ALT_M) / 1000;
    vehicle.position.set(0, craftY + smallLift, 0);
    if (opts.shadowMapSize) followSun();
    if (contactShadow) {
      contactMat.opacity = 0.6 * Math.exp((-Math.max(0, s.altM) / craftM) * 0.7);
      contactShadow.visible = contactMat.opacity > 0.01;
    }
    vehicle.scale.setScalar(craftK);
    const vd = s.velDownMs;
    const vh = Math.sqrt(Math.max(0, s.velocityMs * s.velocityMs - vd * vd));
    if (airless && s.phaseKind === 'powered_retro' && s.altM > 0 && prior && s.t - prior.t > 0.5) {
      tiltRad = tiltFrom(prior, s, s.t - prior.t);
    } else if (airless && s.phaseKind === 'powered_retro' && s.altM > 0) {
      const dt = prevT == null ? 0 : s.t - prevT;
      if (dt > 0 && dt < 5) {
        const g = bodyGravity(s.altM, body);
        const aH = Math.max(0, (prevVh - vh) / dt);
        const aV = Math.max(0.05, g - (vh * vh) / (R_BODY_M[body] + s.altM) + (prevVd - vd) / dt);
        const target = Math.atan2(aH, aV);
        tiltRad += (target - tiltRad) * Math.min(1, dt * 0.5);
      }
    } else if (s.altM <= 0 || s.phaseKind !== 'powered_retro') {
      tiltRad = 0;
    }
    prevT = s.t;
    prevVh = vh;
    prevVd = vd;
    vehicle.rotation.z = airless ? tiltRad : 0;
    // A lander that ended tipped over (SLIM, nose-down): it tips about its base over 3 s after contact.
    const tip = END_TIP_RAD[opts.siteId];
    if (tip && touchdownT != null) vehicle.rotation.z += tip * smooth01((s.t - touchdownT) / 3);
    if (crashed && touchdownT != null) {
      const tum = Math.max(0, s.t - (touchdownT - CRASH_TUMBLE_S));
      const pre = smooth01(tum / CRASH_TUMBLE_S);
      const post = smooth01((s.t - touchdownT) / 0.6);
      vehicle.rotation.z += s.t < touchdownT ? 2.4 * pre : 2.4 + (CRASH_END_TIP_RAD - 2.4) * post;
      vehicle.rotation.x = 0.5 * Math.sin(tum * 0.9) * (1 - post);
      vehicle.position.x = vehLen * 0.35 * post;
    }

    // Sky: space-black high → the body's near-surface atmosphere colour low.
    const skyT = Math.min(1, Math.max(0, 1 - s.altKm / sky.fadeKm));
    (scene.background as THREE.Color).copy(sky.high).lerp(sky.low, skyT);
    if (sky.stars) (stars.material as THREE.PointsMaterial).opacity = 1 - skyT * 0.85;
    // Below the 1-bar datum the probe is inside the cloud deck: no body to look down at, and the
    // murk darkens with depth (the real probe went dark and hot under 100 km of haze).
    if (body === 'jupiter') {
      const inside = s.altKm < 0;
      bodyMesh.visible = !inside;
      if (rimMesh) rimMesh.visible = !inside;
      if (inside) (scene.background as THREE.Color).lerp(JUPITER_DEEP, Math.min(1, -s.altKm / 150));
    }

    // ── EDL separations — pure functions of the mission time vs event METs, so
    //    scrubbing the timeline is exact.
    let undocking = false;
    // Heat-shield: jettisons DOWNWARD (below, toward the surface), tumbling in
    // two axes and shrinking as it recedes.
    const hp = sepProgress(s.t, hsT, HS_SEP_S);
    model.heatshield.visible = model.heatshield.geometry != null && hp < 1;
    model.heatshield.position.y = model.heatshieldBaseY - hp * vehLen * 5;
    model.heatshield.position.x = hp * vehLen * 0.6;
    model.heatshield.rotation.set(Math.PI + hp * 4, 0, hp * 2.6);
    // Gentle shrink only (item 4) — the downward drift recedes it via perspective;
    // keep it readable as the jettisoned shield tumbling toward the surface.
    model.heatshield.scale.setScalar(1 - 0.18 * hp);

    // Parachute: mortar-fires and INFLATES over ~2 s at deploy, sways under the
    // descent, then flies away UP with the backshell (chute-cut) at sep.
    const bp = sepProgress(s.t, shellSepT, BS_SEP_S);
    const chuteOut = chuteT != null && s.t >= chuteT;
    model.parachute.visible = chuteOut && bp < 1;
    const secondStage = chuteJetT != null && s.t >= chuteJetT;
    let anyStage = false;
    model.parachute.traverse((o) => {
      const stage = o.userData.chuteStage as number | undefined;
      if (stage == null) return;
      o.visible = failedMain && secondStage ? true : stage === (secondStage ? 2 : 1);
      if (o.visible) anyStage = true;
    });
    if (secondStage && !anyStage) model.parachute.visible = false; // released, nothing follows
    if (model.parachute.visible) {
      const openT = secondStage ? chuteJetT : (chuteT ?? 0);
      const inflate = Math.min(1, Math.max(0, (s.t - openT) / 2));
      const sway = Math.sin(s.t * 1.5) * 0.09 * (1 - bp);
      model.parachute.scale.set(0.35 + 0.65 * inflate, 0.5 + 0.5 * inflate, 0.35 + 0.65 * inflate);
      model.parachute.rotation.z = sway + bp * 0.9;
      if (SWINGS_UNDER_CHUTE.has(opts.siteId)) {
        // The lander swings under the canopy, not the canopy over the lander.
        const swing = 0.14 * Math.sin(s.t * 1.1) * inflate * (1 - bp);
        vehicle.rotation.z += swing;
        model.parachute.rotation.z -= 2 * swing;
      }
      if (failedMain && secondStage) {
        model.parachute.scale.set(0.1, 0.8, 0.1);
        model.parachute.rotation.z = 0.3 + 0.12 * Math.sin(frame * 0.2);
      }
    }
    // Apollo 15: one of the three mains deflated to about a fifth of its diameter at about 6,000 ft
    // (1,830 m; MR15 14.1.9) and the capsule landed on the other two. The drawn collapse takes 300 m.
    const deflating = model.parachute.userData.deflatingMain as THREE.Object3D | undefined;
    if (deflating) {
      const k = opts.siteId === 'apollo15-splashdown' ? smooth01((1830 - s.altKm * 1000) / 300) : 0;
      deflating.scale.set(1 - 0.8 * k, 1 - 0.3 * k, 1 - 0.8 * k);
    }
    model.backshell.visible = bp < 1;
    // Airbag lander: it slides down the bridle (the backshell and chute climb above it, the ball
    // stays on the trajectory), the bags inflate (the ball's bottom rides the trajectory point),
    // the RAD rockets fire, the bridle is cut; on the ground the ball rolls, comes to rest, the
    // bags retract, it rights itself and the petals open.
    let hang = 0;
    if (ball) {
      const lp = smooth01(bridleT == null ? 0 : (s.t - bridleT) / BRIDLE_S);
      const inflate = airbagT == null ? 0 : smooth01((s.t - airbagT) / INFLATE_S);
      const retract = restT == null ? 0 : smooth01((s.t - restT) / RETRACT_S);
      const lift = (ball.radius - ball.restY) * inflate * (1 - retract);
      ball.pivot.position.y = ball.restY + lift;
      hang = ball.bridleLength * lp + lift;
      const halves = model.airbags.userData.halves as THREE.Object3D[] | undefined;
      model.airbags.visible = inflate > 0 && (halves ? true : retract < 1);
      // Luna 9's two halves split and drop to the ground beside the station; the rest deflate.
      const bagK = halves ? 0.15 + 0.85 * inflate : (0.15 + 0.85 * inflate) * (1 - 0.8 * retract);
      model.airbags.scale.set(bagK, halves ? bagK : bagK * (1 - 0.5 * retract), bagK);
      if (halves)
        for (const h of halves) {
          const side = h.userData.side as number;
          const dist = ball.radius - ball.radius * 0.5;
          h.position.set(
            side * (dist + ball.radius * 1.4 * retract),
            -(ball.restY - ball.radius * 0.5) * retract * retract,
            0,
          );
        }
      ballR = Math.max(ball.restY, ball.radius * bagK);
      // Rolling without slipping: the angle is the ground covered over the ball's radius.
      const rolledM = inTail ? (s.downrangeKm - tdDownrangeKm) * 1000 : 0;
      const roll = (rolledM * ball.k) / ball.radius;
      ball.pivot.rotation.set(roll * (1 - retract), 0, 0.35 * Math.sin(roll * 0.6) * (1 - retract));
      ball.bridle.visible = lp > 0 && (shellSepT == null || s.t < shellSepT);
      if (ball.bridle.visible) {
        const from = ball.pivot.position.y;
        ball.bridle.position.y = from;
        ball.bridle.scale.y = Math.max(1e-4, model.backshellBaseY + hang - from);
      }
      const radOn = s.phaseKind === 'powered_retro' && (cutT == null || s.t < cutT);
      for (const p of ball.radPlumes) {
        p.visible = radOn;
        p.scale.y = 1 + 0.12 * Math.sin(frame * 0.9 + p.id);
      }
      const open = petalsT == null ? 0 : smooth01((s.t - petalsT) / PETAL_S);
      for (const pt of ball.petals) pt.rotation.x = -ball.petalClosedRad * (1 - open);
      for (const o of ball.inside) o.visible = open > 0;
      ball.unfold?.(open);
    }

    // Legged landers: legs out at leg_deploy (out from the start when the profile has no such
    // beat), arrays open at arrays_open.
    if (model.deploy) {
      model.deploy.legs?.(legsT == null ? 1 : smooth01((s.t - legsT) / LEG_S));
      model.deploy.arrays?.(arraysT == null ? 0 : smooth01((s.t - arraysT) / ARRAY_S));
    }

    // A rover on a ramped platform (Tianwen-1): the ramps swing down, then the rover drives off.
    if (groundDeploy) {
      groundDeploy.ramps(rampT == null ? 0 : smooth01((s.t - rampT) / RAMP_S));
      groundDeploy.egress(egressT == null ? 0 : (s.t - egressT) / EGRESS_S);
    }

    // A main chute that stays on the lander when the backshell and pilot leave (Beagle 2): opens
    // at parachute_jettison, rides the ball up as the bags inflate, is released at first contact.
    const main = model.mainChute;
    if (main) {
      const gone = touchdownT == null ? 0 : smooth01((s.t - touchdownT) / CHUTE_RELEASE_S);
      main.group.visible = secondStage && gone < 1;
      if (main.group.visible) {
        const inflate = Math.min(1, Math.max(0, (s.t - (chuteJetT ?? 0)) / 2));
        const sway = Math.sin(frame * 0.05) * 0.09 * (1 - gone);
        main.group.scale.set(0.35 + 0.65 * inflate, 0.5 + 0.5 * inflate, 0.35 + 0.65 * inflate);
        main.group.rotation.z = sway + gone * 0.9;
        main.group.position.set(gone * vehLen * 1.5, main.baseY + hang + gone * vehLen * 6, 0);
      }
    }

    const rise = bp * vehLen * 4;
    model.parachute.position.set(bp * vehLen * 0.5, model.parachuteBaseY + hang + rise, 0);
    model.backshell.position.y = model.backshellBaseY + hang + rise;
    model.backshell.rotation.z = bp * 1.6;
    if (isApollo && touchdownT != null && s.t >= touchdownT && model.parachute.visible) {
      // Cut loose just after contact, the canopies sag down onto the sea and are gone.
      const rel = smooth01((s.t - touchdownT - 0.5) / 4);
      const fouled = FOULED_MAIN.has(opts.siteId) && deflating;
      model.parachute.scale.y *= 1 - (fouled ? 0.99 : 0.95) * rel;
      if (fouled) {
        // The fouled main stays, flat on the water beside the capsule; the others go.
        for (const c of deflating.parent!.children) c.visible = c === deflating;
        for (const c of model.parachute.children) if (c.type === 'Line') c.visible = false; // the riser
        // Spilled of air it spreads less; flattened, it lies on the water beside the capsule.
        deflating.scale.set(1 - 0.45 * rel, 1, 1 - 0.45 * rel);
      } else {
        model.parachute.visible = rel < 1;
      }
    }

    // Separation bursts — the pyro event at heat-shield jettison + chute-cut.
    heatshieldBurst.update(sepProgress(s.t, hsT, DESCENT_BURST_S));
    backshellBurst.position.y = model.backshellBaseY + hang;
    backshellBurst.update(sepProgress(s.t, shellSepT, DESCENT_BURST_S));

    // Aeroshell-body landers (Mars/Venus) ride STOWED inside the closed aeroshell
    // through entry + chute — only the heat-shield + backshell show. The rover +
    // its powered descent stage / retro are revealed once the heat-shield drops
    // away (exposing the terminal-descent hardware), never before. Earth capsules
    // and Moon/airless landers ARE the vehicle, so they stay visible throughout.
    // Starship is its own vehicle (no aeroshell), even on Mars.
    const aeroshellBody = (body === 'mars' || body === 'venus') && landingFlipT == null;
    const terminalPhase =
      s.phaseKind === 'skycrane' ||
      s.phaseKind === 'powered_retro' ||
      s.phaseKind === 'airbag_bounce' ||
      s.phaseKind === 'aeroshell_descent'; // Venus: sphere descends after backshell sep
    const landerShown = !aeroshellBody || hp > 0.04 || terminalPhase;
    model.lander.visible = landerShown;
    model.descentStage.visible = landerShown;
    model.retro.visible = landerShown && (cutoffT == null || s.t < cutoffT); // the dark nozzle cone goes with the engine
    // Surface-only deployables appear only once down (flag planted, rover driven
    // off, petals splayed) — never mid-flight.
    // An airbag lander's deployables wait for its petals.
    const landed = ball
      ? petalsT != null && s.t >= petalsT + PETAL_S * 0.6
      : s.altM <= (lowK ? 0 : 2) || (touchdownT != null && s.t >= touchdownT);
    for (const o of surfaceOnly) o.visible = landed;
    const touched = s.altM <= 0 || (touchdownT != null && s.t >= touchdownT);
    for (const o of flightOnly) o.visible = !touched;
    if (stillOnly.length || stillHidden.length) {
      const inStill = landed && shotAt(shots, s.t).kind === 'still';
      for (const o of stillOnly) o.visible = inStill;
      for (const o of stillHidden) o.visible = !inStill;
    }

    // Skycrane rigging: shown only during the skycrane phase.
    model.skycraneRigging.visible = s.phaseKind === 'skycrane';
    // MSL sky crane: the stage climbs off the rover on its bridles over LOWER_S from
    // skycrane_lower (the rover stays on the trajectory), holds the rover at bridle length to
    // touchdown, then cuts the bridles and flies away (FLYAWAY_S).
    const ds = model.descentStage.userData as {
      restY?: number;
      bridleLength?: number;
      plumes?: THREE.Object3D[];
    };
    if (ds.restY != null && ds.bridleLength != null) {
      const lp = smooth01(lowerT == null ? 0 : (s.t - lowerT) / LOWER_S);
      const gap = ds.bridleLength * lp;
      const fa = touchdownT == null ? 0 : Math.max(0, (s.t - touchdownT) / FLYAWAY_S);
      model.descentStage.position.set(
        fa * fa * vehLen * 6,
        ds.restY + gap + fa * fa * vehLen * 4,
        0,
      );
      model.descentStage.rotation.z = -Math.min(1, fa * 3) * 0.6;
      model.descentStage.visible = landerShown && fa < 1;
      model.skycraneRigging.scale.y = Math.max(
        1e-4,
        ds.restY - model.skycraneRigging.position.y + gap,
      );
      model.skycraneRigging.visible = lp > 0 && fa === 0;
      const firing =
        (s.phaseKind === 'powered_retro' || s.phaseKind === 'skycrane' || (fa > 0 && fa < 1)) &&
        landerShown;
      for (const p of ds.plumes ?? []) {
        p.visible = firing;
        p.scale.y = 1 + 0.1 * Math.sin(frame * 0.7 + p.id);
      }
    }

    // Apollo CSM undock beat: the mothership starts docked above the LM, then
    // separates — pulling up + drifting away — over the opening of the descent
    // before the LM's powered descent. Scene-driven, gated on the orbiter part.
    const hasOrbiter = model.orbiter.children.length > 0;
    if (hasOrbiter) {
      const up = Math.min(1, Math.max(0, (s.t - UNDOCK_HOLD_S) / UNDOCK_S));
      const u = up * up * (3 - 2 * up); // smoothstep
      model.orbiter.visible = u < 0.999;
      model.orbiter.position.set(u * vehLen * 1.4, u * vehLen * 7, -u * vehLen * 1.6);
      model.orbiter.rotation.y = u * 1.3;
      undocking = u > 0.001 && u < 0.98;
    }

    // Airbags: inflate at deploy, then hidden once past bounce (near ground).
    if (airbagT != null && !ball) {
      const inflate = Math.min(1, Math.max(0, (s.t - airbagT) / 1.5));
      model.airbags.visible = s.t >= airbagT;
      const dropScene = model.airbags.userData.dropScene as number | undefined;
      if (dropScene) {
        // Mercury's landing bag: the shield drops on a pleated skirt as long as the drop.
        const e = smooth01(inflate);
        model.airbags.scale.set(1, Math.max(0.001, e * dropScene), 1);
        model.heatshield.position.y -= dropScene * e;
      } else {
        model.airbags.scale.setScalar(0.2 + 0.8 * inflate);
      }
    }

    // Retro plume: only while braking (powered / skycrane / lunar powered).
    const braking = s.phaseKind === 'powered_retro' || s.phaseKind === 'skycrane';
    // Engine exits known (Viking, the deck landers): a plume at each, cut at contact.
    const cutoff = sitePlumes.length > 0 && touchdownT != null && s.t >= touchdownT;
    const softBurn =
      body === 'earth' && s.phaseKind === 'parachute' && retroT != null && s.t >= retroT;
    const engineOn =
      (braking || softBurn) &&
      (cutoffT == null || s.t < cutoffT) &&
      (crashCutT == null || s.t < crashCutT);
    const mainOn = mainCutT == null || s.t < mainCutT;
    plume.visible = engineOn && sitePlumes.length === 0 && mainOn;
    for (const v of vernierPlumes) v.visible = engineOn && !mainOn;
    const touchedDown = touchdownT != null && s.t >= touchdownT;
    for (const r of rcsPlumes) {
      r.visible = engineOn && !mainOn && !touchedDown;
      r.scale.setScalar(1 + 0.12 * Math.sin(frame * 0.9 + r.position.x * 7));
    }
    for (const c of sitePlumes) c.visible = engineOn && !cutoff;
    if (engineOn) {
      const flick = 1 + 0.1 * Math.sin(frame * 0.7) + 0.05 * Math.sin(frame * 1.9);
      plume.scale.set(plumeK, flick * plumeK * (small ? 0.4 : 1), plumeK);
      for (const v of vernierPlumes) v.scale.set(0.3 * plumeK, 0.3 * flick * plumeK, 0.3 * plumeK);
      const lowK = isViking ? 0.7 : 1;
      for (const c of sitePlumes)
        c.scale.set(plumeK * 0.8 * lowK, flick * plumeK * 0.8 * lowK, plumeK * 0.8 * lowK);
    }
    for (const j of jets) j.update(s.t, jetGain);

    // Entry attitude flip (Earth crewed re-entry, RFC-034 §13): the capsule comes
    // off the deorbit burn falling TIP-FIRST (nose down), then rotates to HEAT-
    // SHIELD-FORWARD as it bites into the upper atmosphere — before the plasma
    // builds. Other bodies enter shield-forward already (or descend powered), so
    // they stay at attitude 0. `entryFlip`: 0 = nose-down (tip first), 1 = heat-
    // shield-down (entry attitude). Tied to the aero-heating onset so the flip
    // completes exactly as the fireball would start.
    const heat = Math.min(1, s.aeroHeatFlux / heatRef);
    // Anchored to the `entry_flip` beat: hold tip-first briefly, then pitch around
    // to heat-shield-forward over FLIP_S — a deliberate, slow-mo'd milestone
    // (descentSepTimes includes entry_flip) rather than an instant snap.
    let entryFlip = 1;
    if (flipT != null && body === 'earth' && s.phaseKind === 'ballistic_entry') {
      const fp = Math.min(1, Math.max(0, (s.t - (flipT + FLIP_HOLD_S)) / FLIP_S));
      entryFlip = fp * fp * (3 - 2 * fp); // smoothstep 0→1
    }
    // The service module is gone before the profile starts: the command module enters
    // shield-forward at once, flying its trim and rolling to steer.
    if (isApollo) entryFlip = 1;
    vehicle.rotation.x = Math.PI * (1 - entryFlip); // π (tip down) → 0 (shield down)
    if (isApollo) {
      const entering =
        s.phaseKind === 'ballistic_entry' ? 1 : 1 - smooth01((s.t - (chuteT ?? 0)) / 3);
      // Lifting entry: offset-CG trim, rolled about the flight line (lift up, then reversed).
      const roll = APOLLO_ROLL_RAD * Math.sin(s.t / APOLLO_ROLL_PERIOD_S) * entering;
      vehicle.quaternion
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll)
        .multiply(
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(vehicle.rotation.x, 0, APOLLO_TRIM_RAD * entering),
          ),
        );
      plasma.rotation.z = -APOLLO_TRIM_RAD * entering;
      // The apex cover leaves up and back, tumbling, and is gone after a few seconds.
      const apex = model.root.getObjectByName('apex-cover');
      if (apex) {
        const e = apexT == null ? 0 : Math.max(0, s.t - apexT);
        apex.visible = e < 6;
        apex.position.set(e * 3.2, apexHomeY + e * e * 0.6 * vehLen * 0.06 + e * vehLen * 0.12, 0);
        apex.rotation.set(0, 0, e * 1.6);
      }
    }
    if (isGemini) {
      const entering =
        s.phaseKind === 'ballistic_entry' ? 1 : 1 - smooth01((s.t - (chuteT ?? 0)) / 3);
      vehicle.rotation.z = GEMINI_TRIM_RAD * entryFlip * entering;
      plasma.rotation.z = -vehicle.rotation.z; // the flow stays world-aligned
      // The reposition: from a vertical hang off the nose to 35 deg above horizontal.
      const pivotY = model.lander.userData.hangPivotY as number | undefined;
      const rp = chuteJetT == null ? 0 : smooth01((s.t - chuteJetT - REPO_DELAY_S) / REPO_S);
      const ang = -REPO_RAD * rp;
      // It leans across the camera's view (the last pose), so the 35 deg reads from every shot.
      const psi = Math.atan2(-camera.position.x, -camera.position.z);
      const q = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), psi)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang));
      model.lander.quaternion.copy(q);
      if (pivotY != null && geminiBox && geminiBridle) {
        // It hangs off the nose until the two-point bridle takes the load, then tilts about its
        // centre, which stays under the riser: the pivot moves from one to the other.
        const pivot = pivotY + (geminiC - pivotY) * rp;
        const off = new THREE.Vector3(0, landerHome.y - pivot, 0).applyQuaternion(q);
        model.lander.position.set(off.x, pivot + off.y, off.z);
        geminiBridle.visible = rp > 0;
        if (rp > 0) {
          const b = geminiBox;
          const toScene = (x: number, y: number) =>
            new THREE.Vector3(x, y, 0).applyQuaternion(q).add(model.lander.position);
          // Nose: the top of the capsule. Aft: on the side facing up once tilted (local -x),
          // a fifth of the way up from the base (drawn, not sourced).
          const nose = toScene(0, b.max.y);
          const aft = toScene(b.min.x * 0.85, b.min.y + (b.max.y - b.min.y) * 0.2);
          geminiBridle.geometry.setFromPoints([nose, new THREE.Vector3(0, pivotY, 0), aft]);
        }
        // The heat shield stays on the capsule's base: no separation beat for Gemini.
        if (hp === 0) {
          const hOff = new THREE.Vector3(0, model.heatshieldBaseY - pivot, 0).applyQuaternion(q);
          model.heatshield.position.set(hOff.x, pivot + hOff.y, hOff.z);
          model.heatshield.quaternion.copy(
            q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0))),
          );
        }
      }
    }
    if (localSea) localSea.visible = s.altM < 150;
    if (isApollo && touchdownT != null && s.t >= touchdownT) {
      const e = s.t - touchdownT;
      const hard = HARD_SPLASH.has(opts.siteId) ? 1 : 0;
      const bob = Math.exp(-e / 1.6) * Math.sin(e * 3.2) * (0.1 + 0.15 * hard);
      const sink = (smooth01(e / 1.5) * SPLASH_DRAFT + bob) * landerH;
      const over = invertT == null ? 0 : smooth01((s.t - invertT) / 3);
      const back = uprightT == null ? 0 : smooth01((s.t - uprightT) / 6);
      const ang = Math.PI * over * (1 - back);
      // It rolls across the camera's view, so the turn reads from every shot.
      const psi = Math.atan2(-camera.position.x, -camera.position.z);
      const q = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), psi)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang));
      model.lander.quaternion.copy(q);
      const off = new THREE.Vector3(0, landerHome.y - apolloCentreY, 0).applyQuaternion(q);
      model.lander.position.set(off.x, apolloCentreY + off.y - sink, off.z);
      if (uprightBags && invertT != null && uprightT != null) {
        const fill = smooth01((s.t - invertT - 3) / Math.max(1, uprightT - invertT - 3));
        uprightBags.visible = fill > 0;
        uprightBags.scale.setScalar(0.15 + 0.85 * fill);
      }
    }
    if (retroPack && packHome && packQ) {
      const e = Math.max(0, s.t - PACK_DROP_AT_S);
      retroPack.visible = e < 8;
      retroPack.position.copy(packHome);
      retroPack.position.y -= 0.5 * 0.9 * e * e;
      retroPack.position.x += 0.5 * e;
      retroPack.quaternion
        .copy(packQ)
        .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(e * 0.7, 0, e * 0.4)));
    }
    if (sideHatch && sideHatchHome && sideHatchQ && hatchT != null) {
      const e = Math.max(0, s.t - hatchT);
      const out = new THREE.Vector3(sideHatchHome.x, 0, sideHatchHome.z).normalize();
      sideHatch.visible = e < HATCH_FLY_S * 4;
      sideHatch.position.copy(sideHatchHome).addScaledVector(out, Math.min(e, HATCH_FLY_S) * 0.5);
      sideHatch.position.y += 0.4 * Math.sin(Math.min(e, HATCH_FLY_S)) - 0.15 * e * e;
      sideHatch.quaternion
        .copy(sideHatchQ)
        .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.min(e, 6) * 1.5, 0, 0)));
      // Flooding: it settles lower and leans over, a pure function of the time since the blow.
      const sink = smooth01(e / SETTLE_S);
      model.lander.position.y = landerHome.y - sink * landerH * 0.3;
      model.lander.quaternion
        .copy(landerHomeQ)
        .multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            sink * SETTLE_TILT_RAD,
          ),
        );
    }
    if (ejHatch && ejSeatG && ejSeat && ejMan && ejChute && ejHatchHome && ejHatchQ && ejSeatHome) {
      const dir = ejSeatG.userData.dir as THREE.Vector3;
      const e = ejectT == null ? 0 : s.t - ejectT;
      const out = smooth01(e / EJECT_S);
      // The hatch goes first, tumbling off along its axis and falling behind.
      ejHatch.visible = e < EJECT_S * 4;
      ejHatch.position.copy(ejHatchHome).addScaledVector(dir, out * EJECT_OUT_M * 0.6);
      ejHatch.position.y -= Math.max(0, e) * Math.max(0, e) * 0.25;
      ejHatch.quaternion
        .copy(ejHatchQ)
        .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(out * 5, 0, out * 3)));
      ejSeatG.visible = e > 0;
      ejSeatG.position.copy(ejSeatHome).addScaledVector(dir, out * EJECT_OUT_M);
      const sp = seatSepT == null ? 0 : s.t - seatSepT;
      ejSeat.visible = sp < 6;
      ejSeat.position.set(0, sp > 0 ? -sp * sp * SEAT_FALL * 0.5 : 0, sp > 0 ? 0 : 0);
      ejMan.position.set(
        sp > 0 ? Math.min(sp, 6) * 0.35 : 0,
        sp > 0 ? Math.min(sp, 6) * 0.25 : 0,
        0,
      );
      const open = sp > 0 ? smooth01(sp / CHUTE_OPEN_S) : 0;
      ejChute.visible = open > 0;
      ejChute.scale.setScalar(0.2 + 0.8 * open);
      ejChute.rotation.z = Math.sin(frame * 0.05) * 0.1;
    }
    if (landingFlipT != null) {
      // Laid across the frame (about z), tiled belly (-X) down; the plasma stays world-aligned
      // (shock below the belly, wake above).
      vehicle.rotation.x = 0;
      vehicle.rotation.z = starshipPitch(s.t, landingFlipT, LANDING_FLIP_S);
      plasma.rotation.z = -vehicle.rotation.z;
      // The ship is centred on the vehicle origin so it pitches about its middle; upright, its
      // base (0.7 vehicle lengths below) must meet the ground, not the middle.
      vehicle.position.y += vehLen * 0.7 * Math.cos(vehicle.rotation.z);
      starshipControls(model.lander, s.t, landingFlipT, LANDING_FLIP_S, frame);
    }

    if (model.lander.userData.rcsQuads)
      blueMoonRcs(model.lander, s.t, s.phaseKind === 'powered_retro' && s.altM > 0, frame);

    // Entry fireball: glow tracks the normalised aero-heating proxy — the
    // hypersonic bow that peaks at peak heating then dies as the vehicle slows.
    // Gated until the capsule has flipped shield-forward (no plasma tip-first).
    const inEntry = s.phaseKind === 'ballistic_entry' || s.phaseKind === 'aeroshell_descent';
    plasma.visible = inEntry && heat > 0.04 && entryFlip > 0.6;
    if (plasma.visible) {
      const flick = 0.85 + 0.15 * Math.sin(frame * 1.3);
      plasmaCapMat.opacity = 0.55 * heat * flick;
      plasmaTrailMat.opacity = 0.3 * heat * flick;
      plasma.scale.set(1, 0.7 + 0.7 * heat, 1);
    }

    // Exhaust dust: only while an engine fires within a few craft-lengths of the ground; none for
    // chute/airbag landings without a retro burn, none on small bodies.
    // Measured on the drawn height: a lander drawn at its own scale near the ground (lowK) raises
    // dust from its last ~15 m, not from 4 km up where its exaggerated length would put it.
    const dustAltKm = lowK ? craftY : s.altKm;
    const kicking = body !== 'jupiter' && !small && engineOn && dustAltKm < vehLen * 4;
    debris.visible = crashed && touchdownT != null && s.t >= touchdownT;
    const burst = crashed && touchdownT != null && s.t >= touchdownT;
    dust.visible = kicking || burst;
    if (burst) {
      const e = Math.min(1, (s.t - touchdownT!) / CRASH_DUST_S);
      dustMat.opacity = 0.55 * (1 - e) * (1 - e);
      dust.scale.setScalar(1 + 5 * Math.sqrt(e));
      dust.position.y = vehLen * (0.02 + 0.4 * Math.sqrt(e));
    } else if (kicking) {
      dust.position.y = vehLen * 0.02;
      const prox = 1 - Math.min(1, dustAltKm / (vehLen * 4)); // 0 far → 1 at ground
      dustMat.opacity = (overSea ? 0.07 : 0.12) * prox;
      dust.scale.setScalar((0.4 + 0.6 * prox) * plumeK * (overSea ? 0.6 : 1));
    }
    // Lit as the ground is: a low sun or earthshine gives dim dust.
    const groundLight = Math.min(1, Math.max(0, sunDir.y) * 2.5) * (sun.intensity / Math.PI);
    dustStream?.update(
      s.t,
      kicking ? (1 - Math.min(1, dustAltKm / (vehLen * 4))) ** 1.5 : 0,
      groundLight,
    );

    // The directed camera: the subject is the craft, plus the chute or the departing CSM when
    // they are out.
    let core = liveCore(s.t);
    let whole = core;
    if (model.mainChute?.group.visible) {
      const top = model.mainChute.group.position.y + mainSpan * vehLen;
      whole = { cy: top / 2, r: top / 2 + vehLen * 0.4 };
      // A 10 m canopy over a 0.7 m lander: a close shot would sit inside the canopy.
      if (airbagT == null || s.t < airbagT) core = whole;
    } else if (model.parachute.visible) {
      const top = model.parachute.position.y + chuteSpan * vehLen;
      whole = { cy: top / 2, r: top / 2 + vehLen * 0.4 };
      // A legged lander under its big canopy: frame the chute with the craft, not the canopy's inside.
      // ...except while the legs swing out: the close leg shot must win.
      const legsOut = legsT != null && s.t >= legsT && s.t < legsT + LEG_S + 6;
      if (model.deploy && !legsOut) core = whole;
    } else if (undocking) {
      const o = model.orbiter.position;
      whole = { cy: (o.y + vehLen) / 2, r: o.length() / 2 + vehLen * 1.2 };
    }
    // Gemini at splashdown: the capsule is the subject, the canopy beside it stays in the sky.
    if (isGemini && touched) whole = core;
    // An Earth capsule under its chute: keep the capsule (shield and skirt) whole in frame, never the canopy.
    // While a chute is still opening, the whole chute and capsule stay in frame instead.
    const earthChute =
      body === 'earth' && !model.mainChute && !model.deploy && chuteT != null && s.t >= chuteT;
    const chuteOpenAt = chuteJetT != null && s.t >= chuteJetT ? chuteJetT : (chuteT ?? 0);
    // Apollo 15's main deflating (1,830 to 1,530 m, drawn above) is framed like an opening, side-on
    // with the whole cluster, from a little before it starts until the capsule is past it (B1 b).
    const collapsing =
      opts.siteId === 'apollo15-splashdown' && s.altKm * 1000 < 1950 && s.altKm * 1000 > 1380;
    let opening =
      earthChute &&
      model.parachute.visible &&
      (s.t < chuteOpenAt + CHUTE_OPENING_SHOT_S || collapsing);
    const capsule = earthChute && !opening;
    opening = opening && !!model.parachute.visible;
    if (capsule) whole = core;
    else if (opening) core = whole;
    // A gas giant has no ground: below the 1-bar datum the floor is the craft, not the cloud top.
    const camY = vehicle.position.y;
    if (small) {
      // The subject is in the stack's units: bring it to the drawn size. Far from the surface the
      // wide shots frame the whole body with the craft a marked speck; near it they hug the craft.
      core = { cy: core.cy * craftK, r: core.r * craftK };
      whole =
        s.altM < 600
          ? { cy: core.cy, r: core.r * (s.altM < 40 ? 1.6 : 1.8) }
          : { cy: -rBody * 0.3 - vehicle.position.y, r: rBody * 0.3 };
      marker.visible = camera.position.distanceTo(vehicle.position) > 30 * (SMALL_CRAFT_M / 1000);
    }
    const floorAlt = body === 'jupiter' ? Math.max(0, camY) : camY;
    const craneDs = model.descentStage.userData as { restY?: number };
    const crane =
      craneDs.restY != null && model.descentStage.visible
        ? {
            stageY: model.descentStage.position.y * craftK,
            roverY: (model.lander.position.y + roverRestCy) * craftK,
          }
        : undefined;
    // The camera rides the marked leg most nearly across the sun, on its sunward side, so it sees
    // the leg's lit face: under a low sun the leg pointing down-sun lies in the hull's shadow and
    // the one pointing up-sun is a silhouette against the light (IM-1 landed with the sun 10° up).
    let leg:
      { hip: [number, number, number]; foot: [number, number, number]; side: 1 | -1 } | undefined;
    if (shotAt(shots, s.t).kind === 'leg') {
      scene.updateMatrixWorld(true);
      const at = (o: THREE.Object3D): [number, number, number] => {
        const w = o.getWorldPosition(new THREE.Vector3());
        return [w.x, w.y - camY, w.z];
      };
      const marks: Record<number, { hip?: THREE.Object3D; foot?: THREE.Object3D }> = {};
      model.lander.traverse((o) => {
        if (o.name !== 'legCamHip' && o.name !== 'legCamFoot') return;
        const m = (marks[o.userData.leg as number] ??= {});
        if (o.name === 'legCamHip') m.hip = o;
        else m.foot = o;
      });
      let best = -Infinity;
      for (const m of Object.values(marks)) {
        if (!m.hip || !m.foot) continue;
        const hip = at(m.hip);
        const foot = at(m.foot);
        const dx = foot[0] - hip[0];
        const dz = foot[2] - hip[2];
        const across = -Math.abs(dx * sunDir.x + dz * sunDir.z) / Math.hypot(dx, dz);
        if (across > best) {
          best = across;
          // the director's side vector is (-dz, dx): keep it on the sun's side
          leg = { hip, foot, side: -dz * sunDir.x + dx * sunDir.z >= 0 ? 1 : -1 };
        }
      }
    }
    const pose = descentPoseAt(
      shots,
      s.t,
      {
        core,
        whole,
        capsule,
        opening,
        openingS: openAfterS,
        crane,
        leg,
        metre: model.lander.userData.metresToScene as number | undefined,
      },
      floorAlt,
      camera.aspect,
    );
    // An airless body: a craft hanging above the surface is filmed from above it, with the ground
    // behind it, never from below against the black sky (Philae's drift-down and bounces, a lunar
    // lander's pitch-over); the ground shot of the last seconds stays on the surface.
    const noSky = small || body === 'moon' || body === 'mercury';
    const fixedKind = shotAt(shots, s.t).kind;
    shotKind = fixedKind;
    if (noSky && s.altM > 3 && pose.pos[1] < 0 && fixedKind !== 'ground' && fixedKind !== 'leg')
      pose.pos[1] = -pose.pos[1];
    camera.position.set(pose.pos[0], camY + pose.pos[1], pose.pos[2]);
    camera.lookAt(pose.target[0], camY + pose.target[1], pose.target[2]);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    fisheye = fixedKind === 'leg' && leg ? LEG_FISHEYE_DEG : null;
    if (farRidge) {
      farRidge.visible = fixedKind === 'selfie' || fixedKind === 'still';
      if (farRidge.visible)
        placeFarRidge(
          farRidge,
          camera.position,
          vehicle.position,
          camY - floorAlt,
          400 * (model.lander.userData.metresToScene as number),
        );
    }
    if (!small) {
      // A big body's opening wide shot holds the craft at a few pixels: the marker finds it.
      const range = camera.position.distanceTo(vehicle.position);
      marker.visible = core.r / (range * Math.tan((camera.fov * Math.PI) / 360)) < 0.02;
    }
    // The shadow shot leaves the craft out of frame on purpose: its shadow is the subject.
    if (
      shotAt(shots, s.t).kind !== 'shadow' &&
      shotAt(shots, s.t).kind !== 'crane' &&
      shotAt(shots, s.t).kind !== 'leg' &&
      shotAt(shots, s.t).kind !== 'still' &&
      shotAt(shots, s.t).kind !== 'selfie'
    )
      keepCraftInFrame(
        s.t,
        camY,
        new THREE.Vector3(pose.target[0], camY + pose.target[1], pose.target[2]),
        small || body === 'jupiter' ? -Infinity : 0,
      );
    if (isApollo && HARD_SPLASH.has(opts.siteId) && touchdownT != null && s.t >= touchdownT) {
      // The hard splashdown jolts the shot (a pure function of the time since contact).
      const e = s.t - touchdownT;
      const amp = Math.exp(-e / 0.4) * 0.015 * camera.position.distanceTo(vehicle.position);
      camera.position.y += amp * Math.sin(e * 47);
      camera.position.x += amp * 0.6 * Math.sin(e * 31 + 1);
    }

    lastState = s;
    if (showForces) updateForces(s);
  };

  // The director sizes a shot to a rough radius of the craft: the tilt, the perspective of a close
  // shot and the play bar are not in it. A phone's narrow frame backs every shot off and hid the
  // error; a wide frame cut landers at the bottom and sides (operator 2026-11-25). So after the
  // director places the camera, the craft's live bounds are projected and the camera pulls back
  // along its line of sight until they sit inside the usable frame. It never pushes in: a wide
  // shot stays wide. A function of the pose, so a scrub is exact.
  const FRAME_X = 0.94;
  const FRAME_X_PAIR = 0.6;
  const FRAME_TOP = 0.86;
  const FRAME_BOTTOM = -0.74; // above the play bar
  const corner = new THREE.Vector3();
  const craftCorners: THREE.Vector3[] = [];
  const meshBox = new THREE.Box3();
  const drawnBox = (root: THREE.Object3D): THREE.Box3 | null => {
    const box = new THREE.Box3();
    const visit = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        box.union(meshBox.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
      }
      for (const c of o.children) visit(c);
    };
    visit(root);
    return box.isEmpty() ? null : box;
  };
  const keepCraftInFrame = (t: number, camY: number, aim: THREE.Vector3, groundY: number): void => {
    craftCorners.length = 0;
    model.root.updateMatrixWorld(true);
    const add = (box: THREE.Box3, o: THREE.Object3D, rotate: boolean) => {
      const m = o.parent!.matrixWorld;
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            corner.set(x, y, z);
            if (rotate) corner.applyQuaternion(o.quaternion);
            craftCorners.push(corner.add(o.position).applyMatrix4(m).clone());
          }
    };
    // An airbag lander: what is drawn in its ball (bags, lander, opened petals). A sphere of the
    // ball's size missed Luna 9's bag halves falling away and the petals opening, both cut at the
    // sides on a phone (F7).
    const ballDrawn = ball && model.lander.visible ? drawnBox(ball.pivot) : null;
    // Landed and opened out (legs and arrays): the span liveCore frames, about the craft.
    const opened =
      !ballDrawn && model.landedFrame && touchdownT != null && t >= touchdownT
        ? model.landedFrame
        : undefined;
    const addDrawn = (box: THREE.Box3) => {
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) craftCorners.push(new THREE.Vector3(x, y, z));
    };
    if (ballDrawn) {
      addDrawn(ballDrawn);
    } else if (opened) {
      const h = new THREE.Vector3().setScalar(opened.r);
      const c = new THREE.Vector3(0, camY + opened.cy, 0);
      for (const sx of [-1, 1])
        for (const sy of [-1, 1])
          for (const sz of [-1, 1])
            craftCorners.push(c.clone().add(new THREE.Vector3(sx * h.x, sy * h.y, sz * h.z)));
    }
    // The craft only: a jettisoned backshell or heat shield, or a sky crane flying off after the
    // cut, leaves the frame as it should; fitting them pulled the camera far back.
    for (const p of parts) {
      if (opened || ballDrawn || !p.o.visible || !p.o.parent) continue;
      if (
        p.o !== model.lander &&
        !(p.o === model.descentStage && (touchdownT == null || t < touchdownT))
      )
        continue;
      add(p.box, p.o, true);
    }
    // Vostok after the ejection: the cosmonaut on the seat, then under the personal chute, is the
    // story; nothing else frames them (F7 audit: out of frame in ~85% of the samples).
    const seatDrawn = ejectT != null && t >= ejectT && ejSeatG ? drawnBox(ejSeatG) : null;
    if (!craftCorners.length) return;
    if (seatDrawn) {
      addDrawn(seatDrawn);
      // Aimed at the capsule, the cosmonaut sat at the frame's edge, under the desktop dossier.
      new THREE.Box3().setFromPoints(craftCorners).getCenter(aim);
      camera.lookAt(aim);
    }
    // The pair spreads sideways: on a wide screen the cosmonaut ended under the dossier panel.
    const frameX = seatDrawn && camera.aspect > 1 ? FRAME_X_PAIR : FRAME_X;
    const fits = (): boolean => {
      camera.updateMatrixWorld(true);
      for (const w of craftCorners) {
        corner.copy(w).applyMatrix4(camera.matrixWorldInverse);
        if (corner.z > -camera.near) return false;
        corner.copy(w).project(camera);
        if (Math.abs(corner.x) > frameX || corner.y > FRAME_TOP || corner.y < FRAME_BOTTOM)
          return false;
      }
      return true;
    };
    if (fits()) return;
    // Pull back about the centre of the craft, keeping the director's angle and lens.
    const centre = new THREE.Box3().setFromPoints(craftCorners).getCenter(new THREE.Vector3());
    const away = camera.position.clone().sub(centre);
    let d = away.length();
    away.normalize();
    for (let i = 0; i < 16; i++) {
      d *= 1.15;
      camera.position.copy(centre).addScaledVector(away, d);
      // Never below the ground (a shot from below near touchdown).
      camera.position.y = Math.max(camera.position.y, groundY + camera.near);
      camera.lookAt(aim);
      if (fits()) return;
    }
  };

  const setForcesVisible = (on: boolean): void => {
    forceVisible.thrust = on;
    forceVisible.weight = on;
    forceVisible.drag = on;
    forceVisible.velocity = on;
    showForces = on;
    forces.visible = on;
    if (on && lastState) updateForces(lastState);
  };
  const setForceVisible = (force: ForceKey, on: boolean): void => {
    forceVisible[force] = on;
    const any = anyForceOn();
    showForces = any;
    forces.visible = any;
    if (any && lastState) updateForces(lastState);
  };
  const setAspect = (aspect: number): void => {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };
  const reset = (): void => {
    model.heatshield.visible = model.heatshield.geometry != null;
    model.heatshield.position.set(0, model.heatshieldBaseY, 0);
    model.heatshield.rotation.set(Math.PI, 0, 0);
    model.heatshield.scale.setScalar(1);
    model.backshell.visible = true;
    model.backshell.position.y = model.backshellBaseY;
    model.backshell.rotation.set(0, 0, 0);
    model.parachute.visible = false;
    model.parachute.position.set(0, model.parachuteBaseY, 0);
    model.parachute.scale.setScalar(1);
    model.airbags.visible = false;
    model.skycraneRigging.visible = false;
    // At the entry interface the Mars/Venus lander is stowed inside the aeroshell.
    const stowed = body === 'mars' || body === 'venus';
    model.lander.visible = !stowed;
    model.descentStage.visible = !stowed;
    model.retro.visible = !stowed;
    model.orbiter.visible = model.orbiter.children.length > 0;
    model.orbiter.position.set(0, 0, 0);
    model.orbiter.rotation.set(0, 0, 0);
    for (const o of surfaceOnly) o.visible = false; // planted only at touchdown
    for (const o of flightOnly) o.visible = true;
    plume.visible = false;
    plasma.visible = false;
    dust.visible = false;
    debris.visible = false;
  };
  const dispose = (): void => {
    bodyTex?.dispose();
    (
      (earthInSky?.material as THREE.ShaderMaterial | undefined)?.uniforms.map.value as
        THREE.Texture | undefined
    )?.dispose();
    scene.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.geometry) mm.geometry.dispose();
      const mat = mm.material;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) (mat as THREE.Material).dispose();
    });
  };

  return {
    scene,
    camera,
    setState,
    setAspect,
    get activePhaseKind() {
      return activePhaseKind;
    },
    get shotKind() {
      return shotKind;
    },
    setForcesVisible,
    setForceVisible,
    // The directed camera has no easing to snap: every pose is a function of time.
    snapCamera: () => {},
    reset,
    dispose,
    fisheyeDeg: () => fisheye,
  };
}
