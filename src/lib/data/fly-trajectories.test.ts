import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLY_TRAJECTORY_IDS, flyTrajectoryPath } from './interstellar';
import { labelToPlanetId } from '$lib/fly-mission-apply';

const DATA = join(process.cwd(), 'static/data');

describe('/fly trajectories', () => {
  it('resolve /explore paths, /fly-only paths and aliases', () => {
    expect(flyTrajectoryPath('cassini')).toBe('fly-trajectories/cassini.json');
    expect(flyTrajectoryPath('huygens')).toBe('fly-trajectories/cassini.json');
    expect(flyTrajectoryPath('messenger')).toBe('fly-trajectories/messenger.json');
    expect(flyTrajectoryPath('venera-13')).toBeNull();
    expect(flyTrajectoryPath('vega-1')).toBe('fly-trajectories/vega-1.json');
    expect(flyTrajectoryPath('curiosity')).toBeNull();
  });

  it('every /fly-only trajectory exists and passes its flyby bodies in date order', () => {
    for (const id of FLY_TRAJECTORY_IDS) {
      const path = join(DATA, flyTrajectoryPath(id)!);
      expect(existsSync(path), id).toBe(true);
      const { waypoints, ends_at_perihelion_au, source } = JSON.parse(
        readFileSync(path, 'utf8'),
      ) as {
        waypoints: { date: string; label?: string; x: number; z: number }[];
        ends_at_perihelion_au?: number;
        source?: string;
      };
      const dates = waypoints.map((w) => w.date);
      expect([...dates].sort(), id).toEqual(dates);
      const labelled = waypoints.filter((w) => w.label);
      if (source === 'jpl-horizons') {
        // A measured orbit (the Roadster): launch is its only body; it meets no other one.
        expect(labelled.map((w) => w.label), id).toEqual(['Launch']);
        expect(waypoints.length, id).toBeGreaterThan(20);
      } else if (ends_at_perihelion_au) {
        // Sun missions end at their first perihelion, not at a body.
        const end = waypoints[waypoints.length - 1];
        expect(Math.hypot(end.x, end.z), id).toBeCloseTo(ends_at_perihelion_au, 2);
      } else {
        expect(labelled.length, id).toBeGreaterThanOrEqual(2);
      }
      for (const w of labelled) expect(labelToPlanetId(w.label!), `${id} ${w.label}`).not.toBeNull();
    }
  });
});
