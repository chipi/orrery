import * as THREE from 'three';

/** About 1.5 px at the /fly hero lens on an 800 px tall frame (ESTIMATE, set by eye). */
const WIDTH_PER_DEPTH = 0.0012;

const outlineMaterial = (color: number): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  // Pushed out along the view-space normal by a share of the depth: the same width in pixels at
  // any distance, since the hero ship is sized by the frame, not in metres.
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        vec3 outN = normalize(normalMatrix * normal);
        mvPosition.xyz += outN * (${WIDTH_PER_DEPTH.toFixed(5)} * -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return m;
};

/**
 * A thin dark edge round every mesh of `root`, drawn from its back faces. Against black space it
 * disappears; over a lit cloud deck it gives a pale craft an edge (Juno at JOI read as light grey
 * on Jupiter's cream bands, W8 flyby weak spots, operator 2026-12-01). The edges share the meshes'
 * geometry; the returned function disposes their one material.
 */
export function addSilhouetteOutline(root: THREE.Object3D, color = 0x07080c): () => void {
  const mat = outlineMaterial(color);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !m.userData.outline)
      meshes.push(m);
  });
  for (const m of meshes) {
    const edge = new THREE.Mesh(m.geometry, mat);
    edge.name = 'silhouette-outline';
    edge.userData.outline = true;
    edge.renderOrder = m.renderOrder;
    edge.raycast = () => {};
    m.add(edge);
  }
  return () => mat.dispose();
}
