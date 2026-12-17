import { createHash } from 'node:crypto';

/** A stored mission event's hash for the source baseline (ADR-107): any edit to it changes this. */
export function eventHash(e) {
  const keys = Object.keys(e).sort();
  return createHash('sha256').update(JSON.stringify(e, keys)).digest('hex').slice(0, 12);
}
