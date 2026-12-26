// Where is there room for a building? Looks at what really stands in the scene, so towers,
// lamps, trees, player-made blocks and imported models all count without a list of them.
// Written by Duet for Vaughn, 2026-12-24.
import * as THREE from 'three';

interface Footprint { x0: number; x1: number; z0: number; z1: number }

export function findOpenLand(
  scene: THREE.Object3D,
  /** Things that move or are not solid: people, cars, boats, coins. */
  ignore: THREE.Object3D[],
  isBuildable: (x: number, z: number) => boolean,
  groundAt: (x: number, z: number) => number,
): (x: number, z: number, radius: number) => boolean {
  const skip = new Set(ignore);
  const solid: Footprint[] = [];
  const box = new THREE.Box3();
  const one = new THREE.Matrix4();
  const add = (local: THREE.Box3, matrix: THREE.Matrix4) => {
    box.copy(local).applyMatrix4(matrix);
    const x = (box.min.x + box.max.x) / 2;
    const z = (box.min.z + box.max.z) / 2;
    const ground = groundAt(x, z);
    // Flat things (grass, road, paint) and things high overhead do not take up land.
    if (box.max.y < ground + 0.45 || box.min.y > ground + 7) return;
    // Whole-world shapes (sky, sea, the bridge) are not buildings.
    if (box.max.x - box.min.x > 26 || box.max.z - box.min.z > 26) return;
    solid.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z });
  };
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o) || !o.visible) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material | undefined;
      const glow = m?.transparent === true && m.opacity < 0.5; // light beams, rings on the ground
      if (!glow) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const local = mesh.geometry.boundingBox;
        const many = o as THREE.InstancedMesh;
        if (local && many.isInstancedMesh) {
          for (let i = 0; i < many.count; i++) {
            many.getMatrixAt(i, one);
            if (one.determinant() !== 0) add(local, one.premultiply(o.matrixWorld));
          }
        } else if (local) add(local, o.matrixWorld);
      }
    }
    for (const c of o.children) walk(c);
  };
  scene.updateMatrixWorld();
  walk(scene);
  return (x, z, radius) => {
    for (const [dx, dz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!isBuildable(x + dx * radius, z + dz * radius)) return false;
    }
    const gap = radius + 0.3;
    return !solid.some((s) => s.x1 > x - gap && s.x0 < x + gap && s.z1 > z - gap && s.z0 < z + gap);
  };
}
