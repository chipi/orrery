import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import {
  BOOSTER_LONG_LENS_CAPTION,
  DESCENT_CAPTIONS,
  captionTagLabel,
  launchCaption,
  returnCaption,
  wingedCaption,
} from './shot-captions';
import { RETURN_SHOTS } from '$lib/three/fly-return-scene';

const LOCALES = readdirSync('messages').filter((f) => f.endsWith('.json'));
const KEYS = [
  'fly_shot_tag_camera',
  'fly_shot_tag_after',
  'fly_shot_blue_ghost_deck',
  'fly_shot_m2020_downlook',
  'fly_shot_im1_leg',
  'fly_shot_msl_mahli',
  'fly_shot_as15_still',
  'fly_shot_lrv_tv',
  'fly_shot_as17_cm',
  'fly_shot_as11_tower',
  'fly_shot_buran_tv',
  'fly_shot_runway',
  'fly_shot_booster_long',
];

describe('shot captions', () => {
  it('captions only the descent shots that stand in a real camera or a real photograph', () => {
    const captioned = Object.entries(DESCENT_CAPTIONS)
      .filter(([, c]) => c)
      .map(([k, c]) => `${k}:${c!.tag}`)
      .sort();
    expect(captioned).toEqual([
      'crane:camera',
      'leg:camera',
      'selfie:after',
      'shadow:camera',
      'still:after',
    ]);
    for (const c of Object.values(DESCENT_CAPTIONS))
      if (c) expect(`${captionTagLabel(c.tag)} ${c.text()}`.length).toBeGreaterThan(10);
  });

  it('captions the rover TV camera and the command-module frame on the lunar return, nothing else', () => {
    const captioned = RETURN_SHOTS.filter((s) => returnCaption(s)).map(
      (s) => `${s}:${returnCaption(s)!.tag}`,
    );
    expect(captioned).toEqual([
      'cm_view:after',
      'rover_tv_fixed:camera',
      'rover_tv_lost:camera',
      'rover_tv_track:camera',
    ]);
  });

  it("the winged returns: Buran's seat camera, the runway views after the footage, nothing else", () => {
    const captioned: string[] = [];
    for (const v of ['orbiter', 'x37b', 'buran'] as const)
      for (const w of ['chase', 'cockpit', 'ground'] as const) {
        const c = wingedCaption(v, w);
        if (c) captioned.push(`${v}:${w}:${c.tag}`);
      }
    expect(captioned).toEqual([
      'orbiter:ground:after',
      'buran:cockpit:camera',
      'buran:ground:after',
    ]);
  });

  it('the launch and booster captions carry their tags', () => {
    expect(launchCaption('tower_up')?.tag).toBe('after');
    expect(launchCaption('wide')).toBeNull();
    expect(BOOSTER_LONG_LENS_CAPTION.tag).toBe('after');
  });

  it('every caption string is translated in all 14 locales', () => {
    expect(LOCALES.length).toBe(14);
    for (const f of LOCALES) {
      const msgs = JSON.parse(readFileSync(`messages/${f}`, 'utf8')) as Record<string, string>;
      for (const k of KEYS) expect(msgs[k], `${f} ${k}`).toBeTruthy();
    }
  });
});
