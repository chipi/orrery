import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { pickWarmMode, shadersLazy, warmShaders } from './shader-warmup';

/** A renderer stand-in: `compile` makes one program per new material, linked on getUniforms. */
function stubRenderer(opts: { parallel?: boolean; readyAfterPolls?: number } = {}) {
  const programs: object[] = [];
  const props = new Map<THREE.Material, { currentProgram?: unknown }>();
  const log: string[] = [];
  let target: THREE.WebGLRenderTarget | null = null;
  const renderer = {
    info: { programs },
    extensions: {
      get: (n: string) => (n === 'KHR_parallel_shader_compile' && opts.parallel ? {} : null),
    },
    properties: { get: (m: THREE.Material) => props.get(m) ?? {} },
    getRenderTarget: () => target,
    setRenderTarget: (t: THREE.WebGLRenderTarget | null) => {
      target = t;
    },
    compile: (o: THREE.Object3D) => {
      const set = new Set<THREE.Material>();
      o.traverse((x) => {
        const m = (x as THREE.Mesh).material as THREE.Material | undefined;
        if (!m) return;
        set.add(m);
        if (props.has(m)) return;
        let polls = 0;
        const p = {
          getUniforms: () => log.push(`link ${m.name}`),
          isReady: () => (log.push(`ready? ${m.name}`), ++polls > (opts.readyAfterPolls ?? 0)),
        };
        programs.push(p);
        props.set(m, { currentProgram: p });
        log.push(`compile ${m.name} into ${target ? 'rt' : 'canvas'}`);
      });
      return set;
    },
  };
  return {
    renderer: renderer as unknown as THREE.WebGLRenderer,
    log,
    programs,
    getTarget: () => target,
  };
}

const mat = (name: string) => Object.assign(new THREE.MeshBasicMaterial(), { name });

function scene() {
  const s = new THREE.Scene();
  const a = new THREE.Mesh(new THREE.BoxGeometry(), mat('a'));
  const b = new THREE.Mesh(new THREE.BoxGeometry(), mat('b'));
  b.visible = false;
  const hiddenGroup = new THREE.Group();
  hiddenGroup.visible = false;
  const c = new THREE.Mesh(new THREE.BoxGeometry(), mat('c'));
  hiddenGroup.add(c);
  const shared = new THREE.Mesh(new THREE.BoxGeometry(), a.material);
  s.add(a, b, hiddenGroup, shared);
  return { s, a, b, c, hiddenGroup };
}

const cam = new THREE.PerspectiveCamera();
const slot = () => Promise.resolve();

describe('pickWarmMode / shadersLazy', () => {
  it('is off when disabled, else parallel or sliced by the extension', () => {
    expect(pickWarmMode(stubRenderer().renderer, false)).toBe('off');
    expect(pickWarmMode(stubRenderer({ parallel: true }).renderer, true)).toBe('parallel');
    expect(pickWarmMode(stubRenderer().renderer, true)).toBe('sliced');
  });
  it('reads ?shaders=lazy', () => {
    expect(shadersLazy(new URL('https://x/fly?shaders=lazy'))).toBe(true);
    expect(shadersLazy(new URL('https://x/fly'))).toBe(false);
  });
});

describe('warmShaders', () => {
  it('sliced: compiles every material, hidden ones too, into the target, and forces each link', async () => {
    const { renderer, log, getTarget } = stubRenderer();
    const { s } = scene();
    const rt = new THREE.WebGLRenderTarget(4, 4);
    let slots = 0;
    const r = await warmShaders(renderer, s, cam, {
      target: rt,
      mode: 'sliced',
      nextSlot: () => (slots++, Promise.resolve()),
    });
    expect(log).toEqual([
      'compile a into rt',
      'link a',
      'compile b into rt',
      'link b',
      'compile c into rt',
      'link c',
    ]);
    // one slot per new program; the mesh sharing a's material costs none
    expect(slots).toBe(3);
    expect(r).toMatchObject({
      mode: 'sliced',
      programsBefore: 0,
      programsAfter: 3,
      timedOut: false,
    });
    expect(getTarget()).toBeNull();
  });

  it('parallel: does not force links, polls until ready', async () => {
    const { renderer, log } = stubRenderer({ parallel: true, readyAfterPolls: 2 });
    const r = await warmShaders(renderer, scene().s, cam, {
      target: null,
      mode: 'parallel',
      nextSlot: slot,
    });
    expect(log.filter((l) => l.startsWith('link'))).toEqual([]);
    expect(r.timedOut).toBe(false);
    expect(r.programsAfter).toBe(3);
  });

  it('parallel: asks each new program once in its own slot, before the next compile', async () => {
    const { renderer, log } = stubRenderer({ parallel: true, readyAfterPolls: 1 });
    const order: string[] = [];
    await warmShaders(renderer, scene().s, cam, {
      target: null,
      mode: 'parallel',
      nextSlot: () => (order.push(...log.splice(0)), order.push('slot'), Promise.resolve()),
    });
    expect(order.slice(0, 9)).toEqual([
      'compile a into canvas',
      'ready? a',
      'slot',
      'compile b into canvas',
      'ready? b',
      'slot',
      'compile c into canvas',
      'ready? c',
      'slot',
    ]);
  });

  it('draws one hidden frame with everything shown, then restores visibility', async () => {
    const { renderer } = stubRenderer();
    const { s, b, hiddenGroup } = scene();
    const seen: boolean[] = [];
    await warmShaders(renderer, s, cam, {
      target: null,
      mode: 'sliced',
      nextSlot: slot,
      drawHidden: () => seen.push(b.visible, hiddenGroup.visible),
    });
    expect(seen).toEqual([true, true]);
    expect(b.visible).toBe(false);
    expect(hiddenGroup.visible).toBe(false);
  });

  it('restores visibility and the target when the hidden draw throws', async () => {
    const { renderer, getTarget } = stubRenderer();
    const { s, b } = scene();
    const prev = new THREE.WebGLRenderTarget(2, 2);
    renderer.setRenderTarget(prev);
    await expect(
      warmShaders(renderer, s, cam, {
        target: null,
        mode: 'sliced',
        nextSlot: slot,
        drawHidden: () => {
          throw new Error('boom');
        },
      }),
    ).rejects.toThrow('boom');
    expect(b.visible).toBe(false);
    expect(getTarget()).toBe(prev);
  });

  it('past the cap links the rest at once, reports it, and still draws hidden', async () => {
    const { renderer } = stubRenderer();
    let t = 0;
    let slots = 0;
    let drew = false;
    const r = await warmShaders(renderer, scene().s, cam, {
      target: null,
      mode: 'sliced',
      capMs: 15,
      now: () => t,
      nextSlot: () => ((t += 10), slots++, Promise.resolve()),
      drawHidden: () => (drew = true),
    });
    expect(r.timedOut).toBe(true);
    expect(slots).toBe(2);
    expect(r.programsAfter).toBe(3);
    expect(drew).toBe(true);
  });

  it('off: touches nothing', async () => {
    const { renderer, log } = stubRenderer();
    const r = await warmShaders(renderer, scene().s, cam, { target: null, mode: 'off' });
    expect(log).toEqual([]);
    expect(r).toMatchObject({ mode: 'off', programsAfter: 0, timedOut: false });
  });
});
