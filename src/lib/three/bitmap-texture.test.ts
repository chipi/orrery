// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { loadBitmapTexture } from './bitmap-texture';

// The launch's maps decoded on the main thread inside their upload: 72, 49 and 106 ms of
// texSubImage2D for its three 2k maps on a 4x-throttled phone profile (2026-12-11).
describe('loadBitmapTexture', () => {
  afterEach(() => vi.unstubAllGlobals());

  const stubBitmaps = () => {
    const bitmap = { width: 4, height: 2, close: vi.fn() };
    const opts: ImageBitmapOptions[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ blob: async () => ({}) })),
    );
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (_b: Blob, o: ImageBitmapOptions) => (opts.push(o), bitmap)),
    );
    return { bitmap, opts };
  };

  it('returns a texture at once and fills it with a bitmap decoded off the main thread', async () => {
    const { bitmap, opts } = stubBitmaps();
    const loaded = new Promise<THREE.Texture>((resolve) => {
      const tex = loadBitmapTexture('/x.jpg', resolve);
      expect(tex).toBeInstanceOf(THREE.Texture);
      expect(tex.version).toBe(0);
    });
    const tex = await loaded;
    expect(tex.image).toBe(bitmap);
    expect(tex.version).toBeGreaterThan(0);
    expect(opts[0]).toMatchObject({ imageOrientation: 'flipY' });
  });

  it('keeps the orientation a TextureLoader texture has (flipped by the decode, not on upload)', async () => {
    stubBitmaps();
    const tex = await new Promise<THREE.Texture>((r) => loadBitmapTexture('/x.jpg', r));
    expect(tex.flipY).toBe(false);
  });

  it('falls back to an <img> when the bitmap cannot be made', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ blob: async () => ({}) })),
    );
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('unsupported option');
      }),
    );
    const img = { width: 4, height: 2 };
    const spy = vi.spyOn(THREE.ImageLoader.prototype, 'load').mockImplementation((_u, onLoad) => {
      onLoad?.(img as unknown as HTMLImageElement);
      return img as unknown as HTMLImageElement;
    });
    const tex = await new Promise<THREE.Texture>((r) => loadBitmapTexture('/fallback.jpg', r));
    expect(tex.image).toBe(img);
    expect(tex.flipY).toBe(true);
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
    spy.mockRestore();
  });

  it('loads an <img> where createImageBitmap is missing', () => {
    vi.stubGlobal('createImageBitmap', undefined);
    const spy = vi.spyOn(THREE.ImageLoader.prototype, 'load').mockImplementation(() => {
      return {} as HTMLImageElement;
    });
    loadBitmapTexture('/x.jpg');
    expect(spy).toHaveBeenCalledWith('/x.jpg', expect.any(Function));
    spy.mockRestore();
  });
});
