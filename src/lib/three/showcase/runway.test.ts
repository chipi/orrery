import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { bearingDir, buildRunway, runwayNumber, runwaySite } from './runway';

const FT = 0.3048;

function boxOf(g: THREE.Group, name: string): THREE.Box3 {
  return new THREE.Box3().setFromObject(g.getObjectByName(name)!);
}

describe('runway (W12)', () => {
  const slf = buildRunway({
    id: 'ksc-slf-15',
    surface: 'concrete',
    lengthM: 4572,
    widthM: 91,
    headingDeg: 150,
    trueHeadingDeg: 150,
  });

  it('a concrete strip spans the runway from the threshold at the origin along +z', () => {
    const b = boxOf(slf, 'strip');
    expect(b.min.z).toBeCloseTo(0, 3);
    expect(b.max.z).toBeCloseTo(4572, 3);
    expect(b.max.x - b.min.x).toBeCloseTo(91, 3);
    expect(b.max.y).toBeLessThan(0.05);
  });

  it('the paved overruns run 1,001 ft past both ends (SLF)', () => {
    const b = boxOf(slf, 'overrun');
    expect(b.min.z).toBeCloseTo(-1001 * FT, 1);
    expect(b.max.z).toBeCloseTo(4572 + 1001 * FT, 1);
  });

  it('numbers both ends by the heading, and reads the compass the right way round', () => {
    expect(runwayNumber(150)).toBe(15);
    expect(runwayNumber(330)).toBe(33);
    expect(runwayNumber(4)).toBe(36);
    // Landing on 150 deg, the east (090) lies ahead and to the left (+x).
    const e = bearingDir(90, 150);
    expect(e.x).toBeGreaterThan(0);
    expect(e.z).toBeGreaterThan(0);
    expect(bearingDir(150, 150).z).toBeCloseTo(1, 6);
  });

  it('the markings stay on the runway; the lights line its edges and the approaches', () => {
    const m = boxOf(slf, 'markings');
    expect(m.min.z).toBeGreaterThanOrEqual(-0.01);
    expect(m.max.z).toBeLessThanOrEqual(4572.01);
    expect(Math.max(-m.min.x, m.max.x)).toBeLessThanOrEqual(45.51);
    const edge = boxOf(slf, 'lights-edge');
    expect(edge.max.x).toBeCloseTo(46.5, 1);
    // ALSF-2: 2,400 ft of approach lights before each threshold.
    const appr = boxOf(slf, 'lights-approach');
    expect(appr.min.z).toBeCloseTo(-2400 * FT, 0);
    expect(appr.max.z).toBeCloseTo(4572 + 2400 * FT, 0);
  });

  it('the SLF has its canals and forest; the lakebed only its marks', () => {
    expect(runwaySite('ksc-slf-33', 'concrete')).toBe('ksc');
    expect(slf.getObjectByName('canals')).toBeDefined();
    expect(slf.getObjectByName('trees')).toBeDefined();
    const lake = buildRunway({
      id: 'edwards-lakebed-23',
      surface: 'lakebed',
      lengthM: 8400,
      widthM: 90,
      headingDeg: 230,
      trueHeadingDeg: 243,
    });
    expect(lake.getObjectByName('strip')).toBeUndefined();
    expect(lake.getObjectByName('lights-edge')).toBeUndefined();
    // the hills face up, so the sky lights them (wound the other way they rendered black)
    const hills = lake.getObjectByName('hills') as THREE.Mesh;
    const nrm = hills.geometry.getAttribute('normal');
    let up = 0;
    for (let i = 0; i < nrm.count; i++) up += nrm.getY(i);
    expect(up / nrm.count).toBeGreaterThan(0.3);
    const marks = lake.getObjectByName('markings')!;
    expect(marks.userData.count).toBeGreaterThan(100);
    const b = new THREE.Box3().setFromObject(marks);
    expect(b.min.z).toBeGreaterThanOrEqual(-0.01);
    expect(b.max.z).toBeLessThanOrEqual(8400.01);
    expect(Math.max(-b.min.x, b.max.x)).toBeLessThanOrEqual(45.01);
  });

  it('the lamps brighten at night', () => {
    const l = slf.getObjectByName('lights-edge') as THREE.Points;
    slf.userData.setNight(0);
    const day = (l.material as THREE.PointsMaterial).opacity;
    slf.userData.setNight(1);
    expect((l.material as THREE.PointsMaterial).opacity).toBeGreaterThan(day);
  });
});
