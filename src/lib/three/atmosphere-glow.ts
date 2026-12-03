/**
 * An atmosphere seen from orbit: a glow brightest where a sight line grazes the surface and gone
 * `thickness` above it, lit on the day side only, plus a faint haze over the edge of the disc.
 * Measured per pixel by how close the view ray passes to the body's centre, so it has no hard
 * outer edge (a flat tinted shell drew a ring round the whole body, night side included).
 */
import * as THREE from 'three';

export interface AtmosphereGlowOptions {
  /** Body radius (scene units). */
  radius: number;
  /** Height over which the glow fades out (scene units). */
  thickness: number;
  /** Direction to the Sun (world; any length). Read by reference, so moving it moves the light. */
  sunDir: THREE.Vector3;
  /** Glow colour at the surface and higher up (linear RGB 0..1). */
  low?: [number, number, number];
  high?: [number, number, number];
  /** Peak brightness of the limb glow and of the haze over the disc's edge. */
  strength?: number;
  haze?: number;
}

/** A group centred on the body's centre: add it at the body's position. */
export function buildAtmosphereGlow(o: AtmosphereGlowOptions): THREE.Group {
  const low = new THREE.Vector3(...(o.low ?? [0.33, 0.6, 1.0]));
  const high = new THREE.Vector3(...(o.high ?? [0.62, 0.82, 1.0]));
  const uniforms = {
    sunDir: { value: o.sunDir },
    R: { value: o.radius },
    H: { value: o.thickness },
    low: { value: low },
    high: { value: high },
    strength: { value: o.strength ?? 0.9 },
    haze: { value: o.haze ?? 0.5 },
  };
  const vertexShader = `
    varying vec3 vWorld;
    varying vec3 vCentre;
    varying vec3 vN;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vCentre = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const common = `
    uniform vec3 sunDir;
    uniform float R;
    uniform float H;
    uniform vec3 low;
    uniform vec3 high;
    uniform float strength;
    uniform float haze;
    varying vec3 vWorld;
    varying vec3 vCentre;
    varying vec3 vN;`;
  // The shell: brightness by the ray's closest approach to the centre.
  const shell = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `${common}
    void main() {
      vec3 o = cameraPosition - vCentre;
      vec3 d = normalize(vWorld - cameraPosition);
      float t = max(0.0, -dot(o, d));
      vec3 p = o + d * t;
      float h = (length(p) - R) / H;
      float a = pow(1.0 - clamp(h, 0.0, 1.0), 2.4) * strength;
      vec3 s = normalize(sunDir);
      float day = smoothstep(-0.25, 0.45, dot(normalize(p), s));
      // Looking toward a Sun near the limb (a sunrise), forward scattering lights a warm arc on
      // the night side too.
      float fwd = pow(max(dot(d, s), 0.0), 8.0);
      vec3 col = mix(high, low, a) * a * max(day, fwd * 0.8) + vec3(1.0, 0.62, 0.3) * a * fwd * 1.4;
      gl_FragColor = vec4(col, 1.0);
    }`,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  // The haze over the disc: a fresnel rim on the lit side.
  const disc = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `${common}
    void main() {
      vec3 v = normalize(cameraPosition - vWorld);
      float a = pow(1.0 - clamp(dot(vN, v), 0.0, 1.0), 4.0) * haze;
      float day = smoothstep(-0.25, 0.45, dot(normalize(vWorld - vCentre), normalize(sunDir)));
      gl_FragColor = vec4(mix(low, high, a) * a * day, 1.0);
    }`,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(new THREE.SphereGeometry(o.radius + o.thickness, 96, 96), shell),
    new THREE.Mesh(new THREE.SphereGeometry(o.radius * 1.0015, 96, 96), disc),
  );
  return g;
}
