import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeMissionApply, type MissionApplyDefaults } from '$lib/fly-mission-apply';
import type { Mission } from '$types/mission';
import { createPlan2dState, drawPlanView, type Plan2dInput } from './fly-2d-draw';
import { readMissionFile } from '$lib/test-helpers/mission-file';

const DEFAULTS: MissionApplyDefaults = {
  depFallback: 9000,
  dvFallback: 15,
  depLabelFallback: 'DEP TBD',
  arrLabelFallback: 'ARR TBD',
};

const load = (path: string): Mission => readMissionFile(path);

/** The trajectory file /fly loads for a mission (flyTrajectoryPath), not /explore's. */
const waypoints = (id: string) =>
  JSON.parse(readFileSync(`static/data/fly-trajectories/${id}.json`, 'utf8')).waypoints;

/** A context that records every call and property write; the gradient and text measure
 *  return what the draw reads back. */
function fakeCtx() {
  const calls: string[] = [];
  const props: Record<string, unknown> = {};
  const ctx = new Proxy(props, {
    get(_t, name: string) {
      if (name === 'createRadialGradient')
        return () => ({ addColorStop: () => calls.push('addColorStop') });
      if (name === 'measureText') return (s: string) => ({ width: s.length * 7 });
      if (name in props) return props[name];
      return (...a: unknown[]) => calls.push(`${name}(${a.join(',')})`);
    },
    set(_t, name: string, v) {
      props[name] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

function inputFor(
  r: ReturnType<typeof computeMissionApply>,
  simDayFrac: number,
  over: Partial<Plan2dInput> = {},
): Plan2dInput {
  const t = r.timeline;
  return {
    mission: r.missionMeta,
    activeDestination: r.activeDestination,
    isMoonMission: r.isMoonMission,
    simDay: t.dep_day + (t.arr_day - t.dep_day) * simDayFrac,
    arcTimeline: t,
    outPts: r.outPts,
    retPts: r.retPts,
    cislunarTrajectory: r.cislunarTrajectory,
    reducedMotion: false,
    nowMs: 1000,
    ...over,
  };
}

describe('drawPlanView', () => {
  it('draws a heliocentric Mars flight at the true scale', () => {
    const r = computeMissionApply(load('mars/curiosity'), DEFAULTS);
    const { ctx, calls } = fakeCtx();
    const res = drawPlanView(ctx, 800, 600, inputFor(r, 0.5), createPlan2dState());
    expect(res.cislunar).toBe(false);
    expect(res.radial?.exponent).toBe(1);
    expect(res.dataset.exponent2d).toBe('1');
    expect(res.dataset.body2d).toBe('mars');
    expect(res.baseScale2dPerAu).toBeGreaterThan(0);
    expect(calls.length).toBeGreaterThan(100);
  });

  it('compresses a Voyager 2 flight and names the three planets it passes', () => {
    const r = computeMissionApply(load('neptune/voyager-2'), DEFAULTS, {
      waypoints: waypoints('voyager-2'),
    });
    const { ctx } = fakeCtx();
    // reducedMotion jumps the fit extent to its target: one frame is enough.
    const res = drawPlanView(
      ctx,
      800,
      600,
      inputFor(r, 0.5, { reducedMotion: true }),
      createPlan2dState(),
    );
    expect(r.activeDestination).toBe('neptune');
    expect(res.radial?.exponent).toBe(0.5);
    expect(res.dataset.exponent2d).toBe('0.5');
    expect(res.flybyIds).toEqual(['jupiter', 'saturn', 'uranus']);
    expect(res.dataset.flyby2d).toBe('jupiter,saturn,uranus');
  });

  it('eases the fit extent by the time between frames', () => {
    const r = computeMissionApply(load('mars/curiosity'), DEFAULTS);
    const state = createPlan2dState();
    drawPlanView(fakeCtx().ctx, 800, 600, inputFor(r, 0.5, { nowMs: 1000 }), state);
    const first = state.fitExtent;
    drawPlanView(fakeCtx().ctx, 800, 600, inputFor(r, 0.5, { nowMs: 1016 }), state);
    expect(state.fitLastMs).toBe(1016);
    expect(state.fitExtent).toBeGreaterThanOrEqual(first);
  });

  it('draws a Moon mission centred on live Earth, and the cislunar view when it has phases', () => {
    const r = computeMissionApply(load('moon/apollo11'), DEFAULTS);
    expect(r.isMoonMission).toBe(true);
    const a = fakeCtx();
    const withCis = drawPlanView(a.ctx, 800, 600, inputFor(r, 0.5), createPlan2dState());
    expect(withCis.radial).toBeNull();
    expect(withCis.dataset.body2d).toBe('moon');
    expect(withCis.dataset.exponent2d).toBe('');
    expect(withCis.cislunar).toBe(
      r.cislunarTrajectory != null && r.cislunarTrajectory.phases.length > 0,
    );

    const b = fakeCtx();
    const helio = drawPlanView(
      b.ctx,
      800,
      600,
      inputFor(r, 0.5, { cislunarTrajectory: null }),
      createPlan2dState(),
    );
    expect(helio.cislunar).toBe(false);
    expect(b.calls.length).toBeGreaterThan(100);
  });

  it('zooms the cislunar view toward the Moon on a lunar-local phase', () => {
    const r = computeMissionApply(load('moon/apollo11'), DEFAULTS);
    const traj = r.cislunarTrajectory;
    expect(traj?.phases.length).toBeGreaterThan(0);
    const lunar = traj!.phases.find((p) =>
      ['lunar_orbit', 'spiral_lunar', 'lunar_flyby', 'descent', 'ascent'].includes(p.type),
    );
    expect(lunar).toBeDefined();
    const state = createPlan2dState();
    const input = inputFor(r, 0.5);
    input.simDay = input.arcTimeline.dep_day + (lunar!.start_met_days + lunar!.end_met_days) / 2;
    drawPlanView(fakeCtx().ctx, 800, 600, input, state);
    expect(state.cisTargetScale).toBe(8);
    expect(state.cisScale).toBeGreaterThan(1);
  });

  it('forgets its ring label angles when the mission changes', () => {
    const mars = computeMissionApply(load('mars/curiosity'), DEFAULTS);
    const voy = computeMissionApply(load('neptune/voyager-2'), DEFAULTS, {
      waypoints: waypoints('voyager-2'),
    });
    const state = createPlan2dState();
    drawPlanView(fakeCtx().ctx, 800, 600, inputFor(voy, 0.5, { reducedMotion: true }), state);
    expect(state.ringLabelAngles.size).toBeGreaterThan(0);
    state.ringLabelAngles.set(999, 1);
    drawPlanView(fakeCtx().ctx, 800, 600, inputFor(voy, 0.5, { reducedMotion: true }), state);
    expect(state.ringLabelAngles.has(999)).toBe(true);
    drawPlanView(fakeCtx().ctx, 800, 600, inputFor(mars, 0.5), state);
    expect(state.ringLabelAngles.has(999)).toBe(false);
  });
});

describe('drawPlanView on the CAPCOM wall (compact, numbered marks)', () => {
  const marksAt = (r: ReturnType<typeof computeMissionApply>, mets: number[]) =>
    mets.map((met, i) => ({
      n: i + 1,
      state: 'future' as const,
      simDay: r.timeline.dep_day + met,
    }));

  it('marks the events on a Sun-centred flight and draws no names', () => {
    const r = computeMissionApply(load('neptune/voyager-2'), DEFAULTS, {
      waypoints: waypoints('voyager-2'),
    });
    const { ctx, calls } = fakeCtx();
    const res = drawPlanView(
      ctx,
      320,
      150,
      inputFor(r, 0.2, { reducedMotion: true, compact: true, marks: marksAt(r, [0, 688, 1467]) }),
      createPlan2dState(),
    );
    expect(res.dataset.marks2d?.split(',').length).toBeGreaterThan(0);
    const texts = calls.filter((c) => c.startsWith('fillText(')).map((c) => c.split(',')[0]);
    // Only the marks' numbers: no planet, anchor or ring names, no scale bar.
    expect(texts.every((t) => /^fillText\([\d–,]+$/.test(t))).toBe(true);
  });

  it('marks the events on the cislunar view', () => {
    const r = computeMissionApply(load('moon/apollo11'), DEFAULTS);
    const res = drawPlanView(
      fakeCtx().ctx,
      320,
      150,
      inputFor(r, 0.4, { compact: true, marks: marksAt(r, [0, 0.13, 3.16]) }),
      createPlan2dState(),
    );
    expect(res.cislunar).toBe(true);
    expect(res.dataset.marks2d).toMatch(/\d/);
  });

  it('leaves the dataset without marks when none are given', () => {
    const r = computeMissionApply(load('mars/curiosity'), DEFAULTS);
    const res = drawPlanView(fakeCtx().ctx, 800, 600, inputFor(r, 0.5), createPlan2dState());
    expect(res.dataset.marks2d).toBeUndefined();
  });
});
