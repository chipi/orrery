/**
 * A rocket exhaust jet that reads as glowing gas, not a solid cone (W8 shot 1): an open cone
 * drawn additively, bright where it is seen through its full depth and fading to nothing at its
 * silhouette, white-hot at the nozzle, orange downstream and a faint violet tail, with shock
 * diamonds near the nozzle and a running flicker. In metres, the nozzle exit at y = 0, firing -y.
 */
import * as THREE from 'three';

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
    vec3 white = vec3(1.0, 0.97, 0.88);
    vec3 orange = vec3(1.0, 0.58, 0.24);
    vec3 violet = vec3(0.62, 0.36, 0.62);
    vec3 col = mix(white, orange, smoothstep(0.03 + 0.25 * uHot, 0.4 + 0.3 * uHot, vS));
    col = mix(col, violet, smoothstep(0.45, 0.95, vS));
    float a = uGain * depth * (along * flicker + 1.4 * diamonds);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }`;

export interface RocketFlame {
  group: THREE.Group;
  /** Advance the flicker and set the strength (0 = out). */
  update(t: number, gain: number): void;
  dispose(): void;
}

function jetMaterial(len: number, gain: number, hot: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uLen: { value: len },
      uTime: { value: 0 },
      uGain: { value: gain },
      uHot: { value: hot },
      uDiamonds: { value: 6 },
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
 * plus a glow at the nozzle plane.
 */
export function createRocketFlame(
  nozzles: [number, number][],
  nozzleR: number,
  len: number,
): RocketFlame {
  const group = new THREE.Group();
  // a wide faint sheath and a narrow hot core per nozzle; shared materials
  const sheath = jetMaterial(len, 0.9, 0);
  const core = jetMaterial(len * 0.55, 1.4, 1);
  const jets: THREE.Mesh[] = [];
  for (const [x, z] of nozzles) {
    const outer = jet(nozzleR * 1.1, nozzleR * 3.4, len, sheath);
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
