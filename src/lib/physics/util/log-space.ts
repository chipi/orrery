/**
 * `n` values from `a` to `b` (both > 0) evenly spaced in log, ends included. Curves drawn on a log
 * axis sample this way: an even linear step leaves the low decades with one or two points, which
 * read as straight segments and corners.
 */
export function logSpace(a: number, b: number, n: number): number[] {
  if (!(a > 0) || !(b > 0) || n < 2) return [a];
  const la = Math.log(a);
  const step = (Math.log(b) - la) / (n - 1);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? b : Math.exp(la + i * step)));
}
