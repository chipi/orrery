/**
 * Whether a full-screen act hides the cruise canvas, so the cruise can skip drawing a frame nobody
 * sees. Read from the DOM each frame, not from the page's act flags: an act loaded through
 * `{#await import()}` is not on screen until its module resolves, and the descent stays
 * transparent (`.unpainted`) until its first frame, so in both gaps the cruise is what shows.
 *
 * Every act is `position: fixed; inset: 0` on an opaque background at z-index 200.
 */
const ACT_COVERS = [
  '[data-testid="launch-scene"]',
  '[data-testid="coast-scene"]',
  '[data-testid="deploy-scene"]',
  '[data-testid="return-scene"]',
  '[data-testid="winged-scene"]',
  '[data-testid="descent-scene"]:not(.unpainted)',
].join(',');

export function cruiseCovered(doc: Document, handoff: boolean): boolean {
  return !handoff && doc.querySelector(ACT_COVERS) != null;
}

/**
 * An act that ends inside its own frame unmounts before that frame is painted, after the cruise's
 * loop (which runs first every frame) has already decided to skip drawing: the paint would show
 * the cruise's last frame from before the act. `run(exit)` turns the handoff on so the cruise draws
 * the next frame, then runs the exit after it. Calls while one is pending are dropped: the act
 * keeps ticking until it unmounts.
 */
export function createHandoff(
  nextFrame: (cb: () => void) => unknown = (cb) => requestAnimationFrame(cb),
) {
  let active = false;
  return {
    get active() {
      return active;
    },
    run(exit: () => void) {
      if (active) return;
      active = true;
      nextFrame(() => {
        active = false;
        exit();
      });
    },
  };
}
