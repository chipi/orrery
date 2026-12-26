import { afterEach, describe, expect, it } from 'vitest';
import { installAt } from './at';

const saved = {
  array: Array.prototype.at,
  string: String.prototype.at,
  typed: Object.getPrototypeOf(Int8Array.prototype).at,
};
afterEach(() => {
  Array.prototype.at = saved.array;
  String.prototype.at = saved.string;
  Object.getPrototypeOf(Int8Array.prototype).at = saved.typed;
});

// ORRERY-PROD-9Q: a browser older than Safari 15.4 / Chrome 92 runs the bundle but has no `.at`.
describe('installAt', () => {
  it('adds .at to arrays, strings and typed arrays when the browser lacks it', () => {
    // @ts-expect-error simulating an old browser
    delete Array.prototype.at;
    // @ts-expect-error simulating an old browser
    delete String.prototype.at;
    delete Object.getPrototypeOf(Int8Array.prototype).at;
    installAt();
    expect([1, 2, 3].at(-1)).toBe(3);
    expect([1, 2, 3].at(0)).toBe(1);
    expect([1, 2, 3].at(5)).toBeUndefined();
    expect([1, 2, 3].at(1.7)).toBe(2);
    expect('abc'.at(-1)).toBe('c');
    expect(new Float64Array([4, 5]).at(-2)).toBe(4);
    expect(Object.keys(Array.prototype)).not.toContain('at');
  });

  it('leaves a native .at alone', () => {
    installAt();
    expect(Array.prototype.at).toBe(saved.array);
  });
});
