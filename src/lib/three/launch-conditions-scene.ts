/**
 * Launch conditions rig (G3 review prototype, dev-only): a seeded sky, sun, atmosphere
 * limb, cloud deck, night lights, pad tower and pad smoke laid over the existing ascent
 * scene, all procedural (shader noise and canvas-drawn sprites; no image asset beyond the
 * night map the scene already ships). The director picks the conditions
 * (ascent-director.ts `pickConditions`); this paints them.
 *
 * It decorates a scene built by createAscentScene without changing that file: it finds
 * the scene's own sun, ambient light, sky dome, sun disc, atmosphere rim and tower,
 * retunes or hides them, and adds its own. Call `update` after each `setState` (the scene
 * resets the background every frame).
 */

import * as THREE from 'three';
import type { LaunchConditions, LightId } from '$lib/orbital/ascent-director';
import type { AscentState } from '$lib/physics/ascent/ascent-physics';
import {
  EARTH_GLOBE,
  GENERIC_PAD,
  GENERIC_TOWER,
  GROUND_CLIP,
  LAUNCH_GROUND,
  type AscentScene,
} from './ascent-scene';
import {
  jetStrength,
  padSmokeAt,
  smokeFeedEndS,
  trenchFlame,
  type PadSmokeSite,
} from './pad-smoke';
import type { RocketFlame } from './rocket-flame';
import { puffTexture } from './smoke-texture';
import { SeparationBurst } from './separation-burst';
import { buildPad, type PadBuild } from './launch-pads';
import { genericPadSpec, type PadSpec } from '$lib/launches/pad-family';
import { TEXTURE_2D } from './texture-canvas';
import { R_EARTH_KM } from '$lib/physics/util/constants';

interface Palette {
  horizon: number;
  zenith: number;
  /** Background colour on the ground (behind the sky dome while it is opaque). */
  ground: number;
  sun: number;
  sunIntensity: number;
  ambient: number;
  ambientIntensity: number;
  cloudLit: number;
  cloudShade: number;
  /** How much the sun glows in the sky (0 = none). */
  glow: number;
  /** Pad satellite photo brightness (it is emissive in the scene) and its tint. */
  groundEmissive: number;
  groundTint: number;
  /** The plume lights the pad and stack (0 = a little, 1 = fully). */
  flameLight: number;
  /** Atmosphere limb colour and strength. */
  limb: number;
  limbAmt: number;
  /** City lights on the dark side (0 = none). */
  cityLights: number;
  /** A fill from the camera side so a stage far from the plume stays lit, not a flat blue-grey. */
  keyColor: number;
  keyIntensity: number;
}

const PALETTES: Record<LightId, Palette> = {
  midday: {
    horizon: 0x86b8ea,
    zenith: 0x2a62b8,
    ground: 0x25559a,
    sun: 0xfff4de,
    sunIntensity: 1.3,
    ambient: 0xeaf0ff,
    ambientIntensity: 0.34,
    cloudLit: 0xffffff,
    cloudShade: 0x8d9db4,
    glow: 0.55,
    groundEmissive: 0.9,
    groundTint: 0xffffff,
    flameLight: 0.12,
    limb: 0x5aa0ff,
    limbAmt: 1.2,
    cityLights: 0,
    keyColor: 0xffffff,
    keyIntensity: 0,
  },
  golden: {
    horizon: 0xf2a85e,
    zenith: 0x3a5f9e,
    ground: 0x4d4f78,
    sun: 0xffb25c,
    sunIntensity: 1.25,
    ambient: 0xffd8b0,
    ambientIntensity: 0.24,
    cloudLit: 0xffd2a0,
    cloudShade: 0x6a5a80,
    glow: 1.0,
    groundEmissive: 0.65,
    groundTint: 0xffd9b0,
    flameLight: 0.5,
    limb: 0xff9a55,
    limbAmt: 1.1,
    cityLights: 0.15,
    keyColor: 0xffd9b0,
    keyIntensity: 0.25,
  },
  dusk: {
    horizon: 0xd8764f,
    zenith: 0x1c2858,
    ground: 0x2a2748,
    sun: 0xff8048,
    sunIntensity: 1.0,
    ambient: 0x8a90c8,
    ambientIntensity: 0.34,
    cloudLit: 0xff9a68,
    cloudShade: 0x3a4068,
    glow: 1.25,
    groundEmissive: 0.5,
    groundTint: 0xff9a70,
    flameLight: 1,
    limb: 0xff6a3a,
    limbAmt: 1.0,
    cityLights: 0.6,
    keyColor: 0xffc9a0,
    keyIntensity: 0.7,
  },
  night: {
    horizon: 0x16213d,
    zenith: 0x040612,
    ground: 0x070a18,
    // Night from altitude is dark ground and city lights (Apollo 17, 00:33 local): the moonlit
    // fill had the coast reading as day by 30 s; the plume's own light carries the pad.
    sun: 0xa8bcff,
    sunIntensity: 0.15,
    ambient: 0x5a6cae,
    ambientIntensity: 0.18,
    cloudLit: 0x8da0d8,
    cloudShade: 0x1c2442,
    glow: 0.25,
    groundEmissive: 0.06,
    groundTint: 0x8ea4e0,
    flameLight: 1,
    limb: 0x3f64c8,
    limbAmt: 0.7,
    cityLights: 1,
    keyColor: 0xe4e9ff,
    // The key follows the camera and lights the ground and globe too: at 0.8 the coast below
    // read as a sunlit afternoon from T+30 s.
    keyIntensity: 0.3,
  },
};

export interface ConditionsRig {
  /** Apply to the camera and scene after setState(): sky colours, cloud and smoke motion. */
  update(s: AscentState, camera: THREE.Camera): void;
  /** Resolves once the trench fire (imported on demand) is in the scene, or will not be. */
  readonly ready: Promise<void>;
  dispose(): void;
}

function sunVector(c: LaunchConditions): THREE.Vector3 {
  const el = (c.sunElevDeg * Math.PI) / 180;
  const az = (c.sunAzDeg * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
}

/** A soft round sprite drawn to a canvas: `hard` 0 = a puff with a long falloff, 1 = a tight core. */
function radialTexture(hard: number, size = 128): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d', TEXTURE_2D)!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.15 + hard * 0.35, `rgba(255,255,255,${0.75 - hard * 0.2})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A glow with no visible edge: a steep, multi-stop falloff. */
function softGlowTexture(size = 128): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d', TEXTURE_2D)!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [s, a] of [
    [0, 1],
    [0.12, 0.6],
    [0.3, 0.25],
    [0.55, 0.07],
    [0.8, 0.015],
    [1, 0],
  ] as [number, number][])
    g.addColorStop(s, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const NOISE_GLSL = /* glsl */ `
  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float vnoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p, int oct) {
    float a = 0.5; float s = 0.0;
    for (int i = 0; i < 6; i++) {
      if (i >= oct) break;
      s += a * vnoise(p);
      p = p * 2.07 + vec3(11.3, 7.1, 3.7);
      a *= 0.5;
    }
    return s;
  }
`;

export function attachLaunchConditions(
  asc: AscentScene,
  c: LaunchConditions,
  vehLen: number,
  nightUrl?: string,
  lite = false,
  pad?: { spec: PadSpec | null; vehicleM?: number; ignitionS?: number } | null,
  /** The vehicle's altitude (km) at a mission time: the pad smoke is fed by where the plume was. */
  altKmAt?: (t: number) => number,
): ConditionsRig {
  const pal = PALETTES[c.light];
  const scene = asc.scene;
  const sunDir = sunVector(c);
  const owned: THREE.Object3D[] = [];
  const disposables: { dispose(): void }[] = [];

  // ── Retune the scene's own lights and neutralise its sky, sun, rim and tower ─
  const found: { earth: THREE.Mesh | null } = { earth: null };
  const groundMats: THREE.MeshStandardMaterial[] = [];
  const sunLights: THREE.DirectionalLight[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.DirectionalLight) {
      sunLights.push(o);
      o.color.setHex(pal.sun);
      o.intensity = pal.sunIntensity * Math.PI;
      o.position.copy(sunDir).multiplyScalar(1000);
    } else if (o instanceof THREE.AmbientLight) {
      o.color.setHex(pal.ambient);
      o.intensity = pal.ambientIntensity * Math.PI;
    } else if (o instanceof THREE.Mesh) {
      const mat = o.material as THREE.Material;
      if (o.renderOrder === -10 && mat instanceof THREE.ShaderMaterial) o.visible = false;
      const geo = o.geometry as THREE.BufferGeometry & {
        parameters?: { radius?: number; height?: number };
      };
      const radius = geo.parameters?.radius;
      if (radius === R_EARTH_KM + 55) o.visible = false; // the scene's flat rim shell
      if (radius === R_EARTH_KM) found.earth = o;
      if (
        geo instanceof THREE.BoxGeometry &&
        Math.abs((geo.parameters?.height ?? 0) - vehLen * 1.05) < 1e-6
      )
        o.visible = false; // the scene's black strongback; a lattice replaces it
      if (mat instanceof THREE.MeshStandardMaterial && mat.emissiveMap) groundMats.push(mat);
    } else if (o instanceof THREE.Group && Math.abs(o.position.length() - 60_000) < 1) {
      o.visible = false; // the scene's sun disc, replaced below
    }
  });
  for (const m of groundMats) {
    m.emissiveIntensity = pal.groundEmissive;
    m.emissive.setHex(pal.groundTint);
  }
  const MIDDAY = PALETTES.midday;
  const midTint = new THREE.Color(MIDDAY.groundTint);
  const midLimb = new THREE.Color(MIDDAY.limb);
  const midCloudLit = new THREE.Color(MIDDAY.cloudLit);
  const midCloudShade = new THREE.Color(MIDDAY.cloudShade);
  const midSun = new THREE.Color(MIDDAY.sun);

  // ── Sky dome: colours by light, a glow toward the sun ──────────────────
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uAlt: { value: 0 },
      uHorizon: { value: new THREE.Color(pal.horizon) },
      uZenith: { value: new THREE.Color(pal.zenith) },
      uSunDir: { value: sunDir },
      uSunCol: { value: new THREE.Color(pal.sun) },
      uGlow: { value: pal.glow },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlt; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uSunDir;
      uniform vec3 uSunCol; uniform float uGlow;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        vec3 dflat = normalize(vec3(d.x, 0.0001, d.z));
        vec3 sflat = normalize(vec3(uSunDir.x, 0.0001, uSunDir.z));
        float toward = pow(max(dot(dflat, sflat), 0.0), 4.0) * (1.0 - smoothstep(0.0, 0.45, h));
        col = mix(col, uSunCol * 1.1, clamp(toward * 0.55 * uGlow, 0.0, 0.85));
        col += uSunCol * (pow(s, 6.0) * 0.25 + pow(s, 64.0) * 0.6) * uGlow;
        float fade = clamp(1.0 - uAlt / 60.0, 0.0, 1.0);
        gl_FragColor = vec4(col, fade);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(29_000, 32, 32), skyMat);
  skyDome.renderOrder = -9;
  scene.add(skyDome);
  owned.push(skyDome);
  disposables.push(skyMat, skyDome.geometry);

  // ── Sun (or moon): a core and a halo, additive, visible from altitude ───
  const haloTex = radialTexture(0);
  const coreTex = radialTexture(1);
  const mkSun = (tex: THREE.Texture, scale: number, opacity: number): void => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color: pal.sun,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.position.copy(sunDir).multiplyScalar(50_000);
    sp.scale.setScalar(scale);
    scene.add(sp);
    owned.push(sp);
    disposables.push(sp.material);
  };
  mkSun(haloTex, 12_000, 0.24 * Math.min(1.3, pal.glow));
  mkSun(coreTex, 4_200, 0.9);
  disposables.push(haloTex, coreTex);

  // ── Atmosphere limb: a thin glow that fades into space, coloured by the light ─
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uCentre: { value: new THREE.Vector3(0, -R_EARTH_KM, 0) },
      uSunDir: { value: sunDir },
      uCol: { value: new THREE.Color(pal.limb) },
      uAmt: { value: pal.limbAmt },
      uCamAlt: { value: 0 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCentre; uniform vec3 uSunDir; uniform vec3 uCol; uniform float uAmt; uniform float uCamAlt;
      varying vec3 vW;
      void main() {
        vec3 ro = cameraPosition - uCentre;
        vec3 rd = normalize(vW - cameraPosition);
        float tca = max(-dot(ro, rd), 0.0);
        vec3 pc = ro + rd * tca;
        float h = length(pc) - 6371.0;
        float g = exp(-max(h, 0.0) / 20.0);
        float sunSide = 0.22 + 0.78 * smoothstep(-0.35, 0.8, dot(normalize(pc), normalize(uSunDir)));
        float vis = smoothstep(15.0, 70.0, uCamAlt);
        gl_FragColor = vec4(uCol * g * sunSide * uAmt * vis, 1.0);
      }
    `,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH_KM + 170, 128, 64), atmoMat);
  atmo.position.set(0, -R_EARTH_KM, 0);
  atmo.renderOrder = 1;
  scene.add(atmo);
  owned.push(atmo);
  disposables.push(atmoMat, atmo.geometry);

  // ── Night lights on the dark side: the scene's own night map, additive ──
  let lightsMat: THREE.ShaderMaterial | null = null;
  if (nightUrl && found.earth && pal.cityLights > 0) {
    const tex = new THREE.TextureLoader().load(nightUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    lightsMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uSunDir: { value: sunDir },
        uCentre: { value: new THREE.Vector3(0, -R_EARTH_KM, 0) },
        uAmt: { value: pal.cityLights },
        uCamAlt: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vW;
        void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec3 uSunDir; uniform vec3 uCentre; uniform float uAmt; uniform float uCamAlt;
        varying vec2 vUv; varying vec3 vW;
        void main() {
          float ndl = dot(normalize(vW - uCentre), normalize(uSunDir));
          float dark = 1.0 - smoothstep(-0.12, 0.1, ndl);
          vec3 city = texture2D(uMap, vUv).rgb;
          float vis = smoothstep(6.0, 40.0, uCamAlt);
          gl_FragColor = vec4(city * vec3(1.15, 0.9, 0.6) * dark * uAmt * vis * 1.6, 1.0);
        }
      `,
    });
    const lights = new THREE.Mesh(
      new THREE.SphereGeometry(R_EARTH_KM + 0.4, lite ? 64 : 128, lite ? 64 : 128),
      lightsMat,
    );
    lights.position.copy(found.earth.position);
    lights.quaternion.copy(found.earth.quaternion);
    lights.renderOrder = 1;
    scene.add(lights);
    owned.push(lights);
    disposables.push(lightsMat, lights.geometry, tex);
  }

  // ── Cloud deck: cumulus clusters and stratus sheets, soft edged ────────
  const thr = 0.82 - 0.62 * c.coverage;
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir },
      uCentre: { value: new THREE.Vector3(0, -R_EARTH_KM, 0) },
      uLit: { value: new THREE.Color(pal.cloudLit) },
      uShade: { value: new THREE.Color(pal.cloudShade) },
      uWarm: { value: new THREE.Color(pal.sun) },
      uThr: { value: thr },
      uDeckAlt: { value: c.deckAltKm },
      uCamAlt: { value: 0 },
      uSeed: { value: c.cloudSeed * 7.31 },
      uType: { value: c.cloudType },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir; uniform vec3 uCentre; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uWarm;
      uniform float uThr; uniform float uDeckAlt; uniform float uCamAlt; uniform float uSeed; uniform float uType;
      varying vec3 vW;
      ${NOISE_GLSL}
      // 0..1 cloud density: a regional mix of stretched stratus sheets and puffy cumulus clusters
      float density(vec3 q, int oct) {
        float regime = fbm(q * 0.011, 3);
        float cu = smoothstep(0.36, 0.64, regime + (uType - 0.5) * 0.5);
        vec3 qs = q * vec3(0.022, 0.04, 0.085);
        float st = fbm(qs + fbm(qs * 2.0, 2) * 0.8, oct);
        float cl = fbm(q * 0.03, 3);
        float bil = 1.0 - abs(2.0 * fbm(q * 0.14 + cl * 2.5, oct) - 1.0);
        float cumulus = clamp(cl * 0.75 + bil * 0.5 - 0.12, 0.0, 1.0);
        return mix(st, cumulus, cu);
      }
      void main() {
        vec3 q = vW + vec3(uSeed * 13.0, uSeed * 5.0, uSeed * 9.0);
        float n = density(q, ${lite ? 3 : 5});
        float cov = smoothstep(uThr, uThr + 0.3, n);
        float above = step(uDeckAlt, uCamAlt);
        // seen from below, a fragment with no cloud draws nothing: skip the shading
        if (above < 0.5 && cov < 0.004) discard;
        vec3 nrm = normalize(vW - uCentre);
        float ndl = dot(nrm, normalize(uSunDir));
        float day = smoothstep(-0.12, 0.3, ndl);
        // self-shadow: density a step toward the sun gives billows a lit and a shaded flank;
        // only the top of the deck is lit, so from below it is not computed
        float relief = 0.55;
        if (above > 0.5) {
          vec3 st = normalize(uSunDir - nrm * dot(nrm, uSunDir));
          float nS = density(q + st * 0.5, ${lite ? 2 : 3});
          relief = clamp(0.55 + (n - nS) * 3.0, 0.0, 1.0);
        }
        vec3 top = mix(uShade, uLit, relief * day + (1.0 - day) * 0.1);
        top = mix(top, uShade, smoothstep(uThr + 0.25, uThr + 0.55, n) * 0.25);
        top = mix(top, uWarm, (1.0 - smoothstep(0.0, 0.35, abs(ndl + 0.04))) * 0.35 * day);
        vec3 under = mix(uShade * 0.55, uLit * 0.55, day * 0.6 + 0.1);
        vec3 cloudCol = mix(under, top, above);
        float dist = length(vW - cameraPosition);
        float graze = smoothstep(0.03, 0.22, abs(dot(normalize(cameraPosition - vW), nrm)));
        float fadeNear = smoothstep(0.15, 2.0, dist) * graze;
        float cloudA = cov * fadeNear * mix(0.92, 1.0, above);
        // a pale veil between the clouds from altitude: lifts the deep ocean blue
        float veilA = 0.24 * above * smoothstep(5.0, 45.0, uCamAlt) * graze;
        vec3 veilCol = mix(uShade, uLit, day * 0.7) * 0.9;
        float a = cloudA + veilA * (1.0 - cloudA);
        vec3 col = (cloudCol * cloudA + veilCol * veilA * (1.0 - cloudA)) / max(a, 0.001);
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }
    `,
  });
  const cloudDeck = new THREE.Mesh(
    new THREE.SphereGeometry(R_EARTH_KM + c.deckAltKm, lite ? 128 : 256, lite ? 64 : 128),
    cloudMat,
  );
  cloudDeck.position.set(0, -R_EARTH_KM, 0);
  cloudDeck.renderOrder = 2;
  scene.add(cloudDeck);
  owned.push(cloudDeck);
  disposables.push(cloudMat, cloudDeck.geometry);

  // ── Pad: the site's own, or a plain hardstand and lattice tower; a grainy ground overlay that
  //    breaks up the stretched photo ─
  const padBuild: PadBuild = buildPad(
    pad?.spec ?? genericPadSpec(null),
    pad?.vehicleM ?? 55,
    vehLen,
  );
  scene.add(padBuild.group);
  for (const name of [GENERIC_PAD, GENERIC_TOWER]) {
    const o = scene.getObjectByName(name);
    if (!o) continue;
    o.visible = false;
    disposables.push({ dispose: () => void (o.visible = true) });
  }
  owned.push(padBuild.group);
  disposables.push(padBuild);
  // A launcher deck above the hardstand (the Saturn V's, launch-pads.ts) puts the ground that far
  // below the vehicle's base: the globe, the site photo and the jets' clip plane go down with it,
  // so the jets run on through the deck's opening to the trench.
  const groundDrop = padBuild.deckM * (vehLen / (pad?.vehicleM ?? 55));
  if (groundDrop > 0) {
    for (const name of [EARTH_GLOBE, LAUNCH_GROUND]) {
      const o = scene.getObjectByName(name);
      if (!o) continue;
      o.position.y -= groundDrop;
      disposables.push({ dispose: () => void (o.position.y += groundDrop) });
    }
    const clip = scene.userData[GROUND_CLIP] as THREE.Plane | undefined;
    if (clip) {
      clip.constant = groundDrop;
      disposables.push({ dispose: () => void (clip.constant = 0) });
    }
  }

  const lvl = pal.groundEmissive;
  const grainMat = new THREE.ShaderMaterial({
    uniforms: {
      uCamAlt: { value: 0 },
      uDark: { value: new THREE.Color(0x14210f).multiplyScalar(0.4 + lvl) },
      uLight: {
        value: new THREE.Color(0x6b7a4c)
          .multiplyScalar(lvl)
          .lerp(new THREE.Color(pal.groundTint), 0.15),
      },
    },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCamAlt; uniform vec3 uDark; uniform vec3 uLight;
      varying vec3 vW;
      ${NOISE_GLSL}
      void main() {
        vec3 p = vec3(vW.x, 0.0, vW.z);
        float d = fbm(p * 3.0, 4) * 0.55 + fbm(p * 22.0, 3) * 0.45;
        float r = length(vW.xz);
        float a = 0.55 * (1.0 - smoothstep(6.0, 18.0, uCamAlt)) * (1.0 - smoothstep(14.0, 30.0, r));
        gl_FragColor = vec4(mix(uDark, uLight, smoothstep(0.3, 0.7, d)), a);
      }
    `,
  });
  const grain = new THREE.Mesh(new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2), grainMat);
  grain.position.y = -groundDrop; // with the photo: higher, it veiled the pad slab (W8-S10)
  grain.renderOrder = 1;
  scene.add(grain);
  owned.push(grain);
  disposables.push(grainMat, grain.geometry);

  // ── Plume glow: a halo at the pad and a pool of light on the ground, lighting the smoke ──
  const glowTex = softGlowTexture();
  disposables.push(glowTex);
  // The ground photo patch is transparent and drawn at renderOrder 2 (launch-ground.ts): the
  // smoke, the plume glow and its pool are drawn after it, or seen from above it covers them.
  const OVER_GROUND = 3;
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffa050,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glowSprite.renderOrder = OVER_GROUND;
  scene.add(glowSprite);
  owned.push(glowSprite);
  disposables.push(glowSprite.material);
  // The white-hot heart of the fireball where the jets meet the deck and the trench; blended
  // normally, since an additive glow vanishes against a bright daytime sky.
  const fireCore = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffa64d,
      transparent: true,
      opacity: 0,
      blending: THREE.NormalBlending,
      depthWrite: false,
    }),
  );
  fireCore.renderOrder = OVER_GROUND;
  scene.add(fireCore);
  owned.push(fireCore);
  disposables.push(fireCore.material);
  // Under a raised deck (the Saturn V's) the deflector's fire billows out from under its front and
  // back edges, between the pedestals: a row of glows along each edge. Jets along the trench were
  // seen end-on from the pad cameras and faded out; glows under the middle were hidden behind the
  // hardstand (ESTIMATE: their size and spacing, to liftoff footage).
  const deckHalfM = padBuild.deckHalfM;
  const padPerM = vehLen / (pad?.vehicleM ?? 55);
  const underFire: THREE.Sprite[] = [];
  if (groundDrop > 0)
    for (const [xM, zM] of [-12, 0, 12].flatMap((x) => [
      [x, deckHalfM],
      [x, -deckHalfM],
    ])) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xff7a24,
          transparent: true,
          opacity: 0,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      // half-way up the gap: the hardstand slab (1.8 m for the Saturn V) and half the 22 ft
      sp.position.set(xM * padPerM, 5.2 * padPerM - groundDrop, zM * padPerM);
      sp.renderOrder = OVER_GROUND;
      sp.visible = false;
      scene.add(sp);
      owned.push(sp);
      disposables.push(sp.material);
      underFire.push(sp);
    }
  const engines = new THREE.Vector3();
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xff9a40,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat);
  pool.position.y = 0.0002 - groundDrop; // on the ground, under the pad slabs; 10 m up it veiled them
  pool.scale.setScalar(vehLen * 4.2);
  pool.renderOrder = OVER_GROUND;
  scene.add(pool);
  owned.push(pool);
  disposables.push(poolMat, pool.geometry);

  // ── Pad smoke: the trench lobes, then the ring cloud (pad-smoke.ts), in pad metres ──
  const N = c.padSmoke ? (lite ? 70 : 200) : 0;
  const puffTex = puffTexture();
  disposables.push(puffTex);
  const puffs: { sp: THREE.Sprite }[] = [];
  const vehM = pad?.vehicleM ?? 55;
  const perM = vehLen / vehM;
  const site: PadSmokeSite = padBuild.smokeSite;
  // Without a trajectory, a Saturn-like climb: 1.2 m/s² off the pad.
  const altM = altKmAt
    ? (t: number) => (t <= 0 ? 0 : altKmAt(t) * 1000)
    : (t: number) => (t <= 0 ? 0 : 0.6 * t * t);
  const smoke = {
    site,
    altM,
    feedEndS: smokeFeedEndS(altM),
    seed: c.cloudSeed,
    startS: pad?.ignitionS,
  };

  // Flame out of the two trench mouths: in the first seconds the deflector turns the whole jet
  // down the trench and it blows out of both ends, the bright tongues under the cloud in liftoff
  // footage (the engines' own jets are clipped at the ground, ascent-scene.ts). Sized to the
  // trench: about as long as half of it (ESTIMATE, to footage).
  // The same glowing-gas jet as every engine flame (rocket-flame.ts), opening wide as it leaves
  // the mouth: drawn as stacked cones it read as solid geometry (operator 2026-11-30, "perfect
  // cones"). Kerosene-orange: the trench fire is the first stage's, and the big pads' first
  // stages burn kerosene or solids, both orange.
  // Loaded on demand: the jet shader already ships with the lazy descent and return scenes, and
  // imported here it pushed /fly's first load over its budget (check-route-budget, 347 > 345 KB).
  // Until it arrives (the countdown, well before ignition) there is no trench fire to draw.
  const tongueLen = 0.9 * site.trenchHalfM * perM;
  const endOn = new THREE.Vector3();
  const tongues: { g: THREE.Group; flame: RocketFlame }[] = [];
  let gone = false;
  const flamesReady = import('./rocket-flame').then(({ createRocketFlame }) => {
    if (gone) return;
    for (const dir of site.oneSided ? [1] : [1, -1]) {
      const flame = createRocketFlame([[0, 0]], tongueLen * 0.14, tongueLen, 'kerosene', 4.5);
      const g = flame.group;
      g.traverse((o) => {
        o.renderOrder = OVER_GROUND;
      });
      // the jet fires down its -y; turned to blow out along the trench, away from the pad
      g.rotation.x = -dir * (Math.PI / 2);
      g.position.set(0, 3 * perM - groundDrop, dir * site.trenchHalfM * perM);
      g.visible = false;
      scene.add(g);
      owned.push(g);
      disposables.push(flame);
      tongues.push({ g, flame });
    }
    PIT_FIRE.forEach((k, i) => {
      const len = tongueLen * (0.55 - 0.12 * i);
      const flame = createRocketFlame([[0, 0]], len * 0.2, len, 'kerosene', 4.5);
      const g = flame.group;
      g.traverse((o) => {
        o.renderOrder = OVER_GROUND;
      });
      // the jet's own halo whites out the pad in daylight; the pad's glow already lights the base
      g.children.forEach((o) => {
        if (o instanceof THREE.Sprite) o.visible = false;
      });
      // the jet fires down its -y: turned to rise, leaning out along the pit
      g.rotation.x = Math.PI - 0.3 - 0.15 * i;
      g.position.set(0, -groundDrop, k * site.trenchHalfM * perM);
      g.visible = false;
      scene.add(g);
      owned.push(g);
      disposables.push(flame);
      pitFire.push({ g, flame });
    });
  });
  // Baikonur's pit (Soyuz, Proton; Kourou's ELS copies it) opens under the rocket and out to one
  // side; its mouth is far off the pad camera's frame, so Vostok's strap-ons lit with no fire in it
  // (storyboard 5). In liftoff footage the fire boils up out of the pit beside the rocket: jets
  // rising from the pit along its length, leaning away from the stand (ESTIMATE: count, spacing,
  // height and lean, to footage).
  const PIT_FIRE = site.oneSided ? [0.1, 0.24, 0.4] : [];
  const pitFire: { g: THREE.Group; flame: RocketFlame }[] = [];
  for (let i = 0; i < N; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }),
    );
    sp.visible = false;
    sp.renderOrder = OVER_GROUND;
    scene.add(sp);
    owned.push(sp);
    disposables.push(sp.material);
    puffs.push({ sp });
  }
  const smokeBase = new THREE.Color(pal.cloudShade).lerp(new THREE.Color(pal.cloudLit), 0.35);
  const flameWarm = new THREE.Color(0xffa040);
  const tmp = new THREE.Color();

  // ── Warm light from the plume on the stack, the tower and the smoke ─────
  const flameA = new THREE.PointLight(0xffa860, 0, vehLen * 12, 1.4);
  const flameB = new THREE.PointLight(0xffa860, 0, vehLen * 12, 1.4);
  scene.add(flameA, flameB);
  owned.push(flameA, flameB);

  const key = new THREE.DirectionalLight(pal.keyColor, pal.keyIntensity * Math.PI);
  scene.add(key);
  owned.push(key);
  const camDir = new THREE.Vector3();

  // The scene's separation burst throws round debris flecks; with the camera this close they
  // read as grey dots floating round the vehicle, so they are drawn small and faint here.
  const flecks: THREE.PointsMaterial[] = [];
  scene.traverse((o) => {
    if (o instanceof SeparationBurst)
      o.children.forEach((ch) => {
        if (ch instanceof THREE.Points) flecks.push(ch.material as THREE.PointsMaterial);
      });
  });

  const skyGround = new THREE.Color(pal.ground);
  const SPACE = new THREE.Color(0x03040a);

  return {
    ready: flamesReady.then(
      () => undefined,
      () => undefined,
    ),
    update(s, camera) {
      for (const m of flecks) {
        m.size *= 0.3;
        m.opacity *= 0.35;
      }
      camera.getWorldDirection(camDir);
      key.position
        .copy(camDir)
        .multiplyScalar(-1000)
        .add(new THREE.Vector3(0, 600, 0));
      const camAlt = camera.position.y;
      skyMat.uniforms.uAlt.value = s.altKm;
      cloudMat.uniforms.uCamAlt.value = camAlt;
      atmoMat.uniforms.uCamAlt.value = camAlt;
      grainMat.uniforms.uCamAlt.value = camAlt;
      if (lightsMat) lightsMat.uniforms.uCamAlt.value = camAlt;
      // A low morning sun is warm through the air at the pad, but from 100 km up and 1,000 km
      // downrange it stands well higher and the sea below reads blue: Apollo 8's Atlantic at
      // T+8 min read as sand (storyboard 3)
      if (c.light === 'golden') {
        const up = smoothstep01((s.altKm - 20) / 100);
        for (const m of groundMats) {
          m.emissiveIntensity =
            pal.groundEmissive + (MIDDAY.groundEmissive - pal.groundEmissive) * up;
          m.emissive.setHex(pal.groundTint).lerp(midTint, up);
        }
        (atmoMat.uniforms.uCol.value as THREE.Color).setHex(pal.limb).lerp(midLimb, up);
        (cloudMat.uniforms.uLit.value as THREE.Color).setHex(pal.cloudLit).lerp(midCloudLit, up);
        (cloudMat.uniforms.uShade.value as THREE.Color)
          .setHex(pal.cloudShade)
          .lerp(midCloudShade, up);
        (cloudMat.uniforms.uWarm.value as THREE.Color).setHex(pal.sun).lerp(midSun, up);
        for (const l of sunLights) l.color.setHex(pal.sun).lerp(midSun, up);
      }
      // The scene writes its own sky colour each frame; override with this launch's.
      const skyT = Math.min(1, Math.pow(s.altKm / 70, 0.65));
      (scene.background as THREE.Color).copy(skyGround).lerp(SPACE, skyT);

      const t = s.t;
      padBuild.update(t);
      const lit = s.thrustN > 0 ? 1 : 0;
      const nearPad = 1 - smoothstep01((s.altKm - 0.2) / 2.2);
      const boost = 0.55 + pal.flameLight * 0.6;
      glowSprite.visible = lit * nearPad > 0.01;
      // The fireball: while the jets still hit the deck the base blazes, fading as the stack
      // climbs off it (the same height law as the pad smoke's feed, pad-smoke.ts).
      const fire = lit * jetStrength(altM(t));
      // The plume's own glow (not a sunset): centred on the engines, so it lights the base and
      // the smoke instead of a dome over the pad. Before ignition (thrust 0) it is off.
      glowSprite.position.set(s.downrangeKm, s.altKm - vehLen * 0.1, 0);
      // About half the old size and strength: at up to 4.4 vehicle lengths across it veiled the
      // whole lower stack in white (W8-S14); the bloom pass now adds the glow on capable tiers.
      glowSprite.scale.setScalar(vehLen * (1.2 + 1.1 * fire));
      (glowSprite.material as THREE.SpriteMaterial).opacity =
        (0.45 + 0.4 * fire) * lit * nearPad * boost;
      fireCore.visible = fire > 0.02;
      for (const sp of underFire) {
        sp.visible = fire > 0.02;
        sp.scale.setScalar(perM * deckHalfM * (0.8 + 0.5 * fire));
        (sp.material as THREE.SpriteMaterial).opacity = Math.min(1, 1.2 * fire);
      }
      // half-way down from the engines to the hardstand: under a raised deck, the fire seen
      // between its pedestals
      fireCore.position.set(s.downrangeKm, (s.altKm - groundDrop) * 0.5, 0);
      fireCore.scale.setScalar(vehLen * (0.35 + 0.7 * fire));
      // self-luminous: as bright by day as by night
      (fireCore.material as THREE.SpriteMaterial).opacity = Math.min(1, 1.1 * fire);
      engines.set(s.downrangeKm, s.altKm, 0);
      const blow = lit * trenchFlame(site, altM(t));
      for (const { g, flame } of tongues) {
        // Looking down the trench into a mouth, the jet's view-dependent alpha leaves only its rim,
        // a bright ring at the pad (W8 shot 6 captures); faded out as its axis turns to the lens.
        endOn.copy(g.position).sub(camera.position).normalize();
        const facing = Math.abs(endOn.z);
        const g2 = blow * (1 - smoothstep01((facing - 0.6) / 0.3));
        flame.update(t, g2 > 0.02 ? g2 : 0);
        if (!g.visible) continue;
        const flick = 1 + 0.08 * Math.sin(t * 23 + g.position.z);
        g.scale.set(0.6 + 0.4 * blow, (0.4 + 0.6 * blow) * flick, 0.6 + 0.4 * blow);
      }
      pitFire.forEach(({ g, flame }, i) => {
        flame.update(t + i * 0.41, blow > 0.02 ? blow : 0);
        const flick = 1 + 0.1 * Math.sin(t * 17 + i * 2.1);
        g.scale.set(0.7 + 0.3 * blow, (0.5 + 0.5 * blow) * flick, 0.7 + 0.3 * blow);
      });
      pool.visible = glowSprite.visible;
      poolMat.opacity = (0.9 + 0.6 * fire) * lit * nearPad * boost;

      puffs.forEach((p, i) => {
        const f = padSmokeAt(i, N, t, smoke);
        if (!f) {
          p.sp.visible = false;
          return;
        }
        p.sp.visible = true;
        p.sp.position.set(f.x * perM, f.y * perM - groundDrop, f.z * perM);
        p.sp.scale.setScalar(f.size * perM);
        const m = p.sp.material as THREE.SpriteMaterial;
        // and fade where a puff would swallow the camera
        const nearCam = smoothstep01(
          (p.sp.position.distanceTo(camera.position) - vehLen * 0.5) / vehLen,
        );
        m.opacity = 0.85 * nearCam * f.opacity;
        // lit from below by the plume while the engines burn near the pad, and from inside by
        // the fireball where it sits close to it
        const near = Math.exp(-p.sp.position.distanceTo(engines) / (vehLen * 0.7));
        const glow = Math.max(f.heat * lit * nearPad, near * fire);
        tmp.copy(smokeBase).lerp(flameWarm, Math.min(1, glow * boost * 1.6));
        m.color.copy(tmp).multiplyScalar(0.5 + 0.6 * pal.groundEmissive + glow * 0.9);
      });

      // mid-stack and well out to the sides: a low light makes a hot spot on the ground photo
      // gone by 3 km up: the drawn vehicle is ~10x its size, so its light reached the ground from
      // 20 km and a night coast read as day at T+47 s (Apollo 17, storyboard 4)
      const k = pal.flameLight * lit * 20 * (1 - smoothstep01(s.altKm / 3));
      flameA.intensity = k;
      flameB.intensity = k;
      flameA.position.set(s.downrangeKm, s.altKm + vehLen * 0.7, vehLen * 1.15);
      flameB.position.set(s.downrangeKm, s.altKm + vehLen * 0.7, -vehLen * 1.15);
    },
    dispose() {
      gone = true;
      for (const o of owned) scene.remove(o);
      for (const d of disposables) d.dispose();
    },
  };
}

function smoothstep01(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}
