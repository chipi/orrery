import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The 2D map views: drawn on the page, so they stay GPU-backed.
const ON_PAGE = new Set(['fly-frame-runner.ts:c2', 'explore-scene-host.ts:c2']);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return name.endsWith('.ts') && !name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('texture canvases under src/lib/three', () => {
  it('create their 2D context with TEXTURE_2D, apart from the on-page 2D views', () => {
    const missing: string[] = [];
    for (const file of sources('src/lib/three')) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        const call = /(\w+)?\)?\.getContext\('2d'(.*)/.exec(line);
        if (!call) return;
        const name = file.split('/').pop();
        if (ON_PAGE.has(`${name}:${call[1]}`)) return;
        if (!call[2].startsWith(', TEXTURE_2D)')) missing.push(`${file}:${i + 1}`);
      });
    }
    expect(missing).toEqual([]);
  });
});
