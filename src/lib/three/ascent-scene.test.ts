// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  azimuthYawRad,
  createAscentScene,
  recoveredParts,
  stageDropRotation,
} from './ascent-scene';
import { PLUME_LOOK } from './engine-plume';
import {
  recoveryFor,
  type AscentEvent,
  type AscentState,
  type LaunchProfile,
} from '$lib/physics/ascent/ascent-physics';

const load = (id: string): LaunchProfile =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../../../static/data/launch-profiles/${id}.json`), 'utf-8'),
  );

/** The world direction of a dropped stage's body axis (+Y, nose up) at drop progress `p`. */
function bodyAxis(p: number, fromVertical: number, recovered: boolean): THREE.Vector3 {
  const vehicle = new THREE.Group();
  vehicle.rotation.z = -fromVertical; // as setState orients the vehicle along its thrust
  const stage = new THREE.Group();
  stage.rotation.set(...stageDropRotation(p, fromVertical, recovered));
  vehicle.add(stage);
  vehicle.updateMatrixWorld(true);
  return new THREE.Vector3(0, 1, 0).applyQuaternion(
    stage.getWorldQuaternion(new THREE.Quaternion()),
  );
}

describe('a booster that lands drops away upright, tail-down (operator 2026-11-19)', () => {
  it('ends with its body axis straight up in the world, whatever the vehicle pitch', () => {
    for (const deg of [20, 55, 80]) {
      const up = bodyAxis(1, (deg * Math.PI) / 180, true);
      expect(up.y).toBeCloseTo(1, 6);
    }
  });

  it('a spent stage still tumbles off the vertical', () => {
    expect(bodyAxis(1, (55 * Math.PI) / 180, false).y).toBeLessThan(0.9);
  });

  it('what lands is per flight (0.9.11 F2): Hera and Europa Clipper expend theirs', () => {
    const at = (id: string, mission?: string) => recoveredParts(recoveryFor(load(id), mission));
    expect(at('falcon-9', 'dart')).toEqual({ booster: true, strapOns: false });
    expect(at('falcon-9', 'hera')).toEqual({ booster: false, strapOns: false });
    expect(at('falcon-heavy', 'psyche-mission')).toEqual({ booster: false, strapOns: true });
    expect(at('falcon-heavy', 'europa-clipper')).toEqual({ booster: false, strapOns: false });
    expect(at('new-glenn', 'blue-moon-mk1')).toEqual({ booster: true, strapOns: false });
    expect(at('starship', 'starship-demo')).toEqual({ booster: true, strapOns: false });
    expect(at('atlas-v')).toEqual({ booster: false, strapOns: false });
  });
});

describe('Starship is its own spacecraft (operator 2026-11-23: Flight 5 after SECO framed empty space)', () => {
  const state = (t: number) =>
    ({
      t,
      altKm: 200,
      downrangeKm: 1000,
      speedKms: 7.7,
      velUpKms: 0,
      massKg: 1e5,
      stageIndex: 1,
      qPa: 0,
      twr: 0,
      thrustN: 0,
      dragN: 0,
      pitchRad: Math.PI / 2, // nose straight up: the body axis is the world's +y
      propRemainingKg: 0,
      boosterPropRemainingKg: 0,
    }) as AscentState;
  const events = [
    { type: 'staging', t: 160, altKm: 70, speedKms: 2.4, massKg: 1e6 },
    { type: 'seco', t: 480, altKm: 200, speedKms: 7.7, massKg: 1e5 },
  ] as AscentEvent[];

  it('after SECO the camera holds the ship, not a payload flying off its nose', () => {
    const vehLen = 1.2;
    const sc = createAscentScene({
      aspect: 1,
      vehicleLengthKm: vehLen,
      launcherId: 'starship',
      spacecraftId: 'starship-flight-5',
      events,
    });
    for (const t of [481, 490, 540]) {
      sc.setState(state(t));
      const along = sc.focus!.y - 200;
      // The ship spans about 0.58–0.90 of the stack (buildStarship).
      expect(along).toBeGreaterThan(0.55 * vehLen);
      expect(along).toBeLessThan(0.92 * vehLen);
    }
  });

  // At liftoff the jets go down into the trench; the ground photo is transparent, so without a
  // clip they drew on underground, through the earth in front of the pad (Apollo 11, W8).
  it('clips every engine flame at the ground, so none draws below the pad', () => {
    const sc = createAscentScene({
      aspect: 1,
      vehicleLengthKm: 1.2,
      launcherId: 'starship',
      spacecraftId: 'starship-flight-5',
      events,
    });
    sc.setState(state(1));
    const lit: THREE.Material[] = [];
    sc.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      // the flames are cones (the atmosphere rim and the sun glow are additive spheres)
      const cone = (o as THREE.Mesh).geometry?.type === 'ConeGeometry';
      if (!cone || !m || m.blending !== THREE.AdditiveBlending) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return;
      lit.push(m);
    });
    expect(lit.length).toBeGreaterThan(0);
    for (const m of lit) {
      const g = m.clippingPlanes?.[0];
      expect(g).toBeDefined();
      expect(g!.normal.y).toBe(1);
      expect(g!.constant).toBe(0);
    }
  });

  // Operator 2026-11-25 ("doesn't have a spaceship on top"): Flight 5's registry capsule is the
  // Ship itself, so it rode as a crewed-capsule payload that hid the launcher's nose cone.
  it('Starship climbs as its own ship: no capsule payload, the nose cone stays on', () => {
    const sc = createAscentScene({
      aspect: 1,
      vehicleLengthKm: 1.2,
      launcherId: 'starship',
      spacecraftId: 'starship-flight-5',
      events,
    });
    sc.setState(state(51));
    let capsule = false;
    let noseVisible = false;
    sc.scene.traverse((o) => {
      if (o.userData.isCapsule) capsule = true;
      if (o instanceof THREE.Mesh && o.geometry instanceof THREE.LatheGeometry) {
        let on = true;
        for (let p: THREE.Object3D | null = o; p; p = p.parent) on &&= p.visible;
        noseVisible ||= on;
      }
    });
    expect(capsule).toBe(false);
    expect(noseVisible).toBe(true);
  });

  it('a launcher with a real payload still follows the payload once it is free', () => {
    const vehLen = 1.2;
    const sc = createAscentScene({
      aspect: 1,
      vehicleLengthKm: vehLen,
      launcherId: 'falcon-9',
      events,
    });
    sc.setState(state(540));
    expect(sc.focus!.y - 200).toBeGreaterThan(vehLen);
  });
});

describe('the camera keeps both pieces in frame for the first seconds after staging (operator 2026-11-23)', () => {
  it('then narrows to the stage still flying', () => {
    const vehLen = 1.2;
    const sc = createAscentScene({
      aspect: 1,
      vehicleLengthKm: vehLen,
      launcherId: 'falcon-9',
      events: [
        { type: 'staging', t: 160, altKm: 70, speedKms: 2.4, massKg: 1e6 },
        { type: 'seco', t: 480, altKm: 200, speedKms: 7.7, massKg: 1e5 },
      ] as AscentEvent[],
    });
    const at = (t: number) => {
      sc.setState({
        t,
        altKm: 80,
        downrangeKm: 60,
        speedKms: 2.5,
        velUpKms: 1,
        massKg: 1e5,
        stageIndex: 1,
        qPa: 0,
        twr: 1,
        thrustN: 1,
        dragN: 0,
        pitchRad: 1,
        propRemainingKg: 1,
        boosterPropRemainingKg: 0,
      } as AscentState);
      return sc.stackSpan;
    };
    expect(at(150)).toEqual([0, vehLen]);
    const [lo1] = at(161);
    expect(lo1).toBeLessThan(0); // reaches down to the falling booster
    const [lo2, hi2] = at(170);
    expect(lo2).toBeGreaterThan(0.3 * vehLen); // the upper stage only
    expect(hi2).toBe(vehLen);
  });
});

describe('azimuthYawRad', () => {
  // The bearing on the globe that the scene sends downrange, after the site normal is turned onto +Y
  // and the globe spun by the yaw (the same steps as createAscentScene).
  function downrangeBearing(latDeg: number, lonDeg: number, azDeg: number): THREE.Vector3 {
    const latR = (latDeg * Math.PI) / 180;
    const lonR = (lonDeg * Math.PI) / 180;
    const n = new THREE.Vector3(
      Math.cos(latR) * Math.cos(lonR),
      Math.sin(latR),
      -Math.cos(latR) * Math.sin(lonR),
    );
    const q = new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, 1, 0));
    const yaw = azimuthYawRad(q, latR, lonR, azDeg);
    const spun = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
      .multiply(q);
    const east = new THREE.Vector3(-Math.sin(lonR), 0, -Math.cos(lonR));
    const north = new THREE.Vector3(
      -Math.sin(latR) * Math.cos(lonR),
      Math.cos(latR),
      Math.sin(latR) * Math.sin(lonR),
    );
    const az = (azDeg * Math.PI) / 180;
    return north
      .multiplyScalar(Math.cos(az))
      .add(east.multiplyScalar(Math.sin(az)))
      .applyQuaternion(spun);
  }
  it('turns the bearing onto downrange (+X), level with the pad', () => {
    for (const [lat, lon, az] of [
      [28.56, -80.58, 90],
      [34.632, -120.6107, 189.7],
      [62.93, 40.51, 0],
      [-5, 120, 270],
    ]) {
      const d = downrangeBearing(lat, lon, az);
      expect(d.x).toBeCloseTo(1, 6);
      expect(d.y).toBeCloseTo(0, 6);
      expect(d.z).toBeCloseTo(0, 6);
    }
  });
});

// Operator 2026-11-30 ("yes on plume coloring based on propellant"): each flame burns as its
// stage's propellant does (propellant.ts), not one kerosene orange for every rocket.
describe('every launch flame is coloured by what its engines burn', () => {
  const liftoff = {
    t: 5,
    altKm: 0.2,
    downrangeKm: 0,
    speedKms: 0.05,
    velUpKms: 0.05,
    massKg: 1e6,
    stageIndex: 0,
    qPa: 0,
    twr: 1.3,
    thrustN: 1e7,
    dragN: 0,
    pitchRad: Math.PI / 2,
    propRemainingKg: 1e5,
    boosterPropRemainingKg: 1e5,
    boostersActive: true,
    groundLitBurning: true,
  } as AscentState;
  const events = [
    { type: 'staging', t: 160, altKm: 70, speedKms: 2.4, massKg: 1e6 },
    { type: 'seco', t: 480, altKm: 200, speedKms: 7.7, massKg: 1e5 },
  ] as AscentEvent[];
  const outerOf = (launcherId: string, name: string): number[] => {
    const sc = createAscentScene({ aspect: 1, vehicleLengthKm: 0.1, launcherId, events });
    sc.setState(liftoff);
    const hex: number[] = [];
    sc.scene.traverse((o) => {
      if (o.name !== name || !o.visible) return;
      hex.push(((o.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex());
    });
    return hex;
  };

  it('kerosene, methane, hypergolics and alcohol each light their own first stage', () => {
    const cases: [string, keyof typeof PLUME_LOOK][] = [
      ['falcon-9', 'kerosene'],
      ['saturn-v', 'kerosene'],
      ['starship', 'methalox'],
      ['proton-m-briz-m', 'hypergolic'],
      ['mercury-redstone', 'alcohol'],
      ['delta-iv-heavy', 'hydrolox'],
    ];
    for (const [id, cls] of cases) {
      const hex = outerOf(id, 'nozzle-plume');
      expect(hex.length, id).toBeGreaterThan(0);
      for (const h of hex) expect(h, id).toBe(PLUME_LOOK[cls].outer);
    }
  });

  it('a kick motor burns as the solid it is', () => {
    const sc = createAscentScene({
      aspect: 1,
      vehicleLengthKm: 0.1,
      launcherId: 'delta-ii',
      events,
      kickStage: true,
    });
    const kick = sc.scene.getObjectByName('kick-plume')!;
    expect(kick).toBeDefined();
    const mat = (kick.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(mat.color.getHex()).toBe(PLUME_LOOK.solid.outer);
  });

  it('SLS: hydrogen core engines between two solid boosters', () => {
    for (const h of outerOf('sls-block-1', 'nozzle-plume'))
      expect(h).toBe(PLUME_LOOK.hydrolox.outer);
    const solids = outerOf('sls-block-1', 'strapon-plume');
    expect(solids.length).toBe(2);
    for (const h of solids) expect(h).toBe(PLUME_LOOK.solid.outer);
  });
});

// Operator 2026-11-30 ("single stage and multiple engines don't look right"): at altitude the
// whole flame group was widened, nozzle positions with it, so the SLS core's four RS-25 flames
// stood outside the core and the S-II's five J-2s showed as a ring of discs. A jet leaves its
// bell at the bell's size, wherever the nozzle is; the thin air widens it downstream.
describe('a flame stays on its nozzle as the air thins', () => {
  const at = (altKm: number, stageIndex: number) =>
    ({
      t: 100,
      altKm,
      downrangeKm: 0,
      speedKms: 1,
      velUpKms: 1,
      massKg: 1e6,
      stageIndex,
      qPa: 0,
      twr: 1.3,
      thrustN: 1e7,
      dragN: 0,
      pitchRad: Math.PI / 2,
      propRemainingKg: 1e5,
      boosterPropRemainingKg: 0,
      boostersActive: false,
    }) as AscentState;
  const events = [
    { type: 'staging', t: 160, altKm: 70, speedKms: 2.4, massKg: 1e6 },
    { type: 'seco', t: 480, altKm: 200, speedKms: 7.7, massKg: 1e5 },
  ] as AscentEvent[];
  // Each lit nozzle's offset from the plume axis and its flame's width at the exit, both in the
  // firing stage's own frame.
  const nozzles = (launcherId: string, s: AscentState): [number, number][] => {
    const sc = createAscentScene({ aspect: 1, vehicleLengthKm: 0.1, launcherId, events });
    sc.setState(s);
    sc.scene.updateMatrixWorld(true);
    const out: [number, number][] = [];
    sc.scene.traverse((o) => {
      if (o.name !== 'nozzle-plume' || !o.visible) return;
      const stage = o.parent!.parent!;
      const p = stage.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
      const sx = new THREE.Vector3();
      o.children[0].matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sx);
      const ss = new THREE.Vector3();
      stage.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), ss);
      out.push([Math.hypot(p.x, p.z), sx.x / ss.x]);
    });
    return out;
  };

  for (const [id, stage] of [
    ['sls-block-1', 0],
    ['saturn-v', 1],
    ['falcon-9', 0],
  ] as const) {
    it(`${id} stage ${stage}: nozzles and exit widths at 95 km match the pad`, () => {
      const low = nozzles(id, at(0.2, stage));
      const high = nozzles(id, at(95, stage));
      expect(high.length).toBeGreaterThan(0);
      expect(high.length).toBe(low.length);
      high.forEach(([r, w], i) => {
        expect(r).toBeCloseTo(low[i][0], 6);
        expect(w).toBeCloseTo(low[i][1], 6);
        expect(w).toBeLessThanOrEqual(1);
      });
    });
  }
});
