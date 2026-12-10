/**
 * The /fly full-frame tower catch (W8 shot 1, UXD-052 amendment): Super Heavy coming down beside
 * the Starbase tower and the chopsticks closing on it, seen with a long lens from across the
 * water, in the real light of the catch. Real metres; the pose and the camera are pure functions
 * of mission time, so a scrub is exact.
 *
 * Sourced (Flight 5, docs/research/sources/2026-11-30-starship-flight-5-return-sourced.md): the boostback
 * (T+163-219 s), no entry burn, the landing burn start (T+388 s) and the catch (T+412 s); the
 * catch about 3 minutes after sunrise (the sun comes from the launch instant, launch-sun.ts).
 * The landing burn, docs/research/sources/2026-11-30-starship-flight-5-return-sourced.md: the 13 engines lit
 * "at ~1 km altitude" (a search snippet of NSF / SpaceX text) at about 1200 km/h (a blog); the 10
 * outer ones cut "soon after", leaving the centre 3; it came in "descending at an angle and then
 * straightening up" (Spaceflight Now), then a "near hover and ... horizontal slide" into the arms
 * (Wikipedia); the mount's water deluge came back on for the catch (Wikipedia), so its cloud is
 * steam. DERIVED from those with 13 then 3 Raptors on a near-empty booster: about 10 g to 40 m/s
 * in about 3 s, then an even slowing over the rest, which lands the burn's start at about 1 km.
 * ESTIMATES: the braking rates, the divert's distance, the lean angles, the camera's place on
 * South Padre Island and its lens, the shoreline.
 */
import * as THREE from 'three';
import { RETURN_HOLD_S, catchWindow, type TowerCatchLanding } from './booster-return-timing';
import {
  ARM_OPEN_RAD,
  CATCH_BASE_M,
  CATCH_CLOSE_S,
  SUPER_HEAVY_M,
  boosterPart,
  catchTower,
} from './landing-inset';
import { createRocketFlame, superHeavyNozzles } from './rocket-flame';
import { jetStrength, padSmokeAt } from './pad-smoke';
import { puffTexture } from './smoke-texture';
import { sunAt, type LaunchInstant } from '$lib/orbital/launch-sun';

export { catchWindow, RETURN_HOLD_S };
export type { TowerCatchLanding };

/** Speed when the landing burn lights (m/s): about 1200 km/h (blog, see the header). */
export const CATCH_BURN_SPEED = 1200 / 3.6;
/** ESTIMATE: the 13-engine braking (m/s^2), about 10 g, and the speed it leaves for the centre 3. */
const BRAKE13 = 100;
const HANDOFF_SPEED = 40;
/** The 13-engine phase's length and drop (s, m). */
export const THIRTEEN_S = (CATCH_BURN_SPEED - HANDOFF_SPEED) / BRAKE13;
const THIRTEEN_DROP_M = (CATCH_BURN_SPEED ** 2 - HANDOFF_SPEED ** 2) / (2 * BRAKE13);
/** Height of the booster's base over the catch line when the landing burn lights (m), derived. */
export function catchBurnAltM(l: TowerCatchLanding): number {
  const rest = Math.max(1, l.touchdownS - l.landingBurnS - THIRTEEN_S);
  return THIRTEEN_DROP_M + (HANDOFF_SPEED * rest) / 2;
}
/** ESTIMATE: it falls offshore over the Gulf, east of the tower, and diverts in on the burn (m). */
export const CATCH_DIVERT_M = 450;
/** ESTIMATE: the angle it comes in at before straightening up (rad). */
const APPROACH_LEAN = 0.14;
/** ESTIMATE: the camera on South Padre Island's south tip, about 8 km north across the pass. */
const CAMERA = new THREE.Vector3(600, 12, -8000);
/** ESTIMATE: the Gulf shore this far east of the mount (m), the pass this far north. */
const SHORE_X = 700;
const PASS_Z = -4200;
const HORIZON_M = 300_000;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

export interface TowerCatchPose {
  visible: boolean;
  /** Booster base above the catch line (m); 0 when caught. */
  altM: number;
  /** East of the catch point (m): the divert from offshore. */
  offsetM: number;
  /** Engines lit: 13, then 3, else 0. */
  engines: number;
  /** 0 open → 1 closed on the booster. */
  arms: number;
  /** Lean toward the tower while it diverts (rad, about z). */
  lean: number;
}

export function towerCatchPose(t: number, l: TowerCatchLanding): TowerCatchPose {
  const [a, b] = catchWindow(l);
  const burn = Math.max(1, l.touchdownS - l.landingBurnS);
  const h0 = catchBurnAltM(l);
  const handoff = l.landingBurnS + THIRTEEN_S;
  const rest = Math.max(1, l.touchdownS - handoff);
  let altM: number;
  if (t >= l.touchdownS) altM = 0;
  else if (t >= handoff) {
    // the centre 3 slow it evenly from the hand-off speed to rest in the arms
    const ttg = l.touchdownS - t;
    altM = ((HANDOFF_SPEED / rest) * ttg * ttg) / 2;
  } else if (t >= l.landingBurnS) {
    const u = t - l.landingBurnS;
    altM = h0 - (CATCH_BURN_SPEED * u - (BRAKE13 * u * u) / 2);
  } else altM = h0 + (l.landingBurnS - t) * CATCH_BURN_SPEED;
  const burning = t >= l.landingBurnS && t < l.touchdownS;
  const s = clamp01((t - l.landingBurnS) / burn);
  // in at an angle, straightening up by mid-burn; the last metres a slide sideways into the arms
  const lean = burning
    ? APPROACH_LEAN * (1 - smooth(s / 0.55))
    : t < l.landingBurnS
      ? APPROACH_LEAN
      : 0;
  const slide = smooth((s - 0.7) / 0.3);
  return {
    visible: t >= a && t <= b,
    altM,
    offsetM: CATCH_DIVERT_M * (1 - smooth(s / 0.7)) * 0.85 + CATCH_DIVERT_M * 0.15 * (1 - slide),
    engines: burning ? (t < handoff ? 13 : 3) : 0,
    arms: clamp01((t - (l.touchdownS - CATCH_CLOSE_S)) / CATCH_CLOSE_S),
    lean,
  };
}

/** The landing burn's cloud: the jet feeds it once it reaches the mount with force (pad-smoke.ts,
 *  no trench at the Starbase mount: all of it spreads as a ring) until the engines cut. */
const LANDING_SMOKE_N = 140;
const MOUNT_SITE = { trenchHalfM: 0, holeHalfM: 0, clusterM: 4.5 };

export function landingSmokeOptions(l: TowerCatchLanding, seed = 5) {
  const altM = (t: number) => CATCH_BASE_M + towerCatchPose(Math.min(t, l.touchdownS), l).altM;
  let startS = l.landingBurnS;
  while (startS < l.touchdownS && jetStrength(altM(startS)) < 0.3) startS += 0.25;
  return { site: MOUNT_SITE, altM, startS, feedEndS: l.touchdownS, seed };
}

export interface CatchCamera {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fovDeg: number;
}

/** The tower's extent seen from the camera (m): the lattice and the mount, the arms' reach. */
const TOWER_X: [number, number] = [-30, 20];
const TOWER_TOP_M = 150;
/** Room left round what must be in frame. */
const MARGIN = 1.18;

/**
 * A fixed long lens across the pass. What must be in frame decides the aim and the zoom: the
 * booster and the top of its flame always; the tower too once the booster is low enough that
 * both still read (from 7 s before the catch). Fitted to the frame's own width and height, so a
 * phone frames the same subject as a desktop.
 */
export function towerCatchCamera(t: number, l: TowerCatchLanding, aspect: number): CatchCamera {
  const p = towerCatchPose(t, l);
  const base = CATCH_BASE_M + p.altM;
  const flame = p.engines ? 18 : 4;
  let y0 = base - flame;
  let y1 = base + SUPER_HEAVY_M;
  let x0 = p.offsetM - 6;
  let x1 = p.offsetM + 6;
  const s = smooth((t - (l.touchdownS - 7)) / 5);
  y0 = Math.min(y0, y0 + (0 - y0) * s);
  y1 = Math.max(y1, y1 + (TOWER_TOP_M - y1) * s);
  x0 = Math.min(x0, x0 + (TOWER_X[0] - x0) * s);
  x1 = Math.max(x1, x1 + (TOWER_X[1] - x1) * s);
  const look = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const half = MARGIN * Math.max((y1 - y0) / 2, (x1 - x0) / 2 / aspect);
  const fovDeg = (2 * Math.atan(half / CAMERA.distanceTo(look)) * 180) / Math.PI;
  return { pos: CAMERA.clone(), look, fovDeg };
}

export interface TowerCatch {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (t: number, aspect: number) => boolean;
  phaseAt: (t: number) => 'return' | 'lost' | null;
  dispose: () => void;
}

/** The sun's direction in this scene (x east, y up, z south). */
function sunDirection(sun: { elevDeg: number; azDeg: number }): THREE.Vector3 {
  const e = (sun.elevDeg * Math.PI) / 180;
  const a = (sun.azDeg * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

function skyDome(sunDir: THREE.Vector3): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSun: { value: sunDir.clone().normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        float up = clamp(vDir.y, 0.0, 1.0);
        float toward = max(dot(normalize(vec3(vDir.x, 0.0, vDir.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
        // a just-risen sun: warm low on its side of the sky, a clean blue overhead
        vec3 zenith = vec3(0.30, 0.47, 0.72);
        vec3 horizon = mix(vec3(0.72, 0.74, 0.78), vec3(1.0, 0.72, 0.45), pow(toward, 3.0));
        vec3 col = mix(horizon, zenith, pow(up, 0.45));
        float glow = pow(max(dot(vDir, uSun), 0.0), 64.0);
        col += vec3(1.0, 0.8, 0.55) * glow * 0.8;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(HORIZON_M * 0.9, 32, 16), mat);
  m.renderOrder = -1;
  return m;
}

export function createTowerCatch(
  landing: TowerCatchLanding,
  launcherId: string,
  launch: LaunchInstant | null,
): TowerCatch {
  const scene = new THREE.Scene();
  // ESTIMATE without a launch instant: a sun just up, due east.
  const sun = launch
    ? sunAt(launch.utcMs + landing.touchdownS * 1000, launch.latDeg, launch.lonDeg)
    : { elevDeg: 2, azDeg: 100 };
  const sunDir = sunDirection(sun);
  const lowSun = clamp01(1 - sun.elevDeg / 20);
  scene.add(skyDome(sunDir));
  scene.fog = new THREE.Fog(new THREE.Color(0.78, 0.74, 0.7), 2500, 70_000);
  scene.add(new THREE.HemisphereLight(0xb9cbe8, 0x5a4a38, 1.5));
  // The bright dawn sky and the bay behind the camera light the faces the low sun does not reach;
  // without it the steel reads black against the sky.
  const fill = new THREE.DirectionalLight(0xc8d4e6, 0.9);
  fill.position.copy(CAMERA).setY(800);
  scene.add(fill);
  const key = new THREE.DirectionalLight(
    new THREE.Color(1, 0.86, 0.68).lerp(new THREE.Color(1, 0.7, 0.45), lowSun),
    2.6,
  );
  key.position.copy(sunDir).multiplyScalar(5000);
  scene.add(key);

  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(HORIZON_M, HORIZON_M),
    new THREE.MeshStandardMaterial({ color: 0x9c8d72, roughness: 0.95 }),
  );
  sand.rotation.x = -Math.PI / 2;
  // the land south of the pass and west of the shore
  sand.position.set(SHORE_X - HORIZON_M / 2, 0, PASS_Z + HORIZON_M / 2);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * HORIZON_M, 2 * HORIZON_M),
    new THREE.MeshStandardMaterial({ color: 0x2c4a5e, roughness: 0.35, metalness: 0.1 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1;
  scene.add(sand, water);

  const { group: tower, arms } = catchTower(1, false);
  scene.add(tower);

  const { holder } = boosterPart(launcherId, 0, 'booster');
  // Jettisoned at T+3:41 on Flight 5: the booster comes home without its hot-staging ring.
  const ring = holder.getObjectByName('hot-stage-ring');
  if (ring) ring.visible = false;
  // the booster in metres; its flames ride with it, unscaled, from the nozzle plane
  const rig = new THREE.Group();
  const booster = new THREE.Group();
  booster.scale.setScalar(SUPER_HEAVY_M);
  booster.add(holder);
  // ESTIMATE: a Raptor's sea-level exit about 1.3 m across; the jets about 32 and 26 m long
  const flame13 = createRocketFlame(superHeavyNozzles(13), 0.65, 32, 'methalox');
  const flame3 = createRocketFlame(superHeavyNozzles(3), 0.65, 26, 'methalox');
  const flameLight = new THREE.PointLight(0xffb070, 0, 260, 1.6);
  flameLight.position.y = -12;
  rig.add(booster, flame13.group, flame3.group, flameLight);
  scene.add(rig);

  const smokeOpts = landingSmokeOptions(landing);
  const puffTex = puffTexture();
  // the mount's deluge was running: the jet throws up steam, white
  const smokeTint = new THREE.Color(0.95, 0.95, 0.96);
  const puffs = Array.from({ length: LANDING_SMOKE_N }, () => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }),
    );
    sp.visible = false;
    scene.add(sp);
    return sp;
  });
  const warm = new THREE.Color(1, 0.62, 0.3);

  const camera = new THREE.PerspectiveCamera(3, 1.6, 50, HORIZON_M * 2);

  return {
    scene,
    camera,
    update: (t, aspect) => {
      const p = towerCatchPose(t, landing);
      if (!p.visible) return false;
      rig.position.set(p.offsetM, CATCH_BASE_M + p.altM, 0);
      rig.rotation.z = p.lean;
      flame13.update(t, p.engines === 13 ? 1 : 0);
      flame3.update(t, p.engines === 3 ? 1 : 0);
      flameLight.intensity = p.engines === 13 ? 9000 : p.engines === 3 ? 3500 : 0;
      puffs.forEach((sp, i) => {
        const f = padSmokeAt(i, LANDING_SMOKE_N, t, smokeOpts);
        sp.visible = !!f;
        if (!f) return;
        sp.position.set(f.x, CATCH_BASE_M * 0.3 + f.y, f.z);
        sp.scale.setScalar(f.size);
        const m = sp.material;
        m.opacity = 0.6 * f.opacity;
        // lit by the flame while it is fresh
        m.color.copy(smokeTint).lerp(warm, Math.min(1, f.heat * (p.engines ? 0.8 : 0.2)));
      });
      for (const arm of arms)
        arm.rotation.y = (arm.userData.side as number) * ARM_OPEN_RAD * (1 - p.arms);
      const c = towerCatchCamera(t, landing, aspect);
      camera.position.copy(c.pos);
      camera.lookAt(c.look);
      camera.fov = c.fovDeg;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      return true;
    },
    phaseAt: (t) => (towerCatchPose(t, landing).visible ? 'return' : null),
    dispose: () => {
      flame13.dispose();
      flame3.dispose();
      puffTex.dispose();
      for (const sp of puffs) sp.material.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material instanceof THREE.ShaderMaterial) m.material.dispose();
      });
    },
  };
}
