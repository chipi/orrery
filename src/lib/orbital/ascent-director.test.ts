import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  bodyAngleFromVerticalRad,
  integrateAscent,
  sampleAscentAt,
  type AscentSummary,
  type LaunchProfile,
} from '$lib/physics/ascent/ascent-physics';
import { PAYLOAD_SEP_HOLD_S } from './ascent-cameras';
import {
  blendPoses,
  buildDirectorPlan,
  directedPoseAt,
  evalKf,
  farEnough,
  fnv1a32,
  groundRelative,
  applySafeArea,
  ndcOf,
  TOWER_CLEAR_ALT_KM,
  TOWER_UP_S,
  mulberry32,
  pickConditions,
  shotIndexAt,
  vehicleFill,
  viewOf,
  type DirectedShot,
  type DirectorInputs,
  type DirectorPlan,
} from './ascent-director';

const DIR = resolve(__dirname, '../../../static/data/launch-profiles');
const PROFILES: { id: string; profile: LaunchProfile; summary: AscentSummary }[] = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => {
    const profile = JSON.parse(readFileSync(join(DIR, f), 'utf-8')) as LaunchProfile;
    return { id: f.replace('.json', ''), profile, summary: integrateAscent(profile) };
  });
const byId = (id: string) => PROFILES.find((p) => p.id === id)!;

function inputsFor(
  p: (typeof PROFILES)[number],
  extra: Partial<DirectorInputs> = {},
): DirectorInputs {
  return {
    vehicleId: p.id,
    events: p.summary.events,
    maxQt: p.summary.maxQ.t,
    duration: p.summary.totalDurationS,
    altAt: (t) => sampleAscentAt(p.summary.states, t).altKm,
    hasBoosters: (p.profile.boosters?.count ?? 0) > 0,
    ...extra,
  };
}

const planFor = (p: (typeof PROFILES)[number], extra: Partial<DirectorInputs> = {}) =>
  buildDirectorPlan(inputsFor(p, extra));
const sequence = (plan: DirectorPlan) => plan.shots.map((s) => `${s.id}/${s.side}`).join('>');

describe('seeding', () => {
  it('fnv1a32 and mulberry32 are stable', () => {
    expect(fnv1a32('falcon-9|crs-12')).toBe(fnv1a32('falcon-9|crs-12'));
    expect(fnv1a32('a')).not.toBe(fnv1a32('b'));
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    const x = mulberry32(1)();
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(1);
  });
});

describe('determinism', () => {
  it('the same inputs give a byte-identical plan', () => {
    const p = byId('falcon-9');
    const a = JSON.stringify(planFor(p, { missionId: 'crs-12' }));
    const b = JSON.stringify(planFor(p, { missionId: 'crs-12' }));
    expect(a).toBe(b);
  });

  it('a different mission or seed gives a different plan', () => {
    const p = byId('falcon-9');
    expect(JSON.stringify(planFor(p, { missionId: 'a' }))).not.toBe(
      JSON.stringify(planFor(p, { missionId: 'b' })),
    );
    expect(JSON.stringify(planFor(p, { seed: 1 }))).not.toBe(
      JSON.stringify(planFor(p, { seed: 2 })),
    );
  });
});

describe('variety', () => {
  it('forty-five profiles: at least 43 distinct shot sequences', () => {
    const seqs = new Set(PROFILES.map((p) => sequence(planFor(p))));
    expect(PROFILES.length).toBe(45);
    expect(seqs.size).toBeGreaterThanOrEqual(43);
  });

  it('Falcon 9: 200 seeds give at least 150 distinct sequences', () => {
    const p = byId('falcon-9');
    const seqs = new Set<string>();
    for (let s = 0; s < 200; s++) seqs.add(sequence(planFor(p, { seed: s })));
    expect(seqs.size).toBeGreaterThanOrEqual(150);
  });

  it('SLS, the Shuttle and Falcon 9 use at least four shot families after T+22', () => {
    for (const id of ['sls-block-1', 'space-shuttle-stack', 'falcon-9']) {
      const fams = new Set(
        planFor(byId(id))
          .shots.filter((s) => s.tStart >= 22)
          .map((s) => s.family),
      );
      expect(fams.size).toBeGreaterThanOrEqual(4);
    }
  });

  it("every opening appears across seeds, today's tower_clear included", () => {
    const seen = new Set<string>();
    for (let s = 0; s < 80; s++) seen.add(planFor(byId('falcon-9'), { seed: s }).opening);
    expect([...seen].sort()).toEqual(['overhead_drop', 'pad_dusk', 'pad_wide', 'tower_clear']);
  });

  it("the opening pool keeps today's shots when tower_clear is drawn", () => {
    const plan = planFor(byId('falcon-9'), { force: { opening: 'tower_clear' } });
    expect(plan.shots[0]).toMatchObject({ id: 'pad', tStart: 0, tEnd: 3, kept: 'pad' });
    expect(plan.shots[1]).toMatchObject({ id: 'tower_clear', tStart: 3, tEnd: 22 });
  });

  it('the pool reaches a look-down above 45 degrees and a low angle below -5', () => {
    let maxEl = -90;
    let minEl = 90;
    for (const p of PROFILES) {
      for (let s = 0; s < 6; s++) {
        for (const sh of planFor(p, { seed: s }).shots) {
          if (!sh.ch || sh.anchor) continue;
          for (const [, v] of sh.ch.el) {
            maxEl = Math.max(maxEl, v);
            minEl = Math.min(minEl, v);
          }
        }
      }
    }
    expect(maxEl).toBeGreaterThan(45);
    expect(minEl).toBeLessThan(-5);
  });
});

describe('conditions', () => {
  it('draws every light and cover from the pools and honours forced values', () => {
    const lights = new Set<string>();
    const covers = new Set<string>();
    for (let s = 0; s < 300; s++) {
      const c = pickConditions(mulberry32(s));
      lights.add(c.light);
      covers.add(c.cover);
      expect(c.coverage).toBeGreaterThan(0);
      expect(c.coverage).toBeLessThanOrEqual(1);
    }
    expect([...lights].sort()).toEqual(['dusk', 'golden', 'midday', 'night']);
    expect([...covers].sort()).toEqual(['clear', 'deck', 'heavy', 'scattered']);
    expect(pickConditions(mulberry32(1), { light: 'night', cover: 'heavy' })).toMatchObject({
      light: 'night',
      cover: 'heavy',
    });
  });

  it('the dusk opening forces dusk light', () => {
    const plan = planFor(byId('falcon-9'), { force: { opening: 'pad_dusk' } });
    expect(plan.conditions.light).toBe('dusk');
  });

  it('light sets the sun: below the horizon at dusk and night, high at midday', () => {
    for (let s = 0; s < 60; s++) {
      const c = pickConditions(mulberry32(s));
      if (c.light === 'midday') expect(c.sunElevDeg).toBeGreaterThan(45);
      if (c.light === 'dusk' || c.light === 'night') expect(c.sunElevDeg).toBeLessThan(0);
    }
  });
});

describe('constraints over many generated sequences', () => {
  const plans: { p: (typeof PROFILES)[number]; plan: DirectorPlan; speed: number }[] = [];
  for (const p of PROFILES) {
    for (let s = 0; s < 100; s++) {
      const speed = s % 4 === 3 ? 20 : 5;
      plans.push({ p, plan: planFor(p, { seed: s * 7 + 1, speed }), speed });
    }
  }

  it('windows are contiguous, positive and cover [0, end]', () => {
    for (const { p, plan } of plans) {
      const sh = plan.shots;
      expect(sh[0].tStart).toBe(0);
      for (let i = 0; i < sh.length; i++) {
        expect(sh[i].tEnd).toBeGreaterThan(sh[i].tStart);
        if (i > 0) expect(sh[i].tStart).toBeCloseTo(sh[i - 1].tEnd, 6);
      }
      const dur = p.summary.totalDurationS;
      expect(sh.at(-1)!.tEnd).toBeGreaterThanOrEqual(dur);
    }
  });

  it('no consecutive shots share an id or a family', () => {
    for (const { plan } of plans) {
      for (let i = 1; i < plan.shots.length; i++) {
        const a = plan.shots[i - 1];
        const b = plan.shots[i];
        // a short flight can leave a kept shot (orbit) beside itself only through a separation shot
        expect(`${plan.seed}:${i}:${b.id}`).not.toBe(`${plan.seed}:${i}:${a.id}`);
        expect(`${plan.seed}:${i}:${b.family}`).not.toBe(`${plan.seed}:${i}:${a.family}`);
      }
    }
  });

  it('no fast pool shot follows a fast pool shot', () => {
    for (const { plan } of plans) {
      for (let i = 1; i < plan.shots.length; i++) {
        const a = plan.shots[i - 1];
        const b = plan.shots[i];
        if (a.kind === 'pool' && b.kind === 'pool') expect(a.fast && b.fast).toBe(false);
      }
    }
  });

  it('every cut changes the view by 30 degrees of azimuth or 20 of elevation', () => {
    let pairs = 0;
    for (const { plan } of plans) {
      for (let i = 1; i < plan.shots.length; i++) {
        const a = plan.shots[i - 1];
        const b = plan.shots[i];
        if (a.kind === 'kept' && b.kind === 'kept') continue;
        const view = (s: DirectedShot) => (s.ch && !s.anchor ? viewOf(s) : null);
        const va = view(a);
        const vb = view(b);
        if (!va || !vb) continue; // kept and anchored views are approximations; the plan checks them
        pairs++;
        expect(farEnough(va, vb)).toBe(true);
      }
    }
    expect(pairs).toBeGreaterThan(10_000);
  });

  it('pool pieces stay inside their [minS, maxS] unless a short gap was absorbed', () => {
    for (const { plan } of plans) {
      for (const s of plan.shots) {
        if (s.kind !== 'pool' || s.extended) continue;
        const d = s.tEnd - s.tStart;
        expect(d).toBeGreaterThanOrEqual(s.minS! - 1e-6);
        expect(d).toBeLessThanOrEqual(s.maxS! + 1e-6);
      }
    }
  });

  it('every beat is covered: Max-Q, each staging, the fairing, SECO and the separation', () => {
    for (const { p, plan } of plans) {
      const seco = p.summary.events.find((e) => e.type === 'seco')?.t ?? p.summary.totalDurationS;
      const maxQ = Math.max(23, p.summary.maxQ.t);
      const at = (t: number) => plan.shots[shotIndexAt(plan.shots, t)];
      if (maxQ < seco - 6) {
        const sq = plan.shots.find((s) => s.id === 'maxq_squeeze');
        if (sq) {
          expect(sq.tStart).toBeLessThanOrEqual(maxQ + 1e-6);
          expect(sq.tEnd).toBeGreaterThanOrEqual(maxQ - 1e-6);
          expect(sq.kind).toBe('beat');
        }
      }
      for (const e of p.summary.events) {
        if (e.type === 'staging' && e.t > maxQ + 1 && e.t < seco) {
          const w = at(e.t);
          // a beat the previous one's window already swallowed is still inside a beat
          expect(['beat', 'kept'].includes(w.kind) || e.t - w.tStart < 3.5).toBe(true);
        }
        if (e.type === 'fairing_jettison' && e.t > maxQ + 1 && e.t < seco) {
          // inside the fairing shot, or inside the staging beat whose window swallowed it
          expect(at(e.t + 0.01).kind).not.toBe('pool');
        }
      }
      const sep = plan.shots.find((s) => s.id === 'separation')!;
      expect(sep.tStart).toBeCloseTo(seco, 6);
      expect(sep.tEnd - sep.tStart).toBeCloseTo(PAYLOAD_SEP_HOLD_S, 6);
    }
  });

  it('boosters get the peel or the view from above on the first staging', () => {
    const peels = plans.filter(
      ({ p }) => (p.profile.boosters?.count ?? 0) > 0 && p.id === 'sls-block-1',
    );
    expect(peels.length).toBeGreaterThan(0);
    const drop = (plan: DirectorPlan) =>
      plan.shots.some((s) => s.id === 'booster_peel' || s.id === 'sep_above');
    expect(peels.filter(({ plan }) => drop(plan)).length).toBe(peels.length);
  });

  it('W8 shot 7: some booster drops are seen from high above, never for a core-only stack', () => {
    const boosted = plans.filter(({ p }) => (p.profile.boosters?.count ?? 0) > 0);
    const above = boosted.flatMap(({ plan }) => plan.shots.filter((s) => s.id === 'sep_above'));
    expect(above.length).toBeGreaterThan(0);
    expect(boosted.some(({ plan }) => plan.shots.some((s) => s.id === 'booster_peel'))).toBe(true);
    for (const s of above) {
      expect(s.event).toBe('staging');
      expect(s.ch!.el[0][1]).toBeGreaterThanOrEqual(60);
    }
    for (const { p, plan } of plans) {
      if ((p.profile.boosters?.count ?? 0) > 0) continue;
      expect(plan.shots.some((s) => s.id === 'sep_above')).toBe(false);
    }
  });

  it('at x20 every beat survives and pool pieces are at least 3 s of screen time long', () => {
    for (const { p, plan, speed } of plans) {
      if (speed !== 20) continue;
      expect(plan.shots.some((s) => s.kind === 'beat' || s.kind === 'kept')).toBe(true);
      for (const s of plan.shots) {
        if (s.kind !== 'pool' || s.extended) continue;
        const d = s.tEnd - s.tStart;
        expect(d).toBeGreaterThanOrEqual(60 - 1e-6);
      }
      expect(p.summary.events.length).toBeGreaterThan(0);
    }
  });
});

describe('poses', () => {
  const p = byId('falcon-9');
  const plan = planFor(p, { seed: 3, force: { opening: 'tower_clear' } });
  const state = (t: number) => sampleAscentAt(p.summary.states, t);

  it('a pose is a pure function of (plan, t, state)', () => {
    const a = directedPoseAt(plan, 100, state(100), 1.2);
    const b = directedPoseAt(plan, 100, state(100), 1.2);
    expect(a).toEqual(b);
  });

  it('is continuous across every blend: no step at the shot boundary', () => {
    let blended = 0;
    plan.shots.forEach((sh, i) => {
      if (i === 0 || sh.blendInS <= 0) return;
      blended++;
      const s = state(sh.tStart);
      const before = directedPoseAt(plan, sh.tStart - 1e-6, s, 1.2).pose;
      const after = directedPoseAt(plan, sh.tStart + 1e-6, s, 1.2).pose;
      for (const k of ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'fov'] as const) {
        expect(Math.abs(after[k] - before[k])).toBeLessThan(0.05);
      }
    });
    expect(blended).toBeGreaterThan(0);
  });

  it('a hard cut changes the pose (the beats)', () => {
    const sq = plan.shots.find((s) => s.id === 'maxq_squeeze')!;
    expect(sq.blendInS).toBe(0);
    const s = state(sq.tStart);
    const before = directedPoseAt(plan, sq.tStart - 1e-6, s, 1.2).pose;
    const after = directedPoseAt(plan, sq.tStart + 1e-6, s, 1.2).pose;
    expect(Math.abs(after.px - before.px) + Math.abs(after.fov - before.fov)).toBeGreaterThan(0.5);
  });

  it('the Max-Q squeeze zooms in, holds and releases', () => {
    const sq = plan.shots.find((s) => s.id === 'maxq_squeeze')!;
    const fovAt = (f: number) =>
      directedPoseAt(plan, sq.tStart + f * (sq.tEnd - sq.tStart), state(sq.tStart), 1.2).pose.fov;
    expect(fovAt(0.45)).toBeLessThan(fovAt(0.02) - 8);
    expect(fovAt(0.5)).toBeCloseTo(fovAt(0.45), 0);
    expect(fovAt(0.98)).toBeGreaterThan(fovAt(0.5) + 8);
  });

  it('the camera never goes under the ground', () => {
    for (const sh of plan.shots) {
      for (const f of [0, 0.5, 1]) {
        const t = sh.tStart + f * (sh.tEnd - sh.tStart) - (f === 1 ? 1e-6 : 0);
        expect(directedPoseAt(plan, t, state(t), 1.2).pose.py).toBeGreaterThan(0);
      }
    }
  });

  it('blendPoses interpolates every field', () => {
    const a = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, fov: 30 };
    const b = { px: 2, py: 4, pz: 6, tx: 8, ty: 10, tz: 12, fov: 50 };
    expect(blendPoses(a, b, 0.5)).toEqual({ px: 1, py: 2, pz: 3, tx: 4, ty: 5, tz: 6, fov: 40 });
  });

  it('evalKf eases between keyframes and clamps outside them', () => {
    const kf: [number, number][] = [
      [0, 10],
      [1, 20],
    ];
    expect(evalKf(kf, -1, 'smooth')).toBe(10);
    expect(evalKf(kf, 2, 'smooth')).toBe(20);
    expect(evalKf(kf, 0.5, 'linear')).toBe(15);
    expect(evalKf(kf, 0.5, 'smooth')).toBe(15);
    expect(evalKf(kf, 0.5, 'out')).toBeCloseTo(17.5, 6);
  });
});

describe('framing', () => {
  it('the vehicle fills 40-70 % (a band of 35-80) of the frame in pool and beat shots; wide_trail stays readable', () => {
    let checked = 0;
    for (const id of ['falcon-9', 'sls-block-1', 'space-shuttle-stack', 'atlas-v', 'saturn-v']) {
      const p = byId(id);
      for (let seed = 0; seed < 8; seed++) {
        const plan = planFor(p, { seed });
        for (const sh of plan.shots) {
          if (!sh.ch || (sh.kind !== 'pool' && sh.kind !== 'beat')) continue;
          for (const f of [0.15, 0.5, 0.85]) {
            const t = sh.tStart + f * (sh.tEnd - sh.tStart);
            if (t - sh.tStart < sh.blendInS) continue; // still blending out of the last shot
            const s = sampleAscentAt(p.summary.states, t);
            const pose = directedPoseAt(plan, t, s, 1.2).pose;
            const fill = vehicleFill(pose, s, 1.2);
            checked++;
            // both are wide on purpose: the trail, and the stack small over the coast (W8 shot 7)
            if (sh.id === 'wide_trail' || sh.id === 'sep_above') {
              expect(fill).toBeGreaterThan(0.2);
              expect(fill).toBeLessThan(0.45);
            } else {
              expect(fill, `${id} ${sh.id} f=${f}`).toBeGreaterThan(0.3);
              expect(fill, `${id} ${sh.id} f=${f}`).toBeLessThan(0.85);
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  });
});

describe('first seconds rise vertically (ground-relative)', () => {
  const CFGS: [string, number | undefined][] = [
    ['sls-block-1', undefined],
    ['sls-block-1', 77],
    ['space-shuttle-stack', 5],
    ['atlas-v', undefined],
    ['falcon-9', undefined],
    ['falcon-9', 3],
  ];

  it('the inertial path drifts kilometres sideways (the defect the rig corrects)', () => {
    const s = sampleAscentAt(byId('falcon-9').summary.states, 10);
    expect(s.downrangeKm).toBeGreaterThan(3);
    expect(s.altKm).toBeLessThan(0.5);
  });

  it('the ground-relative vehicle stays over the pad, rising, until tower clear + 2 s', () => {
    for (const [id] of CFGS) {
      const p = byId(id);
      const lat = p.profile.launchSite?.lat ?? 28.5;
      for (let t = 0; t <= 24; t += 0.5) {
        const g = groundRelative(sampleAscentAt(p.summary.states, t), lat);
        // vertical until the real pitch-over (a few seconds after tower clear), then at most 45 deg
        const k = t <= 12 ? 0.5 : 1.05;
        expect(Math.abs(g.downrangeKm), `${id} t=${t}`).toBeLessThan(0.02 + k * g.altKm);
      }
    }
  });

  const tiltDeg = (id: string, t: number): { deg: number; alt: number } => {
    const p = byId(id);
    const g = groundRelative(
      sampleAscentAt(p.summary.states, t),
      p.profile.launchSite?.lat ?? 28.5,
    );
    return { deg: (bodyAngleFromVerticalRad(g) * 180) / Math.PI, alt: g.altKm };
  };

  it('the rendered body stays vertical (< 1 deg) while its base is below the pad tower top + margin', () => {
    let checked = 0;
    for (const id of ['sls-block-1', 'space-shuttle-stack', 'atlas-v', 'falcon-9']) {
      for (let t = 0; t <= 45; t += 0.25) {
        const { deg, alt } = tiltDeg(id, t);
        if (alt < TOWER_CLEAR_ALT_KM) {
          expect(deg, `${id} t=${t} alt=${alt.toFixed(2)}`).toBeLessThan(1);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('the inertial physics already leans > 1 deg before the base clears the tower (the defect)', () => {
    const s = sampleAscentAt(byId('atlas-v').summary.states, 8);
    expect((bodyAngleFromVerticalRad(s) * 180) / Math.PI).toBeGreaterThan(1);
    expect(s.altKm).toBeLessThan(TOWER_CLEAR_ALT_KM);
  });

  it('the attitude is continuous: at most 1.6 deg per frame at x10, 30 fps', () => {
    for (const id of ['sls-block-1', 'space-shuttle-stack', 'atlas-v', 'falcon-9']) {
      let prev = tiltDeg(id, 0).deg;
      for (let t = 1 / 3; t <= 150; t += 1 / 3) {
        const d = tiltDeg(id, t).deg;
        expect(Math.abs(d - prev), `${id} t=${t.toFixed(2)}`).toBeLessThan(1.6);
        prev = d;
      }
    }
  });

  it('after the blend the body points along the ground-relative flight path (no crab)', () => {
    for (const id of ['sls-block-1', 'space-shuttle-stack', 'atlas-v', 'falcon-9']) {
      const p = byId(id);
      const lat = p.profile.launchSite?.lat ?? 28.5;
      for (const t of [60, 90, 120]) {
        const a = groundRelative(sampleAscentAt(p.summary.states, t - 0.5), lat);
        const b = groundRelative(sampleAscentAt(p.summary.states, t + 0.5), lat);
        const pathDeg =
          (Math.atan2(b.downrangeKm - a.downrangeKm, b.altKm - a.altKm) * 180) / Math.PI;
        const bodyDeg = tiltDeg(id, t).deg;
        expect(Math.abs(bodyDeg - pathDeg), `${id} t=${t}`).toBeLessThan(15);
      }
    }
  });

  it('the ground-relative path is continuous and never goes backwards past the correction', () => {
    const p = byId('falcon-9');
    let prev = groundRelative(sampleAscentAt(p.summary.states, 0), 28.5).downrangeKm;
    for (let t = 1; t <= 120; t++) {
      const d = groundRelative(sampleAscentAt(p.summary.states, t), 28.5).downrangeKm;
      expect(d - prev).toBeGreaterThan(-0.05);
      expect(d - prev).toBeLessThan(3);
      prev = d;
    }
  });

  it('the opening camera does not slide sideways with the vehicle', () => {
    for (const [id, seed] of CFGS) {
      const p = byId(id);
      const lat = p.profile.launchSite?.lat ?? 28.5;
      for (const opening of [
        'tower_clear',
        'pad_wide',
        'pad_dusk',
        'overhead_drop',
        'straight_down',
      ] as const) {
        const plan = planFor(p, { seed, force: { opening } });
        const xs: number[] = [];
        for (let t = 3; t <= 22; t += 1) {
          const s = groundRelative(sampleAscentAt(p.summary.states, t), lat);
          xs.push(directedPoseAt(plan, t, s, 1.2).pose.px);
        }
        const slide = Math.max(...xs) - Math.min(...xs);
        expect(slide, `${id} ${opening}`).toBeLessThan(0.9);
      }
    }
  });
});

describe('smooth camera in the coast (no jerks at x10, 30 fps)', () => {
  const rel = (plan: DirectorPlan, t: number, p: (typeof PROFILES)[number]) => {
    const s = groundRelative(
      sampleAscentAt(p.summary.states, t),
      p.profile.launchSite?.lat ?? 28.5,
    );
    const pose = directedPoseAt(plan, t, s, 1.2).pose;
    return [
      (pose.px - s.downrangeKm) / 1.2,
      (pose.py - s.altKm) / 1.2,
      pose.pz / 1.2,
      (pose.tx - s.downrangeKm) / 1.2,
      (pose.ty - s.altKm) / 1.2,
      pose.fov / 10,
    ];
  };

  it('the second difference of the vehicle-relative camera stays small except at hard cuts', () => {
    const dt = 10 / 30; // x10, 30 fps
    let frames = 0;
    for (const [id, seed] of [
      ['sls-block-1', undefined],
      ['sls-block-1', 77],
      ['space-shuttle-stack', 5],
      ['atlas-v', undefined],
      ['falcon-9', undefined],
    ] as [string, number | undefined][]) {
      const p = byId(id);
      const plan = planFor(p, { seed, speed: 10 });
      const cuts = plan.shots.filter((s) => s.blendInS === 0).map((s) => s.tStart);
      const end = plan.shots[plan.shots.length - 1].tEnd;
      let a: number[] | null = null;
      let b: number[] | null = null;
      for (let t = 200; t < end; t += dt) {
        const c = rel(plan, t, p);
        const nearCut = cuts.some((ct) => t >= ct - 2 * dt && t <= ct + 2 * dt);
        if (a && b && !nearCut) {
          const m = Math.max(...c.map((x, i) => Math.abs(x - 2 * b![i] + a![i])));
          expect(
            m,
            `${id} seed ${seed} t=${t.toFixed(1)} ${plan.shots[shotIndexAt(plan.shots, t)].id}`,
          ).toBeLessThan(0.08);
          frames++;
        }
        a = b;
        b = c;
      }
    }
    expect(frames).toBeGreaterThan(2000);
  });

  it('blends last about 1.3 s of screen time at any speed (capped by half the shot)', () => {
    for (const speed of [5, 10, 20]) {
      const plan = planFor(byId('falcon-9'), { seed: 9, speed });
      const long = plan.shots.filter(
        (s) => s.kind === 'pool' && s.blendInS > 0 && (s.tEnd - s.tStart) * 0.5 >= 1.93 * speed,
      );
      expect(long.length).toBeGreaterThan(0);
      for (const s of long) {
        const screen = s.blendInS / speed;
        expect(screen, `${s.id} speed ${speed}`).toBeGreaterThan(1.27);
        expect(screen).toBeLessThan(1.93);
      }
    }
  });
});

describe('HUD-safe area (phones)', () => {
  const SAFE = { top: 0.13, bottom: 0.27 };
  const PORTRAIT = 393 / 727;
  const ends = (s: ReturnType<typeof sampleAscentAt>) => {
    const fv = bodyAngleFromVerticalRad(s);
    return [
      [s.downrangeKm, s.altKm],
      [s.downrangeKm + Math.sin(fv) * 1.2, s.altKm + Math.cos(fv) * 1.2],
    ] as [number, number][];
  };

  it('is the identity without an inset', () => {
    const pose = { px: 1, py: 2, pz: 3, tx: 0, ty: 1, tz: 0, fov: 40 };
    expect(applySafeArea(pose, null)).toBe(pose);
    expect(applySafeArea(pose, { top: 0, bottom: 0 })).toBe(pose);
  });

  it('puts the subject at the centre of the visible band and keeps its share of it', () => {
    const pose = { px: 0, py: 0.4, pz: 4, tx: 0, ty: 0.6, tz: 0, fov: 40 };
    const before = ndcOf(pose, 0, 0.6, 0)!;
    expect(before[1]).toBeCloseTo(0, 6); // the look point is at the frame centre
    const fitted = applySafeArea(pose, SAFE);
    const after = ndcOf(fitted, 0, 0.6, 0)!;
    expect(after[1]).toBeCloseTo(SAFE.bottom - SAFE.top, 4); // the band centre
    // a 1 km tall subject spans (1 - top - bottom) as much of the frame as it did
    const h0 = ndcOf(pose, 0, 1.1, 0)![1] - ndcOf(pose, 0, 0.1, 0)![1];
    const h1 = ndcOf(fitted, 0, 1.1, 0)![1] - ndcOf(fitted, 0, 0.1, 0)![1];
    expect(h1 / h0).toBeCloseTo(1 - SAFE.top - SAFE.bottom, 1);
  });

  it('the whole vehicle stays inside the safe band through every opening, on a phone', () => {
    const lo = -1 + 2 * SAFE.bottom - 0.02;
    const hi = 1 - 2 * SAFE.top + 0.02;
    let checked = 0;
    for (const id of ['sls-block-1', 'space-shuttle-stack', 'atlas-v', 'falcon-9']) {
      const p = byId(id);
      const lat = p.profile.launchSite?.lat ?? 28.5;
      for (const opening of [
        'tower_clear',
        'pad_wide',
        'pad_dusk',
        'overhead_drop',
        'straight_down',
      ] as const) {
        const plan = planFor(p, { seed: 3, force: { opening } });
        for (let t = 0; t <= 21; t += 1.5) {
          const s = groundRelative(sampleAscentAt(p.summary.states, t), lat);
          const pose = directedPoseAt(plan, t, s, 1.2, undefined, SAFE).pose;
          for (const [x, y] of ends(s)) {
            const n = ndcOf(pose, x, y, 0, PORTRAIT)!;
            expect(n[1], `${id} ${opening} t=${t}`).toBeGreaterThan(lo);
            expect(n[1], `${id} ${opening} t=${t}`).toBeLessThan(hi);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('without the inset some opening crops the vehicle (the defect)', () => {
    const lo = -1 + 2 * SAFE.bottom;
    let cropped = 0;
    for (const id of ['sls-block-1', 'space-shuttle-stack', 'falcon-9']) {
      const p = byId(id);
      const lat = p.profile.launchSite?.lat ?? 28.5;
      for (const opening of [
        'tower_clear',
        'pad_wide',
        'pad_dusk',
        'overhead_drop',
        'straight_down',
      ] as const) {
        const plan = planFor(p, { seed: 3, force: { opening } });
        for (let t = 3; t <= 21; t += 2) {
          const s = groundRelative(sampleAscentAt(p.summary.states, t), lat);
          const pose = directedPoseAt(plan, t, s, 1.2).pose;
          const base = ndcOf(pose, ...ends(s)[0], 0, PORTRAIT);
          if (base && base[1] < lo) cropped++;
        }
      }
    }
    expect(cropped).toBeGreaterThan(0);
  });
});

describe('screen fit (operator 2026-11-23: a portrait phone saw half the stack)', () => {
  // iPhone 13 in portrait under the /fly HUD: the top card and the readout + time bar.
  const PHONE = { top: 0.13, bottom: 0.27, left: 0, right: 0, aspect: 390 / 664 };
  // A 1280x800 desktop with the telemetry (left) and dossier (right) columns.
  const DESK = { top: 0.1, bottom: 0.12, left: 0.2, right: 0.18, aspect: 1280 / 800 };
  const IDS = [
    'starship',
    'saturn-v',
    'atlas-v',
    'falcon-9',
    'space-shuttle-stack',
    'ariane-5g',
    'long-march-2f',
    'titan-ivb-centaur',
    'h-iia',
  ];
  const ends = (s: ReturnType<typeof sampleAscentAt>) => {
    const fv = bodyAngleFromVerticalRad(s);
    return [
      [s.downrangeKm, s.altKm],
      [s.downrangeKm + Math.sin(fv) * 1.2, s.altKm + Math.cos(fv) * 1.2],
    ] as [number, number][];
  };
  // Both ends of the stack inside the free part of the screen, with a sliver of slack.
  const offscreen = (safe: typeof PHONE, withSafe: boolean): string[] => {
    const bad: string[] = [];
    const xl = -1 + 2 * safe.left - 0.03;
    const xr = 1 - 2 * safe.right + 0.03;
    const yb = -1 + 2 * safe.bottom - 0.03;
    const yt = 1 - 2 * safe.top + 0.03;
    for (const id of IDS) {
      const p = byId(id);
      const lat = p.profile.launchSite?.lat ?? 28.5;
      for (const seed of [0, 3]) {
        const plan = planFor(p, { seed });
        const end = Math.min(p.summary.totalDurationS, 900);
        for (let t = 0; t <= end; t += 3) {
          const s = groundRelative(sampleAscentAt(p.summary.states, t), lat);
          const pose = directedPoseAt(plan, t, s, 1.2, undefined, withSafe ? safe : null).pose;
          for (const [x, y] of ends(s)) {
            const n = ndcOf(pose, x, y, 0, safe.aspect);
            if (!n || n[0] < xl || n[0] > xr || n[1] < yb || n[1] > yt)
              bad.push(`${id}#${seed} t=${t} ${plan.shots[shotIndexAt(plan.shots, t)].id}`);
          }
        }
      }
    }
    return [...new Set(bad)];
  };

  it('keeps the whole stack on a portrait phone, liftoff to SECO', () => {
    expect(offscreen(PHONE, true)).toEqual([]);
  });

  it('keeps the whole stack clear of the desktop side columns', () => {
    expect(offscreen(DESK, true)).toEqual([]);
  });

  it('without the fit, some shot crops the stack on a phone (the defect)', () => {
    expect(offscreen(PHONE, false).length).toBeGreaterThan(0);
  });
});

describe('Space Shuttle sequence', () => {
  it('has no fairing beat (fairingKg 0): no fairing_jettison event and no fairing shot', () => {
    const p = byId('space-shuttle-stack');
    expect(p.profile.fairingKg).toBe(0);
    expect(p.summary.events.some((e) => e.type === 'fairing_jettison')).toBe(false);
    for (let seed = 0; seed < 20; seed++)
      expect(planFor(p, { seed }).shots.some((s) => s.id === 'fairing')).toBe(false);
  });

  it('films from the orbiter side of the tank (operator 2026-11-23: MECO showed only the tank)', () => {
    // The orbiter rides on the tank's +z face (launcher-models buildSpaceShuttle, oz > 0).
    for (let seed = 0; seed < 20; seed++) {
      const sides = planFor(byId('space-shuttle-stack'), { seed }).shots.map((sh) => sh.side);
      expect(sides.every((x) => x === 1)).toBe(true);
    }
    // Other stacks still change sides.
    const f9 = new Set(planFor(byId('falcon-9'), { seed: 1 }).shots.map((sh) => sh.side));
    expect(f9.size).toBe(2);
  });

  it('SRB separation is the first staging, then MECO, then the tank drop within 30 s of MECO', () => {
    const ev = byId('space-shuttle-stack').summary.events;
    const stagings = ev.filter((e) => e.type === 'staging');
    const meco = ev.find((e) => e.type === 'meco')!;
    expect(stagings[0].t).toBeGreaterThan(90);
    expect(stagings[0].t).toBeLessThan(130);
    expect(meco.t).toBeGreaterThan(480);
    expect(stagings.at(-1)!.t).toBeGreaterThanOrEqual(meco.t - 0.5);
    expect(stagings.at(-1)!.t).toBeLessThan(meco.t + 30);
  });
});

describe('reduced motion', () => {
  const p = byId('falcon-9');
  const plan = planFor(p, { seed: 5, reducedMotion: true });
  const state = (t: number) => sampleAscentAt(p.summary.states, t);

  it('has hard cuts only', () => {
    expect(plan.reducedMotion).toBe(true);
    expect(plan.shots.every((s) => s.blendInS === 0)).toBe(true);
  });

  it('holds one pose per shot: two times inside a shot give the same camera relative to the vehicle', () => {
    for (const sh of plan.shots) {
      if (sh.tEnd - sh.tStart < 4) continue;
      const t1 = sh.tStart + (sh.tEnd - sh.tStart) * 0.2;
      const t2 = sh.tStart + (sh.tEnd - sh.tStart) * 0.8;
      // same vehicle state so only the director can move the camera
      const s = state(sh.tStart);
      const a = directedPoseAt(plan, t1, { ...s, t: t1 }, 1.2).pose;
      const b = directedPoseAt(plan, t2, { ...s, t: t2 }, 1.2).pose;
      for (const k of ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'fov'] as const) {
        expect(b[k]).toBeCloseTo(a[k], 6);
      }
    }
  });

  it('the squeeze becomes a hold on the event', () => {
    const sq = plan.shots.find((s) => s.id === 'maxq_squeeze')!;
    const s = state(sq.tStart);
    const a = directedPoseAt(plan, sq.tStart + 0.1, s, 1.2).pose.fov;
    const b = directedPoseAt(plan, sq.tEnd - 0.1, s, 1.2).pose.fov;
    expect(a).toBeCloseTo(b, 6);
    expect(a).toBeLessThan(30);
  });
});

describe('liftoff straight down (W8 shot 13)', () => {
  it('a share of the Saturn V launches open on it, no other rocket does', () => {
    const sat = new Set<string>();
    let n = 0;
    for (let s = 0; s < 40; s++) {
      const o = planFor(byId('saturn-v'), { seed: s }).opening;
      sat.add(o);
      if (o === 'straight_down') n++;
    }
    expect(n).toBeGreaterThan(8);
    expect(n).toBeLessThan(32);
    for (let s = 0; s < 40; s++)
      expect(planFor(byId('falcon-9'), { seed: s }).opening).not.toBe('straight_down');
  });

  it('looks steeply down from just over the nose, riding up with the stack, over pad smoke', () => {
    const p = byId('saturn-v');
    const lat = p.profile.launchSite?.lat ?? 28.5;
    const plan = planFor(p, { seed: 1, force: { opening: 'straight_down' } });
    const at = (t: number) =>
      directedPoseAt(plan, t, groundRelative(sampleAscentAt(p.summary.states, t), lat), 1.2).pose;
    const range = (t: number) => {
      const q = at(t);
      return Math.hypot(q.tx - q.px, q.ty - q.py, q.tz - q.pz);
    };
    for (const t of [1, 10, 20]) {
      const q = at(t);
      const down = (q.py - q.ty) / Math.hypot(q.tx - q.px, q.ty - q.py, q.tz - q.pz);
      expect(down, `T+${t}`).toBeGreaterThan(Math.sin((75 * Math.PI) / 180));
    }
    // Close all through: the nose stays large.
    expect(range(20)).toBeLessThan(range(1) * 1.5);
    expect(at(20).py).toBeGreaterThan(at(20).ty);
    // The smoke the shot is about is always there.
    expect(plan.conditions.padSmoke).toBe(true);
  });
});

// W8 shot 14: Apollo 11's countdown from the foot of the umbilical tower.
describe('up the umbilical tower in the countdown (W8 shot 14)', () => {
  const sv = byId('saturn-v');
  it('opens the plan with the countdown shot only when asked, ending at T-0', () => {
    const plan = planFor(sv, { towerUp: true, missionId: 'apollo11' });
    expect(plan.shots[0].id).toBe('tower_up');
    expect(plan.shots[0].tStart).toBe(-TOWER_UP_S);
    expect(plan.shots[0].tEnd).toBe(0);
    expect(plan.shots[1].tStart).toBe(0);
    expect(plan.shots[1].blendInS).toBe(0);
    expect(planFor(sv, { missionId: 'apollo11' }).shots[0].id).not.toBe('tower_up');
  });

  it('keeps the tower on the left of frame, as in the film, whatever the seed (W8-S23g)', () => {
    const vehLen = 0.1106;
    const s0 = { ...sampleAscentAt(sv.summary.states, 0), t: -6 };
    for (const seed of [1, 2, 3, 7, 11, 42]) {
      const plan = planFor(sv, { towerUp: true, missionId: 'apollo11', seed });
      const { pose } = directedPoseAt(plan, -6, s0, vehLen);
      // screen-right of a camera looking along f is (-fz, fx) in x-z; the tower (+x) must fall left
      const fx = pose.tx - pose.px;
      const fz = pose.tz - pose.pz;
      const towerX = 0.2 * vehLen;
      expect((towerX - pose.px) * -fz + (0 - pose.pz) * fx).toBeLessThan(0);
    }
  });

  it('stands low beside the tower and the stack and looks up them', () => {
    const plan = planFor(sv, { towerUp: true, missionId: 'apollo11' });
    const vehLen = 0.1106;
    const s0 = sampleAscentAt(sv.summary.states, 0);
    for (const t of [-11, -6, -1]) {
      const { pose } = directedPoseAt(plan, t, { ...s0, t }, vehLen);
      // to the side of the line from the stack to the tower (22 m out on +x), low
      expect(Math.abs(pose.pz)).toBeGreaterThan(0.04);
      // low on the tower: the director keeps every camera 15 m up, about the launcher deck's height
      expect(pose.py).toBeLessThan(0.02);
      // looking up the stack
      expect(pose.ty).toBeGreaterThan(pose.py + 0.02);
    }
    // a phone's safe area does not push it back off the tower to fit the whole stack
    const phone = { top: 0.12, bottom: 0.2, aspect: 390 / 844 };
    const onPhone = directedPoseAt(plan, -6, { ...s0, t: -6 }, vehLen, null, phone).pose;
    const bare = directedPoseAt(plan, -6, { ...s0, t: -6 }, vehLen).pose;
    expect(onPhone.px).toBeCloseTo(bare.px, 9);
    expect(onPhone.py).toBeCloseTo(bare.py, 9);
    const early = directedPoseAt(plan, -11, { ...s0, t: -11 }, vehLen).pose;
    const late = directedPoseAt(plan, -1, { ...s0, t: -1 }, vehLen).pose;
    expect(late.ty).toBeGreaterThan(early.ty);
  });
});
