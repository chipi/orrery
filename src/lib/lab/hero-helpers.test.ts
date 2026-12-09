import { describe, expect, it, vi } from 'vitest';
import { fitLabel, heroGlow } from './hero-canvas';
import { fidelityLabel, figureRoles, rgbOf } from './figure-style';

/** A 2D context that records what is drawn; text measures 7 px per character. */
function stubCtx() {
  const stops: [number, string][] = [];
  const gradient = { addColorStop: (o: number, c: string) => stops.push([o, c]) };
  const ctx = {
    stops,
    fillStyle: '' as unknown,
    font: '',
    textAlign: '',
    textBaseline: '',
    globalCompositeOperation: 'source-over',
    texts: [] as [string, number, number][],
    createRadialGradient: vi.fn(() => gradient),
    fillRect: vi.fn(),
    fillText: vi.fn((t: string, x: number, y: number) => ctx.texts.push([t, x, y])),
    measureText: (t: string) => ({ width: t.length * 7 }),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
  };
  return ctx;
}
type Stub = ReturnType<typeof stubCtx>;
const as2d = (c: Stub) => c as unknown as CanvasRenderingContext2D;

describe('hero-canvas drawing helpers', () => {
  it('a glow is additive, fades to clear, and restores the context', () => {
    const c = stubCtx();
    heroGlow(as2d(c), 10, 20, 30, '255,200,0', 0.8);
    expect(c.globalCompositeOperation).toBe('lighter');
    expect(c.stops).toEqual([
      [0, 'rgba(255,200,0,0.8)'],
      [0.5, `rgba(255,200,0,${0.8 * 0.28})`],
      [1, 'rgba(255,200,0,0)'],
    ]);
    expect(c.save).toHaveBeenCalledOnce();
    expect(c.restore).toHaveBeenCalledOnce();
  });

  it('fitLabel keeps a label that fits and ellipsizes one that does not', () => {
    const c = stubCtx();
    expect(fitLabel(as2d(c), 'Moon', 100)).toBe('Moon');
    const cut = fitLabel(as2d(c), 'Lunar orbit insertion', 70);
    expect(cut.endsWith('…')).toBe(true);
    expect(c.measureText(cut).width).toBeLessThanOrEqual(70);
    expect(fitLabel(as2d(c), 'Saturn', 3)).toBe('…');
  });
});

describe('figure-style roles and labels', () => {
  it('rgbOf turns a hex colour into r,g,b and falls back for anything else', () => {
    expect(rgbOf('#ff8000')).toBe('255,128,0');
    expect(rgbOf(' 0a141e ')).toBe('10,20,30');
    expect(rgbOf('rgb(1,2,3)')).toBe('136,159,231');
  });

  it('fidelityLabel names each fidelity', () => {
    expect(fidelityLabel('computed')).toBe('computed');
    expect(fidelityLabel('geometric')).toBe('geometric');
    expect(fidelityLabel('replayed-published')).toBe('replayed');
  });

  it('without a document the roles are the fallback palette', () => {
    const r = figureRoles();
    for (const k of ['ink', 'input', 'warm', 'danger', 'cool', 'ok', 'text', 'ground'] as const)
      expect(typeof r[k]).toBe('string');
  });
});
