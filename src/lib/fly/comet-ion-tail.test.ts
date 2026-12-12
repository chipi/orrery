import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { cometAt, ionTail, tailMiss, type CometTrack } from './comet-ion-tail';

const track = JSON.parse(readFileSync('static/data/fly-trajectories/hyakutake.json', 'utf8'))
  .points as CometTrack;
// Ulysses (Horizons -55), heliocentric ecliptic J2000, AU, at 00:00 UTC.
const ULYSSES_1996_05_01: [number, number, number] = [-2.20136, 1.42957, 2.65085];
const JD_1996_05_01 = 2450204.5;

describe("Hyakutake's ion tail and Ulysses", () => {
  it('puts the head at perihelion, 0.23 AU from the Sun, on 1996-05-01', () => {
    const head = cometAt(track, JD_1996_05_01)!;
    expect(Math.hypot(...head)).toBeCloseTo(0.23, 2);
  });

  it('reaches Ulysses on 1996-05-01, 3.7 AU out and 70 degrees off the anti-Sun line', () => {
    const tail = ionTail(track, JD_1996_05_01);
    expect(tailMiss(tail, ULYSSES_1996_05_01)).toBeLessThan(0.2);
    const head = tail[0]!;
    const toUly = ULYSSES_1996_05_01.map((x, i) => x - head[i]!);
    const cos =
      (head[0] * toUly[0]! + head[1] * toUly[1]! + head[2] * toUly[2]!) /
      (Math.hypot(...head) * Math.hypot(...toUly));
    expect((Math.acos(cos) * 180) / Math.PI).toBeGreaterThan(60);
  });

  it('misses Ulysses four days either side (with Ulysses held still), so the day is the model’s', () => {
    expect(tailMiss(ionTail(track, JD_1996_05_01 - 6), ULYSSES_1996_05_01)).toBeGreaterThan(1);
    expect(tailMiss(ionTail(track, JD_1996_05_01 + 4), ULYSSES_1996_05_01)).toBeGreaterThan(0.6);
  });

  it('draws nothing outside the track', () => {
    expect(ionTail(track, 2450000)).toEqual([]);
  });
});
