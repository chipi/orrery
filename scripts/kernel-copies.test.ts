import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AU_TO_KM } from '../src/lib/physics/util/constants';

/**
 * The kernel's constants live in src/lib/physics/util/constants.ts. A plain .mjs script cannot
 * import TypeScript, so it keeps its own copy; this holds each copy to the kernel's value
 * (ADR-112 scripts/ audit, 0.9.16).
 */
const literal = (file: string, name: string): number => {
  const m = new RegExp(`const ${name}\\s*=\\s*([0-9_.eE+-]+)`).exec(readFileSync(file, 'utf8'));
  if (!m) throw new Error(`${name} not found in ${file}`);
  return Number(m[1].replace(/_/g, ''));
};

describe('constants copied into .mjs scripts match the kernel', () => {
  it('fetch-voyager2-flybys.mjs AU_KM is the kernel AU_TO_KM', () => {
    expect(literal('scripts/data/fetch-voyager2-flybys.mjs', 'AU_KM')).toBe(AU_TO_KM);
  });
});
