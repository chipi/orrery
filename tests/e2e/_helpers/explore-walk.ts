import { expect, type Page } from '@playwright/test';

/**
 * `/explore?context=<level>` walks the ladder one level at a time, and every level of the walk
 * has a scene, a camera at rest and the index toggle, so none of them says the walk is over; a
 * read taken then is the level below's (docker-e2e: the Milky Way's camera read as the Local
 * Group's, Local Group labels read before their first frame). The page drops `context` from the
 * URL when the walk resolves (`explore-scene-host.ts`), unless a `pick` keeps the pair.
 */
/**
 * The /explore camera at rest: no select fly and no crossing dolly. A crossing starts its dolly in
 * the same call that switches the level, so once the level (or the walk) is reached a dolly still
 * to run is already reported.
 */
export async function cameraAtRest(page: Page, timeout = 15_000): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = window.__exploreCameraState?.();
          return s ? !s.flying && !s.dolly : false;
        }),
      { timeout, message: 'the /explore camera came to rest' },
    )
    .toBe(true);
}

export async function contextWalkDone(page: Page, timeout = 90_000): Promise<void> {
  await expect
    .poll(() => new URL(page.url()).searchParams.has('context'), {
      timeout,
      message: 'the ?context= walk resolved',
    })
    .toBe(false);
}
