/**
 * Which shots stand in a real camera, and which are modelled on a real photograph or film (operator
 * 2026-12-02: name the camera and where it was mounted, so a viewer can tell a camera we replicate
 * from our own framing). A shot with no caption is constructed. Every claim is sourced in
 * mission-direction.ts CURATED for the mission whose signature brings the shot in.
 */
import * as m from '$lib/paraglide/messages';
import type { DescentShotKind } from '$lib/orbital/descent-director';
import type { ReturnShot } from '$lib/three/fly-return-scene';

/** `camera`: the view of a camera the craft carried. `after`: framed after a real photo or film,
 *  the camera position ours. */
export type CaptionTag = 'camera' | 'after';

export interface ShotCaption {
  tag: CaptionTag;
  text: () => string;
}

export const DESCENT_CAPTIONS: Readonly<Record<DescentShotKind, ShotCaption | null>> = {
  wide: null,
  orbit: null,
  under: null,
  over: null,
  pushIn: null,
  pullOut: null,
  belly: null,
  flipOrbit: null,
  legs: null,
  close: null,
  ground: null,
  shadow: { tag: 'camera', text: m.fly_shot_blue_ghost_deck },
  crane: { tag: 'camera', text: m.fly_shot_m2020_downlook },
  leg: { tag: 'camera', text: m.fly_shot_im1_leg },
  still: { tag: 'after', text: m.fly_shot_as15_still },
  selfie: { tag: 'after', text: m.fly_shot_msl_mahli },
};

/** Only the lunar liftoff's TV and command-module shots; the rest of the return is constructed. */
export function returnCaption(shot: ReturnShot): ShotCaption | null {
  if (shot.startsWith('rover_tv_')) return { tag: 'camera', text: m.fly_shot_lrv_tv };
  if (shot === 'cm_view') return { tag: 'after', text: m.fly_shot_as17_cm };
  return null;
}

/** The ascent director's shot ids: only Apollo 11's countdown up the umbilical tower is after
 *  real film; the rest of the launch coverage is constructed. */
export function launchCaption(shot: string): ShotCaption | null {
  return shot === 'tower_up' ? { tag: 'after', text: m.fly_shot_as11_tower } : null;
}

export function captionTagLabel(tag: CaptionTag): string {
  return tag === 'camera' ? m.fly_shot_tag_camera() : m.fly_shot_tag_after();
}

/** The winged returns: Buran flew uncrewed with a TV camera in its cabin (buran.ru; its mount on
 *  the commander's seat is not confirmed), so its flight-deck view is that camera; the Shuttle's
 *  is the crew's eye and the X-37B's nose camera is unsourced, both ours. The runway views are
 *  after the Shuttle's and Buran's landing film; the X-37B's landings were not filmed for the
 *  public that way (science review 2026-12-02), so its runway views are ours. */
export function wingedCaption(
  vehicle: 'orbiter' | 'x37b' | 'buran',
  view: 'chase' | 'cockpit' | 'ground',
): ShotCaption | null {
  if (view === 'cockpit')
    return vehicle === 'buran' ? { tag: 'camera', text: m.fly_shot_buran_tv } : null;
  return view === 'ground' && vehicle !== 'x37b' ? { tag: 'after', text: m.fly_shot_runway } : null;
}

/** The booster return's long lens (booster-return-scene longLens): framed after the tracking
 *  footage of the landings at the landing zones; at sea no such footage is known (science review
 *  2026-12-02), so the drone-ship long lens, the chase, the deck view and the Falcon Heavy pair
 *  are ours. */
export const BOOSTER_LONG_LENS_CAPTION: ShotCaption = {
  tag: 'after',
  text: m.fly_shot_booster_long,
};
