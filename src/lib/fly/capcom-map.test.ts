import { describe, it, expect } from 'vitest';
import { drawMarks, groupMarks, markHalfWidth, markText } from './capcom-map';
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

describe('markText / markHalfWidth', () => {
  it('writes consecutive runs with a dash and others with commas', () => {
    expect(markText([4])).toBe('4');
    expect(markText([4, 5, 6, 7])).toBe('4–7');
    expect(markText([1, 2, 9])).toBe('1–2,9');
  });
  it('a disc for one digit, a pill of the same height for longer text', () => {
    expect(markHalfWidth('4')).toBe(9);
    expect(markHalfWidth('10')).toBeLessThan(12);
    expect(markHalfWidth('10–11')).toBeGreaterThan(9);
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
  it('merges again when a group widens over a mark it passed (Ulysses "1,4" over 3)', () => {
    // 1 and 3 are apart; 4 joins 1 and the pill "1,4" reaches 3.
    const g = groupMarks([
      { n: 1, state: 'past', x: 0, y: 0 },
      { n: 3, state: 'past', x: 20, y: 0 },
      { n: 4, state: 'past', x: 2, y: 0 },
    ]);
    expect(g.map((x) => x.text)).toEqual(['1,3–4']);
  });
  it('marks above and below one another stay apart when the pills clear', () => {
    const g = groupMarks([
      { n: 1, state: 'past', x: 0, y: 0 },
      { n: 2, state: 'past', x: 0, y: 19 },
    ]);
    expect(g).toHaveLength(2);
  });
  it('keeps a mark inside the bounds (Cassini, Dawn at the top edge)', () => {
    const [g] = groupMarks([{ n: 12, state: 'past', x: 5, y: -3 }], { w: 300, h: 150 });
    expect(g.x - markHalfWidth('12')).toBeGreaterThanOrEqual(0);
    expect(g.y - 9).toBeGreaterThanOrEqual(0);
    const [w] = groupMarks([{ n: 1, state: 'past', x: 299, y: 149 }], { w: 300, h: 150 });
    expect(w.x + 9).toBeLessThanOrEqual(300);
    expect(w.y + 9).toBeLessThanOrEqual(150);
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
