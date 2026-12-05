/**
 * The tabletop station model for AR, loaded on demand: each station's builder is its own dynamic
 * import, so a globe or sky AR session (and every route that offers one) never downloads the
 * station models and the showcase craft docked to them (route budget, `lazy`).
 */
import type * as THREE from 'three';
import type { ModularStationId } from '../../types/station';

export const isArStation = (t: string): t is ModularStationId =>
  t === 'iss' || t === 'tiangong' || t === 'mir' || t === 'skylab' || t === 'salyut-7';

export async function loadArStation(type: ModularStationId): Promise<THREE.Group> {
  if (type === 'iss') return (await import('../three/iss-station')).buildIssPage();
  if (type === 'tiangong') return (await import('../three/tiangong-station')).buildTiangongPage();
  if (type === 'skylab') return (await import('../three/skylab-station')).buildSkylabPage();
  if (type === 'salyut-7') return (await import('../three/salyut7-station')).buildSalyut7Page();
  return (await import('../three/mir-station')).buildMirPage();
}
