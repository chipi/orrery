// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildTiangong,
  buildTiangongPage,
  tiangongPageLayout,
  TIANGONG_MODULE_IDS,
  TIANGONG_PAGE_UNIT_M,
  TIANHE_LEN_M,
  LAB_LEN_M,
} from './tiangong-station';
import { TIANGONG_DOCK_EVENTS } from '../tiangong-assembly-phases';
import { applyAssembly, captureHomes } from '../station-assembly-anim';

const boxOf = (root: THREE.Object3D, pick: (o: THREE.Object3D) => boolean) => {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && pick(o)) b.expandByObject(o);
  });
  return b;
};
const moduleBox = (root: THREE.Object3D, id: string) =>
  boxOf(root, (o) => o.userData.moduleId === id && o.visible);
const size = (b: THREE.Box3) => b.getSize(new THREE.Vector3());
const meshCount = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n++;
  });
  return n;
};

describe('buildTiangong — the station in metres', () => {
  const full = buildTiangong();

  it('draws Tianhe 16.6 m long (with its docking units) along x, aft from the forward port', () => {
    const b = moduleBox(full, 'tianhe');
    // the docking petals stand 0.3 m proud of each ring face
    expect(b.max.x).toBeGreaterThan(0);
    expect(b.max.x).toBeLessThan(0.35);
    expect(b.min.x).toBeLessThan(-TIANHE_LEN_M);
    expect(b.min.x).toBeGreaterThan(-TIANHE_LEN_M - 0.35);
    // the 4.2 m hull, with its seam rings 4 cm proud
    expect(size(b).y).toBeGreaterThan(4.2);
    expect(size(b).y).toBeLessThan(4.3);
  });

  it('puts Wentian to starboard (+z) and Mengtian to port (-z), each 17.9 m along z', () => {
    const w = moduleBox(full, 'wentian');
    const m = moduleBox(full, 'mengtian');
    expect(w.min.z).toBeGreaterThan(1);
    expect(m.max.z).toBeLessThan(-1);
    for (const b of [w, m]) {
      expect(size(b).z).toBeCloseTo(LAB_LEN_M, 0);
      expect(size(b).x).toBeLessThan(4.5);
    }
  });

  it('has every module id on pickable meshes, and only string ids', () => {
    const ids = new Set<string>();
    full.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.userData.stationPickable) {
        expect(typeof o.userData.moduleId).toBe('string');
        ids.add(o.userData.moduleId);
      }
    });
    for (const id of TIANGONG_MODULE_IDS) expect(ids.has(id)).toBe(true);
  });

  it('is drawn as of a date: Tianhe alone in June 2021, both labs from November 2022', () => {
    const y2021 = buildTiangong({ date: '2021-06-17' });
    expect(moduleBox(y2021, 'wentian').isEmpty()).toBe(true);
    expect(moduleBox(y2021, 'mengtian').isEmpty()).toBe(true);
    const oct2022 = buildTiangong({ date: '2022-10-15' });
    expect(moduleBox(oct2022, 'wentian').isEmpty()).toBe(false);
    expect(moduleBox(oct2022, 'mengtian').isEmpty()).toBe(true);
  });

  it('has the forward, aft and nadir ports, each facing out of the station', () => {
    const { ports } = full.userData;
    const out = (p: THREE.Object3D) => new THREE.Vector3(1, 0, 0).applyQuaternion(p.quaternion);
    expect(ports['tianhe-forward'].position.length()).toBe(0);
    expect(out(ports['tianhe-forward']).x).toBeCloseTo(1);
    expect(ports['tianhe-aft'].position.x).toBeCloseTo(-TIANHE_LEN_M);
    expect(out(ports['tianhe-aft']).x).toBeCloseTo(-1);
    expect(out(ports['tianhe-nadir']).y).toBeCloseTo(-1);
    expect(full.userData.dockingPort).toBe(ports['tianhe-forward']);
    expect(full.userData.aftPort).toBe(ports['tianhe-aft']);
  });

  it('keeps each wing pair turnable and deployable, with no ids below it', () => {
    const pairs: THREE.Object3D[] = [];
    full.traverse((o) => o.userData.tracksSun && pairs.push(o));
    expect(pairs.map((p) => p.userData.animModuleId).sort()).toEqual([
      'mengtian',
      'tianhe',
      'wentian',
    ]);
    for (const p of pairs) {
      expect(p.userData.sadaAxis).toBe('z');
      expect(p.userData.deployAxis).toBe('z');
      expect(p.userData.deployAnchor).toBeInstanceOf(THREE.Vector3);
      p.traverse((d) => {
        if (d !== p) expect(d.userData.moduleId ?? d.userData.animModuleId).toBeUndefined();
      });
    }
  });

  it('spans over 55 m tip to tip across a lab’s wings', () => {
    let pair: THREE.Object3D | undefined;
    full.traverse((o) => {
      if (o.userData.tracksSun && o.userData.animModuleId === 'wentian') pair = o;
    });
    expect(size(new THREE.Box3().setFromObject(pair!)).x).toBeGreaterThan(55);
  });

  it('merges to the page budget (≤ 200 draw calls with the visitors)', () => {
    expect(meshCount(buildTiangongPage())).toBeLessThanOrEqual(200);
  });
});

describe('buildTiangong — visitors', () => {
  const g = buildTiangong({ visitors: true });
  const visitors = g.children.filter((c) => c.name.startsWith('visiting_'));

  it('flies in one ship per dock event, tagged for picking', () => {
    expect(visitors.map((v) => v.userData.animModuleId).sort()).toEqual(
      TIANGONG_DOCK_EVENTS.map((d) => d.id).sort(),
    );
    for (const v of visitors) {
      expect(v.userData.stationPickable).toBe(true);
      v.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) expect(o.userData.moduleId).toBe(v.userData.moduleId);
      });
    }
  });

  it('puts each ship on its sourced port: Tianzhou 2 aft, the Shenzhous forward', () => {
    const byEvent = (id: string) => visitors.find((v) => v.userData.animModuleId === id)!;
    const ports = g.userData.ports;
    for (const [event, port] of [
      ['dock-tianzhou-2', 'tianhe-aft'],
      ['dock-shenzhou-12', 'tianhe-forward'],
      ['dock-shenzhou-15', 'tianhe-forward'],
    ] as const) {
      const ship = byEvent(event);
      const p = ports[port];
      const out = new THREE.Vector3(1, 0, 0).applyQuaternion(p.quaternion);
      const centre = new THREE.Box3().setFromObject(ship).getCenter(new THREE.Vector3());
      // the ship lies outside the port, along its axis
      expect(centre.clone().sub(p.position).dot(out)).toBeGreaterThan(3);
      expect(centre.clone().sub(p.position).cross(out).length()).toBeLessThan(0.3);
    }
  });

  it('puts Shenzhou 12’s docking ring on the forward port within 2 cm', () => {
    const ship = visitors.find((v) => v.userData.animModuleId === 'dock-shenzhou-12')!;
    const dp = (ship.userData.dockingPort as THREE.Object3D).getWorldPosition(new THREE.Vector3());
    expect(dp.distanceTo(g.userData.ports['tianhe-forward'].position)).toBeLessThan(0.02);
  });

  it('hides Shenzhou 12 at home: Shenzhou 15 holds the forward port in the last state', () => {
    const sz12 = visitors.find((v) => v.userData.animModuleId === 'dock-shenzhou-12')!;
    expect(sz12.userData.replacedBy).toBe('dock-shenzhou-15');
    expect(sz12.visible).toBe(false);
  });
});

describe('buildTiangongPage — the page frame', () => {
  const page = buildTiangongPage();

  it('keeps the diagram’s size: Tianhe 2.6 units, centred on the origin', () => {
    const b = moduleBox(page, 'tianhe');
    expect(size(b).x).toBeGreaterThan(2.6);
    expect(size(b).x).toBeLessThan(2.6 + 0.7 / TIANGONG_PAGE_UNIT_M);
    expect(b.getCenter(new THREE.Vector3()).x).toBeCloseTo(0, 1);
  });

  it('turns the T so Wentian lies along +y and Mengtian along -y', () => {
    expect(moduleBox(page, 'wentian').min.y).toBeGreaterThan(0);
    expect(moduleBox(page, 'mengtian').max.y).toBeLessThan(0);
  });

  it('drops a module in from 3 page units above, whatever the model’s scale and turn', () => {
    const page = buildTiangongPage();
    let mesh: THREE.Object3D | undefined;
    page.traverse((o) => {
      if (!mesh && (o as THREE.Mesh).isMesh && o.userData.moduleId === 'wentian') mesh = o;
    });
    page.updateMatrixWorld(true);
    const home = captureHomes([mesh!]).get(mesh!)!;
    const before = mesh!.getWorldPosition(new THREE.Vector3());
    applyAssembly(
      mesh!,
      home,
      { active: true, nowEpoch: 0, startEpoch: 0, endEpoch: 1 },
      0,
      'body',
    );
    mesh!.updateMatrixWorld(true);
    const after = mesh!.getWorldPosition(new THREE.Vector3());
    expect(after.y - before.y).toBeCloseTo(3, 5);
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.z).toBeCloseTo(before.z, 5);
  });

  it('has a blueprint that matches the model, element by element', () => {
    for (const it of tiangongPageLayout().filter((x) => !x.kind)) {
      const c = moduleBox(page, it.id).getCenter(new THREE.Vector3());
      expect(Math.abs(c.x - it.x), `${it.id} x`).toBeLessThan(0.15);
      expect(Math.abs(c.y - it.y), `${it.id} y`).toBeLessThan(0.15);
    }
  });

  it('measures the page unit from Tianhe', () => {
    expect(TIANGONG_PAGE_UNIT_M).toBeCloseTo(6.385, 2);
  });
});

describe('applyAssembly — a replaced ship', () => {
  it('shows a replaced ship from its own arrival until the replacing one, then hides it', () => {
    const o = new THREE.Object3D();
    o.visible = false;
    const home = captureHomes([o]).get(o)!;
    const st = (now: number) => ({ active: true, nowEpoch: now, startEpoch: 0, endEpoch: 1e5 });
    applyAssembly(o, home, st(50_000), 1000, 'body', 90_000);
    expect(o.visible).toBe(true);
    applyAssembly(o, home, st(95_000), 1000, 'body', 90_000);
    expect(o.visible).toBe(false);
    applyAssembly(o, home, { ...st(0), active: false }, 1000, 'body', 90_000);
    expect(o.visible).toBe(false);
  });
});
