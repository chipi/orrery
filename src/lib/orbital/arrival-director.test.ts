import { describe, expect, it } from 'vitest';
import { arrivalPath } from '$lib/physics/transfer/arrival-path';
import { planCaptureOrbit } from '$lib/physics/transfer/mission-dv';
import {
  EQUATORIAL_RADIUS_KM,
  GM_KM3_S2,
  sphereOfInfluenceKm,
} from '$lib/physics/transfer/planet-constants';
import { arrivalFrame, CLOSE_WINDOW_S, wideExtent } from './arrival-director';

const R = EQUATORIAL_RADIUS_KM.mars;
const capture = arrivalPath({
  mu: GM_KM3_S2.mars,
  soiKm: sphereOfInfluenceKm('mars'),
  vInf: 2.729,
  kind: 'capture',
  ...planCaptureOrbit('mars'),
});

describe('arrivalFrame', () => {
  it('wide, then close across the burn, then wide again', () => {
    expect(arrivalFrame(capture, capture.tStart, R).shot).toBe('wide');
    expect(arrivalFrame(capture, -CLOSE_WINDOW_S / 2, R).shot).toBe('close');
    expect(arrivalFrame(capture, 0, R).shot).toBe('close');
    expect(arrivalFrame(capture, capture.tEnd / 2, R).shot).toBe('wide-out');
  });

  it('the wide shot holds the first orbit (apoapsis 57 Mars radii) with a margin', () => {
    expect(wideExtent(capture, R)).toBeCloseTo(56.7, 0);
    const f = arrivalFrame(capture, capture.tStart, R);
    expect(f.distance).toBeGreaterThan(wideExtent(capture, R));
    expect(f.target.x).toBeLessThan(0);
  });

  it('the wide shot holds the incoming craft too, closing in as it falls', () => {
    const early = arrivalFrame(capture, capture.tStart, R).distance;
    const later = arrivalFrame(capture, capture.tStart / 3, R).distance;
    expect(early).toBeGreaterThan((sphereOfInfluenceKm('mars') / R) * 1.2);
    expect(later).toBeLessThan(early);
  });

  it('the close shot follows the craft near the planet', () => {
    const f = arrivalFrame(capture, 0, R);
    expect(f.target.x).toBeCloseTo(1.1, 3);
    expect(f.distance).toBeLessThan(5);
  });

  it('an entry closes on its interface, never past it', () => {
    const entry = arrivalPath({
      mu: GM_KM3_S2.mars,
      soiKm: sphereOfInfluenceKm('mars'),
      vInf: 2.729,
      kind: 'entry',
      entryRadiusKm: 3522.2,
      entryAngleDeg: 15.474,
    });
    const f = arrivalFrame(entry, entry.tEnd, R);
    expect(f.shot).toBe('close');
    expect(Math.hypot(f.target.x, f.target.y)).toBeCloseTo(3522.2 / R, 3);
  });
});

describe("a moon trip's host leg (6c)", () => {
  it('stays wide, holding the moon orbit and the incoming craft', () => {
    const host = arrivalPath({
      mu: GM_KM3_S2.jupiter,
      soiKm: sphereOfInfluenceKm('jupiter'),
      vInf: 6.51,
      kind: 'meet',
      rp: 671100,
    });
    const RJ = EQUATORIAL_RADIUS_KM.jupiter;
    expect(arrivalFrame(host, 0, RJ).shot).toBe('wide');
    expect(arrivalFrame(host, 0, RJ).distance).toBeGreaterThan((671100 / RJ) * 1.4);
    expect(arrivalFrame(host, host.tStart, RJ).distance).toBeGreaterThan(
      arrivalFrame(host, 0, RJ).distance,
    );
  });
});
