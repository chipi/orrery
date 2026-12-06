/**
 * Apollo–Soyuz's chaser: the Apollo CSM with the Docking Module on its probe (W9, the
 * operator's 2026-12-01 ask). The Docking Module was launched under the CSM in the S-IVB adapter
 * and pulled out by it, like an LM; on its far end the androgynous APAS-75 met Soyuz 19's.
 *
 * Sourced: the module "3.15 metres long and 1.4 metres in diameter" (Orbital Focus, ASTP
 * mission page); the CSM is `buildApolloCsm` (its own sources). ESTIMATES: how far the probe sits
 * inside the module's drogue, the module's bands and its finish, the APAS-75's shape
 * (capsules-classic.ts `apas75`).
 */
import * as THREE from 'three';
import { buildApolloCsm } from './station-freighters';
import { apas75 } from './capsules-classic';
import { mat } from './kit';

const DM_LEN_M = 3.15;
const DM_R_M = 0.7;
/** How far the CSM's probe reaches into the module's drogue (ESTIMATE). */
const PROBE_IN_M = 0.3;

/** Standing nose up, like the showcase craft; `userData.dockingPort` is the APAS ring's face. */
export function buildApolloCsmWithDm(): THREE.Group {
  const g = new THREE.Group();
  const csm = buildApolloCsm(true);
  g.add(csm);
  g.updateMatrixWorld(true);
  const tip = csm.getObjectByName('probe-tip');
  const base = tip ? tip.getWorldPosition(new THREE.Vector3()).y - PROBE_IN_M : 11;
  const M = {
    silver: mat(0xd4d6d8, 0.55, 0.35),
    dark: mat(0x26282d, 0.5, 0.5),
    skin: mat(0xe3e1da, 0.6, 0.15),
  };
  const dm = new THREE.Group();
  dm.name = 'docking-module';
  dm.position.y = base;
  g.add(dm);
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(DM_R_M, DM_R_M, DM_LEN_M - 0.3, 32),
    M.skin as THREE.Material,
  );
  body.position.y = (DM_LEN_M - 0.3) / 2;
  dm.add(body);
  for (const y of [0.25, DM_LEN_M * 0.5, DM_LEN_M - 0.45]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(DM_R_M + 0.02, DM_R_M + 0.02, 0.08, 32),
      M.silver as THREE.Material,
    );
    band.position.y = y;
    dm.add(band);
  }
  const face = apas75(dm, M, DM_LEN_M - 0.3);
  const port = new THREE.Object3D();
  port.name = 'docking-port';
  port.position.y = face;
  dm.add(port);
  g.userData.dockingPort = port;
  return g;
}
