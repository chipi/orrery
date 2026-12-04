/**
 * The haze over a world with thick air (Titan): a shell a little above the surface, brightest at
 * the limb and carried past the terminator, so the disc has no hard edge and day fades into night
 * through a lit band, the way Voyager 1 saw Titan. The Sun is at the scene origin.
 */
import * as THREE from 'three';

/** The shell's radius over the body's (both unit spheres in the body's frame). */
export const HAZE_SHELL_SCALE = 1.08;
/** cos of the view angle at which the shell's line of sight grazes the body's limb. */
const LIMB_COS = Math.sqrt(1 - 1 / HAZE_SHELL_SCALE ** 2).toFixed(4);

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  const float LIMB = ${LIMB_COS};
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 l = normalize(-vWorld);
    float ndl = dot(n, l);
    float s = max(dot(n, v), 0.0);
    // Densest where the line of sight grazes the surface, thinning out to nothing at the shell's
    // edge and to a light veil over the disc: no edge of its own, no seam at the body's limb.
    float rim = smoothstep(0.0, LIMB, s) * (1.0 - 0.85 * smoothstep(LIMB, 0.9, s));
    // Lit air, carried a little past the terminator (twilight in the haze).
    float lit = smoothstep(-0.35, 0.35, ndl);
    // A soft band over the terminator itself, where the bare sphere drew a line.
    float band = (1.0 - smoothstep(0.0, 0.45, abs(ndl + 0.05))) * 0.35 * smoothstep(0.0, LIMB, s);
    float a = clamp(rim * (0.5 + 0.5 * lit) + band, 0.0, 1.0);
    gl_FragColor = vec4(uColor * (0.2 + 0.8 * lit), a);
  }
`;

export function createHazeShell(): { mesh: THREE.Mesh; setColor(hex: number): void } {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xd8a45e) } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), material);
  mesh.name = 'haze-shell';
  mesh.scale.setScalar(HAZE_SHELL_SCALE);
  return { mesh, setColor: (hex) => material.uniforms.uColor.value.setHex(hex) };
}
