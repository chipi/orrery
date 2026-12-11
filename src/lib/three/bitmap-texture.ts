/**
 * A colour map decoded off the main thread: `TextureLoader` hands three an `<img>`, which the
 * browser decodes and flips inside the upload, on the main thread (72, 49 and 106 ms for the
 * launch's three 2k maps on a 4x-throttled phone profile, 2026-12-11). `createImageBitmap` decodes
 * and flips in the background; the upload is then a copy. Returns the texture at once, as
 * `TextureLoader.load` does, and fills it when the image is ready. Where `createImageBitmap` is
 * missing or refuses (its options, the decode), the map loads as an `<img>`, the old way.
 */
import * as THREE from 'three';

export function loadBitmapTexture(
  url: string,
  onLoad?: (tex: THREE.Texture) => void,
): THREE.Texture {
  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  const fill = (image: TexImageSource, flipY: boolean) => {
    tex.image = image;
    // A bitmap comes flipped by its decode (`imageOrientation`); an <img> is flipped on upload.
    tex.flipY = flipY;
    tex.needsUpdate = true;
    onLoad?.(tex);
  };
  const asImage = () => new THREE.ImageLoader().load(url, (img) => fill(img, true));
  if (typeof createImageBitmap === 'undefined') {
    asImage();
    return tex;
  }
  new THREE.ImageBitmapLoader()
    .setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' })
    .load(url, (bitmap) => fill(bitmap, false), undefined, asImage);
  return tex;
}
