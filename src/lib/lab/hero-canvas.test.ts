// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// createAnimateLoop only binds its document.hidden pause when `browser` is true.
vi.mock('$app/environment', () => ({ browser: true, dev: true }));

type RoCb = () => void;
type IoCb = (entries: { isIntersecting: boolean }[]) => void;

let roCb: RoCb | null = null;
let ioCb: IoCb | null = null;
let ioObserved = 0;
let roDisconnects = 0;
let rafQueue: Map<number, FrameRequestCallback>;
let rafId: number;
let rafCalls: number;
let setTransform: ReturnType<typeof vi.fn>;
let reduced = false;
let hidden = false;

class FakeRO {
  constructor(cb: RoCb) {
    roCb = cb;
  }
  observe(): void {}
  disconnect(): void {
    roDisconnects += 1;
  }
}
class FakeIO {
  constructor(cb: IoCb) {
    ioCb = cb;
  }
  observe(): void {
    ioObserved += 1;
  }
  disconnect(): void {}
}

function fakeCtx(): CanvasRenderingContext2D {
  const noop = vi.fn();
  return new Proxy(
    { setTransform, direction: 'inherit', textBaseline: 'alphabetic' },
    {
      get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop),
      set: (t, k, v) => {
        (t as Record<string | symbol, unknown>)[k] = v;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  Object.defineProperty(c, 'clientWidth', { value: w, configurable: true });
  Object.defineProperty(c, 'clientHeight', { value: h, configurable: true });
  const ctx = fakeCtx();
  c.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
  return c;
}

/** Run every queued rAF callback once, `ms` later than the last frame. */
let clock = 0;
function frame(ms = 16): void {
  clock += ms;
  const cbs = [...rafQueue.values()];
  rafQueue.clear();
  for (const cb of cbs) cb(clock);
}

async function load() {
  vi.resetModules();
  return import('./hero-canvas');
}

beforeEach(() => {
  roCb = null;
  ioCb = null;
  ioObserved = 0;
  roDisconnects = 0;
  rafQueue = new Map();
  rafId = 0;
  rafCalls = 0;
  clock = 0;
  reduced = false;
  hidden = false;
  setTransform = vi.fn();
  vi.stubGlobal('ResizeObserver', FakeRO);
  vi.stubGlobal('IntersectionObserver', FakeIO);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    rafCalls += 1;
    rafId += 1;
    rafQueue.set(rafId, cb);
    return rafId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    rafQueue.delete(id);
  });
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce') ? reduced : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mountScene', () => {
  it('sizes the backing store to the CSS box and redraws on a ResizeObserver callback', async () => {
    const { mountScene } = await load();
    vi.stubGlobal('devicePixelRatio', 1.5);
    Object.defineProperty(window, 'devicePixelRatio', { value: 1.5, configurable: true });
    const canvas = makeCanvas(300, 200);
    const draw = vi.fn();
    const sizes: number[][] = [];
    const scene = mountScene(canvas, {
      draw,
      drawIn: false,
      onSize: (s) => sizes.push([s.w, s.h]),
    })!;
    expect([canvas.width, canvas.height]).toEqual([450, 300]);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0][1]).toMatchObject({ w: 300, h: 200, dpr: 1.5 });
    ioCb!([{ isIntersecting: true }]); // on screen: later resizes repaint at once

    Object.defineProperty(canvas, 'clientWidth', { value: 360, configurable: true });
    Object.defineProperty(canvas, 'clientHeight', { value: 240, configurable: true });
    roCb!();
    expect([canvas.width, canvas.height]).toEqual([540, 360]);
    expect(sizes).toEqual([
      [300, 200],
      [360, 240],
    ]);
    expect(draw).toHaveBeenCalledTimes(2);

    roCb!(); // same box: no work
    expect(draw).toHaveBeenCalledTimes(2);
    scene.destroy();
    expect(roDisconnects).toBe(1);
  });

  it('caps the device pixel ratio at 2', async () => {
    const { mountScene } = await load();
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    const canvas = makeCanvas(100, 50);
    const draw = vi.fn();
    mountScene(canvas, { draw, drawIn: false })!.destroy();
    expect([canvas.width, canvas.height]).toEqual([200, 100]);
    expect(setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(draw.mock.calls[0][1].dpr).toBe(2);
  });

  it('draws charts left-to-right whatever the page direction', async () => {
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    let seen = '';
    mountScene(canvas, {
      draw: (ctx) => {
        seen = ctx.direction;
      },
      drawIn: false,
    })!.destroy();
    expect(seen).toBe('ltr');
  });

  it('gates the rAF pump on IntersectionObserver visibility', async () => {
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    const draw = vi.fn();
    const scene = mountScene(canvas, { draw, drawIn: true, duration: 0.5 })!;
    expect(ioObserved).toBe(1);
    // Mounted but never reported on screen: the draw-in has not been scheduled.
    // (IntersectionObserver is present, so `visible` starts false.)
    expect(rafCalls).toBe(0);

    ioCb!([{ isIntersecting: true }]);
    expect(rafCalls).toBe(1);
    frame(); // first frame primes the clock
    const before = draw.mock.calls.length;
    frame();
    expect(draw.mock.calls.length).toBeGreaterThan(before);

    ioCb!([{ isIntersecting: false }]);
    const calls = rafCalls;
    frame();
    frame();
    expect(rafCalls).toBe(calls);
    expect(rafQueue.size).toBe(0);
    scene.destroy();
  });

  it('skips redraws while off screen and repaints once when it scrolls back in', async () => {
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    const draw = vi.fn();
    const scene = mountScene(canvas, { draw, drawIn: false })!;
    expect(draw).toHaveBeenCalledTimes(1); // the first paint never waits for the observer

    ioCb!([{ isIntersecting: false }]);
    scene.redraw();
    scene.redraw();
    expect(draw).toHaveBeenCalledTimes(1);
    ioCb!([{ isIntersecting: true }]);
    expect(draw).toHaveBeenCalledTimes(2);
    ioCb!([{ isIntersecting: false }]);
    ioCb!([{ isIntersecting: true }]); // nothing changed while away: no repaint
    expect(draw).toHaveBeenCalledTimes(2);
    scene.destroy();
  });

  it('under reduced motion draws the final frame at once and never starts a loop', async () => {
    reduced = true;
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    const progress: number[] = [];
    const scene = mountScene(canvas, { draw: (_c, _s, p) => progress.push(p), drawIn: true })!;
    ioCb!([{ isIntersecting: true }]);
    expect(progress).toEqual([1]);

    const step = vi.fn(() => true);
    scene.animate(step);
    ioCb!([{ isIntersecting: true }]);
    frame();
    frame();
    expect(step).not.toHaveBeenCalled();
    expect(rafCalls).toBe(0);
    scene.destroy();
  });

  it('runs the draw-in to progress 1 then stops asking for frames', async () => {
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    const progress: number[] = [];
    const scene = mountScene(canvas, {
      draw: (_c, _s, p) => progress.push(p),
      drawIn: true,
      duration: 0.1,
    })!;
    expect(progress[0]).toBe(0);
    ioCb!([{ isIntersecting: true }]);
    for (let i = 0; i < 12; i += 1) frame(30);
    expect(progress.at(-1)).toBe(1);
    expect(rafQueue.size).toBe(0);
    scene.destroy();
  });

  it('pauses the pump while the tab is hidden and resumes when it returns', async () => {
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    const scene = mountScene(canvas, { draw: vi.fn(), drawIn: false })!;
    const step = vi.fn(() => true);
    ioCb!([{ isIntersecting: true }]);
    scene.animate(step);
    frame();
    frame();
    expect(step).toHaveBeenCalled();

    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    const n = step.mock.calls.length;
    frame();
    frame();
    expect(step.mock.calls.length).toBe(n);
    expect(rafQueue.size).toBe(0);

    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    frame();
    frame();
    expect(step.mock.calls.length).toBeGreaterThan(n);
    scene.destroy();
  });

  it('destroy stops the pump and drops the observers', async () => {
    const { mountScene } = await load();
    const canvas = makeCanvas(100, 50);
    const scene = mountScene(canvas, { draw: vi.fn(), drawIn: false })!;
    ioCb!([{ isIntersecting: true }]);
    scene.animate(() => true);
    frame();
    scene.destroy();
    expect(rafQueue.size).toBe(0);
    expect(roDisconnects).toBe(1);
  });

  it('returns null when the canvas has no 2d context', async () => {
    const { mountScene } = await load();
    const canvas = document.createElement('canvas');
    canvas.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
    expect(mountScene(canvas, { draw: vi.fn(), drawIn: false })).toBeNull();
  });
});
