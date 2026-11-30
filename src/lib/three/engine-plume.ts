/**
 * Engine exhaust meshes, shared by the ascent scene and the /fly booster-landing inset
 * (0.9.11 F2). Each is an open cone pointing up its +Y axis; the caller flips it under a nozzle.
 */
import * as THREE from 'three';

/**
 * Shades a flame cone as glowing gas (W8, operator 2026-11-30: "same level of quality across all
 * frames"): bright where it is seen through its full depth and fading to nothing at its
 * silhouette, so it never reads as a flat triangle; white-hot at the nozzle, falling off
 * downstream, with faint shock diamonds near the exit. The material stays a MeshBasicMaterial, so
 * callers keep setting its colour and opacity.
 */
function shadeAsJet(mat: THREE.MeshBasicMaterial, len: number, nozzleAtApex: boolean): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uJetLen = { value: len };
    shader.uniforms.uJetFlip = { value: nozzleAtApex ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uJetLen;
        uniform float uJetFlip;
        varying float vJetS;
        varying vec3 vJetN;
        varying vec3 vJetV;`,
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
        varying float vJetS;
        varying vec3 vJetN;
        varying vec3 vJetV;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float jetDepth = pow(abs(dot(normalize(vJetN), normalize(vJetV))), 0.9);
        float jetAlong = exp(-1.7 * vJetS) * (1.0 - smoothstep(0.7, 1.0, vJetS));
        float jetDiamonds = pow(0.5 + 0.5 * cos(6.2831 * vJetS * 6.0), 10.0) * exp(-6.0 * vJetS);
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.9), 0.75 * exp(-4.0 * vJetS));
        diffuseColor.a = clamp(diffuseColor.a * jetDepth * (3.6 * jetAlong + 1.6 * jetDiamonds), 0.0, 1.0);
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
