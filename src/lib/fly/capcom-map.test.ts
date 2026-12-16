import { describe, it, expect } from 'vitest';
import { drawMarks, groupMarks, markRadius, markText } from './capcom-map';
import { drawLocalMap } from './capcom-local-map';

function fakeCtx() {
  const calls: string[] = [];
  const props: Record<string, unknown> = {};
  const ctx = new Proxy(props, {
    get(_t, name: string) {
      if (name === 'measureText') return (s: string) => ({ width: s.length * 7 });
      if (name in props) return props[name];
      return (...a: unknown[]) => calls.push(`${name}(${a.join(',')})`);
    },
    set(_t, name: string, v) {
      props[name] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('markText / markRadius', () => {
  it('writes consecutive runs with a dash and others with commas', () => {
    expect(markText([4])).toBe('4');
    expect(markText([4, 5, 6, 7])).toBe('4–7');
    expect(markText([1, 2, 9])).toBe('1–2,9');
  });
  it('grows the disc with the text', () => {
    expect(markRadius('4')).toBe(9);
    expect(markRadius('10–11')).toBeGreaterThan(markRadius('4'));
  });
});

describe('groupMarks', () => {
  it('folds marks whose discs overlap, keeping the most urgent state', () => {
    const g = groupMarks([
      { n: 2, state: 'past', x: 0, y: 0 },
      { n: 1, state: 'past', x: 4, y: 0 },
      { n: 3, state: 'next', x: 6, y: 0 },
      { n: 4, state: 'future', x: 200, y: 0 },
    ]);
    expect(g.map((x) => x.text)).toEqual(['1–3', '4']);
    expect(g[0].state).toBe('next');
  });
});

describe('drawMarks', () => {
  it('draws each group and leaves events after the film off the map', () => {
    const { ctx, calls } = fakeCtx();
    const out = drawMarks(ctx, [
      { n: 1, state: 'past', x: 10, y: 10 },
      { n: 2, state: 'after', x: 100, y: 10 },
    ]);
    expect(out).toBe('1');
    expect(calls.filter((c) => c.startsWith('fillText(')).length).toBe(1);
  });
});

describe('drawLocalMap', () => {
  const marks = [
    { n: 1, state: 'past' as const, metDays: 0 },
    { n: 2, state: 'next' as const, metDays: 0.01 },
  ];
  it('draws an Earth orbit without placing the events', () => {
    const { ctx, calls } = fakeCtx();
    const r = drawLocalMap(ctx, 300, 150, {
      kind: 'earth-orbit',
      metDays: 0.05,
      filmDays: 0.07,
      marks,
    });
    expect(r.marks2d).toBe('');
    expect(calls.some((c) => c.startsWith('arc('))).toBe(true);
  });
  it('places a suborbital flight’s events along its arc', () => {
    const r = drawLocalMap(fakeCtx().ctx, 300, 150, {
      kind: 'suborbital',
      metDays: 0.005,
      filmDays: 0.011,
      marks,
    });
    expect(r.marks2d).toMatch(/1/);
  });
  it('draws the transfer to L2 and to L1', () => {
    for (const kind of ['l2-transfer', 'l1-transfer'] as const) {
      const { ctx, calls } = fakeCtx();
      const r = drawLocalMap(ctx, 300, 150, { kind, metDays: 3, filmDays: 30, marks });
      expect(r.marks2d.length).toBeGreaterThan(0);
      expect(calls).toContain(
        `fillText(${kind === 'l2-transfer' ? 'L2' : 'L1'},${kind === 'l2-transfer' ? 240 : 60},108.5)`,
      );
    }
  });
  it('copes with a film of zero length', () => {
    expect(() =>
      drawLocalMap(fakeCtx().ctx, 300, 150, { kind: 'suborbital', metDays: 0, filmDays: 0, marks }),
    ).not.toThrow();
  });
});
