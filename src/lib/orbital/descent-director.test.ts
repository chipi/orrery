import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  buildDescentShots,
  CRANE_AFTER_S,
  descentPoseAt,
  GROUND_SHOT_AFTER_HOVER_S,
  GROUND_SHOT_S,
  IMPACT_CLOSE_S,
  LEG_AFTER_S,
  LEG_SHOT_S,
  SELFIE_SHOT_S,
  SHADOW_SHOT_S,
  STILL_SHOT_S,
  shotAt,
} from './descent-director';

const EVENTS = [
  { type: 'parachute_deploy', t: 248 },
  { type: 'heatshield_sep', t: 268 },
  { type: 'backshell_sep', t: 354 },
  { type: 'skycrane_lower', t: 410 },
  { type: 'touchdown', t: 435 },
];
const shots = buildDescentShots(439, EVENTS, 'curiosity');
const subject = { core: { cy: 0.3, r: 0.6 }, whole: { cy: 3, r: 4 } };

describe('descent director', () => {
  it('covers the whole descent with back-to-back shots and an open landed shot', () => {
    expect(shots[0].t0).toBe(0);
    for (let i = 1; i < shots.length; i++) expect(shots[i].t0).toBeCloseTo(shots[i - 1].t1, 6);
    expect(shots[shots.length - 1].t1).toBe(Infinity);
  });

  it('cuts on every beat, with the shot that suits it', () => {
    expect(shots.find((s) => s.t0 === 248)?.kind).toBe('under'); // look up at the canopy
    expect(shots.find((s) => s.t0 === 354)?.kind).toBe('pullOut'); // backshell flies off
  });

  it('films the last seconds from the ground, ending at touchdown', () => {
    const g = shotAt(shots, 435 - 5);
    expect(g.kind).toBe('ground');
    expect(g.t0).toBeCloseTo(435 - GROUND_SHOT_S, 6);
    expect(g.t1).toBe(435);
  });

  it("holds Chang'e 3's hover close and leaves the ground shot only the last seconds", () => {
    const ev = [
      { type: 'retro_ignition', t: 0 },
      { type: 'hover', t: 606 },
      { type: 'engine_cutoff', t: 708 },
      { type: 'touchdown', t: 712 },
    ];
    const list = buildDescentShots(760, ev, 'change3');
    expect(shotAt(list, 606).kind).toBe('close');
    expect(shotAt(list, 606).t0).toBe(606);
    expect(shotAt(list, 712 - 2).t0).toBeCloseTo(712 - GROUND_SHOT_AFTER_HOVER_S, 6);
    expect(shotAt(list, 712 - 2).kind).toBe('ground');
  });

  it("a capsule's ground shot sits it low in a wider frame, the canopy's risers above it", () => {
    const t = 435 - 5;
    const subj = { core: { cy: 0, r: 2 }, whole: { cy: 0, r: 4 } };
    const capsule = descentPoseAt(shots, t, { ...subj, capsule: true }, 0.05, 1.6);
    expect(capsule.target[1]).toBeGreaterThan(subj.core.cy + subj.core.r);
    // wide: a fifth of the frame for the capsule (it was compared with the lander's long lens,
    // which shot 3 replaced with a wide low one)
    expect(capsule.fov).toBeGreaterThan(40);
  });

  it('varies the shots: no kind twice in a row, several kinds over the descent', () => {
    for (let i = 1; i < shots.length; i++) expect(shots[i].kind).not.toBe(shots[i - 1].kind);
    expect(new Set(shots.map((s) => s.kind)).size).toBeGreaterThanOrEqual(5);
  });

  it('never puts the camera under the ground, even for a shot from below near touchdown', () => {
    for (let t = 0; t < 500; t += 0.5) {
      const alt = 0.2; // low the whole way: a shot from below would go under the ground
      const pose = descentPoseAt(shots, t, subject, alt, 16 / 9);
      expect(pose.pos[1]).toBeGreaterThan(-alt);
    }
  });

  it('is a function of time alone: a scrub lands on the pose play shows', () => {
    const a = descentPoseAt(shots, 300, subject, 2, 16 / 9);
    descentPoseAt(shots, 120, subject, 5, 16 / 9);
    expect(descentPoseAt(shots, 300, subject, 2, 16 / 9)).toEqual(a);
  });

  it('backs off on a phone so the subject still fits the narrow frame', () => {
    const t = shots.find((s) => s.kind === 'orbit')!.t0 + 1;
    const d = (aspect: number) => Math.hypot(...descentPoseAt(shots, t, subject, 50, aspect).pos);
    expect(d(9 / 19.5)).toBeGreaterThan(d(16 / 9) * 1.5);
  });

  // Operator 2026-11-25: on desktop Curiosity's backshell hung below the frame under its chute.
  it('keeps the craft in frame under a tall canopy, on desktop as on a phone', () => {
    const tall = { core: { cy: 0.3, r: 0.6 }, whole: { cy: 15, r: 16 } };
    const bottom = [0, tall.core.cy - tall.core.r, 0];
    for (const aspect of [16 / 10, 9 / 19.5]) {
      for (const sh of shots.filter((s) => s.kind === 'under')) {
        const pose = descentPoseAt(shots, (sh.t0 + sh.t1) / 2, tall, 50, aspect);
        const look = pose.target.map((v, i) => v - pose.pos[i]);
        const to = bottom.map((v, i) => v - pose.pos[i]);
        const cos =
          look.reduce((a, v, i) => a + v * to[i], 0) / (Math.hypot(...look) * Math.hypot(...to));
        expect(Math.acos(cos) / (Math.PI / 180), `t${sh.t0} aspect ${aspect}`).toBeLessThan(
          pose.fov / 2,
        );
      }
    }
  });
});

describe('descent director: an airbag landing', () => {
  const BALL = [
    { type: 'parachute_deploy', t: 195 },
    { type: 'bridle_lower', t: 236 },
    { type: 'bridle_cut', t: 327 },
    { type: 'touchdown', t: 329 },
    { type: 'at_rest', t: 382 },
    { type: 'petals_open', t: 390 },
  ];
  const ball = buildDescentShots(396, BALL, 'mars-pathfinder');

  it('cuts under the lander as it slides down the bridle', () => {
    expect(ball.find((s) => s.t0 === 236)?.kind).toBe('under');
  });

  it('keeps the ground shot through the bounces and roll, to rest', () => {
    const g = shotAt(ball, 350);
    expect(g.kind).toBe('ground');
    expect(g.t1).toBe(382);
  });

  it('holds close on the petals as they open, then circles the landed craft', () => {
    const c = shotAt(ball, 391);
    expect(c.kind).toBe('close');
    expect(c.t0).toBe(382);
    expect(c.t1).toBe(398);
    expect(shotAt(ball, 400).kind).toBe('orbit');
  });
});

describe('an impact (Hakuto-R)', () => {
  const CRASH = [
    { type: 'engine_cutoff', t: 140 },
    { type: 'touchdown', t: 201 },
  ];
  const list = buildDescentShots(201, CRASH, 'hakuto-r-m1', { impact: true });

  it('follows the falling craft close to contact, not from the ground kilometres below', () => {
    const last = shotAt(list, 200.9);
    expect(last.kind).toBe('close');
    expect(last.t0).toBeCloseTo(201 - IMPACT_CLOSE_S, 6);
    expect(shotAt(list, 201 - GROUND_SHOT_S + 1).kind).not.toBe('ground');
  });

  it('circles the wreck from the contact on, as any landing does', () => {
    expect(shotAt(list, 205).kind).toBe('orbit');
  });

  it('leaves a landing without an impact on the ground shot for its last seconds', () => {
    const soft = buildDescentShots(201, CRASH, 'hakuto-r-m1');
    expect(shotAt(soft, 201 - GROUND_SHOT_S + 1).kind).toBe('ground');
  });
});

describe('the shadow shot (W8 shot 4)', () => {
  const LANDING = [{ type: 'touchdown', t: 600 }];
  const sunAz = 0.44;
  const shots = buildDescentShots(600, LANDING, 'blue-ghost-m1', { shadow: { sunAz } });
  const shadow = shots.find((s) => s.kind === 'shadow')!;

  it('plays in the landed hold for SHADOW_SHOT_S, then the landed orbit', () => {
    expect(shadow.t0).toBe(600);
    expect(shadow.t1).toBe(600 + SHADOW_SHOT_S);
    expect(shotAt(shots, 600 + SHADOW_SHOT_S + 1).kind).toBe('orbit');
  });

  it('only when the facts allow it', () => {
    expect(buildDescentShots(600, LANDING, 'blue-ghost-m1').some((s) => s.kind === 'shadow')).toBe(
      false,
    );
  });

  it('looks down-sun along the shadow, from the deck, tilting up to the horizon', () => {
    const at = (t: number) => descentPoseAt(shots, t, subject, 0, 1.6);
    const dirOf = (p: ReturnType<typeof at>) => [
      p.target[0] - p.pos[0],
      p.target[1] - p.pos[1],
      p.target[2] - p.pos[2],
    ];
    const first = at(600.01);
    const last = at(600 + SHADOW_SHOT_S - 0.01);
    const d0 = dirOf(first);
    // Horizontal aim opposite the sun.
    const aim = Math.atan2(d0[0], d0[2]);
    expect(Math.cos(aim - (sunAz + Math.PI))).toBeGreaterThan(0.99);
    // Down at the shadow first, up past level at the end.
    expect(d0[1]).toBeLessThan(0);
    expect(dirOf(last)[1]).toBeGreaterThan(0);
    // On the deck: above the craft's centre, on the sun's side of it.
    expect(first.pos[1]).toBeGreaterThan(subject.core.cy);
    expect(first.pos[0] * Math.sin(sunAz) + first.pos[2] * Math.cos(sunAz)).toBeGreaterThan(0);
  });
});

describe('the sky crane from above (W8 shot 12)', () => {
  const EV = [
    { type: 'parachute_deploy', t: 200 },
    { type: 'skycrane_lower', t: 380 },
    { type: 'touchdown', t: 400 },
  ];
  const crane = { stageY: 7, roverY: 0.4 };
  const sub = { ...subject, crane };

  it('films the lowering from the stage to just past touchdown, only with that camera', () => {
    const shots = buildDescentShots(400, EV, 'perseverance', { crane: true });
    const c = shots.find((s) => s.kind === 'crane')!;
    expect(c.t0).toBe(380);
    expect(c.t1).toBe(400 + CRANE_AFTER_S);
    expect(buildDescentShots(400, EV, 'curiosity').some((s) => s.kind === 'crane')).toBe(false);
  });

  it('looks down the bridles from just under the stage, past the rover', () => {
    const shots = buildDescentShots(400, EV, 'perseverance', { crane: true });
    const p = descentPoseAt(shots, 390, sub, 0.02, 1.6);
    expect(p.pos[1]).toBeLessThan(crane.stageY);
    expect(p.pos[1]).toBeGreaterThan(crane.stageY - 1);
    const d = [p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]];
    // Steeply down: within about 15 degrees of straight down.
    expect(-d[1] / Math.hypot(d[0], d[1], d[2])).toBeGreaterThan(Math.cos((15 * Math.PI) / 180));
  });
});

// W8 shot 3, landing in its own dust: low and close, the ground under the craft well into the
// frame, so the sheets of dust race out across it toward the lens (For All Mankind's LM; on the
// Moon they stay flat, on Mars they billow). From 9 craft radii off and aimed at the craft's
// centre the ground was a strip at the frame's foot and the dust a line on the horizon.
describe('the ground shot sees the dust', () => {
  const project = (pose: ReturnType<typeof descentPoseAt>, aspect: number, p: number[]) => {
    const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.001, 1e4);
    cam.position.set(...pose.pos);
    cam.lookAt(...pose.target);
    cam.updateMatrixWorld(true);
    return new THREE.Vector3(...p).project(cam);
  };
  const lander = { core: { cy: 0.36, r: 0.5 }, whole: { cy: 0.36, r: 0.5 } };
  for (const aspect of [1.6, 390 / 844]) {
    it(`aspect ${aspect.toFixed(2)}: ground in the lower frame, craft whole, camera low and close`, () => {
      for (const alt of [2, 0.6, 0.2, 0.05]) {
        const pose = descentPoseAt(shots, 435 - 3, lander, alt, aspect);
        // camera above the ground, within about five craft radii, low
        expect(pose.pos[1]).toBeGreaterThan(-alt);
        expect(pose.pos[1]).toBeLessThan(-alt + lander.core.r * 0.5);
        if (alt < 1) expect(Math.hypot(pose.pos[0], pose.pos[2])).toBeLessThan(lander.core.r * 6.5);
        // the craft's top and its feet in frame
        for (const y of [lander.core.cy + lander.core.r, lander.core.cy - lander.core.r]) {
          const s = project(pose, aspect, [0, y, 0]);
          expect(Math.abs(s.y), `alt ${alt} y ${y}`).toBeLessThan(0.95);
        }
        // the ground under the craft (where the dust leaves) well below the frame's centre
        if (alt < 1)
          expect(project(pose, aspect, [0, -alt, 0]).y, `alt ${alt}`).toBeLessThan(-0.25);
      }
    });
  }
});

// W8 shot 5: IM-1's released frames look down a landing leg at the regolith in the last metres.
describe('the leg camera (W8 shot 5)', () => {
  const EV = [
    { type: 'retro_ignition', t: 0 },
    { type: 'touchdown', t: 262 },
    { type: 'at_rest', t: 268 },
  ];
  const leg = {
    hip: [0.4, 0.2, 0.7] as [number, number, number],
    foot: [0.9, -0.4, 1.5] as [number, number, number],
  };

  it('cuts to the leg for the last seconds, through contact, only where the craft had one', () => {
    const shots = buildDescentShots(272, EV, 'im-1', { leg: true });
    const l = shots.find((s) => s.kind === 'leg')!;
    expect(l.t0).toBeCloseTo(262 - LEG_SHOT_S, 6);
    expect(l.t1).toBeCloseTo(262 + LEG_AFTER_S, 6);
    // the ground shot still opens the end, and takes the craft on to rest
    expect(shotAt(shots, 262 - LEG_SHOT_S - 2).kind).toBe('ground');
    expect(shotAt(shots, 266).kind).toBe('ground');
    for (let i = 1; i < shots.length; i++) expect(shots[i].t0).toBeCloseTo(shots[i - 1].t1, 6);
    expect(buildDescentShots(272, EV, 'im-1').some((s) => s.kind === 'leg')).toBe(false);
  });

  it.each([1.6, 390 / 844])(
    'rides beside the hip and sees the footpad low in frame (aspect %f)',
    (aspect) => {
      const shots = buildDescentShots(272, EV, 'im-1', { leg: true });
      const p = descentPoseAt(shots, 262 - 3, { ...subject, leg }, 0.3, aspect);
      const cam = new THREE.PerspectiveCamera(p.fov, aspect, 0.001, 100);
      cam.position.set(...p.pos);
      cam.lookAt(...p.target);
      cam.updateMatrixWorld();
      // mounted on the craft: within a leg's length of the hip, above the footpad
      expect(
        Math.hypot(p.pos[0] - leg.hip[0], p.pos[1] - leg.hip[1], p.pos[2] - leg.hip[2]),
      ).toBeLessThan(
        0.85 *
          Math.hypot(leg.foot[0] - leg.hip[0], leg.foot[1] - leg.hip[1], leg.foot[2] - leg.hip[2]),
      );
      expect(p.pos[1]).toBeGreaterThan(leg.foot[1]);
      const foot = new THREE.Vector3(...leg.foot).project(cam);
      expect(Math.abs(foot.x)).toBeLessThan(0.9);
      expect(foot.y).toBeLessThan(0);
      expect(foot.y).toBeGreaterThan(-0.95);
      // looking down at the ground, not out at the sky
      expect(p.target[1]).toBeLessThan(p.pos[1]);
    },
  );
});

// W8 shot 15: AS15-88-11866, the LM, flag and rover from the ground at chest height.
describe('the Apollo surface still (W8 shot 15)', () => {
  const EV = [
    { type: 'retro_ignition', t: 0 },
    { type: 'touchdown', t: 740 },
  ];
  const m = 0.08;

  it('holds a still after touchdown, only where the facts allow, then the landed orbit', () => {
    const shots = buildDescentShots(740, EV, 'apollo15', { still: { sunAz: 0.3 } });
    const st = shots.find((x) => x.kind === 'still')!;
    expect(st.t0).toBeGreaterThanOrEqual(740);
    expect(st.t1 - st.t0).toBe(STILL_SHOT_S);
    expect(shots[shots.length - 1].kind).toBe('orbit');
    expect(buildDescentShots(740, EV, 'apollo15').some((x) => x.kind === 'still')).toBe(false);
  });

  it('stands to the front of the LM even with the sun behind it', () => {
    const shots = buildDescentShots(740, EV, 'apollo15', { still: { sunAz: 3 } });
    expect(Math.abs(shots.find((x) => x.kind === 'still')!.az)).toBeLessThanOrEqual(0.7);
  });

  it.each([1.6, 390 / 844])(
    'at chest height, the LM, flag and rover in frame (aspect %f)',
    (aspect) => {
      const shots = buildDescentShots(740, EV, 'apollo15', { still: { sunAz: 0.3 } });
      const st = shots.find((x) => x.kind === 'still')!;
      const alt = 0.02;
      const p = descentPoseAt(shots, st.t0 + 2, { ...subject, metre: m }, alt, aspect);
      expect(p.pos[1] + alt).toBeCloseTo(1.4 * m, 6);
      const cam = new THREE.PerspectiveCamera(p.fov, aspect, 0.001, 100);
      cam.position.set(...p.pos);
      cam.lookAt(...p.target);
      cam.updateMatrixWorld();
      // the LM's top (7 m), the flag (left of the ladder) and the rover (to the right), in metres
      for (const [x, y, z] of [
        [0, 7, 0],
        [-3.2, 2.4, 6.5],
        [6.5, 1.1, 5],
        [0, 0, 0],
      ]) {
        const q = new THREE.Vector3(x * m, y * m - alt, z * m).project(cam);
        expect(Math.abs(q.x)).toBeLessThan(0.95);
        expect(Math.abs(q.y)).toBeLessThan(0.95);
      }
    },
  );
});

// W8 shot 11: Curiosity's MAHLI selfies, the rover from its own arm over the plain.
describe('the rover selfie (W8 shot 11)', () => {
  const EV = [
    { type: 'skycrane_lower', t: 410 },
    { type: 'touchdown', t: 435 },
  ];
  const m = 0.3;

  it('holds a selfie after touchdown only where the rover had the arm camera', () => {
    const shots = buildDescentShots(439, EV, 'curiosity', { selfie: true });
    const sf = shots.find((x) => x.kind === 'selfie')!;
    expect(sf.t0).toBeGreaterThanOrEqual(435);
    expect(sf.t1 - sf.t0).toBe(SELFIE_SHOT_S);
    expect(buildDescentShots(439, EV, 'curiosity').some((x) => x.kind === 'selfie')).toBe(false);
  });

  it.each([1.6, 390 / 844])(
    'from arm height in front, the whole rover and the horizon (aspect %f)',
    (aspect) => {
      const shots = buildDescentShots(439, EV, 'curiosity', { selfie: true });
      const sf = shots.find((x) => x.kind === 'selfie')!;
      const alt = 0.01;
      const p = descentPoseAt(shots, sf.t0 + 2, { ...subject, metre: m }, alt, aspect);
      expect(p.pos[1] + alt).toBeGreaterThan(1.8 * m);
      expect(p.pos[1] + alt).toBeLessThan(2.5 * m);
      expect(p.pos[2]).toBeGreaterThan(0); // the arm's side, the front
      const cam = new THREE.PerspectiveCamera(p.fov, aspect, 0.001, 100);
      cam.position.set(...p.pos);
      cam.lookAt(...p.target);
      cam.updateMatrixWorld();
      // the rover's corners (wheels 1.4 m out, 1 m fore and aft) and its mast top (2.2 m)
      for (const [x, y, z] of [
        [1.4, 0, 1],
        [-1.4, 0, 1],
        [1.4, 0, -1],
        [-1.4, 0, -1],
        [0.6, 2.2, 0.9],
      ]) {
        const q = new THREE.Vector3(x * m, y * m - alt, z * m).project(cam);
        expect(Math.abs(q.x)).toBeLessThan(0.97);
        expect(Math.abs(q.y)).toBeLessThan(0.97);
      }
    },
  );
});
