import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CATCH_BURN_SPEED,
  THIRTEEN_S,
  catchBurnAltM,
  catchWindow,
  towerCatchCamera,
  towerCatchPose,
  type TowerCatchLanding,
} from './tower-catch-scene';
import { CATCH_BASE_M, SUPER_HEAVY_M } from './landing-inset';

// Flight 5 (docs/research/sources/2026-11-30-starship-flight-5-return-sourced.md).
const l: TowerCatchLanding = {
  part: 'booster',
  outcome: 'caught',
  site: 'tower',
  boostbackS: 163,
  boostbackEndS: 219,
  landingBurnS: 388,
  touchdownS: 412,
  timeClass: 'sourced',
};

function inFrame(t: number, aspect: number): { top: THREE.Vector3; base: THREE.Vector3 } {
  const c = towerCatchCamera(t, l, aspect);
  const cam = new THREE.PerspectiveCamera(c.fovDeg, aspect, 50, 600_000);
  cam.position.copy(c.pos);
  cam.lookAt(c.look);
  cam.updateMatrixWorld(true);
  const p = towerCatchPose(t, l);
  const base = new THREE.Vector3(p.offsetM, CATCH_BASE_M + p.altM, 0).project(cam);
  const top = new THREE.Vector3(p.offsetM, CATCH_BASE_M + p.altM + SUPER_HEAVY_M, 0).project(cam);
  return { top, base };
}

describe('the tower catch, full frame (W8 shot 1)', () => {
  it('opens 22 s before the landing burn and holds after the catch', () => {
    const [a, b] = catchWindow(l);
    expect(a).toBe(366);
    expect(b).toBeGreaterThan(412);
    expect(towerCatchPose(365, l).visible).toBe(false);
    expect(towerCatchPose(390, l).visible).toBe(true);
  });

  it('comes down from the burn height to rest in the arms, diverting in from offshore', () => {
    // the sourced "~1 km" at the burn, from the sourced ~1200 km/h and the burn's length
    expect(catchBurnAltM(l)).toBeGreaterThan(850);
    expect(catchBurnAltM(l)).toBeLessThan(1150);
    expect(towerCatchPose(388, l).altM).toBeCloseTo(catchBurnAltM(l), 0);
    // continuous through the hand-off from 13 to 3 engines
    const h = 388 + THIRTEEN_S;
    expect(
      Math.abs(towerCatchPose(h - 0.001, l).altM - towerCatchPose(h + 0.001, l).altM),
    ).toBeLessThan(1);
    // falling at the burn's speed before it
    expect(towerCatchPose(387, l).altM - towerCatchPose(388, l).altM).toBeCloseTo(
      CATCH_BURN_SPEED,
      0,
    );
    expect(towerCatchPose(412, l).altM).toBe(0);
    expect(towerCatchPose(388, l).offsetM).toBeGreaterThan(300);
    expect(towerCatchPose(411, l).offsetM).toBeLessThan(5);
    expect(towerCatchPose(390, l).engines).toBe(13);
    expect(towerCatchPose(388 + THIRTEEN_S + 0.5, l).engines).toBe(3);
    expect(towerCatchPose(405, l).engines).toBe(3);
    expect(towerCatchPose(411.5, l).arms).toBeGreaterThan(0);
    expect(towerCatchPose(412, l).arms).toBe(1);
  });

  it('keeps the whole booster in frame on every frame, desktop and phone', () => {
    for (const aspect of [1.6, 390 / 844])
      for (let t = 366; t <= 416; t += 0.5) {
        const { top, base } = inFrame(t, aspect);
        for (const p of [top, base]) {
          expect(Math.abs(p.x), `t=${t} aspect=${aspect}`).toBeLessThan(0.95);
          expect(Math.abs(p.y), `t=${t} aspect=${aspect}`).toBeLessThan(0.95);
          expect(p.z, `t=${t}`).toBeLessThan(1);
        }
      }
  });

  it('frames the booster large enough to read on every frame', () => {
    for (let t = 366; t <= 416; t += 0.5) {
      const { top, base } = inFrame(t, 1.6);
      // at least a fifth of the frame's height
      expect(top.y - base.y, `t=${t}`).toBeGreaterThan(0.4);
    }
  });
});
