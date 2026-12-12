import { describe, expect, it } from 'vitest';
import { glyphIconBody, loadGlyphIconBody } from './glyph-icon-body';

describe('glyph-icon-body', () => {
  it('loads the drawings once and then hands them out synchronously', async () => {
    expect(glyphIconBody()).toBeNull();
    const first = loadGlyphIconBody();
    expect(loadGlyphIconBody()).toBe(first);
    const body = await first;
    expect(typeof body).toBe('function');
    expect(glyphIconBody()).toBe(body);
    // The import compiles every route and scale glyph cold: under 0.2 s alone, past 5 s in the
    // full parallel coverage run (2026-12-08), like deep-sky-entity's build test.
  }, 30_000);
});
