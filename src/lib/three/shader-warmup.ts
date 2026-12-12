/**
 * Shader warm-up (RFC-042): link every program a scene can need before it is seen, so no program
 * links in the middle of a film. three.js links a material's program the first time an object
 * using it is drawn, and that frame waits for the driver.
 *
 * Three steps, each covering what the one before cannot (RFC-042 §2.2):
 * 1. Issue the compiles, one object at a time, into the target the scene really draws into (a
 *    composer's read buffer keys no tone mapping and the working colour space; the canvas keys the
 *    renderer's). `compile` walks hidden objects too.
 * 2. Wait for the links where nobody watches: `getUniforms()` on each new program (the call the first
 *    draw would make), one per slot (`sliced`); or, where the browser offers
 *    `KHR_parallel_shader_compile`, poll its completion instead (`parallel`). Safari offers the
 *    extension yet links synchronously (WebKit bug 251514), so step 1 is sliced in both modes.
 * 3. Draw one frame through the real pipeline with every object shown, while the scene is still
 *    hidden from the viewer: clipped materials and the post passes get their keys only in a draw.
 *
 * `capMs` bounds the sliced waiting: past it the rest is linked at once, with no slot between
 * programs, and the hidden draw still runs, so a slow device reveals late but never links in view.
 */
import type * as THREE from 'three';

export type WarmMode = 'parallel' | 'sliced' | 'off';

export interface WarmReport {
  mode: WarmMode;
  programsBefore: number;
  programsAfter: number;
  ms: number;
  timedOut: boolean;
}

export interface WarmOptions {
  /** Where the scene's own draw lands: a composer's read buffer, or null for the canvas. */
  target: THREE.WebGLRenderTarget | null;
  /** Draws one frame the way the scene really draws it (step 3). */
  drawHidden?: () => void;
  capMs?: number;
  mode?: WarmMode;
  /** Resolves at the next slot: an idle callback, else the next animation frame. */
  nextSlot?: () => Promise<void>;
  now?: () => number;
}

const PARALLEL = 'KHR_parallel_shader_compile';

/** The mode for a renderer: off when asked (`?shaders=lazy`, a tier without it), else by the
 *  browser's capability, never by the quality tier (RFC-042 §2.2b). */
export function pickWarmMode(renderer: THREE.WebGLRenderer, enabled: boolean): WarmMode {
  if (!enabled) return 'off';
  return renderer.extensions.get(PARALLEL) ? 'parallel' : 'sliced';
}

/** Whether the page asks for today's lazy links instead (`?shaders=lazy`). */
export function shadersLazy(url: URL): boolean {
  return url.searchParams.get('shaders') === 'lazy';
}

export function defaultSlot(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function')
      requestIdleCallback(() => resolve(), { timeout: 50 });
    else requestAnimationFrame(() => resolve());
  });
}

interface ProgramLike {
  getUniforms(): unknown;
  isReady(): boolean;
}

const programOf = (renderer: THREE.WebGLRenderer, m: THREE.Material): ProgramLike | undefined =>
  (renderer.properties.get(m) as { currentProgram?: ProgramLike }).currentProgram;

const programCount = (renderer: THREE.WebGLRenderer): number =>
  (renderer.info as { programs?: unknown[] | null }).programs?.length ?? 0;

const drawable = (o: THREE.Object3D): boolean => {
  const d = o as THREE.Mesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
  return !!(d.isMesh || d.isPoints || d.isLine || d.isSprite) && !!d.material;
};

export async function warmShaders(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Object3D,
  camera: THREE.Camera,
  opts: WarmOptions,
): Promise<WarmReport> {
  const now = opts.now ?? (() => performance.now());
  const nextSlot = opts.nextSlot ?? defaultSlot;
  const capMs = opts.capMs ?? 1500;
  const mode = opts.mode ?? 'sliced';
  const t0 = now();
  const programsBefore = programCount(renderer);
  const report = (timedOut: boolean): WarmReport => ({
    mode,
    programsBefore,
    programsAfter: programCount(renderer),
    ms: now() - t0,
    timedOut,
  });
  if (mode === 'off') return report(false);

  const lightsFrom = (scene as THREE.Scene).isScene ? (scene as THREE.Scene) : null;
  const objects: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (drawable(o)) objects.push(o);
  });
  const pending: ProgramLike[] = [];
  const prevTarget = renderer.getRenderTarget();
  let timedOut = false;
  try {
    for (const o of objects) {
      if (!timedOut && now() - t0 > capMs) timedOut = true;
      renderer.setRenderTarget(opts.target);
      const before = programCount(renderer);
      const materials = renderer.compile(o, camera, lightsFrom);
      // A slot only where a program was created: objects sharing a linked program cost nothing.
      if (programCount(renderer) === before) continue;
      for (const m of materials) {
        const p = programOf(renderer, m);
        if (!p) continue;
        if (mode === 'sliced' || timedOut) p.getUniforms();
        // Asked once in this program's own slot: where the link is really synchronous (WebKit),
        // the first status query is what links it, and one poll over all of them would link the
        // lot in a single task.
        else if (!p.isReady()) pending.push(p);
      }
      if (!timedOut) await nextSlot();
    }
    // Past the cap the hidden draw below links whatever is still pending.
    while (!timedOut && pending.length) {
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].isReady()) pending.splice(i, 1);
      if (!pending.length) break;
      if (now() - t0 > capMs) timedOut = true;
      else await nextSlot();
    }
    if (opts.drawHidden) {
      const shown: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          o.visible = true;
          shown.push(o);
        }
      });
      try {
        opts.drawHidden();
      } finally {
        for (const o of shown) o.visible = false;
      }
    }
  } finally {
    renderer.setRenderTarget(prevTarget);
  }
  return report(timedOut);
}
