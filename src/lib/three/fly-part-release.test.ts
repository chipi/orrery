import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FlightBeat } from '$lib/fly/flight-beats';
import { applyReleases, createReleaseDrift } from './fly-part-release';

const beat: FlightBeat = {
  metS: 300,
  view: 'milestone',
  spanS: 300,
  wallS: 6,
  event: 'milestone-1',
  releases: 'probe',
  source: 'test',
};

function craft() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)));
  const probe = new THREE.Mesh(new THREE.SphereGeometry(0.3));
  probe.name = 'probe';
  probe.position.set(1.2, 0, 0);
  g.add(probe);
  return { g, probe };
}

describe('applyReleases', () => {
  it('the part rides on the craft before the moment and is gone after it', () => {
    const { g, probe } = craft();
    // The span: a third before the moment (200..300), the rest after it (300..500).
    expect(applyReleases(g, [beat], 250)).toBeNull();
    expect(probe.visible).toBe(true);
    const r = applyReleases(g, [beat], 400);
    expect(probe.visible).toBe(false);
    expect(r?.part).toBe(probe);
    expect(r?.t).toBeCloseTo(0.5, 6);
    // Past the beat: still gone, nothing drifting.
    expect(applyReleases(g, [beat], 900)).toBeNull();
    expect(probe.visible).toBe(false);
    // Scrubbed back before the release: on the craft again.
    applyReleases(g, [beat], 100);
    expect(probe.visible).toBe(true);
  });

  it('the drifting copy starts where the part sat and moves away from the craft', () => {
    const scene = new THREE.Scene();
    const { g } = craft();
    scene.add(g);
    const drift = createReleaseDrift(scene);
    drift.update(g, applyReleases(g, [beat], 300));
    const copy = scene.children.at(-1)!;
    expect(copy.visible).toBe(true);
    expect(copy.position.x).toBeCloseTo(1.2, 6);
    drift.update(g, applyReleases(g, [beat], 450));
    expect(copy.position.x).toBeGreaterThan(2);
    expect(Math.abs(copy.position.y)).toBeLessThan(1e-6);
    drift.update(g, applyReleases(g, [beat], 900));
    expect(copy.visible).toBe(false);
  });
});
