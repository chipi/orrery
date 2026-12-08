// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { figureRoles } from './figure-style';

describe('figureRoles in the browser', () => {
  it('reads the theme custom properties once and keeps the fallback where one is unset', () => {
    document.documentElement.style.setProperty('--color-gold', '#c09030');
    document.documentElement.style.setProperty('--color-earth', '#3070c0');
    const r = figureRoles();
    expect(r.warm).toBe('#c09030');
    expect(r.cool).toBe('#3070c0');
    expect(r.ok).toMatch(/\S/);
    // cached: a later change to the document does not re-read
    document.documentElement.style.setProperty('--color-gold', '#000000');
    expect(figureRoles()).toBe(r);
  });
});
