import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLY_TRAJECTORY_IDS, flyTrajectoryPath } from './interstellar';
import { labelToPlanetId } from '$lib/fly-mission-apply';
import { bodyPosition } from '$lib/physics/ephemeris/bodies';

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
      const { waypoints, ends_at_perihelion_au, runs_on_to, source } = JSON.parse(
        readFileSync(path, 'utf8'),
      ) as {
        waypoints: { date: string; label?: string; x: number; z: number }[];
        ends_at_perihelion_au?: number;
        runs_on_to?: string;
        source?: string;
      };
      const dates = waypoints.map((w) => w.date);
      expect([...dates].sort(), id).toEqual(dates);
      const labelled = waypoints.filter((w) => w.label);
      if (id === 'falcon-heavy-demo') {
        // The Roadster's measured orbit: launch is its only body; it meets no other one.
        expect(labelled.map((w) => w.label), id).toEqual(['Launch']);
        expect(waypoints.length, id).toBeGreaterThan(20);
      } else if (runs_on_to) {
        // A path run on past its last body (Parker, Solar Orbiter) ends on its run-on date.
        expect(waypoints[waypoints.length - 1].date.slice(0, 10), id).toBe(runs_on_to);
      } else if (ends_at_perihelion_au) {
        // Sun missions end at their first perihelion, not at a body.
        const end = waypoints[waypoints.length - 1];
        expect(Math.hypot(end.x, end.z), id).toBeCloseTo(ends_at_perihelion_au, 2);
      } else {
        expect(labelled.length, id).toBeGreaterThanOrEqual(2);
      }
      for (const w of labelled) expect(labelToPlanetId(w.label!), `${id} ${w.label}`).not.toBeNull();
      if (source === 'jpl-horizons') expect(waypoints.length, id).toBeGreaterThan(20);
    }
  });

  // A measured path (JPL Horizons) meets each body on the event's date: the craft's position
  // that day lies near the body's (JPL's approximate elements, ~0.03 AU at Saturn). Cassini passed
  // Jupiter at 9.7 million km (0.065 AU), New Horizons at 2.3 million.
  it('a Horizons path is at its flyby bodies on the event dates', () => {
    for (const id of FLY_TRAJECTORY_IDS) {
      const { waypoints, source } = JSON.parse(
        readFileSync(join(DATA, flyTrajectoryPath(id)!), 'utf8'),
      ) as { waypoints: { date: string; label?: string; x: number; y: number; z: number }[]; source?: string };
      if (source !== 'jpl-horizons') continue;
      for (const w of waypoints.filter((x) => x.label)) {
        const day = (Date.parse(w.date.length > 10 ? w.date : `${w.date}T00:00:00Z`) - Date.UTC(2000, 0, 1)) / 86_400_000;
        const p = bodyPosition(labelToPlanetId(w.label!)!, day);
        const miss = Math.hypot(w.x - p.x, w.z - p.y, w.y - p.z);
        expect(miss, `${id} ${w.date} ${w.label}`).toBeLessThan(0.08);
      }
    }
  });
});
