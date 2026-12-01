// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import {
  expandDockingProfile,
  isValidDockingProfile,
  type DockingProfile,
  type DockingProfileRaw,
} from '$lib/fly/docking-profile';
import { parseGet } from '$lib/fly/return-profile';
import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';
import {
  createFlyDocking,
  dockingBeatsFor,
  dockingEnd,
  dockingMetAt,
  dockingMetIsEstimate,
  dockingRolls,
  dockingSteps,
  dockingSunDir,
  portFacing,
  uprightAsTarget,
  dockingYaw,
} from './fly-docking-scene';
import { buildTiangong } from './tiangong-station';
import { buildMir } from './mir-station';
import { buildSalyut7 } from './salyut7-station';
import { SHOWCASE as FREIGHTERS } from './showcase/station-freighters';
import { SHOWCASE as CLASSIC, buildSoyuz19 } from './showcase/capsules-classic';
import { buildShuttleWithOds } from './showcase/orbiter-ods';
import { buildIss, buildShowcaseCraft, ZVEZDA_AFT_X } from './iss-station';
import { SHOWCASE } from './showcase/capsules-commercial';

const root = resolve(__dirname, '../../..');
const json = (p: string): unknown => JSON.parse(readFileSync(resolve(root, p), 'utf-8'));
const raw = json('static/data/docking-profiles/crew-dragon-demo-2.json') as DockingProfileRaw;
const p: DockingProfile = expandDockingProfile(raw);
const step = (id: string) => dockingSteps(p).find((s) => s.id === id)!;

const build = () =>
  createFlyDocking(p, {
    station: buildIss({ date: p.stationDate }),
    chaser: SHOWCASE['crew-dragon'].build(),
    visitor: buildShowcaseCraft,
  });

describe('the docking profile (W9)', () => {
  it('Demo-2 validates, and a capture before the burn ends does not', () => {
    expect(isValidDockingProfile(raw)).toBe(true);
    expect(isValidDockingProfile({ ...raw, captureMet: '16:48:30.0' })).toBe(false);
    expect(isValidDockingProfile({ ...raw, hardDockMet: raw.captureMet })).toBe(false);
    const outward = [...raw.holds].reverse();
    expect(isValidDockingProfile({ ...raw, holds: outward })).toBe(false);
  });

  it('the METs are the sourced UTC times less the launch', () => {
    const l = Date.parse(raw.launchZeroUtc);
    const met = (utc: string) => (Date.parse(utc) - l) / 1000;
    expect(parseGet(raw.lastBurn!.met)).toBe(met('2020-05-31T12:11:00Z'));
    expect(p.captureS).toBe(met('2020-05-31T14:16:00Z'));
    expect(p.hardDockS).toBe(met('2020-05-31T14:27:00Z'));
  });
});

describe('the docking: clock and beats', () => {
  it('passes through the sourced times, never runs back, and marks estimates', () => {
    expect(dockingMetAt(step('burn').t0, p)).toBeCloseTo(p.lastBurnS!, 6);
    expect(dockingMetAt(step('capture').t0, p)).toBeCloseTo(p.captureS, 6);
    expect(dockingMetAt(step('retract').t1, p)).toBeCloseTo(p.hardDockS!, 6);
    let prev = -Infinity;
    for (let t = 0; t <= dockingEnd(p); t += 0.25) {
      const m = dockingMetAt(t, p);
      expect(m).toBeGreaterThan(prev);
      prev = m;
    }
    expect(dockingMetIsEstimate(step('to:wp1').t0 + 1, p)).toBe(true);
    expect(dockingMetIsEstimate(step('burn').t0 + 1, p)).toBe(false);
    expect(dockingMetIsEstimate(step('retract').t0 + 1, p)).toBe(false);
  });

  it('plays the waypoints, the hold, contact and the hard capture in order', () => {
    expect(dockingBeatsFor(p).map((b) => b.id)).toEqual([
      'establish',
      'burn',
      'wp0',
      'wp1',
      'wp2',
      'hold',
      'final',
      'capture',
      'hardDock',
    ]);
  });
});

describe('the docking: geometry', () => {
  const d = build();
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    const port = d.parts.chaser.getObjectByName('docking-port')!;
    return port.getWorldPosition(new THREE.Vector3());
  };
  const stationPort = () => d.parts.port.getWorldPosition(new THREE.Vector3());

  it('the station is drawn as of 31 May 2020', () => {
    const s = d.parts.station;
    const vis = (name: string) => {
      let o: THREE.Object3D | null = s.getObjectByName(name) ?? null;
      while (o) {
        if (!o.visible) return false;
        o = o.parent;
      }
      return true;
    };
    // PMA-2 with IDA-2 on Harmony's forward port is part of the model now
    expect(vis('pma2')).toBe(true);
    let nauka = 0;
    let dock = 0;
    s.traverse((o) => {
      if (o.userData.moduleId === 'nauka' && o.visible) nauka++;
      if (String(o.userData.animModuleId ?? '').startsWith('dock-') && o.visible) dock++;
    });
    expect(nauka).toBe(0);
    expect(dock).toBe(0);
    const count = (pred: (o: THREE.Object3D) => boolean) => {
      let n = 0;
      s.traverse((o) => {
        if (pred(o) && o.visible) n++;
      });
      return n;
    };
    expect(count((o) => o.userData.moduleId === 'harmony')).toBeGreaterThan(0);
    // Pirs still on Zvezda's nadir port; no iROSA (June 2021), no Bishop (December 2020)
    expect(count((o) => o.userData.moduleId === 'pirs')).toBeGreaterThan(0);
    expect(count((o) => o.name.startsWith('irosa_'))).toBe(0);
    expect(count((o) => o.userData.animModuleId === 'add-bishop')).toBe(0);
    // the ships docked that day on their ports: Soyuz MS-16 above Poisk, Progress 74 below Pirs,
    // Progress 75 behind Zvezda's aft end
    const at = (port: string) =>
      new THREE.Box3()
        .setFromObject(s.getObjectByName(`neighbour-${port}`)!)
        .getCenter(new THREE.Vector3());
    expect(at('poisk-zenith').y).toBeGreaterThan(8);
    expect(at('pirs-nadir').y).toBeLessThan(-8);
    expect(at('zvezda-aft').x).toBeLessThan(ZVEZDA_AFT_X - 2);
    // HTV-9 under Harmony
    expect(at('harmony-nadir').y).toBeLessThan(-4);
  });

  it('the rings meet at contact, the waypoints sit at their ranges, the ring retracts', () => {
    d.update(step('capture').t0, 16 / 9);
    expect(ring().distanceTo(stationPort())).toBeLessThan(0.02);
    d.update(step('to:wp2').t1, 16 / 9);
    expect(ring().distanceTo(stationPort())).toBeCloseTo(20, 1);
    d.update(step('to:wp1').t1, 16 / 9);
    expect(ring().distanceTo(stationPort())).toBeCloseTo(220, 0);
    d.update(step('to:wp0').t1, 16 / 9);
    // WP0 400 m below the station's centre line
    expect(stationPort().y - ring().y).toBeCloseTo(400, 0);
    d.update(dockingEnd(p), 16 / 9);
    expect(stationPort().x - ring().x).toBeCloseTo(0.3, 3);
  });

  it('the capsule stays clear of the station until it touches the port', () => {
    const body = new THREE.Box3();
    const station = new THREE.Box3().setFromObject(d.parts.station);
    for (let t = 0; t < step('capture').t0; t += 0.5) {
      d.update(t, 16 / 9);
      d.scene.updateMatrixWorld(true);
      body.makeEmpty();
      d.parts.chaser.traverse((o) => {
        let a: THREE.Object3D | null = o;
        while (a && a.name !== 'nose-cone') a = a.parent;
        if (!a && (o as THREE.Mesh).isMesh) body.expandByObject(o, true);
      });
      const nose = new THREE.Box3().setFromObject(d.parts.chaser.getObjectByName('nose-cone')!);
      // the open nose cone stands beside the port, clear of PMA-2 and IDA-2 with its targets
      const sp = stationPort();
      const adapters = new THREE.Box3(
        new THREE.Vector3(sp.x - 3, sp.y - 0.95, sp.z - 1.3),
        new THREE.Vector3(sp.x, sp.y + 0.95, sp.z + 1.3),
      );
      expect(nose.intersectsBox(adapters), `t=${t} nose`).toBe(false);
      if (t < step('to:wp1').t1) {
        expect(body.intersectsBox(station), `t=${t}`).toBe(false);
      } else {
        // on the axis ahead: the ring and its guide petals are the capsule's front (the petals
        // reach past the ring face, as the station's do, and mesh with them), the rest behind
        expect(body.min.x, `t=${t}`).toBeGreaterThan(stationPort().x - 0.35);
      }
    }
  });
});

describe('the docking: framing', () => {
  const d = build();
  const eases = dockingSteps(p).map((s) => s.t0);
  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    it(`at ${w}x${h}: the craft is in frame, and the port once it is near`, () => {
      for (let t = 0; t <= d.end; t += 0.5) {
        const pose = d.update(t, w / h);
        d.scene.updateMatrixWorld(true);
        d.camera.updateMatrixWorld(true);
        if (eases.some((s0) => t >= s0 && t < s0 + 1.8)) continue;
        const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
        const subjects = [c];
        if (pose.rangeM < 60) subjects.push(d.parts.port.getWorldPosition(new THREE.Vector3()));
        for (const s of subjects) {
          const ndc = s.clone().project(d.camera);
          expect(Math.abs(ndc.x), `t=${t} ${pose.beat} x`).toBeLessThan(0.9);
          expect(Math.abs(ndc.y), `t=${t} ${pose.beat} y`).toBeLessThan(0.9);
          expect(ndc.z, `t=${t} in front`).toBeLessThan(1);
        }
      }
    });
  }
});

describe('Shenzhou 12 to Tianhe (W9 step 2)', () => {
  const sraw = json('static/data/docking-profiles/shenzhou-12.json') as DockingProfileRaw;
  const sp: DockingProfile = expandDockingProfile(sraw);
  const sstep = (id: string) => dockingSteps(sp).find((s) => s.id === id)!;
  const sbuild = () =>
    createFlyDocking(sp, {
      station: buildTiangong({ date: sp.stationDate }),
      chaser: FREIGHTERS.shenzhou.build(),
      visitor: (id: string) => FREIGHTERS[id]?.build(),
    });

  it('validates; the docking is 07:54 UTC, the parking point about six hours in', () => {
    expect(isValidDockingProfile(sraw)).toBe(true);
    const l = Date.parse(sraw.launchZeroUtc);
    expect(sp.captureS).toBe((Date.parse('2021-06-17T07:54:00Z') - l) / 1000);
    expect(sp.hardDockS).toBeNull();
    expect(sp.lastBurnS).toBeNull();
    expect(dockingMetAt(sstep('to:parking').t1, sp)).toBe(6 * 3600);
    expect(dockingMetAt(sstep('capture').t0, sp)).toBeCloseTo(sp.captureS, 6);
    // no latch time in a source: the whole clock is an estimate
    for (let t = 0; t <= dockingEnd(sp); t += 0.5) expect(dockingMetIsEstimate(t, sp)).toBe(true);
    let prev = -Infinity;
    for (let t = 0; t <= dockingEnd(sp); t += 0.25) {
      const m = dockingMetAt(t, sp);
      expect(m).toBeGreaterThan(prev);
      prev = m;
    }
  });

  it('passes ahead, turns round, parks 200 m out, then closes', () => {
    expect(dockingBeatsFor(sp).map((b) => b.id)).toEqual([
      'establish',
      'uturn',
      'parking',
      'final',
      'capture',
      'latches',
    ]);
    expect(dockingYaw(sstep('uturn:parking').t0, sp)).toBeCloseTo(Math.PI, 6);
    expect(dockingYaw(sstep('uturn:parking').t1, sp)).toBeCloseTo(0, 6);
  });

  const d = sbuild();
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    return d.parts.chaser.getObjectByName('docking-port')!.getWorldPosition(new THREE.Vector3());
  };
  const port = () => d.parts.port.getWorldPosition(new THREE.Vector3());
  const nose = () => {
    // the chaser's axis: from its centre to its ring
    const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
    return ring().sub(c).normalize();
  };

  it('Tianzhou-2 sits on the aft port, Tianhe 16.6 m long', () => {
    const tz = new THREE.Box3().setFromObject(
      d.parts.station.getObjectByName('neighbour-tianhe-aft')!,
    );
    expect(port().x - tz.max.x).toBeCloseTo(16.6, 0);
    expect(tz.getSize(new THREE.Vector3()).x).toBeCloseTo(10.6, 0);
  });

  it('nose first ahead of the station before the turn, nose to the port after it', () => {
    d.update(sstep('uturn:parking').t0 + 1, 16 / 9);
    expect(ring().x).toBeGreaterThan(port().x - 2000);
    expect(nose().x).toBeGreaterThan(0.9);
    d.update(sstep('uturn:parking').t1, 16 / 9);
    expect(ring().x).toBeGreaterThan(port().x + 200);
    expect(nose().x).toBeLessThan(-0.9);
    d.update(sstep('hold:parking').t0 + 1, 16 / 9);
    expect(ring().distanceTo(port())).toBeCloseTo(200, 0);
  });

  it('the rings meet at contact and stay together while the ring draws the craft in', () => {
    d.update(sstep('capture').t0, 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    const body0 = new THREE.Box3().setFromObject(d.parts.chaser).max.x;
    d.update(dockingEnd(sp), 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    const body1 = new THREE.Box3().setFromObject(d.parts.chaser).max.x;
    expect(body0 - body1).toBeCloseTo(0.3, 2);
  });

  it('the craft stays clear of the station until it touches the port', () => {
    const station = new THREE.Box3().setFromObject(d.parts.station);
    for (let t = 0; t < sstep('capture').t0; t += 0.25) {
      d.update(t, 16 / 9);
      d.scene.updateMatrixWorld(true);
      const body = new THREE.Box3().setFromObject(d.parts.chaser);
      if (t < sstep('final').t0) expect(body.intersectsBox(station), `t=${t}`).toBe(false);
      // the petals reach past the ring face, and mesh with the port's
      else expect(body.min.x, `t=${t}`).toBeGreaterThan(port().x - 0.35);
    }
  });

  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    it(`at ${w}x${h}: the craft is in frame, and the port once it is near`, () => {
      const eases = dockingSteps(sp).map((s) => s.t0);
      for (let t = 0; t <= d.end; t += 0.5) {
        const pose = d.update(t, w / h);
        d.scene.updateMatrixWorld(true);
        d.camera.updateMatrixWorld(true);
        if (eases.some((s0) => t >= s0 && t < s0 + 1.8)) continue;
        const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
        const subjects = [c];
        if (pose.rangeM < 60) subjects.push(port());
        for (const s of subjects) {
          const ndc = s.clone().project(d.camera);
          expect(Math.abs(ndc.x), `t=${t} ${pose.beat} x`).toBeLessThan(0.9);
          expect(Math.abs(ndc.y), `t=${t} ${pose.beat} y`).toBeLessThan(0.9);
          expect(ndc.z, `t=${t} in front`).toBeLessThan(1);
        }
      }
    });
  }
});

describe('Soyuz TM-31 to Zvezda aft (W9 step 3)', () => {
  const traw = json('static/data/docking-profiles/soyuz-tm-31.json') as DockingProfileRaw;
  const tp: DockingProfile = expandDockingProfile(traw);
  const tstep = (id: string) => dockingSteps(tp).find((s) => s.id === id)!;
  const d = createFlyDocking(tp, {
    station: buildIss({ date: tp.stationDate }),
    chaser: CLASSIC['soyuz-tm'].build(),
    visitor: buildShowcaseCraft,
  });
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    return d.parts.chaser.getObjectByName('docking-port')!.getWorldPosition(new THREE.Vector3());
  };
  const port = () => d.parts.port.getWorldPosition(new THREE.Vector3());

  it("validates; the hover and the docking are mission control's times", () => {
    expect(isValidDockingProfile(traw)).toBe(true);
    const l = Date.parse(traw.launchZeroUtc);
    expect(tp.captureS).toBeCloseTo((Date.parse('2000-11-02T09:21:40Z') - l) / 1000, 1);
    expect(dockingMetAt(tstep('to:hover').t1, tp)).toBeCloseTo(
      (Date.parse('2000-11-02T09:12:12Z') - l) / 1000,
      1,
    );
    expect(dockingBeatsFor(tp).map((b) => b.id)).toEqual([
      'establish',
      'hover',
      'final',
      'capture',
      'hardDock',
    ]);
  });

  it('the station is drawn as of 2 November 2000: Z1 and PMA-3 on Unity, no Destiny, no P6', () => {
    const s = d.parts.station;
    const shown = (pred: (o: THREE.Object3D) => boolean) => {
      let n = 0;
      s.traverse((o) => {
        if (!pred(o)) return;
        let a: THREE.Object3D | null = o;
        while (a && a.visible) a = a.parent;
        if (!a) n++;
      });
      return n;
    };
    expect(shown((o) => o.userData.moduleId === 'destiny')).toBe(0);
    expect(shown((o) => o.userData.animModuleId === 'truss-p6')).toBe(0);
    expect(shown((o) => o.userData.animModuleId === 'truss-z1')).toBeGreaterThan(0);
    expect(shown((o) => o.name === 'pma3')).toBe(1);
    expect(shown((o) => o.name === 'pma2')).toBe(1);
    expect(shown((o) => o.userData.animModuleId === 'truss-s0')).toBe(0);
  });

  it('comes in from behind along the aft axis, nose first, and the frames close', () => {
    expect(port().x).toBeCloseTo(ZVEZDA_AFT_X, 3);
    d.update(tstep('hold:hover').t0 + 1, 16 / 9);
    expect(port().x - ring().x).toBeCloseTo(150, 0);
    const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
    // its nose (the probe) toward the station, ahead of it
    expect(ring().x).toBeGreaterThan(c.x);
    d.update(tstep('capture').t0, 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    d.update(dockingEnd(tp), 16 / 9);
    expect(ring().x - port().x).toBeCloseTo(0.3, 2);
  });

  it('the craft stays clear of the station until it touches the port', () => {
    const station = new THREE.Box3().setFromObject(d.parts.station);
    for (let t = 0; t < tstep('capture').t0; t += 0.25) {
      d.update(t, 16 / 9);
      d.scene.updateMatrixWorld(true);
      const body = new THREE.Box3().setFromObject(d.parts.chaser);
      if (t < tstep('final').t0) expect(body.intersectsBox(station), `t=${t}`).toBe(false);
      // the probe reaches past the frame into the drogue
      else expect(body.max.x, `t=${t}`).toBeLessThan(port().x + 0.35);
    }
  });

  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    it(`at ${w}x${h}: the craft is in frame, and the port once it is near`, () => {
      const eases = dockingSteps(tp).map((s) => s.t0);
      for (let t = 0; t <= d.end; t += 0.5) {
        const pose = d.update(t, w / h);
        d.scene.updateMatrixWorld(true);
        d.camera.updateMatrixWorld(true);
        if (eases.some((s0) => t >= s0 && t < s0 + 1.8)) continue;
        const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
        const subjects = [c];
        if (pose.rangeM < 60) subjects.push(port());
        for (const s of subjects) {
          const ndc = s.clone().project(d.camera);
          expect(Math.abs(ndc.x), `t=${t} ${pose.beat} x`).toBeLessThan(0.9);
          expect(Math.abs(ndc.y), `t=${t} ${pose.beat} y`).toBeLessThan(0.9);
          expect(ndc.z, `t=${t} in front`).toBeLessThan(1);
        }
      }
    });
  }
});

describe('Soyuz T-15 to Mir (W9 step 4)', () => {
  const mraw = json('static/data/docking-profiles/soyuz-t-15.json') as DockingProfileRaw;
  const mp: DockingProfile = expandDockingProfile(mraw);
  const mstep = (id: string) => dockingSteps(mp).find((s) => s.id === id)!;
  const d = createFlyDocking(mp, {
    station: buildMir({ date: '1986-03-15' }),
    chaser: CLASSIC['soyuz-t'].build(),
  });
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    return d.parts.chaser.getObjectByName('docking-port')!.getWorldPosition(new THREE.Vector3());
  };
  const port = () => d.parts.port.getWorldPosition(new THREE.Vector3());
  const nose = () => {
    const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
    return ring().sub(c).normalize();
  };

  it('validates; the docking is 13:38:42 UTC on 15 March 1986', () => {
    expect(isValidDockingProfile(mraw)).toBe(true);
    const l = Date.parse(mraw.launchZeroUtc);
    expect(mp.captureS).toBeCloseTo((Date.parse('1986-03-15T13:38:42Z') - l) / 1000, 1);
    expect(dockingBeatsFor(mp).map((b) => b.id)).toEqual([
      'establish',
      'iglaOff',
      'flyaround',
      'final',
      'capture',
      'hardDock',
    ]);
    // a fly-around must end on the port's axis
    const [a, b] = mraw.holds;
    expect(isValidDockingProfile({ ...mraw, holds: [a, { ...b, from: 'below' }] })).toBe(false);
  });

  it('Igla brings it 200 m behind the core, nose forward; it flies round, nose in, to the front', () => {
    const aft = port().x - 13.13;
    d.update(mstep('to:iglaOff').t1, 16 / 9);
    expect(aft - ring().x).toBeGreaterThan(190);
    expect(Math.abs(ring().y - port().y)).toBeLessThan(1);
    expect(nose().x).toBeGreaterThan(0.9);
    // half way round: beside the station, nose toward it
    const fly = mstep('to:flyaround');
    d.update((fly.t0 + fly.t1) / 2, 16 / 9);
    const c = new THREE.Box3().setFromObject(d.parts.station).getCenter(new THREE.Vector3());
    const toStation = c.clone().sub(ring()).normalize();
    expect(nose().dot(toStation)).toBeGreaterThan(0.9);
    expect(ring().distanceTo(c)).toBeGreaterThan(100);
    d.update(fly.t1, 16 / 9);
    expect(ring().x - port().x).toBeCloseTo(60, 0);
    expect(nose().x).toBeLessThan(-0.9);
  });

  it('the probe meets the drogue at contact and the frames close', () => {
    d.update(mstep('capture').t0, 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    d.update(dockingEnd(mp), 16 / 9);
    expect(port().x - ring().x).toBeCloseTo(0.3, 2);
  });

  it('the craft stays clear of the station until it touches the port', () => {
    const station = new THREE.Box3().setFromObject(d.parts.station);
    for (let t = 0; t < mstep('capture').t0; t += 0.25) {
      d.update(t, 16 / 9);
      d.scene.updateMatrixWorld(true);
      const body = new THREE.Box3().setFromObject(d.parts.chaser);
      if (t < mstep('final').t0) expect(body.intersectsBox(station), `t=${t}`).toBe(false);
      else expect(body.min.x, `t=${t}`).toBeGreaterThan(port().x - 0.35);
    }
  });

  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    it(`at ${w}x${h}: the craft is in frame, and the port once it is near`, () => {
      const eases = dockingSteps(mp).map((s) => s.t0);
      for (let t = 0; t <= d.end; t += 0.5) {
        const pose = d.update(t, w / h);
        d.scene.updateMatrixWorld(true);
        d.camera.updateMatrixWorld(true);
        if (eases.some((s0) => t >= s0 && t < s0 + 1.8)) continue;
        const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
        const subjects = [c];
        if (pose.rangeM < 60) subjects.push(port());
        for (const s of subjects) {
          const ndc = s.clone().project(d.camera);
          expect(Math.abs(ndc.x), `t=${t} ${pose.beat} x`).toBeLessThan(0.9);
          expect(Math.abs(ndc.y), `t=${t} ${pose.beat} y`).toBeLessThan(0.9);
          expect(ndc.z, `t=${t} in front`).toBeLessThan(1);
        }
      }
    });
  }
});

describe('STS-71 to Mir (W9 step 5): the Shuttle up the R-bar to Kristall', () => {
  const sraw = json('static/data/docking-profiles/sts-71.json') as DockingProfileRaw;
  const sp: DockingProfile = expandDockingProfile(sraw);
  const sstep = (id: string) => dockingSteps(sp).find((s) => s.id === id)!;
  const d = createFlyDocking(sp, {
    station: buildMir({ date: sraw.stationDate }),
    chaser: buildShuttleWithOds(),
    visitor: (id: string) => CLASSIC[id]?.build(),
  });
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    return (
      d.parts.chaser.children[0].children[0].children[0].userData.dockingPort as THREE.Object3D
    ).getWorldPosition(new THREE.Vector3());
  };
  const port = () => d.parts.port.getWorldPosition(new THREE.Vector3());

  it('validates; the capture is 13:00:13.9 UTC on 29 June 1995, the holds at 300, 250 and 30 ft', () => {
    expect(isValidDockingProfile(sraw)).toBe(true);
    const l = Date.parse(sraw.launchZeroUtc);
    expect(sp.captureS).toBeCloseTo((Date.parse('1995-06-29T13:00:13.9Z') - l) / 1000, 1);
    expect(sraw.holds.map((h) => Math.round(h.rangeM / 0.3048))).toEqual([299, 249, 30]);
    expect(dockingBeatsFor(sp).map((b) => b.id)).toEqual([
      'establish',
      'align',
      'rbarHold',
      'hold',
      'closeIn',
      'stationkeep',
      'final',
      'capture',
      'hardDock',
    ]);
    expect(isValidDockingProfile({ ...sraw, rBar: 'yes' })).toBe(false);
  });

  it("Kristall's port faces the Earth: the Earth beyond it, the zenith the camera's up", () => {
    const earth = d.scene.getObjectByName('r-bar-sky')!;
    d.scene.updateMatrixWorld(true);
    let far = new THREE.Vector3();
    earth.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) far = o.getWorldPosition(new THREE.Vector3());
    });
    expect(far.x).toBeGreaterThan(1e4);
    expect(Math.abs(far.y)).toBeLessThan(1);
    expect(d.camera.up.x).toBe(-1);
    expect(port().x).toBeCloseTo(13.13 / 2 + 12.25, 1);
  });

  it('comes up from below and behind, then straight up the axis, the bay toward the port', () => {
    d.update(0, 16 / 9);
    expect(ring().x - port().x).toBeGreaterThan(400);
    expect(ring().y).toBeLessThan(-300);
    for (const id of ['to:align', 'to:rbarHold', 'to:stationkeep']) {
      d.update(sstep(id).t1, 16 / 9);
      expect(Math.abs(ring().y - port().y), id).toBeLessThan(0.5);
      expect(Math.abs(ring().z - port().z), id).toBeLessThan(0.5);
    }
    expect(ring().x - port().x).toBeCloseTo(9.1, 1);
    // the ODS on the side toward Mir, the orbiter beyond it (only the fin stands higher)
    const body = new THREE.Box3().setFromObject(d.parts.chaser);
    expect(body.max.x).toBeGreaterThan(ring().x + 5);
  });

  it("Soyuz TM-21 sits on Kvant-1's aft port, nose in", () => {
    d.scene.updateMatrixWorld(true);
    const soyuz = d.parts.station.getObjectByName('neighbour-mir-aft')!;
    expect(soyuz).toBeTruthy();
    const aft = (d.parts.station.userData.aftPort as THREE.Object3D).getWorldPosition(
      new THREE.Vector3(),
    );
    const probe = (soyuz.userData.dockingPort as THREE.Object3D).getWorldPosition(
      new THREE.Vector3(),
    );
    expect(probe.distanceTo(aft)).toBeLessThan(0.02);
    // the ship lies behind the port, away from the station
    expect(new THREE.Box3().setFromObject(soyuz).getCenter(new THREE.Vector3()).x).toBeLessThan(
      aft.x - 2,
    );
  });

  it('the APAS rings meet at contact and the hooks draw them together', () => {
    d.update(sstep('capture').t0, 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    d.update(dockingEnd(sp), 16 / 9);
    expect(port().x - ring().x).toBeCloseTo(0.3, 2);
  });

  it('the orbiter stays clear of the station until it touches the port, the fin beside Kristall', () => {
    const station = new THREE.Box3().setFromObject(d.parts.station);
    const boxes = (o: THREE.Object3D) => {
      const out: THREE.Box3[] = [];
      o.traverse((m) => {
        if ((m as THREE.Mesh).isMesh && m.visible) out.push(new THREE.Box3().setFromObject(m));
      });
      return out;
    };
    d.scene.updateMatrixWorld(true);
    const parts = boxes(d.parts.station);
    for (let t = 0; t < sstep('capture').t0; t += 0.25) {
      d.update(t, 16 / 9);
      d.scene.updateMatrixWorld(true);
      const body = new THREE.Box3().setFromObject(d.parts.chaser);
      if (t < sstep('final').t0) {
        expect(body.intersectsBox(station), `t=${t}`).toBe(false);
        continue;
      }
      // past the port's plane only the fin, clear of every part of the station
      for (const b of boxes(d.parts.chaser).filter((b) => b.min.x < port().x - 0.35))
        expect(
          parts.some((s) => s.intersectsBox(b)),
          `t=${t}`,
        ).toBe(false);
    }
  });

  for (const [w, h] of [
    [1280, 800],
    [390, 844],
  ]) {
    it(`at ${w}x${h}: the orbiter is in frame, and the port once it is near`, () => {
      const eases = dockingSteps(sp).map((s) => s.t0);
      for (let t = 0; t <= d.end; t += 0.5) {
        const pose = d.update(t, w / h);
        d.scene.updateMatrixWorld(true);
        d.camera.updateMatrixWorld(true);
        if (eases.some((s0) => t >= s0 && t < s0 + 1.8)) continue;
        const c = new THREE.Box3().setFromObject(d.parts.chaser).getCenter(new THREE.Vector3());
        const subjects = [c];
        if (pose.rangeM < 60) subjects.push(port());
        for (const s of subjects) {
          const ndc = s.clone().project(d.camera);
          expect(Math.abs(ndc.x), `t=${t} ${pose.beat} x`).toBeLessThan(0.9);
          expect(Math.abs(ndc.y), `t=${t} ${pose.beat} y`).toBeLessThan(0.9);
          expect(ndc.z, `t=${t} in front`).toBeLessThan(1);
        }
      }
    });
  }
});

describe('every docking profile', () => {
  it('has each beat once (the HUD keys its beat list by id)', () => {
    for (const id of [
      'crew-dragon-demo-2',
      'shenzhou-12',
      'soyuz-tm-31',
      'soyuz-t-15',
      'soyuz-t-13',
      'sts-71',
    ]) {
      const pr = expandDockingProfile(
        json(`static/data/docking-profiles/${id}.json`) as DockingProfileRaw,
      );
      const ids = dockingBeatsFor(pr).map((b) => b.id);
      expect(new Set(ids).size, `${id}: ${ids.join(' ')}`).toBe(ids.length);
    }
  });
});

describe('the Sun in the docking frame (W8-S21)', () => {
  it('puts the bearing clockwise from the flight: ahead +x, right -z, astern -x, left +z', () => {
    const v = (bearingDeg: number) => dockingSunDir({ elevDeg: 0, bearingDeg });
    expect(v(0).x).toBeCloseTo(1, 9);
    expect(v(90).z).toBeCloseTo(-1, 9);
    expect(v(180).x).toBeCloseTo(-1, 9);
    expect(v(270).z).toBeCloseTo(1, 9);
  });

  it('lifts it by its elevation, below the horizontal when negative', () => {
    expect(dockingSunDir({ elevDeg: 90, bearingDeg: 0 }).y).toBeCloseTo(1, 9);
    const low = dockingSunDir({ elevDeg: -14.4, bearingDeg: 205 });
    expect(low.y).toBeCloseTo(Math.sin((-14.4 * Math.PI) / 180), 9);
    expect(low.length()).toBeCloseTo(1, 9);
  });
});

describe('Apollo–Soyuz (W9, operator 2026-12-01)', () => {
  const raw = JSON.parse(
    readFileSync(
      resolve(__dirname, '../../../static/data/docking-profiles/apollo-soyuz.json'),
      'utf-8',
    ),
  ) as DockingProfileRaw;

  it('is a valid profile: Soyuz 19 the target, contact before the latches', () => {
    expect(isValidDockingProfile(raw)).toBe(true);
    const p = expandDockingProfile(raw);
    expect(p.target).toBe('soyuz');
    expect(p.hardDockS!).toBeGreaterThan(p.captureS);
    // the mission report: contact at 16:09:09 GMT, Apollo up at 19:50:00 GMT two days before
    expect(p.captureS).toBe(parseGet('44:19:09'));
  });

  it('lays Soyuz 19 along the flight, its APAS-75 on the origin facing ahead', () => {
    const target = uprightAsTarget(buildSoyuz19());
    target.updateMatrixWorld(true);
    const port = (target.userData.dockingPort as THREE.Object3D).getWorldPosition(
      new THREE.Vector3(),
    );
    expect(port.length()).toBeLessThan(1e-6);
    const box = new THREE.Box3().setFromObject(target);
    // the whole craft behind its port, but for the APAS petals standing proud of the ring
    expect(box.max.x).toBeLessThan(0.4);
    expect(box.min.x).toBeLessThan(-7);
  });

  it('puts the Docking Module’s port ahead of the CSM’s probe', async () => {
    const { buildApolloCsmWithDm } = await import('./showcase/astp-docking-module');
    const g = buildApolloCsmWithDm();
    g.updateMatrixWorld(true);
    const port = (g.userData.dockingPort as THREE.Object3D).getWorldPosition(new THREE.Vector3());
    const tip = g.getObjectByName('probe-tip')!.getWorldPosition(new THREE.Vector3());
    // the module is 3.15 m long, the probe 0.3 m inside its drogue (ESTIMATE)
    expect(port.y - tip.y).toBeGreaterThan(2.8);
    expect(port.y - tip.y).toBeLessThan(3.6);
  });
});

describe('Skylab 2 (W9, operator 2026-12-01)', () => {
  const raw = JSON.parse(
    readFileSync(
      resolve(__dirname, '../../../static/data/docking-profiles/skylab-2.json'),
      'utf-8',
    ),
  ) as DockingProfileRaw;

  it('is a valid profile: soft dock at 21:15 GMT, hard dock at 03:52 the next day', () => {
    expect(isValidDockingProfile(raw)).toBe(true);
    const p = expandDockingProfile(raw);
    // NASA TM X-64816: lift-off 13:00, soft dock 21:15, hard docking 03:52 (GMT)
    expect(p.captureS).toBe(parseGet('08:15:00'));
    expect(p.hardDockS! - p.captureS).toBe(6 * 3600 + 37 * 60);
  });

  it('gives the night of failed latches its own beat, and ends on the latches', () => {
    const p = expandDockingProfile(raw);
    const beats = dockingBeatsFor(p).map((b) => b.id);
    expect(beats).toContain('latchFail');
    expect(beats[beats.length - 1]).toBe('latches');
  });

  it('lays Skylab as the crew found it along the flight, its axial port on the origin', async () => {
    const { buildSkylabAsFound } = await import('./showcase/early-stations');
    const found = buildSkylabAsFound();
    // no parasol yet, the wing still jammed
    expect(found.getObjectByName('parasol')!.visible).toBe(false);
    expect(found.getObjectByName('ows-wing')!.visible).toBe(false);
    expect(found.getObjectByName('ows-wing-jammed')).toBeTruthy();
    const target = uprightAsTarget(found);
    target.updateMatrixWorld(true);
    const port = (target.userData.dockingPort as THREE.Object3D).getWorldPosition(
      new THREE.Vector3(),
    );
    expect(port.length()).toBeLessThan(1e-6);
    expect(new THREE.Box3().setFromObject(target).min.x).toBeLessThan(-24);
  });

  it('puts the CSM’s docking point on its probe, short of the tip', async () => {
    const { buildApolloCsmForDocking } = await import('./showcase/station-freighters');
    const csm = buildApolloCsmForDocking();
    csm.updateMatrixWorld(true);
    const port = (csm.userData.dockingPort as THREE.Object3D).getWorldPosition(new THREE.Vector3());
    const tip = csm.getObjectByName('probe-tip')!.getWorldPosition(new THREE.Vector3());
    expect(tip.y - port.y).toBeCloseTo(0.4, 6);
  });
});

describe('Soyuz T-13 to the dead Salyut 7 (operator 2026-12-01)', () => {
  const raw = json('static/data/docking-profiles/soyuz-t-13.json') as DockingProfileRaw;
  const p = expandDockingProfile(raw);
  const step = (id: string) => dockingSteps(p).find((s) => s.id === id)!;
  const station = buildSalyut7({ date: raw.stationDate, adrift: true });
  const soyuz = CLASSIC['soyuz-t'].build() as THREE.Group;
  const d = createFlyDocking(p, { station, chaser: soyuz });
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    return d.parts.chaser.getObjectByName('docking-port')!.getWorldPosition(new THREE.Vector3());
  };
  const port = () => d.parts.port.getWorldPosition(new THREE.Vector3());
  const unit = (o: THREE.Object3D, v: THREE.Vector3) =>
    v.applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));

  it('validates; the docking is 08:50 UTC on 8 June 1985, at the forward port', () => {
    expect(isValidDockingProfile(raw)).toBe(true);
    expect(p.captureS).toBeCloseTo(
      (Date.parse('1985-06-08T08:50:00Z') - Date.parse(raw.launchZeroUtc)) / 1000,
      1,
    );
    expect(isValidDockingProfile({ ...raw, port: 'salyut-side' })).toBe(false);
    expect(isValidDockingProfile({ ...raw, targetRollDegPerS: 0 })).toBe(false);
    expect(dockingBeatsFor(p).map((b) => b.id)).toEqual([
      'establish',
      'rangefinder',
      'flyaround',
      'final',
      'capture',
      'hardDock',
    ]);
  });

  it('the station rolls the whole time; the craft is still until the final approach, then matches it', () => {
    const f = step('final').t0;
    expect(dockingRolls(0, p).target).not.toBe(0);
    expect(dockingRolls(f - 1, p).chaser).toBe(0);
    expect(dockingRolls(f, p)).toEqual({ target: 0, chaser: 0 });
    const c = dockingRolls(step('capture').t0, p);
    expect(c.chaser).toBeCloseTo(c.target, 9);
    expect(c.target).toBeGreaterThan(0);
  });

  it('at contact the probe is in the drogue and the craft turned with the station', () => {
    d.update(step('capture').t0, 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    const s = unit(d.parts.station, new THREE.Vector3(0, 1, 0));
    // the Soyuz's own x (across it) is turned onto the station's y (across it) by the roll
    const chaserSide = unit(soyuz, new THREE.Vector3(1, 0, 0));
    expect(chaserSide.dot(s)).toBeGreaterThan(0.999);
    d.update(dockingEnd(p), 16 / 9);
    expect(port().x - ring().x).toBeCloseTo(0.3, 2);
  });

  it('draws the arrays adrift: off their tracking angles, no longer following the Sun', () => {
    const live = buildSalyut7({ date: raw.stationDate });
    const turned = (g: THREE.Group) =>
      g.children.filter((o) => o.userData.deployAnchor).map((o) => o.rotation.z);
    expect(turned(live).every((z) => z === 0)).toBe(true);
    expect(turned(station).every((z) => z !== 0)).toBe(true);
    expect(station.children.some((o) => o.userData.tracksSun)).toBe(false);
  });
});

describe('Soyuz T-15 from Mir to Salyut 7, mid-coast (operator 2026-12-01)', () => {
  const raw = json('static/data/docking-profiles/coast/soyuz-t-15.json') as DockingProfileRaw;
  const p = expandDockingProfile(raw);
  const step = (id: string) => dockingSteps(p).find((s) => s.id === id)!;
  const station = buildSalyut7({ date: raw.stationDate });
  const soyuz = CLASSIC['soyuz-t'].build() as THREE.Group;
  const d = createFlyDocking(p, { station, chaser: soyuz });
  const ring = () => {
    d.scene.updateMatrixWorld(true);
    return d.parts.chaser.getObjectByName('docking-port')!.getWorldPosition(new THREE.Vector3());
  };
  const port = () => d.parts.port.getWorldPosition(new THREE.Vector3());

  it('validates; the docking is 16:57:52 UTC on 6 May 1986, 54 days into the coast', () => {
    expect(isValidDockingProfile(raw)).toBe(true);
    expect(p.captureS).toBeCloseTo(
      (Date.parse('1986-05-06T16:57:52Z') - Date.parse(raw.launchZeroUtc)) / 1000,
      0,
    );
    const coast = getEarthOrbitCoast('soyuz-t-15')!;
    expect(p.captureS / 86400).toBeGreaterThan(54);
    expect(p.captureS).toBeLessThan(coast.coastDurationS);
    expect(dockingBeatsFor(p).map((b) => b.id)).toEqual([
      'establish',
      'stationkeep',
      'final',
      'capture',
      'hardDock',
    ]);
  });

  it('the aft port faces back, Kosmos 1686 on the forward one, the station not rolling', () => {
    expect(portFacing(p).dir).toBe(-1);
    expect(portFacing(p).len).toBeCloseTo(31, 6);
    expect(station.getObjectByName('kosmos-1686')).toBeTruthy();
    expect(dockingRolls(step('capture').t0, p)).toEqual({ target: 0, chaser: 0 });
  });

  it('comes in from behind along the aft axis; at contact the probe is in the aft drogue', () => {
    d.update(step('hold:stationkeep').t0 + 1, 16 / 9);
    expect(port().x - ring().x).toBeCloseTo(100, 0);
    d.update(step('capture').t0, 16 / 9);
    expect(ring().distanceTo(port())).toBeLessThan(0.02);
    expect(port().x).toBeLessThan(0);
    // the ring retracts into the aft port, as at Zvezda's
    d.update(dockingEnd(p), 16 / 9);
    expect(ring().x - port().x).toBeCloseTo(0.3, 2);
  });
});
