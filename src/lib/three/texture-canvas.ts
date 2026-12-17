/**
 * The 2D-context settings for a canvas that is only a texture source. Such a canvas stays in CPU
 * memory: three.js uploads it from there, and no GPU-backed canvas has to be set up and have its
 * pixels written in the GPU process first. On the phone profile (prod build, SwiftShader, CPU 4x,
 * 2026-12-14) that work made the Apollo 11 descent's first frame 450-483 ms against 167-250 ms,
 * and STS-1's launch 1,083-1,100 ms against 700-983 ms; the warm-up's first GL call waited on it.
 */
export const TEXTURE_2D: CanvasRenderingContext2DSettings = { willReadFrequently: true };
