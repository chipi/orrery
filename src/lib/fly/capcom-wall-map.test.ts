import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeMissionApply } from '$lib/fly-mission-apply';
import type { Mission } from '$types/mission';
import { createPlan2dState } from './fly-2d-draw';
import { drawWallMap, type WallMapInput } from './capcom-wall-map';
import { labGoalFor } from './capcom';
import type { WallRow } from './capcom';

function fakeCtx() {
  const props: Record<string, unknown> = {};
  return new Proxy(props, {
    get(_t, name: string) {
      if (name === 'createRadialGradient') return () => ({ addColorStop: () => undefined });
      if (name === 'measureText') return (s: string) => ({ width: s.length * 7 });
      if (name in props) return props[name];
      return () => undefined;
    },
    set(_t, name: string, v) {
      props[name] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

const rows: WallRow[] = [
  { n: 1, state: 'past', event: { met: 0, label: 'LAUNCH', note: '', type: 'nominal' } },
  { n: 2, state: 'next', event: { met: 3.16, label: 'LOI', note: '', type: 'nominal' } },
];

describe('drawWallMap', () => {
  const apollo = computeMissionApply(
    JSON.parse(readFileSync('static/data/missions/moon/apollo11.json', 'utf8')) as Mission,
    { depFallback: 9000, dvFallback: 15, depLabelFallback: 'DEP', arrLabelFallback: 'ARR' },
  );
  const base: WallMapInput = {
    kind: 'cislunar-free-return',
    metDays: 2,
    filmDays: 8.2,
    simDaysPerMetDay: 1,
    mission: apollo.missionMeta,
    activeDestination: apollo.activeDestination,
    isMoonMission: apollo.isMoonMission,
    simDay: apollo.timeline.dep_day + 2,
    arcTimeline: apollo.timeline,
    outPts: apollo.outPts,
    retPts: apollo.retPts,
    cislunarTrajectory: apollo.cislunarTrajectory,
    reducedMotion: true,
  };
  it('draws a Moon flight on the plan view with its marks', () => {
    expect(drawWallMap(fakeCtx(), 320, 150, base, rows, createPlan2dState())).toMatch(/1/);
  });
  it('draws an Earth-orbit flight on its own sketch', () => {
    const out = drawWallMap(
      fakeCtx(),
      320,
      150,
      { ...base, kind: 'earth-orbit' },
      rows,
      createPlan2dState(),
    );
    expect(out).toBe('');
  });
});

describe('labGoalFor', () => {
  it('names the Lab map that teaches the flight', () => {
    expect(labGoalFor('earth-orbit', 'EARTH')).toBe('reach-orbit');
    expect(labGoalFor('suborbital', 'EARTH')).toBe('reach-orbit');
    expect(labGoalFor('cislunar-free-return', 'MOON')).toBe('apollo-round-trip');
    expect(labGoalFor('cislunar', 'MOON')).toBe('reach-the-moon');
    expect(labGoalFor('helio-flyby', 'NEPTUNE')).toBe('leave-the-solar-system');
    expect(labGoalFor('helio-hohmann', 'MARS')).toBe('get-to-mars');
    expect(labGoalFor('helio-hohmann', 'VENUS')).toBe('plan-a-mission');
    expect(labGoalFor('l2-transfer', 'L2')).toBeNull();
  });
});
