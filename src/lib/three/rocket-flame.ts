/**
 * A rocket exhaust jet that reads as glowing gas, not a solid cone (W8 shot 1): an open cone
 * drawn additively, bright where it is seen through its full depth and fading to nothing at its
 * silhouette, white-hot at the nozzle, orange downstream and a faint violet tail, with shock
 * diamonds near the nozzle and a running flicker. In metres, the nozzle exit at y = 0, firing -y.
 * The ramp is the propellant's (`JET_RAMP`): it was tuned to Raptor footage, then lit Merlins too.
 */
import * as THREE from 'three';
import type { PropellantClass } from '$lib/physics/propulsion/propellant';

/** White-hot at the exit, the body colour, the tail colour (linear RGB), and the shock-diamond
 *  count: methane's violet tail (Super Heavy, New Glenn); kerosene's fuel-rich orange fading to a
 *  sooty amber (the Falcon 9 landing burn); hydrogen pale blue and near-clear; hypergolics and
 *  alcohol a translucent orange-pink; a solid stays white-yellow. Tuned to footage, not sourced. */
export const JET_RAMP: Record<
  PropellantClass,
  {
    white: [number, number, number];
    mid: [number, number, number];
    tail: [number, number, number];
    diamonds: number;
  }
> = {
  // dim: an additive jet's brightness is its colour, and decomposed hydrazine is all but clear
  hydrazine: {
    white: [0.62, 0.65, 0.74],
    mid: [0.42, 0.46, 0.58],
    tail: [0.24, 0.27, 0.36],
    diamonds: 2,
  },
  methalox: { white: [1, 0.97, 0.88], mid: [1, 0.58, 0.24], tail: [0.62, 0.36, 0.62], diamonds: 6 },
  kerosene: { white: [1, 0.95, 0.8], mid: [1, 0.55, 0.16], tail: [0.72, 0.3, 0.1], diamonds: 4 },
  hydrolox: { white: [0.95, 0.97, 1], mid: [0.72, 0.8, 1], tail: [0.42, 0.48, 0.8], diamonds: 8 },
  hypergolic: { white: [1, 0.9, 0.8], mid: [1, 0.52, 0.34], tail: [0.7, 0.34, 0.3], diamonds: 4 },
  solid: { white: [1, 0.99, 0.94], mid: [1, 0.86, 0.6], tail: [0.9, 0.7, 0.5], diamonds: 1 },
  alcohol: { white: [1, 0.95, 0.85], mid: [1, 0.66, 0.36], tail: [0.6, 0.45, 0.6], diamonds: 7 },
};

const VERT = /* glsl */ `
  uniform float uLen;
  varying float vS;
  varying vec3 vN;
  varying vec3 vV;
  varying float vAng;
  void main() {
    vS = clamp(-position.y / uLen, 0.0, 1.0);
    vAng = atan(position.z, position.x);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uGain;
  uniform float uHot;
  uniform float uDiamonds;
  uniform vec3 uWhite;
  uniform vec3 uMid;
  uniform vec3 uTail;
  varying float vS;
  varying vec3 vN;
  varying vec3 vV;
  varying float vAng;
  void main() {
    // seen through the jet's full depth at its axis, grazing at its edge
    float depth = pow(abs(dot(vN, vV)), 1.6);
    float along = exp(-2.4 * vS) * (1.0 - smoothstep(0.65, 1.0, vS));
    float diamonds = pow(0.5 + 0.5 * cos(6.2831 * vS * uDiamonds), 10.0) * exp(-6.0 * vS);
    float flicker = 0.82 + 0.18 * sin(vS * 41.0 - uTime * 47.0 + 3.0 * sin(vAng * 3.0 + uTime * 9.0));
    vec3 col = mix(uWhite, uMid, smoothstep(0.03 + 0.25 * uHot, 0.4 + 0.3 * uHot, vS));
    col = mix(col, uTail, smoothstep(0.45, 0.95, vS));
    float a = uGain * depth * (along * flicker + 1.4 * diamonds);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }`;

export interface RocketFlame {
  group: THREE.Group;
  /** Advance the flicker and set the strength (0 = out). */
  update(t: number, gain: number): void;
  dispose(): void;
}

function jetMaterial(
  len: number,
  gain: number,
  hot: number,
  cls: PropellantClass,
): THREE.ShaderMaterial {
  const ramp = JET_RAMP[cls];
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uLen: { value: len },
      uTime: { value: 0 },
      uGain: { value: gain },
      uHot: { value: hot },
      uDiamonds: { value: ramp.diamonds },
      uWhite: { value: new THREE.Vector3(...ramp.white) },
      uMid: { value: new THREE.Vector3(...ramp.mid) },
      uTail: { value: new THREE.Vector3(...ramp.tail) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function jet(r0: number, r1: number, len: number, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r0, r1, len, 20, 24, true);
  g.translate(0, -len / 2, 0);
  return new THREE.Mesh(g, mat);
}

/** A radial glow, computed rather than painted on a canvas so the scenes also build without a
 *  DOM (their unit tests run under Node). */
function glowTexture(): THREE.DataTexture {
  const N = 64;
  const stops: [number, number, number, number, number][] = [
    [0, 255, 240, 215, 1],
    [0.25, 255, 190, 120, 0.55],
    [1, 255, 140, 60, 0],
  ];
  const px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const d = Math.min(1, Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2));
      const k = d < stops[1][0] ? 0 : 1;
      const [d0, ...c0] = stops[k];
      const [d1, ...c1] = stops[k + 1];
      const u = (d - d0) / (d1 - d0);
      const o = (j * N + i) * 4;
      for (let ch = 0; ch < 3; ch++) px[o + ch] = Math.round(c0[ch] + (c1[ch] - c0[ch]) * u);
      px[o + 3] = Math.round(255 * (c0[3] + (c1[3] - c0[3]) * u));
    }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * One jet per nozzle at `nozzles` (x, z in metres), each `nozzleR` at the exit and `len` long,
 * plus a glow at the nozzle plane, coloured as `cls` burns. `fan` is the sheath's width at its
 * end in exit radii: about 3 in air, which holds a jet in; in vacuum the exhaust opens into a
 * wide fan from the bell (the landers, W8 shot 3).
 */
export function createRocketFlame(
  nozzles: [number, number][],
  nozzleR: number,
  len: number,
  cls: PropellantClass,
  fan = 3.4,
): RocketFlame {
  const group = new THREE.Group();
  // a wide faint sheath and a narrow hot core per nozzle; shared materials
  const sheath = jetMaterial(len, 0.9, 0, cls);
  const core = jetMaterial(len * 0.55, 1.4, 1, cls);
  const jets: THREE.Mesh[] = [];
  for (const [x, z] of nozzles) {
    const outer = jet(nozzleR * 1.1, nozzleR * fan, len, sheath);
    const inner = jet(nozzleR * 0.8, nozzleR * 0.9, len * 0.55, core);
    outer.position.set(x, 0, z);
    inner.position.set(x, 0, z);
    group.add(outer, inner);
    jets.push(outer, inner);
  }
  const tex = glowTexture();
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const spread = Math.max(nozzleR, ...nozzles.map(([x, z]) => Math.hypot(x, z)));
  glow.scale.setScalar((spread + nozzleR) * 7);
  glow.position.y = -nozzleR;
  group.add(glow);
  return {
    group,
    update(t, gain) {
      group.visible = gain > 0;
      sheath.uniforms.uTime.value = t;
      core.uniforms.uTime.value = t + 0.37;
      sheath.uniforms.uGain.value = 0.9 * gain;
      core.uniforms.uGain.value = 1.4 * gain;
      glow.material.opacity = gain;
    },
    dispose() {
      for (const j of jets) j.geometry.dispose();
      sheath.dispose();
      core.dispose();
      tex.dispose();
      glow.material.dispose();
    },
  };
}

/** Super Heavy's landing-burn engines (m from the axis): the centre 3 and the inner ring of 10.
 *  ESTIMATE: the ring radii; the counts are SpaceX's (13 relit, then the centre 3). */
export function superHeavyNozzles(count: 13 | 3): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / 3;
    out.push([1.15 * Math.cos(a), 1.15 * Math.sin(a)]);
  }
  if (count === 13)
    for (let i = 0; i < 10; i++) {
      const a = (i * 2 * Math.PI) / 10;
      out.push([3.1 * Math.cos(a), 3.1 * Math.sin(a)]);
    }
  return out;
}
