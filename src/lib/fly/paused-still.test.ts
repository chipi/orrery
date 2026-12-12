import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createStillGate, frameKey } from './paused-still';

const key = (...n: number[]) => n;

describe('createStillGate', () => {
  it('always draws while the film plays', () => {
    const g = createStillGate();
    for (let t = 0; t < 100; t += 16) expect(g.draw(t, true, key(1))).toBe(true);
  });

  it('paused, draws once and then holds the still while nothing changes', () => {
    const g = createStillGate({ keepAliveMs: 500, inputHoldMs: 1000 });
    expect(g.draw(0, true, key(1, 2))).toBe(true);
    const drawn = [16, 32, 48, 200, 400].map((t) => g.draw(t, false, key(1, 2)));
    expect(drawn).toEqual([false, false, false, false, false]);
  });

  it('paused, draws when the key changes (the camera moved, the day was scrubbed)', () => {
    const g = createStillGate();
    g.draw(0, true, key(1, 2));
    expect(g.draw(16, false, key(1, 2.0001))).toBe(true);
    expect(g.draw(32, false, key(1, 2.0001))).toBe(false);
  });

  it('paused, draws a keep-alive frame so a late change (a texture arriving) shows', () => {
    const g = createStillGate({ keepAliveMs: 500, inputHoldMs: 1000 });
    g.draw(0, true, key(1));
    expect(g.draw(499, false, key(1))).toBe(false);
    expect(g.draw(500, false, key(1))).toBe(true);
    expect(g.draw(510, false, key(1))).toBe(false);
  });

  it('paused, draws every frame for a while after input (hover, a toggle, a drag)', () => {
    const g = createStillGate({ keepAliveMs: 500, inputHoldMs: 1000 });
    g.draw(0, true, key(1));
    g.poke(100);
    expect(g.draw(116, false, key(1))).toBe(true);
    expect(g.draw(1099, false, key(1))).toBe(true);
    expect(g.draw(1101, false, key(1))).toBe(false);
  });

  it('a key of another length counts as a change', () => {
    const g = createStillGate();
    g.draw(0, true, key(1, 2));
    expect(g.draw(16, false, key(1, 2, 3))).toBe(true);
  });
});

describe('frameKey', () => {
  it('changes when the camera moves, turns or zooms, and not otherwise', () => {
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    const out: number[] = [];
    const a = [...frameKey(out, cam, [800, 600, 3])];
    expect(frameKey(out, cam, [800, 600, 3])).toEqual(a);
    cam.position.x += 1e-6;
    expect(frameKey(out, cam, [800, 600, 3])).not.toEqual(a);
    cam.position.x -= 1e-6;
    cam.rotation.y = 0.001;
    cam.updateMatrix();
    expect(frameKey(out, cam, [800, 600, 3])).not.toEqual(a);
    cam.rotation.y = 0;
    cam.fov = 40;
    cam.updateProjectionMatrix();
    expect(frameKey(out, cam, [800, 600, 3])).not.toEqual(a);
  });

  it('changes with the extras (size, mode, day)', () => {
    const cam = new THREE.PerspectiveCamera();
    const out: number[] = [];
    const a = [...frameKey(out, cam, [800, 600, 3])];
    expect(frameKey(out, cam, [801, 600, 3])).not.toEqual(a);
    expect(frameKey(out, cam, [800, 600, 3.5])).not.toEqual(a);
  });
});
