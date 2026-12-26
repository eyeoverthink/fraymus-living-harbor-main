// A small harbor house for each home the town builds. Its front door faces +z, like the shops.
// Written by Duet for Vaughn, 2026-12-24.
import * as THREE from 'three';

const WALLS = [0xf4e3c8, 0xd7e6ea, 0xf2cfc4, 0xdfe8cf, 0xe9ddf0];
const ROOFS = [0xb4483a, 0x3f6f8c, 0x8a5a3c, 0x4c7a57, 0x6d5a94];

/** One to four floors. `seed` picks the colours, so a house looks the same after a reload. */
export function buildTownHome(seed: string, floors = 1): THREE.Group {
  let n = 0;
  for (let i = 0; i < seed.length; i++) n = (n * 31 + seed.charCodeAt(i)) >>> 0;
  const group = new THREE.Group();
  const part = (geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number, glow = 0) => {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, emissive: glow ? color : 0x000000, emissiveIntensity: glow }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // The stone base goes a little into the ground, for land that slopes to the beach.
  part(new THREE.BoxGeometry(3.6, 0.74, 3.4), 0x9aa3ad, 0, -0.13, 0);
  const up = (floors - 1) * 1.7;
  part(new THREE.BoxGeometry(3.1, 2.3 + up, 2.7), WALLS[n % WALLS.length], 0, 1.39 + up / 2, -0.1);
  // A pitched roof: a three-sided bar laid along the house.
  const roof = part(new THREE.CylinderGeometry(1.95, 1.95, 3.5, 3), ROOFS[(n >>> 3) % ROOFS.length], 0, 3.42 + up, -0.1);
  roof.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  roof.scale.set(0.95, 1, 0.9);
  part(new THREE.BoxGeometry(0.45, 1.3, 0.45), 0x8f6a55, 0.95, 4.1 + up, -0.7);
  part(new THREE.BoxGeometry(0.72, 1.4, 0.1), 0x5b3a29, 0, 0.94, 1.28);
  for (let f = 0; f < floors; f++) {
    for (const x of f === 0 ? [-0.98, 0.98] : [-0.98, 0, 0.98]) part(new THREE.BoxGeometry(0.66, 0.66, 0.08), 0xffe2a0, x, 1.5 + f * 1.7, 1.28, 0.6);
  }
  part(new THREE.BoxGeometry(1.1, 0.1, 0.7), 0xcbb79a, 0, 0.28, 1.6);
  return group;
}
