/**
 * `.at()` for browsers that run the bundle but predate it (Safari < 15.4, Chrome < 92): an
 * iPhone left on iOS 15.0-15.3 failed to hydrate on its first `.at()` (ORRERY-PROD-9Q). Vite's
 * build target lowers syntax, not built-in methods.
 */
function at<T>(this: ArrayLike<T>, index: number): T | undefined {
  const n = Math.trunc(index) || 0;
  const i = n < 0 ? this.length + n : n;
  return i < 0 || i >= this.length ? undefined : this[i];
}

export function installAt(): void {
  const typed = Object.getPrototypeOf(Int8Array.prototype) as object;
  for (const proto of [Array.prototype, String.prototype, typed]) {
    if (!('at' in proto)) {
      Object.defineProperty(proto, 'at', { value: at, writable: true, configurable: true });
    }
  }
}
