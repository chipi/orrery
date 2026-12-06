// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildMir,
  buildMirPage,
  mirPageLayout,
  MIR_CORE_LEN_M,
  MIR_MODULE_IDS,
  MIR_PAGE_UNIT_M,
} from './mir-station';
import { MIR_DOCK_EVENTS } from '../mir-assembly-phases';
import { applyAssembly, captureHomes } from '../station-assembly-anim';

const moduleBox = (root: THREE.Object3D, id: string) => {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.moduleId === id) b.expandByObject(o);
  });
  return b;
};
const size = (b: THREE.Box3) => b.getSize(new THREE.Vector3());
const centre = (b: THREE.Box3) => b.getCenter(new THREE.Vector3());
const meshCount = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) n++;
  });
  return n;
};
const present = (root: THREE.Object3D, id: string) => !moduleBox(root, id).isEmpty();

describe('buildMir — the station in metres, as of a date', () => {
  it('is the core alone for Soyuz T-15 (15 March 1986), 13.13 m aft from the forward port', () => {
    const g = buildMir({ date: '1986-03-15' });
    for (const id of MIR_MODULE_IDS) expect(present(g, id), id).toBe(id === 'mir-core');
    const b = moduleBox(g, 'mir-core');
    expect(b.min.x).toBeCloseTo(-MIR_CORE_LEN_M, 0);
    expect(b.max.x).toBeLessThan(0.1);
    expect(g.userData.dockingPort.position.length()).toBe(0);
    expect(g.userData.aftPort.position.x).toBeCloseTo(-MIR_CORE_LEN_M);
  });

  it('adds Kvant-1 on the aft port in April 1987, and moves the aft port to its end', () => {
    const g = buildMir({ date: '1987-06-01' });
    const k = moduleBox(g, 'kvant-1');
    expect(k.max.x).toBeLessThan(-MIR_CORE_LEN_M + 0.1);
    expect(g.userData.aftPort.position.x).toBeCloseTo(-MIR_CORE_LEN_M - 5.8);
  });

  it('has Kristall on the forward port for STS-71, its APAS facing forward', () => {
    const g = buildMir({ date: '1995-06-29' });
    const k = moduleBox(g, 'kristall');
    expect(k.min.x).toBeGreaterThan(-0.1);
    expect(size(k).x).toBeGreaterThan(11.9);
    const port = g.userData.ports['kristall-apas']!;
    expect(port).toBeTruthy();
    expect(g.userData.dockingPort).toBe(port);
    expect(g.userData.ports['mir-forward']).toBeUndefined();
    const out = new THREE.Vector3(1, 0, 0).transformDirection(port.matrixWorld);
    expect(out.x).toBeCloseTo(1);
    expect(port.getWorldPosition(new THREE.Vector3()).x).toBeCloseTo(11.9 + 0.35, 1);
    // Spektr on -Y below, Kvant-2 on +Y above
    expect(centre(moduleBox(g, 'spektr')).y).toBeLessThan(-5);
    expect(centre(moduleBox(g, 'kvant-2')).y).toBeGreaterThan(5);
  });

  it('is complete from 27 April 1996: Kristall with the Docking Module to +z, Priroda to -z', () => {
    const g = buildMir();
    for (const id of MIR_MODULE_IDS) expect(present(g, id), id).toBe(true);
    expect(centre(moduleBox(g, 'kristall')).z).toBeGreaterThan(5);
    expect(centre(moduleBox(g, 'docking-module')).z).toBeGreaterThan(13);
    expect(centre(moduleBox(g, 'priroda')).z).toBeLessThan(-5);
    expect(g.userData.ports['docking-module']).toBeTruthy();
    expect(g.userData.ports['mir-forward']).toBeTruthy();
  });

  it('keeps each wing group turnable and deployable, with no ids below it', () => {
    const g = buildMir();
    const owners: string[] = [];
    g.traverse((o) => {
      if (!o.userData.tracksSun) return;
      owners.push(o.userData.animModuleId);
      expect(o.userData.deployAnchor).toBeInstanceOf(THREE.Vector3);
      o.traverse((d) => {
        if (d !== o) expect(d.userData.moduleId ?? d.userData.animModuleId).toBeUndefined();
      });
    });
    // core pair + third array, Kvant-1's moved wing, Kvant-2, Kristall's remaining wing, Spektr ×2
    expect(owners.sort()).toEqual([
      'kristall',
      'kvant-1',
      'kvant-2',
      'mir-core',
      'mir-core',
      'spektr',
      'spektr',
    ]);
  });

  it('stays within the page budget (≤ 200 draw calls with the visitors)', () => {
    expect(meshCount(buildMirPage())).toBeLessThanOrEqual(200);
  });
});

describe('buildMir — visitors', () => {
  const g = buildMir({ visitors: true });
  const visitors = g.children.filter((c) => c.name.startsWith('visiting_'));

  it('flies in one ship per dock event', () => {
    expect(visitors.map((v) => v.userData.animModuleId).sort()).toEqual(
      MIR_DOCK_EVENTS.map((d) => d.id).sort(),
    );
  });

  it('docks the Shuttle on the Docking Module within 2 cm, the orbiter out beyond the port', () => {
    const shuttle = visitors.find((v) => v.userData.moduleId === 'space-shuttle')!;
    const dp = (shuttle.userData.dockingPort as THREE.Object3D).getWorldPosition(
      new THREE.Vector3(),
    );
    const port = g.userData.ports['docking-module']!.getWorldPosition(new THREE.Vector3());
    expect(dp.distanceTo(port)).toBeLessThan(0.02);
    // the bay faces Mir, so the fin reaches back past the port; the orbiter itself lies beyond it
    expect(new THREE.Box3().setFromObject(shuttle).max.z).toBeGreaterThan(port.z + 5);
  });
});

describe('buildMirPage — the page frame', () => {
  it('keeps the page size: the core 2.6 units, centred on the origin', () => {
    const page = buildMirPage();
    const b = moduleBox(page, 'mir-core');
    expect(size(b).x).toBeGreaterThan(2.5);
    expect(size(b).x).toBeLessThan(2.75);
    expect(centre(b).x).toBeCloseTo(0, 1);
  });

  it('has a blueprint that matches the model, module by module', () => {
    const page = buildMirPage();
    for (const it of mirPageLayout()) {
      const c = centre(moduleBox(page, it.id));
      expect(Math.abs(c.x - it.x), `${it.id} x`).toBeLessThan(0.2);
      // Kvant-1's box takes in Sofora, 14.5 m tall; its body sits on the axis
      if (it.id === 'kvant-1') continue;
      expect(Math.abs(c.y - it.y), `${it.id} y`).toBeLessThan(0.2);
      expect(Math.abs(c.z - it.z), `${it.id} z`).toBeLessThan(0.2);
    }
  });

  it('drops a module in from 3 page units above', () => {
    const page = buildMirPage();
    let mesh: THREE.Object3D | undefined;
    page.traverse((o) => {
      if (!mesh && (o as THREE.Mesh).isMesh && o.userData.moduleId === 'priroda') mesh = o;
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
  });

  it('measures the page unit from the core', () => {
    expect(MIR_PAGE_UNIT_M).toBeCloseTo(13.13 / 2.6, 6);
  });
});
