// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildIss,
  buildIssPage,
  issPageLayout,
  ISS_COMPLETE,
  ISS_HARMONY_FORWARD_X_M,
  ISS_MODULE_IDS,
  ISS_PAGE_UNIT_M,
  ISS_VISITOR_IDS,
  ISS_VISITOR_SHOWCASE,
  ISS_VISITOR_SIZE_M,
  ZVEZDA_AFT_X,
} from './iss-station';
import { SHOWCASE as CLASSIC } from './showcase/capsules-classic';
import { SHOWCASE as COMMERCIAL } from './showcase/capsules-commercial';
import { SHOWCASE as FREIGHTERS } from './showcase/station-freighters';
import { ISS_DOCK_EVENTS, ISS_TRUSS_PHASES } from '../iss-assembly-phases';
import { applyAssembly, assemblyStay, captureHomes } from '../station-assembly-anim';

const moduleBox = (root: THREE.Object3D, id: string) => {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.moduleId === id) b.expandByObject(o);
  });
  return b;
};
const centre = (b: THREE.Box3) => b.getCenter(new THREE.Vector3());
const present = (root: THREE.Object3D, id: string) => !moduleBox(root, id).isEmpty();
/** Shown: it and every ancestor visible. */
const shown = (o: THREE.Object3D) => {
  for (let a: THREE.Object3D | null = o; a; a = a.parent) if (!a.visible) return false;
  return true;
};
const drawn = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && shown(o)) n++;
  });
  return n;
};
const named = (root: THREE.Object3D, pred: (name: string) => boolean) => {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (pred(o.name)) out.push(o);
  });
  return out;
};
const port = (g: ReturnType<typeof buildIss>, id: string) =>
  g.userData.ports[id as keyof typeof g.userData.ports]!.getWorldPosition(new THREE.Vector3());

describe('buildIss — the station in metres, as of a date', () => {
  it('is Zarya, Unity, Zvezda and Z1 for Soyuz TM-31 (2 November 2000)', () => {
    const g = buildIss({ date: '2000-11-02' });
    const has = ['zarya', 'unity', 'zvezda'];
    for (const id of ISS_MODULE_IDS) expect(present(g, id), id).toBe(has.includes(id));
    expect(named(g, (n) => n === 'truss_z1')).toHaveLength(1);
    expect(named(g, (n) => n.startsWith('truss_s') || n === 'p6_on_z1')).toHaveLength(0);
    // PMA-2 on Unity's forward port, PMA-3 on its nadir port, Zarya's wings out
    expect(named(g, (n) => n === 'pma2')).toHaveLength(1);
    expect(named(g, (n) => n === 'pma3')).toHaveLength(1);
    expect(g.userData.ports['unity-forward']).toBeDefined();
    let wings = 0;
    g.traverse((o) => {
      if (o.userData.tracksSun && o.userData.animModuleId === 'zarya') wings++;
    });
    expect(wings).toBe(1);
    expect(port(g, 'zvezda-aft').x).toBeCloseTo(ZVEZDA_AFT_X, 6);
  });

  it('has P6 on Z1, its wings across the station, from December 2000 to October 2007', () => {
    const g = buildIss({ date: '2004-01-01' });
    const p6 = named(g, (n) => n === 'p6_on_z1')[0];
    expect(shown(p6)).toBe(true);
    expect(named(g, (n) => n === 'truss_p6')).toHaveLength(0);
    const b = new THREE.Box3().setFromObject(p6);
    expect(b.max.z - b.min.z).toBeGreaterThan(70);
    expect(b.min.y).toBeGreaterThan(5);
  });

  it('moves PMA-3 by date: Unity nadir, port, nadir, port, Harmony zenith, Tranquility, Harmony', () => {
    const before = buildIss({ date: '2010-02-14' });
    const where = (date: string) => {
      const g = buildIss({ date });
      const pma = named(g, (n) => n === 'pma3');
      // on Tranquility's port end it is merged into Tranquility: its end reaches a PMA further
      if (pma.length === 0)
        return moduleBox(g, 'tranquility').min.z < moduleBox(before, 'tranquility').min.z - 1.5
          ? 'tranquility-port'
          : 'nowhere';
      expect(pma, date).toHaveLength(1);
      const c = centre(new THREE.Box3().setFromObject(pma[0]));
      if (c.x > 0 && c.y > 2) return 'harmony-zenith';
      if (c.y < -2) return 'unity-nadir';
      if (c.z < -2) return 'unity-port';
      return 'elsewhere';
    };
    expect(where('2000-12-01')).toBe('unity-nadir');
    expect(where('2004-01-01')).toBe('unity-port');
    expect(where('2008-06-01')).toBe('unity-nadir');
    expect(where('2009-09-01')).toBe('unity-port');
    expect(where('2010-02-01')).toBe('harmony-zenith');
    expect(where('2012-01-01')).toBe('tranquility-port');
    expect(where('2020-05-31')).toBe('harmony-zenith');
  });

  it('is the 2020 station for Demo-2: IDA-2 forward, Pirs, no Nauka, no iROSA, no Bishop', () => {
    const g = buildIss({ date: '2020-05-31' });
    expect(port(g, 'harmony-forward').x).toBeCloseTo(ISS_HARMONY_FORWARD_X_M, 6);
    expect(present(g, 'pirs')).toBe(true);
    expect(present(g, 'nauka')).toBe(false);
    expect(named(g, (n) => n.startsWith('irosa_'))).toHaveLength(0);
    expect(named(g, (n) => n === 'truss_p6')).toHaveLength(1);
    expect(named(g, (n) => n === 'p6_on_z1')).toHaveLength(0);
    for (const p of ['poisk-zenith', 'pirs-nadir', 'harmony-nadir', 'harmony-zenith'])
      expect(g.userData.ports[p as keyof typeof g.userData.ports], p).toBeDefined();
  });

  it('is NASA’s size: the truss 94 m, about 109 m across the arrays, 51 m PMA-2 to Zvezda', () => {
    const g = buildIss();
    const truss = new THREE.Box3();
    for (const o of named(g, (n) => /^truss_(s0|s1|p1|s3s4|p3p4|s5|p5|s6|p6)$/.test(n)))
      truss.expandByObject(o);
    expect(truss.max.z - truss.min.z).toBeCloseTo(94, 0);
    g.updateMatrixWorld(true);
    const arrays = new THREE.Box3();
    g.traverse((o) => {
      if (o.userData.tracksSun && !o.userData.animModuleId) arrays.expandByObject(o);
    });
    expect(Math.abs(arrays.max.z - arrays.min.z - 109) / 109).toBeLessThan(0.02);
    // the pressurised stack, PMA-2's forward end (less IDA-2's 1.1 m) to Zvezda's aft end
    const stack = port(g, 'harmony-forward').x - 1.1 - port(g, 'zvezda-aft').x;
    expect(Math.abs(stack - 51) / 51).toBeLessThan(0.02);
  });

  it('has the eight iROSAs by the page’s date, each with its campaign’s phase', () => {
    const g = buildIss();
    const ir = named(g, (n) => n.startsWith('irosa_'));
    expect(ir).toHaveLength(8);
    const phases = new Set(ISS_TRUSS_PHASES.map((p) => p.id));
    for (const o of ir) expect(phases.has(o.userData.animModuleId), o.name).toBe(true);
    expect(named(buildIss({ date: '2023-07-01' }), (n) => n.startsWith('irosa_'))).toHaveLength(6);
  });

  it('turns each array to the Sun with its iROSAs, and keeps the deploy contract inside', () => {
    const g = buildIss();
    g.traverse((o) => {
      if (!o.userData.tracksSun) return;
      if (o.userData.animModuleId) {
        // a plain wing pair (Zarya's, Zvezda's): deployable, no ids below it
        expect(o.userData.deployAnchor).toBeInstanceOf(THREE.Vector3);
        return;
      }
      // the truss arrays: a turning holder of one animated part (the pair or an iROSA)
      const parts = o.children.filter((c) => c.userData.animModuleId);
      expect(parts.length).toBeGreaterThan(0);
    });
  });

  it('tags every animated part with a module, dock event or truss phase the replay knows', () => {
    const known = new Set<string>([
      ...ISS_MODULE_IDS,
      ...ISS_DOCK_EVENTS.map((d) => d.id),
      ...ISS_TRUSS_PHASES.map((p) => p.id),
    ]);
    buildIss({ visitors: true }).traverse((o) => {
      const id = o.userData.animModuleId as string | undefined;
      if (id) expect(known.has(id), `${o.name} ${id}`).toBe(true);
      if (o.userData.moduleId && o.userData.moduleId !== 'truss')
        expect(
          known.has(o.userData.moduleId) || ISS_VISITOR_IDS.includes(o.userData.moduleId),
          o.userData.moduleId,
        ).toBe(true);
    });
  });

  it('stays within the page budget (≤ 450 draw calls with the visitors)', () => {
    expect(drawn(buildIssPage())).toBeLessThanOrEqual(450);
  });
});

describe('buildIss — visitors', () => {
  const g = buildIss({ visitors: true });
  const visitors = g.children.filter((c) => c.name.startsWith('visiting_'));

  it('flies in one ship per dock event', () => {
    expect(visitors.map((v) => v.userData.animModuleId).sort()).toEqual(
      ISS_DOCK_EVENTS.map((d) => d.id).sort(),
    );
  });

  it('docks each ship on its port within 2 cm (Starliner, with no marked port, by its nose)', () => {
    const ports: Record<string, string> = {
      soyuz_ms: 'rassvet-nadir',
      progress_ms: 'zvezda-aft',
      crew_dragon: 'harmony-zenith',
      cargo_dragon: 'harmony-forward',
      starliner: 'harmony-forward',
    };
    for (const [id, p] of Object.entries(ports)) {
      const v = visitors.find((x) => x.userData.moduleId === id)!;
      const mark = v.userData.dockingPort as THREE.Object3D | undefined;
      const at = port(g, p);
      const d = mark
        ? mark.getWorldPosition(new THREE.Vector3()).distanceTo(at)
        : new THREE.Box3().setFromObject(v).distanceToPoint(at);
      expect(d, id).toBeLessThan(0.02);
    }
  });

  it('shows Starliner only for its 2024 stay, the Cargo Dragon on its port away meanwhile', () => {
    const starliner = visitors.find((v) => v.userData.moduleId === 'starliner')!;
    const dragon = visitors.find((v) => v.userData.moduleId === 'cargo_dragon')!;
    expect(starliner.visible).toBe(false);
    expect(dragon.visible).toBe(true);
    const epochOf = (id: string) => {
      const d = ISS_DOCK_EVENTS.find((e) => e.id === id);
      return d ? Date.parse(d.launch_date) : undefined;
    };
    const at = (o: THREE.Object3D, date: string) => {
      const home = captureHomes([o]).get(o)!;
      const now = Date.parse(date);
      applyAssembly(
        o,
        home,
        { active: true, nowEpoch: now, startEpoch: 0, endEpoch: now },
        epochOf(o.userData.animModuleId)!,
        'body',
        assemblyStay(o.userData, epochOf),
      );
      const v = o.visible;
      applyAssembly(o, home, { active: false, nowEpoch: 0, startEpoch: 0, endEpoch: 0 }, 0, 'body');
      return v;
    };
    expect(at(starliner, '2024-07-01')).toBe(true);
    expect(at(starliner, '2024-09-06T22:00:00Z')).toBe(true);
    expect(at(starliner, '2024-09-07')).toBe(false);
    expect(at(starliner, '2025-10-26')).toBe(false);
    expect(at(dragon, '2024-07-01')).toBe(false);
    expect(at(dragon, '2025-10-26')).toBe(true);
  });
});

describe('buildIssPage — the page frame', () => {
  it('keeps the diagram’s unit and frame: Destiny on the origin, Harmony forward', () => {
    expect(ISS_PAGE_UNIT_M).toBe(12.7);
    const page = buildIssPage();
    expect(centre(moduleBox(page, 'destiny')).length()).toBeLessThan(0.05);
    expect(centre(moduleBox(page, 'harmony')).x).toBeGreaterThan(0.5);
    expect(centre(moduleBox(page, 'zvezda')).x).toBeLessThan(-2);
  });

  it('has a blueprint that matches the model, module by module', () => {
    const page = buildIssPage();
    for (const it of issPageLayout()) {
      if (it.kind !== 'module') continue;
      const c = centre(moduleBox(page, it.id));
      // Kibo's box takes in its ELM-PS on top and the Exposed Facility out at its end
      const tol = it.id === 'kibo' ? 0.35 : 0.2;
      expect(Math.abs(c.x - it.x), `${it.id} x`).toBeLessThan(tol);
      expect(Math.abs(c.y - it.y), `${it.id} y`).toBeLessThan(tol);
      expect(Math.abs(c.z - it.z), `${it.id} z`).toBeLessThan(tol);
    }
  });

  it('draws Pirs and P6 on Z1 only in the replay (and not at all in a dated model)', () => {
    expect(present(buildIss({ date: '2022-01-01' }), 'pirs')).toBe(false);
    const page = buildIssPage();
    let pirs = 0;
    page.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.userData.moduleId === 'pirs') {
        pirs++;
        expect(o.visible).toBe(false);
        expect(o.userData.replacedBy).toBe('nauka');
      }
    });
    expect(pirs).toBeGreaterThan(0);
    const early = named(page, (n) => n === 'p6_on_z1')[0];
    for (const c of early.children) {
      expect(c.visible).toBe(false);
      expect(c.userData.replacedBy).toBe('truss-p6-move');
    }
  });

  it('is the page’s state of 5 November 2026', () => {
    expect(ISS_COMPLETE).toBe('2026-11-05');
  });
});

describe('the page visitors’ size table', () => {
  it('equals the showcase entries, which the blueprint must not load', () => {
    for (const id of ISS_VISITOR_IDS) {
      const key = ISS_VISITOR_SHOWCASE[id];
      const sc = CLASSIC[key] ?? COMMERCIAL[key] ?? FREIGHTERS[key];
      expect(ISS_VISITOR_SIZE_M[id], id).toEqual([sc.heightM, sc.diameterM]);
    }
  });
});
