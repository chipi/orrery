import type { Component } from 'svelte';

// The nav's row icons draw every route and scale glyph (about 5 KB brotli). Loaded with the page
// they sat in the shell every route pays for; loaded here on demand and kept once loaded, an icon
// mounted after the first load renders at once. The nav starts the load when the page is idle,
// before a menu is opened.
type Body = Component<{ glyph: string; idSuffix: string }>;
let body: Body | null = null;
let pending: Promise<Body> | null = null;

export const glyphIconBody = (): Body | null => body;

export function loadGlyphIconBody(): Promise<Body> {
  pending ??= import('./ScaleGlyphIconBody.svelte').then((m) => (body = m.default));
  return pending;
}
