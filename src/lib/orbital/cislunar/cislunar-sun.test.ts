import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { cislunarSunDir, earthAxes, earthSubSolar, simDayDate } from './cislunar-sun';
import { moonEciPos } from './cislunar-geometry';

/** The globe's turn as the frame runner sets it: Greenwich and north as the sphere's x and y. */
function globeQ(day: number, sceneDay = day): THREE.Quaternion {
  const { north, greenwich } = earthAxes(day, sceneDay);
  const x = new THREE.Vector3(greenwich.x, greenwich.y, greenwich.z);
  const y = new THREE.Vector3(north.x, north.y, north.z);
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
import { moonPhase } from '$lib/physics/ephemeris/moon-observer';

describe('the cislunar Sun on the flight date', () => {
  it('sim day 0 is 2000-01-01 UTC', () => {
    expect(simDayDate(0).toISOString()).toBe('2000-01-01T00:00:00.000Z');
  });
  it('stands where the Sun was, beside the real Moon: its age that day (Apollo 8, 1968-12-24)', () => {
    const day = (Date.UTC(1968, 11, 24, 10) - Date.UTC(2000, 0, 1)) / 86_400_000;
    const s = cislunarSunDir(day);
    const m = moonEciPos(day);
    // the Moon's lead over the Sun in the ecliptic (the scene's x-z plane): its age
    const lead = (((Math.atan2(m.z, m.x) - Math.atan2(s.z, s.x)) * 180) / Math.PI + 360) % 360;
    const age = moonPhase(simDayDate(day)).ageDeg;
    // the age is reckoned in the ecliptic of date, the scene in J2000's: 0.4° of precession apart
    expect(Math.abs(lead - age)).toBeLessThan(0.5);
    expect(Math.hypot(s.x, s.y, s.z)).toBeCloseTo(1, 9);
    expect(s.y).toBe(0);
  });

  // Apollo 17's Blue Marble, 005:06 GET after the 05:33:00 UTC launch: 10:40 UTC, 7 Dec 1972.
  const blueMarble = (Date.UTC(1972, 11, 7, 10, 40) - Date.UTC(2000, 0, 1)) / 86_400_000;

  it('puts the Sun over southern Africa at the Blue Marble', () => {
    const p = earthSubSolar(blueMarble);
    expect(p.latDeg).toBeCloseTo(-22.6, 0);
    // Apparent noon at Greenwich is 11:51 UTC that day (the equation of time, +9 min): 17.8 deg E.
    expect(p.lonDeg).toBeGreaterThan(16.5);
    expect(p.lonDeg).toBeLessThan(19);
  });

  it('sets the globe on its real axis, the sub-solar point toward the scene Sun', () => {
    const sd = cislunarSunDir(blueMarble);
    const sun = new THREE.Vector3(sd.x, sd.y, sd.z);
    const q = globeQ(blueMarble);
    // A three.js sphere's surface at (lat, lon): Greenwich on +x, north +y, east toward -z.
    const { latDeg, lonDeg } = earthSubSolar(blueMarble);
    const la = (latDeg * Math.PI) / 180;
    const lo = (lonDeg * Math.PI) / 180;
    const p = new THREE.Vector3(
      Math.cos(la) * Math.cos(lo),
      Math.sin(la),
      -Math.cos(la) * Math.sin(lo),
    );
    // The globe is set by its real axis and sidereal time, the sub-solar point by the Sun's apparent
    // place: they agree to 0.003° (2026-12-24); within 0.01°.
    expect((p.applyQuaternion(q).angleTo(sun) * 180) / Math.PI).toBeLessThan(0.01);
    // Earth's north pole: the scene's north (-y), tilted the obliquity (23.44°) off it.
    const pole = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    expect((pole.angleTo(new THREE.Vector3(0, -1, 0)) * 180) / Math.PI).toBeCloseTo(23.44, 1);
  });

  it('spins Earth the way the Moon goes round it', () => {
    const at = (d: number) => {
      return new THREE.Vector3(1, 0, 0).applyQuaternion(globeQ(d));
    };
    // Greenwich an hour later has moved +x toward +z, as the Moon does (moonEciPos).
    const g0 = at(blueMarble);
    const g1 = at(blueMarble + 1 / 24);
    const turn = Math.atan2(g1.z, g1.x) - Math.atan2(g0.z, g0.x);
    // About 15 deg an hour; Greenwich on the tilted equator projects up to 1/cos 23.4 deg faster.
    const degPerH = ((((turn + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 180) / Math.PI;
    expect(degPerH).toBeGreaterThan(14.5);
    expect(degPerH).toBeLessThan(16.5);
    const m0 = moonEciPos(blueMarble);
    const m1 = moonEciPos(blueMarble + 1 / 24);
    expect(Math.atan2(m1.z, m1.x) - Math.atan2(m0.z, m0.x)).toBeGreaterThan(0);
  });

  it('shows the Apollo 8 crew Earth centred near Greenwich at Earthrise, three-quarters lit', () => {
    // 075:49 GET, 16:40 UTC on 24 Dec 1968: the sub-lunar point leads the sub-solar by the Moon's age.
    const day = (Date.UTC(1968, 11, 24, 16, 40) - Date.UTC(2000, 0, 1)) / 86_400_000;
    const sd = cislunarSunDir(day);
    const q = globeQ(day);
    const m = moonEciPos(day);
    const toMoon = new THREE.Vector3(m.x, m.y, m.z).normalize().applyQuaternion(q.clone().invert());
    // Back in the sphere's own frame: east is -z.
    const lon = (Math.atan2(-toMoon.z, toMoon.x) * 180) / Math.PI;
    expect(Math.abs(lon)).toBeLessThan(10);
    const phase = new THREE.Vector3(m.x, m.y, m.z)
      .normalize()
      .angleTo(new THREE.Vector3(sd.x, sd.y, sd.z));
    expect((1 + Math.cos(phase)) / 2).toBeGreaterThan(0.65);
  });
});
