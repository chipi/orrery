/**
 * Shader links, counted where they happen (RFC-042 step 0): every `linkProgram` on the page, the
 * canvas it belongs to, the three.js material it was built for, and the main-thread time the link
 * cost: the link call itself and the calls that wait on it (`getProgramParameter`, the info logs,
 * the first uniform reads). Read in the FLY debug tab (`?debug=1`) on a real phone: a first and a
 * second visit of the same mission tell whether the browser caches program binaries.
 *
 * Installed only on a debug page: it wraps the WebGL prototypes, which costs a timer read per wrapped
 * call. Programs linked before install are not seen.
 */

export interface LinkRecord {
  /** ms since the page started (`performance.now()` at the link). */
  t: number;
  canvas: string;
  /** three.js `SHADER_TYPE` (the material class), or `?` for a program three did not build. */
  type: string;
  /** three.js `SHADER_NAME` (the material's name), or ''. */
  name: string;
  /** Main-thread ms spent in the link and the calls that waited on it. */
  ms: number;
}

export interface CanvasLinks {
  canvas: string;
  links: number;
  blockedMs: number;
  maxMs: number;
  /** The context offers `KHR_parallel_shader_compile`. */
  parallel: boolean;
}

export interface ShaderLinkMeter {
  readonly records: readonly LinkRecord[];
  byCanvas(): CanvasLinks[];
  reset(): void;
  /** Bumped on every record and reset, for a panel to poll. */
  readonly version: number;
}

type GL = WebGLRenderingContext | WebGL2RenderingContext;
type Proto = Record<string, unknown>;

/** The name a canvas is listed under: its nearest `data-testid`, else its parent's first class. */
export function canvasLabel(canvas: HTMLCanvasElement | OffscreenCanvas): string {
  if (!('closest' in canvas)) return 'offscreen';
  const tagged = canvas.closest<HTMLElement>('[data-testid]');
  if (tagged?.dataset.testid) return tagged.dataset.testid;
  const cls = canvas.parentElement?.classList[0];
  return cls ? `.${cls}` : 'canvas';
}

/** `SHADER_TYPE` and `SHADER_NAME` from a three.js shader's source. */
export function shaderMeta(src: string): { type: string; name: string } {
  return {
    type: /#define SHADER_TYPE (\w+)/.exec(src)?.[1] ?? '?',
    name: /#define SHADER_NAME (.*)/.exec(src)?.[1]?.trim() ?? '',
  };
}

let installed: ShaderLinkMeter | null = null;

export function installShaderLinkMeter(
  protos: Proto[] = [
    WebGL2RenderingContext.prototype as unknown as Proto,
    WebGLRenderingContext.prototype as unknown as Proto,
  ],
  now: () => number = () => performance.now(),
): ShaderLinkMeter {
  if (installed) return installed;
  const records: LinkRecord[] = [];
  const shaderMetaOf = new WeakMap<object, { type: string; name: string }>();
  const programMeta = new WeakMap<object, { type: string; name: string }>();
  const shaderProgram = new WeakMap<object, object>();
  const open = new WeakMap<object, LinkRecord>();
  const parallelOf = new WeakMap<object, boolean>();
  const canvases = new Map<string, boolean>();
  let version = 0;

  const wrap = (
    proto: Proto,
    fn: string,
    around: (gl: GL, args: unknown[], ms: number) => void,
  ) => {
    const orig = proto[fn] as ((...a: unknown[]) => unknown) | undefined;
    if (typeof orig !== 'function') return;
    proto[fn] = function (this: GL, ...args: unknown[]) {
      const t0 = now();
      const out = orig.apply(this, args);
      around(this, args, now() - t0);
      return out;
    };
  };
  const charge = (program: object | undefined, ms: number) => {
    const r = program && open.get(program);
    if (r) {
      r.ms += ms;
      version++;
    }
  };

  for (const proto of protos) {
    wrap(proto, 'shaderSource', (_gl, [shader, src]) => {
      if (shader && typeof src === 'string') shaderMetaOf.set(shader as object, shaderMeta(src));
    });
    wrap(proto, 'attachShader', (_gl, [program, shader]) => {
      if (!program || !shader) return;
      shaderProgram.set(shader as object, program as object);
      const m = shaderMetaOf.get(shader as object);
      if (m && m.type !== '?') programMeta.set(program as object, m);
    });
    wrap(proto, 'linkProgram', (gl, [program], ms) => {
      if (!program) return;
      const canvas = canvasLabel(gl.canvas);
      if (!parallelOf.has(gl))
        parallelOf.set(
          gl,
          (gl.getSupportedExtensions() ?? []).includes('KHR_parallel_shader_compile'),
        );
      canvases.set(canvas, parallelOf.get(gl)!);
      const m = programMeta.get(program as object) ?? { type: '?', name: '' };
      const r: LinkRecord = { t: now() - ms, canvas, type: m.type, name: m.name, ms };
      records.push(r);
      open.set(program as object, r);
      version++;
    });
    for (const fn of [
      'getProgramParameter',
      'getProgramInfoLog',
      'getActiveUniform',
      'getUniformLocation',
    ])
      wrap(proto, fn, (_gl, [program], ms) => charge(program as object, ms));
    for (const fn of ['getShaderParameter', 'getShaderInfoLog'])
      wrap(proto, fn, (_gl, [shader], ms) => charge(shaderProgram.get(shader as object), ms));
  }

  installed = {
    get records() {
      return records;
    },
    get version() {
      return version;
    },
    byCanvas() {
      const by = new Map<string, CanvasLinks>();
      for (const r of records) {
        const c = by.get(r.canvas) ?? {
          canvas: r.canvas,
          links: 0,
          blockedMs: 0,
          maxMs: 0,
          parallel: canvases.get(r.canvas) ?? false,
        };
        c.links++;
        c.blockedMs += r.ms;
        c.maxMs = Math.max(c.maxMs, r.ms);
        by.set(r.canvas, c);
      }
      return [...by.values()];
    },
    reset() {
      records.length = 0;
      version++;
    },
  };
  return installed;
}

/** For tests: forget the installed meter (the wrapped prototypes stay wrapped). */
export function _resetShaderLinkMeterForTest(): void {
  installed = null;
}
