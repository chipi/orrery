/**
 * Computes a descent's ground detail texture off the main thread (descent-ground.ts
 * prepareGroundTexture). On the main thread the work ran in idle slices, and a phone's cruise left
 * so little idle time that Apollo 11's descent opened with it unfinished and did the rest in one
 * blocked frame (566 ms at 4x CPU throttle, 2026-12-14).
 *
 * Main → Worker: { body }. Worker → Main: { body, bytes } (the buffer is transferred).
 */
import { groundTextureSteps, type GroundBody } from '$lib/three/descent-ground-bytes';

self.addEventListener('message', (event: MessageEvent<{ body: GroundBody }>) => {
  const { body } = event.data;
  const it = groundTextureSteps(body);
  let r = it.next();
  while (!r.done) r = it.next();
  const bytes = r.value;
  (self as unknown as Worker).postMessage({ body, bytes }, [bytes.buffer]);
});
