/**
 * Engine exhaust meshes, shared by the ascent scene and the /fly booster-landing inset
 * (0.9.11 F2). Each is an open cone pointing up its +Y axis; the caller flips it under a nozzle.
 */
import * as THREE from 'three';
import type { PropellantClass } from '$lib/physics/propulsion/propellant';

/**
 * Shades a flame cone as glowing gas (W8, operator 2026-11-30: "same level of quality across all
 * frames"): bright where it is seen through its full depth and fading to nothing at its
 * silhouette, so it never reads as a flat triangle; white-hot at the nozzle, falling off
 * downstream, with faint shock diamonds near the exit. `setPlumeFlare` widens it with distance from
 * the exit, never at the exit itself: a jet leaves its bell at the bell's size. The material stays a MeshBasicMaterial, so
 * callers keep setting its colour and opacity.
 */
function shadeAsJet(mat: THREE.MeshBasicMaterial, len: number, nozzleAtApex: boolean): void {
  // Per material, so one shared program can draw a kerosene and a hydrogen flame side by side.
  const diamonds = { value: 2.2 };
  const hot = { value: 0.75 };
  const flare = { value: 1 };
  mat.userData.jetDiamonds = diamonds;
  mat.userData.jetHot = hot;
  mat.userData.jetFlare = flare;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uJetLen = { value: len };
    shader.uniforms.uJetDiamonds = diamonds;
    shader.uniforms.uJetHot = hot;
    shader.uniforms.uJetFlare = flare;
    shader.uniforms.uJetFlip = { value: nozzleAtApex ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uJetLen;
        uniform float uJetFlip;
        uniform float uJetFlare;
        varying float vJetS;
        varying vec3 vJetN;
        varying vec3 vJetV;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float jetS0 = clamp((position.y + uJetLen * 0.5) / uJetLen, 0.0, 1.0);
        float jetFromExit = mix(jetS0, 1.0 - jetS0, uJetFlip);
        transformed.xz *= 1.0 + (uJetFlare - 1.0) * min(1.0, 3.0 * jetFromExit);`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        float jetS = clamp((position.y + uJetLen * 0.5) / uJetLen, 0.0, 1.0);
        vJetS = mix(jetS, 1.0 - jetS, uJetFlip);
        vJetN = normalize(normalMatrix * normal);
        vJetV = normalize(-mvPosition.xyz);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uJetDiamonds;
        uniform float uJetHot;
        varying float vJetS;
        varying vec3 vJetN;
        varying vec3 vJetV;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float jetDepth = pow(abs(dot(normalize(vJetN), normalize(vJetV))), 1.8);
        float jetAlong = exp(-1.7 * vJetS) * (1.0 - smoothstep(0.7, 1.0, vJetS));
        float jetDiamonds = pow(0.5 + 0.5 * cos(6.2831 * vJetS * 6.0), 10.0) * exp(-6.0 * vJetS);
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.9), uJetHot * exp(-4.0 * vJetS));
        diffuseColor.a = 1.0 - exp(-diffuseColor.a * jetDepth * (5.5 * jetAlong + uJetDiamonds * jetDiamonds));
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'engine-jet';
}

/** One flame layer: an open cone, additive by default, drawing no depth. `nozzleAtApex` when the
 *  caller mounts the narrow end at the nozzle (a plume opening out into vacuum). */
export function plumeCone(
  r: number,
  len: number,
  color: number,
  opacity: number,
  blending: THREE.Blending = THREE.AdditiveBlending,
  nozzleAtApex = false,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  shadeAsJet(mat, len, nozzleAtApex);
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 24, 12, true), mat);
  // After the launch-ground patch (renderOrder 2): the flame writes no depth, so a patch
  // drawn later painted over it wherever the ground sat behind it on screen.
  m.renderOrder = 3;
  return m;
}

/**
 * The white-hot core just under the bell, blended normally: the additive layers vanish against a
 * sunlit desert or bright sky (Soyuz and Proton at Baikonur read flameless). Its wide end sits at
 * the nozzle, where the outer cone's wide end is. `vehLen` is the scene's vehicle length.
 */
export function plumeCore(r: number, vehLen: number): THREE.Mesh {
  const len = vehLen * 0.11;
  const m = plumeCone(r, len, 0xfff1d0, 0.85, THREE.NormalBlending);
  m.position.y = -(vehLen * 0.13 - len / 2);
  m.renderOrder = 4;
  return m;
}

/**
 * How each propellant burns, as the three layers (outer glow, inner flame, white core), the
 * weight of the shock diamonds and of the white-hot glow at the exit, and whether the flame body
 * hides what is behind it. Kerosene: an opaque orange flame from the soot (Saturn V, Falcon 9).
 * Hydrogen: almost clear in daylight, a pale blue-white with bright diamonds (the RS-25, the
 * J-2). Methane: a blue core in a faint pink-orange sheath (Raptor, BE-4). Hypergolics: a
 * translucent orange-pink (Proton, Titan II, Long March 2/3). A solid: a brilliant white-yellow
 * column, the brightest thing on the pad (SRBs, Ariane 5's EAPs). Alcohol: translucent with
 * strong diamonds (Mercury-Redstone's A-7). Hydrazine monopropellant: its decomposed ammonia,
 * nitrogen and hydrogen are all but clear (Viking, Phoenix, InSight, the sky cranes). /fly keeps every flame readable: the core under the
 * bell stays, so a hydrogen stage still shows where it fires.
 */
export interface PlumeLook {
  outer: number;
  outerOpacity: number;
  inner: number;
  innerOpacity: number;
  core: number;
  coreOpacity: number;
  diamonds: number;
  hot: number;
  /** The inner flame blends normally, not additively: a sooty or particle-laden flame stays a
   *  solid colour against a sunlit pad and sky, where an added orange washed out (W8-S10). */
  opaque: boolean;
}

export const PLUME_LOOK: Record<PropellantClass, PlumeLook> = {
  hydrazine: {
    outer: 0xd8e2ff,
    outerOpacity: 0.05,
    inner: 0xeef2ff,
    innerOpacity: 0.14,
    core: 0xffffff,
    coreOpacity: 0.4,
    diamonds: 1,
    hot: 0.5,
    opaque: false,
  },
  kerosene: {
    outer: 0xff8a3c,
    outerOpacity: 0.15,
    inner: 0xffcf80,
    innerOpacity: 0.38,
    core: 0xfff1d0,
    coreOpacity: 0.85,
    diamonds: 2.2,
    hot: 0.75,
    opaque: true,
  },
  hydrolox: {
    outer: 0x9fc4ff,
    outerOpacity: 0.07,
    inner: 0xd8e6ff,
    innerOpacity: 0.18,
    core: 0xf4f8ff,
    coreOpacity: 0.6,
    diamonds: 6,
    hot: 0.75,
    opaque: false,
  },
  methalox: {
    outer: 0xe88aa8,
    outerOpacity: 0.1,
    inner: 0x8fb4ff,
    innerOpacity: 0.3,
    core: 0xe8f0ff,
    coreOpacity: 0.75,
    diamonds: 4,
    hot: 0.6,
    opaque: false,
  },
  hypergolic: {
    outer: 0xff7a4a,
    outerOpacity: 0.22,
    inner: 0xff8a5a,
    innerOpacity: 0.42,
    core: 0xffaa78,
    coreOpacity: 0.7,
    diamonds: 2.5,
    hot: 0.3,
    opaque: false,
  },
  solid: {
    outer: 0xffd49a,
    outerOpacity: 0.3,
    inner: 0xfff0c8,
    innerOpacity: 0.6,
    core: 0xfffbf0,
    coreOpacity: 0.95,
    diamonds: 0.6,
    hot: 0.9,
    opaque: true,
  },
  alcohol: {
    outer: 0xffb070,
    outerOpacity: 0.1,
    inner: 0xffd9a8,
    innerOpacity: 0.26,
    core: 0xfff4e0,
    coreOpacity: 0.7,
    diamonds: 5,
    hot: 0.55,
    opaque: false,
  },
};

/** Colours flame layers given outer, inner, core (repeating per engine) as `cls` burns, keeping
 *  each layer's own opacity: the landers' flames are tuned to read against a lit surface, and how
 *  faint a near-clear exhaust should be drawn is W8-S6's open question. */
export function tintPlumeLayers(
  layers: THREE.Object3D[],
  cls: PropellantClass,
  perEngine = 2,
): void {
  const look = PLUME_LOOK[cls];
  const colours = [look.outer, look.inner, look.core];
  layers.forEach((o, i) => {
    const mat = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    mat?.color.setHex(colours[i % perEngine]);
  });
}

/** Recolours a flame built as [outer cone, inner cone, core] (the ascent plumes) for a propellant. */
export function applyPlumeLook(flame: THREE.Object3D, cls: PropellantClass): void {
  const look = PLUME_LOOK[cls];
  const layers: [number, number][] = [
    [look.outer, look.outerOpacity],
    [look.inner, look.innerOpacity],
    [look.core, look.coreOpacity],
  ];
  flame.children.forEach((c, i) => {
    const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (!mat || !layers[i]) return;
    mat.color.setHex(layers[i][0]);
    mat.opacity = layers[i][1];
    if (i === 1) mat.blending = look.opaque ? THREE.NormalBlending : THREE.AdditiveBlending;
    (mat.userData.jetDiamonds as { value: number }).value = look.diamonds;
    (mat.userData.jetHot as { value: number }).value = look.hot;
  });
}

/**
 * How much wider the jet grows downstream of the exit (1 = as built), on every flame layer under
 * `flame`: thin air lets an under-expanded jet balloon out after it leaves the bell, while the
 * exit stays the bell's size. Widening the whole flame instead pushed a cluster's flames off their
 * nozzles and drew each one as a disc wider than its bell (SLS's RS-25s, the S-II's J-2s).
 */
export function setPlumeFlare(flame: THREE.Object3D, flare: number): void {
  flame.traverse((o) => {
    const v = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData.jetFlare as
      { value: number } | undefined;
    if (v) v.value = flare;
  });
}
