/**
 * A paused film is a still: the cruise draws it again only when it can have changed, not the same
 * picture every frame.
 *
 * Paused, a frame is drawn when the frame key changed (the camera moved, turned or zoomed, the
 * canvas resized, the day was scrubbed, the view switched), for `inputHoldMs` after any input (a
 * hover highlight, a layer toggle, a drag before the camera settles), and every `keepAliveMs`, so a
 * change the key does not see (a texture that finishes loading) still shows. The film grain of the
 * tiers with post-processing holds still with the frame.
 */
import type * as THREE from 'three';

export interface StillGate {
  /** Input happened at `now`: draw every frame for the hold that follows. */
  poke(now: number): void;
  /** Whether this frame draws. Playing, always; paused, as above. */
  draw(now: number, playing: boolean, key: ArrayLike<number>): boolean;
}

export function createStillGate({ keepAliveMs = 500, inputHoldMs = 1000 } = {}): StillGate {
  let last: number[] = [];
  let lastDraw = -Infinity;
  let inputUntil = -Infinity;
  const same = (k: ArrayLike<number>) => {
    if (k.length !== last.length) return false;
    for (let i = 0; i < k.length; i++) if (k[i] !== last[i]) return false;
    return true;
  };
  return {
    poke(now) {
      inputUntil = now + inputHoldMs;
    },
    draw(now, playing, key) {
      if (playing || !same(key) || now <= inputUntil || now - lastDraw >= keepAliveMs) {
        last = Array.from(key);
        lastDraw = now;
        return true;
      }
      return false;
    },
  };
}

/** The camera's pose and projection, then `extras`, written into `out` (reused across frames). */
export function frameKey(out: number[], cam: THREE.Camera, extras: readonly number[]): number[] {
  out.length = 0;
  out.push(cam.position.x, cam.position.y, cam.position.z);
  out.push(cam.quaternion.x, cam.quaternion.y, cam.quaternion.z, cam.quaternion.w);
  for (const e of cam.projectionMatrix.elements) out.push(e);
  for (const e of extras) out.push(e);
  return out;
}
