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
  });
});
