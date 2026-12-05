import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** Cube face size (px): ~1.4 cube texels per screen pixel across a 1280 px wide 180° frame. */
const CUBE_PX = 1024;

/**
 * An equidistant fisheye in place of the scene pass's rectilinear frame, while `fovDeg()` returns
 * an angle: the scene is drawn into a cube map at the camera and each pixel looks up its own
 * direction, its angle off the axis proportional to its distance from the centre, the whole
 * `fovDeg` across the frame's diagonal (a full-frame fisheye). A rectilinear lens cannot reach
 * 180°; IM-1's landing frames came from an ultra-wide camera on the lander's side (W8 decision 6).
 * Off (null), it passes the frame through untouched and draws nothing extra.
 */
export class FisheyePass extends Pass {
  private readonly target = new THREE.WebGLCubeRenderTarget(CUBE_PX, {
    type: THREE.HalfFloatType,
  });
  private readonly cube: THREE.CubeCamera;
  private readonly quad: FullScreenQuad;
  private readonly mat: THREE.ShaderMaterial;
  private readonly copy: FullScreenQuad;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly fovDeg: () => number | null,
  ) {
    super();
    this.cube = new THREE.CubeCamera(camera.near, camera.far, this.target);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tCube: { value: this.target.texture },
        basis: { value: new THREE.Matrix3() },
        aspect: { value: 1 },
        halfFov: { value: Math.PI / 2 },
      },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: fisheyeFragment,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.copy = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null } },
        vertexShader: `varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
          void main() { gl_FragColor = texture2D(tDiffuse, vUv); }`,
        depthTest: false,
        depthWrite: false,
      }),
    );
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    const fov = this.fovDeg();
    const out = this.renderToScreen ? null : writeBuffer;
    if (fov == null) {
      (this.copy.material as THREE.ShaderMaterial).uniforms.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(out);
      this.copy.render(renderer);
      return;
    }
    this.camera.updateMatrixWorld();
    this.cube.position.setFromMatrixPosition(this.camera.matrixWorld);
    this.cube.update(renderer, this.scene);
    const u = this.mat.uniforms;
    u.basis.value.setFromMatrix4(this.camera.matrixWorld);
    u.aspect.value = this.camera.aspect;
    u.halfFov.value = (fov * Math.PI) / 360;
    renderer.setRenderTarget(out);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.target.dispose();
    this.mat.dispose();
    this.quad.dispose();
    (this.copy.material as THREE.Material).dispose();
    this.copy.dispose();
  }
}

/** The view direction (camera frame, -z ahead) of a frame point `p` (centre 0, ±aspect × ±1)
 *  under an equidistant fisheye of half-angle `halfFov` across the diagonal. Mirrors the shader. */
export function fisheyeRay(p: [number, number], aspect: number, halfFov: number): THREE.Vector3 {
  const r = Math.hypot(p[0], p[1]);
  const theta = (r / Math.hypot(aspect, 1)) * halfFov;
  const s = r > 0 ? Math.sin(theta) / r : 0;
  return new THREE.Vector3(p[0] * s, p[1] * s, -Math.cos(theta));
}

const fisheyeFragment = `uniform samplerCube tCube;
  uniform mat3 basis;
  uniform float aspect;
  uniform float halfFov;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv * 2.0 - 1.0) * vec2(aspect, 1.0);
    float r = length(p);
    float theta = r / length(vec2(aspect, 1.0)) * halfFov;
    vec3 d = vec3(r > 0.0 ? p * (sin(theta) / r) : vec2(0.0), -cos(theta));
    vec3 w = normalize(basis * d);
    gl_FragColor = textureCube(tCube, w);
  }`;
