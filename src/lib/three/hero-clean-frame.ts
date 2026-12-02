import * as THREE from 'three';

/**
 * Hides the diagram lines for one render (orbit rings, moon orbits, Hill-sphere wireframes, the
 * trajectory tubes in `extra`) and returns the function that shows them again. The hero beat is
 * meant to read as the camera's view, and no camera sees an orbit (operator 2026-12-01, after the
 * thin moon rings at Saturn). Lines inside `keep` (the ship model's own rigging) stay.
 */
export function hideDiagramLines(
  scene: THREE.Object3D,
  keep: THREE.Object3D | null,
  extra: (THREE.Object3D | null | undefined)[] = [],
): () => void {
  const hidden: THREE.Object3D[] = [];
  const hide = (o: THREE.Object3D) => {
    if (!o.visible) return;
    o.visible = false;
    hidden.push(o);
  };
  for (const o of extra) if (o) hide(o);
  scene.traverse((o) => {
    if ((o as THREE.Line).isLine && !isInside(o, keep)) hide(o);
  });
  return () => {
    for (const o of hidden) o.visible = true;
  };
}

function isInside(o: THREE.Object3D, root: THREE.Object3D | null): boolean {
  for (let p: THREE.Object3D | null = o; p && root; p = p.parent) if (p === root) return true;
  return false;
}
