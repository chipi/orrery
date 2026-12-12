// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cruiseCovered, createHandoff } from './cruise-cover';

// The cruise drew every frame under the full-screen acts (25-37 draw calls a frame under STS-1's
// launch and Curiosity's descent, 2026-12-11), unseen.
describe('cruiseCovered', () => {
  afterEach(() => (document.body.innerHTML = ''));
  const mount = (html: string) => (document.body.innerHTML = html);

  it('is false with no act on screen', () => {
    expect(cruiseCovered(document, false)).toBe(false);
  });

  it('is true under each opaque act', () => {
    for (const id of ['launch', 'coast', 'deploy', 'return', 'winged', 'descent']) {
      mount(`<div data-testid="${id}-scene"></div>`);
      expect(cruiseCovered(document, false), id).toBe(true);
    }
  });

  it('is false while the descent has not painted (it is transparent then)', () => {
    mount('<div class="descent unpainted" data-testid="descent-scene"></div>');
    expect(cruiseCovered(document, false)).toBe(false);
  });

  it('is false during a handoff, so the frame under a leaving act is fresh', () => {
    mount('<div data-testid="launch-scene"></div>');
    expect(cruiseCovered(document, true)).toBe(false);
  });
});

describe('createHandoff', () => {
  // The page creates it at script top level, which also runs in the prerender, where there is no
  // requestAnimationFrame: the build failed on it.
  it('can be created where there is no requestAnimationFrame', () => {
    const g = globalThis as { requestAnimationFrame?: typeof requestAnimationFrame };
    const raf = g.requestAnimationFrame;
    delete g.requestAnimationFrame;
    try {
      expect(() => createHandoff()).not.toThrow();
    } finally {
      g.requestAnimationFrame = raf;
    }
  });

  it('runs the exit one frame later with the handoff on until then, once', () => {
    const frames: (() => void)[] = [];
    const h = createHandoff((cb) => frames.push(cb));
    let ran = 0;
    h.run(() => ran++);
    h.run(() => ran++);
    expect(h.active).toBe(true);
    expect(ran).toBe(0);
    expect(frames).toHaveLength(1);
    frames[0]();
    expect(ran).toBe(1);
    expect(h.active).toBe(false);
  });
});
