import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { generateVariants } from './crop-variants.ts';

let dir = '';
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

// A wide red frame: a crop to 1:1 stays all red; padding adds black bars above and below.
async function wideRed(): Promise<Buffer> {
  return sharp({ create: { width: 600, height: 200, channels: 3, background: '#ff0000' } })
    .png()
    .toBuffer();
}

async function topLeft(file: string) {
  const { data } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  return { r: data[0], g: data[1], b: data[2] };
}

describe('generateVariants square variant', () => {
  it('pads instead of cropping a slot whose licence forbids cropping (JAXA site policy)', async () => {
    dir = mkdtempSync(join(tmpdir(), 'crop-variants-'));
    const outputBase = join(dir, 'static/images/missions/mmx/02');
    const [r] = await generateVariants({
      sourcePath: 'x.png',
      sourceBytes: await wideRed(),
      focalPoint: { x: 0.5, y: 0.5 },
      outputBase,
      forceRefresh: true,
    });
    expect(r.width).toBe(r.height);
    const px = await topLeft(r.outputPath);
    expect(px.r).toBeLessThan(40);
  });

  it('still crops an ordinary slot', async () => {
    dir = mkdtempSync(join(tmpdir(), 'crop-variants-'));
    const outputBase = join(dir, 'static/images/missions/other/02');
    const [r] = await generateVariants({
      sourcePath: 'x.png',
      sourceBytes: await wideRed(),
      focalPoint: { x: 0.5, y: 0.5 },
      outputBase,
      forceRefresh: true,
    });
    const px = await topLeft(r.outputPath);
    expect(px.r).toBeGreaterThan(200);
  });
});
