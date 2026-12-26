import { ensureMoon } from '$lib/data/moon';

/**
 * The Lab's Moon on demand (RFC-046): a compute that met a date whose Moon decade is not loaded
 * hands its dates to `request`; the decades load, `version` moves, and the reader of `version`
 * computes again. Each date is asked for once.
 */
export function moonOnDemand(onError: (err: unknown) => void = () => {}) {
  let version = $state(0);
  const asked = new Set<number>();
  return {
    get version() {
      return version;
    },
    request(jds: Iterable<number>) {
      const fresh = [...jds].filter((j) => !asked.has(j));
      if (fresh.length === 0) return;
      fresh.forEach((j) => asked.add(j));
      Promise.all(fresh.map((j) => ensureMoon(j))).then(() => (version += 1), onError);
    },
  };
}
