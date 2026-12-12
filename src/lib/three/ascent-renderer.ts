/**
 * The broadcast-look post-processing renderer for Scene 0 (RFC-034 §7) — ACES
 * tone-map + film grain + vignette (on the tiers with post-processing, `actPipeline`) over any
 * {@link FlightPhaseScene}. Owns the
 * renderer + composer + resize + dispose contract for the /fly launch pre-roll
 * (LaunchScene), keeping the pipeline (vignette values, forceContextLoss
 * teardown) in one place.
 *
 * Browser-only (touches WebGL + the DOM). The animate loop stays with the
 * caller — it owns the per-frame simulation state; this only owns the pixels.
 */

import * as THREE from 'three';
import { newWebGLRenderer } from '$lib/three/scene-renderer';
import { resolveQualitySync, type QualityConfig } from '$lib/quality/quality-tier';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import type { FlightPhaseScene } from './flight-phase-scene';
import { heroEnvironment } from './hero-materials';
import { FisheyePass } from './fisheye-pass';
import { pickWarmMode, shadersLazy, warmShaders, type WarmReport } from './shader-warmup';

export interface AscentRenderer {
  renderer: THREE.WebGLRenderer;
  /** Null on the tiers without post-processing (`actPipeline`). */
  composer: EffectComposer | null;
  /** Re-fit renderer + composer to the container's current size + scene aspect. */
  resize: () => void;
  /** Render one composed frame, then an inset view over it when given (the booster-landing
   *  inset, 0.9.11 F2): its scene drawn straight into `rect` (CSS px from the canvas's top-left). */
  render: (inset?: InsetView | null) => void;
  /** Ready a scene before it is first drawn: its environment and its shaders, so the frame it
   *  cuts to (a seek straight into a booster return) does not stall building them. */
  prepare: (scene: THREE.Scene, camera: THREE.Camera) => void;
  /** Link every program the act's scene can need before it is seen (RFC-042): its objects,
   *  hidden ones too, into the target its frame really draws into, then one hidden frame through
   *  the post stack. Call while the act is still hidden; reveal when it resolves. */
  warm: (capMs?: number) => Promise<WarmReport>;
  /** Tear down the GL context + passes (call from onDestroy). */
  dispose: () => void;
}

/** A second scene drawn into a rectangle of the canvas, after the composed frame. */
export interface InsetView {
  scene: THREE.Scene;
  camera: THREE.Camera;
  rect: { x: number; y: number; w: number; h: number };
  /** The view fills the frame: the composed main scene is not drawn under it. */
  full?: boolean;
  /** The main scene seen from a second camera (the /fly winged return's corner view): its
   *  environment is the main view's, so the inset leaves it as the quality tier set it. */
  sameScene?: boolean;
}

/**
 * Mount a tone-mapped + graded composer for `scene` into `container` (appends
 * the canvas). Returns the renderer, the composer, and the resize / render /
 * dispose handles the caller drives from its mount + animate loop + teardown.
 */
export interface AscentRendererOptions {
  /** Install the hero IBL environment (reflections on the PBR launcher/capsule/
   *  lander models). Tier-gated by the caller — high+ only. Default false: the
   *  per-fragment env sampling is a per-frame cost that starves software-GL /
   *  GPU-less renderers (it tipped the /fly-descent CI e2e handoff over its wall),
   *  so opt in only when the quality tier can afford it. See quality-tier.ts. */
  iblEnabled?: boolean;
  /** Turn the renderer's shadow map on (the descent's sun shadow, W8 G2). Default false. */
  shadows?: boolean;
  /** Bloom on the engine flames and the sun (W8 G5): the cruise's pass and tier values
   *  (quality-tier.ts). Absent = none, as on the tiers that skip post-processing. */
  bloom?: { strength: number; radius: number; threshold: number } | null;
  /** The quality tier (pixel ratio, post stack). Default: the tier the page resolves. */
  quality?: QualityConfig;
}

/** The lowest bloom threshold in the launch, return and descent (linear, before tone mapping). */
const BLOOM_FLOOR = 2.5;

export interface ActPipeline {
  pixelRatio: number;
  /** Draw through the post stack; without it the scene goes straight to the canvas, tone-mapped
   *  by the renderer as the cruise does on the tiers without post-processing. */
  composer: boolean;
  film: boolean;
  vignette: boolean;
}

/** How an act draws on a quality tier: the cruise's pixel-ratio rule and its post stack. A fisheye
 *  shot needs the composer whatever the tier (its pass draws the shot). */
export function actPipeline(q: QualityConfig, dpr: number, fisheye: boolean): ActPipeline {
  return {
    pixelRatio: Math.min(dpr, q.pixelRatioCap),
    composer: q.postEnabled || fisheye,
    film: q.postEnabled && q.filmGrainEnabled,
    vignette: q.postEnabled && q.vignetteEnabled,
  };
}

export function createAscentRenderer(
  container: HTMLElement,
  scene: FlightPhaseScene,
  opts: AscentRendererOptions = {},
): AscentRenderer {
  const w = container.clientWidth;
  const h = container.clientHeight;

  const quality = opts.quality ?? resolveQualitySync(new URL(window.location.href));
  const pipe = actPipeline(quality, window.devicePixelRatio, !!scene.fisheyeDeg);
  const renderer = newWebGLRenderer({ antialias: true }, container);
  // Production skips the synchronous shader info-log reads behind every new program (RFC-042).
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  // Engine flames carry a ground clipping plane (ascent-scene.ts).
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(pipe.pixelRatio);
  renderer.setSize(w, h);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Hero IBL — the bespoke launcher (metalness ~0.45) + earth curve pick up
  // real reflections/glints. The pad is rough (barely reflects) and the sky /
  // exhaust glows are MeshBasic (untouched). Layers on top of the scene's own
  // sun light rather than replacing it. Tier-gated (high+) by the caller.
  if (opts.iblEnabled) scene.scene.environment = heroEnvironment(renderer);
  if (opts.shadows) {
    renderer.shadowMap.enabled = true;
    // r185 folds PCFSoftShadowMap into PCFShadowMap (and warns).
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }
  container.appendChild(renderer.domElement);

  let composer: EffectComposer | null = null;
  const scenePass = new RenderPass(scene.scene, scene.camera);
  // Only a scene with a fisheye shot pays for the pass; it draws its cube only while one runs.
  const fisheye = scene.fisheyeDeg
    ? new FisheyePass(scene.scene, scene.camera, () => scene.fisheyeDeg!())
    : null;
  if (pipe.composer || opts.bloom) {
    composer = new EffectComposer(renderer);
    composer.setSize(w, h);
    composer.addPass(scenePass);
    if (fisheye) composer.addPass(fisheye);
    // Before the grain and vignette, so the glow is graded with the frame like the rest of it. The
    // threshold sits above sunlit white paint: at the cruise's 0.92 a Falcon Heavy's hull in
    // daylight bloomed into a white blob; only the flames and the sun should glow.
    if (opts.bloom)
      composer.addPass(
        new UnrealBloomPass(
          new THREE.Vector2(w, h),
          opts.bloom.strength,
          opts.bloom.radius,
          Math.max(BLOOM_FLOOR, opts.bloom.threshold),
        ),
      );
    if (pipe.film) composer.addPass(new FilmPass(0.1));
    if (pipe.vignette) {
      const vignette = new ShaderPass(VignetteShader);
      vignette.uniforms['offset'].value = 0.95;
      vignette.uniforms['darkness'].value = 1.0;
      composer.addPass(vignette);
    }
    composer.addPass(new OutputPass());
  }
  /** The frame of `s` through the post stack, or straight to the canvas without one. */
  const drawFrame = (s: THREE.Scene, cam: THREE.Camera) => {
    if (!composer) return renderer.render(s, cam);
    scenePass.scene = s;
    scenePass.camera = cam;
    composer.render();
  };

  return {
    renderer,
    composer,
    resize: () => {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      scene.setAspect(cw / ch);
      renderer.setSize(cw, ch);
      composer?.setSize(cw, ch);
    },
    render: (inset) => {
      // Stainless boosters are full metal: without an environment they render black. The inset
      // is a small viewport, so it gets the hero IBL whatever the main scene's tier.
      if (inset && !inset.sameScene && !inset.scene.environment)
        inset.scene.environment = heroEnvironment(renderer);
      if (inset?.full) {
        // A full-frame cut (the booster return) goes through the same passes as the launch, so it
        // gets the same glow, grain and vignette (W8 G5); drawn straight to the canvas it had none.
        drawFrame(inset.scene, inset.camera);
        scenePass.scene = scene.scene;
        scenePass.camera = scene.camera;
        return;
      }
      drawFrame(scene.scene, scene.camera);
      if (!inset || inset.rect.w < 2 || inset.rect.h < 2) return;
      const { x, y, w: iw, h: ih } = inset.rect;
      const bottom = container.clientHeight - (y + ih);
      renderer.setViewport(x, bottom, iw, ih);
      renderer.setScissor(x, bottom, iw, ih);
      renderer.setScissorTest(true);
      renderer.render(inset.scene, inset.camera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, container.clientWidth, container.clientHeight);
    },
    prepare: (s, cam) => {
      if (!s.environment) s.environment = heroEnvironment(renderer);
      renderer.compile(s, cam);
    },
    warm: (capMs) =>
      warmShaders(renderer, scene.scene, scene.camera, {
        target: composer ? composer.readBuffer : null,
        drawHidden: () => drawFrame(scene.scene, scene.camera),
        mode: pickWarmMode(renderer, !shadersLazy(new URL(window.location.href))),
        capMs,
      }),
    dispose: () => {
      fisheye?.dispose();
      composer?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
